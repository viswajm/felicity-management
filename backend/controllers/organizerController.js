const User = require("../models/User");
const OrganizerProfile = require("../models/Organizer");
const Event = require("../models/Event");
const Registration = require("../models/Registration");
const PasswordResetRequest = require("../models/PasswordResetRequest");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const QRCode = require("qrcode");
const transporter = require("../config/email");

function formatUtcPlus530(dateValue) {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

// Get organizer profile
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.sub).populate('organizerProfile');
    
    if (!user || !user.organizerProfile) {
      return res.status(404).json({ message: "Profile not found" });
    }

    const profile = user.organizerProfile;
    
    return res.status(200).json({
      organizer: {
        id: user._id,
        organizationName: profile.organizationName,
        email: user.email,
        category: profile.category,
        description: profile.description,
        contactEmail: profile.contactEmail,
        discordWebhook: profile.discordWebhook,
        isApproved: profile.isApproved
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch profile" });
  }
};

// Update organizer profile
const updateProfile = async (req, res) => {
  try {
    const { organizationName, category, description, contactEmail, discordWebhook } = req.body;

    const user = await User.findById(req.user.sub);
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Update organizer profile (all organizer details are in the profile subclass)
    const profile = await OrganizerProfile.findById(user.organizerProfile);
    
    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }

    if (organizationName) profile.organizationName = organizationName.trim();
    if (category) profile.category = category.trim();
    if (description) profile.description = description.trim();
    if (contactEmail) profile.contactEmail = contactEmail.trim();
    if (discordWebhook !== undefined) profile.discordWebhook = discordWebhook;
    
    await profile.save();

    return res.status(200).json({ message: "Profile updated successfully" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to update profile" });
  }
};

// Get event participants (for a specific event)
const getEventParticipants = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { search, status, attended, institution } = req.query;

    const event = await Event.findById(eventId);
    
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    // Check if user is the organizer
    if (event.organizer.toString() !== req.user.sub) {
      return res.status(403).json({ message: "You are not authorized to view participants for this event" });
    }

    const query = { event: eventId };
    
    if (status) {
      query.status = status;
    }

    // Attendance filter
    if (attended === 'true') query.attended = true;
    else if (attended === 'false') query.attended = false;

    let registrations = await Registration.find(query)
      .populate({
        path: 'participant',
        select: 'email',
        populate: {
          path: 'participantProfile',
          select: 'firstName lastName contactNumber participantType'
        }
      })
      .sort({ registrationDate: -1 });

    // Apply text search filter
    if (search) {
      const searchLower = search.toLowerCase();
      registrations = registrations.filter(reg => {
        const profile = reg.participant?.participantProfile;
        if (!profile) return false;
        return profile.firstName.toLowerCase().includes(searchLower) ||
               profile.lastName.toLowerCase().includes(searchLower) ||
               reg.participant.email.toLowerCase().includes(searchLower);
      });
    }

    // Apply institution category filter (IIIT / Non-IIIT)
    if (institution) {
      registrations = registrations.filter(reg => {
        const participantType = reg.participant?.participantProfile?.participantType;
        return participantType === institution;
      });
    }

    const participants = registrations.map(reg => {
      const profile = reg.participant?.participantProfile;
      return {
        id: reg._id,
        participantName: profile ? `${profile.firstName} ${profile.lastName}` : 'Unknown',
        email: reg.participant?.email || 'Unknown',
        contactNumber: profile?.contactNumber || '',
        participantType: profile?.participantType || '',
        registrationDate: reg.registrationDate,
        ticketId: reg.ticketId,
        paymentStatus: reg.paymentStatus,
        paymentProofUrl: reg.paymentProofUrl || null,
        paymentProofUploadedAt: reg.paymentProofUploadedAt || null,
        paymentApprovalStatus: reg.paymentApprovalStatus,
        paymentApprovalRemark: reg.paymentApprovalRemark || '',
        paymentAmount: reg.paymentAmount,
        status: reg.status,
        attended: reg.attended,
        attendanceTimestamp: reg.attendanceTimestamp,
        formResponses: reg.formResponses,
        merchandiseVariant: reg.merchandiseVariant,
        quantity: reg.quantity
      };
    });

    return res.status(200).json({ 
      participants,
      count: participants.length
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch participants" });
  }
};

// Get payment approval queue for a paid event
const getEventPaymentApprovals = async (req, res) => {
  try {
    const { eventId } = req.params;

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found' });
    }

    if (event.organizer.toString() !== req.user.sub) {
      return res.status(403).json({ message: 'You are not authorized to view payment approvals for this event' });
    }

    if (Number(event.registrationFee || 0) <= 0) {
      return res.status(400).json({ message: 'Payment approvals are available only for paid events' });
    }

    const approvals = await Registration.find({
      event: eventId,
      paymentProofUrl: { $exists: true, $ne: '' },
      paymentApprovalStatus: 'Pending'
    })
      .populate({
        path: 'participant',
        select: 'email',
        populate: {
          path: 'participantProfile',
          select: 'firstName lastName contactNumber participantType'
        }
      })
      .sort({ paymentProofUploadedAt: -1, registrationDate: -1 });

    const orders = approvals.map((reg) => {
      const profile = reg.participant?.participantProfile;
      return {
        id: reg._id,
        participantName: profile ? `${profile.firstName} ${profile.lastName}` : 'Unknown',
        email: reg.participant?.email || 'Unknown',
        participantType: profile?.participantType || '',
        registrationDate: reg.registrationDate,
        paymentProofUrl: reg.paymentProofUrl,
        paymentProofUploadedAt: reg.paymentProofUploadedAt,
        paymentApprovalStatus: reg.paymentApprovalStatus,
        paymentStatus: reg.paymentStatus,
        paymentAmount: reg.paymentAmount,
        quantity: reg.quantity,
        merchandiseVariant: reg.merchandiseVariant,
        status: reg.status
      };
    });

    return res.status(200).json({ orders });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || 'Failed to fetch payment approvals' });
  }
};

// Approve or reject payment proof for a paid registration
const updateRegistrationPaymentApprovalStatus = async (req, res) => {
  try {
    const { registrationId } = req.params;
    const { decision, remark } = req.body;

    if (!['Approved', 'Rejected'].includes(decision)) {
      return res.status(400).json({ message: 'decision must be either Approved or Rejected' });
    }

    const registration = await Registration.findById(registrationId).populate('event participant');
    if (!registration) {
      return res.status(404).json({ message: 'Registration not found' });
    }

    if (!registration.event) {
      return res.status(404).json({ message: 'Associated event not found' });
    }

    if (registration.event.organizer.toString() !== req.user.sub) {
      return res.status(403).json({ message: 'You are not authorized to update this payment approval' });
    }

    if (Number(registration.event.registrationFee || 0) <= 0) {
      return res.status(400).json({ message: 'Payment approval workflow is only available for paid orders' });
    }

    if (!registration.paymentProofUrl) {
      return res.status(400).json({ message: 'No payment proof uploaded for this order' });
    }

    if (registration.paymentApprovalStatus === 'Approved') {
      return res.status(400).json({ message: 'This order has already been approved' });
    }

    if (decision === 'Rejected') {
      registration.paymentApprovalStatus = 'Rejected';
      registration.paymentApprovalRemark = typeof remark === 'string' ? remark.trim() : '';
      registration.paymentStatus = 'Failed';
      registration.status = 'Rejected';
      registration.qrCode = null;
      registration.ticketId = undefined;
      registration.paymentApprovedAt = null;
      await registration.save();

      return res.status(200).json({
        message: 'Payment proof rejected',
        registration: {
          id: registration._id,
          paymentApprovalStatus: registration.paymentApprovalStatus,
          paymentStatus: registration.paymentStatus,
          status: registration.status,
          qrCode: registration.qrCode,
          ticketId: registration.ticketId
        }
      });
    }

    const event = registration.event;

    if (event.eventType === 'Merchandise') {
      const requestedQty = Number(registration.quantity || 1);
      const variants = Array.isArray(event.merchandiseDetails?.variants)
        ? event.merchandiseDetails.variants
        : [];

      let stockUpdatedEvent = null;

      if (variants.length > 0) {
        const selectedVariant = registration.merchandiseVariant || {};
        const selectedSize = typeof selectedVariant === 'object' ? selectedVariant.size : null;
        const selectedColor = typeof selectedVariant === 'object' ? selectedVariant.color : null;
        const selectedName = typeof selectedVariant === 'string' ? selectedVariant : selectedVariant?.name;

        const variantIndex = variants.findIndex((variant) => {
          if (selectedSize && selectedColor) {
            return variant.size === selectedSize && variant.color === selectedColor;
          }
          const variantName = [variant.size, variant.color].filter(Boolean).join(' - ');
          return variantName === selectedName;
        });

        if (variantIndex === -1) {
          return res.status(400).json({ message: 'Selected merchandise variant is invalid.' });
        }

        const stockPath = `merchandiseDetails.variants.${variantIndex}.stockQuantity`;
        stockUpdatedEvent = await Event.findOneAndUpdate(
          {
            _id: event._id,
            [stockPath]: { $gte: requestedQty }
          },
          {
            $inc: {
              [stockPath]: -requestedQty,
              'merchandiseDetails.stockQuantity': -requestedQty
            }
          },
          { new: true }
        );
      } else {
        stockUpdatedEvent = await Event.findOneAndUpdate(
          {
            _id: event._id,
            'merchandiseDetails.stockQuantity': { $gte: requestedQty }
          },
          {
            $inc: {
              'merchandiseDetails.stockQuantity': -requestedQty
            }
          },
          { new: true }
        );
      }

      if (!stockUpdatedEvent) {
        return res.status(400).json({ message: 'Insufficient stock available for approval.' });
      }
    }

    let attempts = 0;
    while (attempts < 3) {
      try {
        const ticketId = `TKT-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
        const qrPayload = JSON.stringify({ ticketId, eventId: event._id.toString(), participantId: registration.participant._id.toString() });
        const qrCode = await QRCode.toDataURL(qrPayload);

        registration.ticketId = ticketId;
        registration.qrCode = qrCode;
        registration.paymentApprovalStatus = 'Approved';
        registration.paymentApprovalRemark = typeof remark === 'string' ? remark.trim() : '';
        registration.paymentStatus = 'Completed';
        registration.status = 'Completed';
        registration.paymentApprovedAt = new Date();
        await registration.save();
        break;
      } catch (err) {
        if (err.code === 11000) {
          attempts += 1;
          if (attempts >= 3) {
            return res.status(500).json({ message: 'Unable to generate unique ticket for approved order.' });
          }
        } else {
          throw err;
        }
      }
    }

    try {
      const { generateICSContent, googleCalendarUrl, outlookCalendarUrl } = require('../utils/helpers');
      const organizerUser = await User.findById(event.organizer).populate('organizerProfile');
      const organizerName = organizerUser?.organizerProfile?.organizationName || 'Organizer';
      const startDate = formatUtcPlus530(event.startDate);
      const endDate = formatUtcPlus530(event.endDate);

      // CID-based QR attachment for better email client support
      const qrDataUrl = registration.qrCode;
      let qrCid = null;
      let attachments = [];
      const b64Match = qrDataUrl ? qrDataUrl.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/) : null;
      if (b64Match) {
        qrCid = `qrcode-${registration.ticketId}@felicity`;
        attachments.push({
          filename: `qr-${registration.ticketId}.png`,
          content: Buffer.from(b64Match[2], 'base64'),
          cid: qrCid,
          contentType: `image/${b64Match[1]}`,
        });
      }
      const qrSrc = qrCid ? `cid:${qrCid}` : qrDataUrl;

      // ICS attachment
      const icsContent = generateICSContent(event, registration);
      attachments.push({
        filename: `${(event.title || 'event').replace(/\s+/g, '_')}.ics`,
        content: Buffer.from(icsContent, 'utf-8'),
        contentType: 'text/calendar; charset=UTF-8; method=PUBLISH',
      });

      const googleUrl = googleCalendarUrl(event);
      const outlookUrl = outlookCalendarUrl(event);

      await transporter.sendMail({
        to: registration.participant.email,
        subject: `Order Approved: ${event.title}`,
        attachments,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #e0e0e0;border-radius:10px;overflow:hidden;">
            <div style="background:#16a34a;padding:20px 24px;">
              <h1 style="color:#fff;margin:0;font-size:20px;">Order Successful ✓</h1>
            </div>
            <div style="padding:24px;">
              <p style="margin-top:0;">Hello,</p>
              <p>Your payment has been approved for <strong>${event.title}</strong>.</p>
              <table style="width:100%;border-collapse:collapse;margin:16px 0;">
                <tr><td style="padding:6px 0;color:#555;width:40%;">Ticket ID</td><td style="padding:6px 0;font-weight:600;">${registration.ticketId}</td></tr>
                <tr><td style="padding:6px 0;color:#555;">Quantity</td><td style="padding:6px 0;">${registration.quantity || 1}</td></tr>
                <tr><td style="padding:6px 0;color:#555;">Start Date (UTC+5:30)</td><td style="padding:6px 0;">${startDate}</td></tr>
                <tr><td style="padding:6px 0;color:#555;">End Date (UTC+5:30)</td><td style="padding:6px 0;">${endDate}</td></tr>
                <tr><td style="padding:6px 0;color:#555;">Organizer</td><td style="padding:6px 0;">${organizerName}</td></tr>
              </table>
              <div style="margin:16px 0;text-align:center;">
                <p style="font-weight:600;margin-bottom:8px;">Your Ticket QR Code</p>
                <img src="${qrSrc}" alt="QR Code for Ticket ${registration.ticketId}. If this image is not visible, please use the ticket ID at the venue." width="180" height="180" style="display:block;margin:0 auto;border:1px solid #ddd;border-radius:8px;"/>
              </div>
              <div style="margin:16px 0;text-align:center;">
                <p style="font-weight:600;margin-bottom:8px;">Add to Calendar</p>
                <a href="${googleUrl}" target="_blank" rel="noopener" style="display:inline-block;padding:8px 16px;margin:0 4px;background:#4285f4;color:#fff;text-decoration:none;border-radius:4px;font-size:13px;">📅 Google Calendar</a>
                <a href="${outlookUrl}" target="_blank" rel="noopener" style="display:inline-block;padding:8px 16px;margin:0 4px;background:#0078d4;color:#fff;text-decoration:none;border-radius:4px;font-size:13px;">📅 Outlook</a>
                <p style="font-size:12px;color:#666;margin-top:8px;">Or use the attached .ics file</p>
              </div>
              <p style="color:#555;font-size:13px;margin-bottom:0;">Please carry this QR for verification.</p>
            </div>
          </div>`
      });
    } catch (emailError) {
      console.error('Failed to send approval confirmation email:', emailError.message);
    }

    return res.status(200).json({
      message: 'Payment proof approved and order marked successful',
      registration: {
        id: registration._id,
        paymentApprovalStatus: registration.paymentApprovalStatus,
        paymentStatus: registration.paymentStatus,
        status: registration.status,
        qrCode: registration.qrCode,
        ticketId: registration.ticketId
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || 'Failed to update payment approval status' });
  }
};

// Get event analytics
const getEventAnalytics = async (req, res) => {
  try {
    const { eventId } = req.params;

    const event = await Event.findById(eventId);
    
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    // Check if user is the organizer
    if (event.organizer.toString() !== req.user.sub) {
      return res.status(403).json({ message: "You are not authorized to view analytics for this event" });
    }

    const totalRegistrations = await Registration.countDocuments({ 
      event: eventId,
      status: { $in: ['Registered', 'Completed'] }
    });

    const attendedCount = await Registration.countDocuments({ 
      event: eventId,
      attended: true
    });

    const cancelledCount = await Registration.countDocuments({ 
      event: eventId,
      status: 'Cancelled'
    });

    const revenue = await Registration.aggregate([
      {
        $match: {
          event: event._id,
          paymentStatus: 'Completed'
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$paymentAmount' }
        }
      }
    ]);

    const totalRevenue = revenue.length > 0 ? revenue[0].total : 0;

    return res.status(200).json({
      analytics: {
        totalRegistrations,
        attendedCount,
        cancelledCount,
        totalRevenue,
        attendanceRate: totalRegistrations > 0 ? (attendedCount / totalRegistrations * 100).toFixed(2) : 0
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch analytics" });
  }
};

// Export participants as CSV
const exportParticipantsCSV = async (req, res) => {
  try {
    const { eventId } = req.params;

    const event = await Event.findById(eventId);
    
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    // Check if user is the organizer
    if (event.organizer.toString() !== req.user.sub) {
      return res.status(403).json({ message: "You are not authorized to export participants for this event" });
    }

    const registrations = await Registration.find({ event: eventId })
      .populate({
        path: 'participant',
        select: 'email',
        populate: {
          path: 'participantProfile',
          select: 'firstName lastName contactNumber'
        }
      })
      .sort({ registrationDate: -1 });

    // Build CSV content
    const headers = ['Ticket ID', 'Name', 'Email', 'Contact Number', 'Registration Date', 'Payment Status', 'Amount', 'Status', 'Attended'];
    const csvRows = [headers.join(',')];

    registrations.forEach(reg => {
      const profile = reg.participant?.participantProfile;
      const name = profile ? `${profile.firstName} ${profile.lastName}` : 'Unknown';
      const contactNumber = profile?.contactNumber || '';
      const row = [
        reg.ticketId,
        `"${name}"`,
        reg.participant?.email || '',
        contactNumber,
        new Date(reg.registrationDate).toISOString(),
        reg.paymentStatus,
        reg.paymentAmount || 0,
        reg.status,
        reg.attended ? 'Yes' : 'No'
      ];
      csvRows.push(row.join(','));
    });

    const csvContent = csvRows.join('\n');

    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="participants_${eventId}_${Date.now()}.csv"`);
    
    return res.status(200).send(csvContent);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to export participants" });
  }
};

// Get organizer dashboard summary
const getDashboardSummary = async (req, res) => {
  try {
    const organizerId = req.user.sub;

    // Get all events count by status
    const draftCount = await Event.countDocuments({ organizer: organizerId, status: 'Draft' });
    const publishedCount = await Event.countDocuments({ organizer: organizerId, status: 'Published' });
    const ongoingCount = await Event.countDocuments({ organizer: organizerId, status: 'Ongoing' });
    const completedCount = await Event.countDocuments({ organizer: organizerId, status: 'Completed' });

    // Get total registrations across all events
    const events = await Event.find({ organizer: organizerId }).select('_id');
    const eventIds = events.map(e => e._id);

    const totalRegistrations = await Registration.countDocuments({
      event: { $in: eventIds },
      status: { $in: ['Registered', 'Completed'] }
    });

    // Get total revenue
    const revenueData = await Registration.aggregate([
      {
        $match: {
          event: { $in: eventIds },
          paymentStatus: 'Completed'
        }
      },
      {
        $group: {
          _id: null,
          total: { $sum: '$paymentAmount' }
        }
      }
    ]);

    const totalRevenue = revenueData.length > 0 ? revenueData[0].total : 0;

    return res.status(200).json({
      summary: {
        events: {
          draft: draftCount,
          published: publishedCount,
          ongoing: ongoingCount,
          completed: completedCount,
          total: draftCount + publishedCount + ongoingCount + completedCount
        },
        totalRegistrations,
        totalRevenue
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch dashboard summary" });
  }
};

// Change password (disabled - must be handled by Admin)
const changePassword = async (req, res) => {
  return res.status(403).json({ message: "Organizer password reset must be handled by Admin." });
};

// Get this organizer's own password reset request history
const getMyPasswordResetRequests = async (req, res) => {
  try {
    const organizerId = req.user.sub;
    const requests = await PasswordResetRequest.find({ organizer: organizerId })
      .sort({ createdAt: -1 })
      .limit(10);
    return res.status(200).json({ requests });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || 'Failed to fetch request history' });
  }
};

// Request password reset (creates a Pending request for admin to handle)
const requestPasswordReset = async (req, res) => {
  try {
    const organizerId = req.user.sub;
    const { reason } = req.body;

    const existing = await PasswordResetRequest.findOne({
      organizer: organizerId,
      status: 'Pending',
    });

    if (existing) {
      return res.status(400).json({ message: 'You already have a pending password reset request. Please wait for the admin to process it.' });
    }

    await PasswordResetRequest.create({
      organizer: organizerId,
      reason: reason ? reason.trim() : '',
    });

    return res.status(201).json({ message: 'Password reset request submitted. The admin will process it shortly.' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || 'Failed to submit password reset request' });
  }
};

// ─── QR Scan: mark attendance from a scanned QR payload ────────────────────
const scanQRCode = async (req, res) => {
  try {
    const { eventId } = req.params;
    const { ticketId, participantId } = req.body;

    if (!ticketId || !participantId) {
      return res.status(400).json({ message: 'Invalid QR payload: ticketId and participantId are required' });
    }

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    if (event.organizer.toString() !== req.user.sub) {
      return res.status(403).json({ message: 'Not authorized to scan for this event' });
    }

    const registration = await Registration.findOne({ event: eventId, ticketId });
    if (!registration) {
      return res.status(404).json({ message: 'No valid ticket found for this event' });
    }

    if (registration.participant.toString() !== participantId) {
      return res.status(400).json({ message: 'Ticket participant mismatch — invalid QR code' });
    }

    // Reject duplicate scans
    if (registration.attended) {
      return res.status(409).json({
        message: 'Duplicate scan: participant already marked as attended',
        attendanceTimestamp: registration.attendanceTimestamp
      });
    }

    registration.attended = true;
    registration.attendanceTimestamp = new Date();
    registration.attendanceAuditLog.push({
      action: 'qr_scan',
      performedBy: req.user.sub,
      reason: 'QR code scanned',
      timestamp: new Date()
    });
    await registration.save();

    const profile = await registration.populate({
      path: 'participant',
      select: 'email',
      populate: { path: 'participantProfile', select: 'firstName lastName' }
    });
    const p = profile.participant?.participantProfile;
    const name = p ? `${p.firstName} ${p.lastName}` : 'Participant';

    return res.status(200).json({
      message: `Attendance marked for ${name}`,
      ticketId: registration.ticketId,
      attendanceTimestamp: registration.attendanceTimestamp
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || 'Failed to process QR scan' });
  }
};

// ─── Get attendance dashboard for an event ──────────────────────────────────
const getAttendanceDashboard = async (req, res) => {
  try {
    const { eventId } = req.params;

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    if (event.organizer.toString() !== req.user.sub) {
      return res.status(403).json({ message: 'Not authorized to view attendance for this event' });
    }

    const registrations = await Registration.find({
      event: eventId,
      status: { $in: ['Registered', 'Completed'] }
    })
      .populate({
        path: 'participant',
        select: 'email',
        populate: { path: 'participantProfile', select: 'firstName lastName contactNumber participantType' }
      })
      .sort({ attended: -1, registrationDate: 1 });

    const list = registrations.map(reg => {
      const profile = reg.participant?.participantProfile;
      return {
        id: reg._id,
        participantName: profile ? `${profile.firstName} ${profile.lastName}` : 'Unknown',
        email: reg.participant?.email || '',
        participantType: profile?.participantType || '',
        ticketId: reg.ticketId || '—',
        attended: reg.attended,
        attendanceTimestamp: reg.attendanceTimestamp || null,
        status: reg.status,
        auditLog: reg.attendanceAuditLog || []
      };
    });

    const attendedCount = list.filter(r => r.attended).length;
    return res.status(200).json({
      total: list.length,
      attendedCount,
      notAttendedCount: list.length - attendedCount,
      attendees: list
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || 'Failed to fetch attendance dashboard' });
  }
};

// ─── Manual attendance override with audit logging ──────────────────────────
const manualAttendanceOverride = async (req, res) => {
  try {
    const { registrationId } = req.params;
    const { attended, reason } = req.body;

    if (typeof attended !== 'boolean') {
      return res.status(400).json({ message: '"attended" must be a boolean' });
    }

    const registration = await Registration.findById(registrationId).populate('event');
    if (!registration) return res.status(404).json({ message: 'Registration not found' });

    if (registration.event.organizer.toString() !== req.user.sub) {
      return res.status(403).json({ message: 'Not authorized to override attendance for this event' });
    }

    registration.attended = attended;
    if (attended) {
      registration.attendanceTimestamp = registration.attendanceTimestamp || new Date();
    }
    registration.attendanceAuditLog.push({
      action: attended ? 'marked_present' : 'marked_absent',
      performedBy: req.user.sub,
      reason: reason || 'Manual override by organizer',
      timestamp: new Date()
    });
    await registration.save();

    return res.status(200).json({
      message: `Attendance manually ${attended ? 'marked present' : 'marked absent'}`,
      attended: registration.attended,
      attendanceTimestamp: registration.attendanceTimestamp
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || 'Failed to override attendance' });
  }
};

// ─── Export attendance report as CSV ────────────────────────────────────────
const exportAttendanceCSV = async (req, res) => {
  try {
    const { eventId } = req.params;

    const event = await Event.findById(eventId);
    if (!event) return res.status(404).json({ message: 'Event not found' });

    if (event.organizer.toString() !== req.user.sub) {
      return res.status(403).json({ message: 'Not authorized to export attendance for this event' });
    }

    const registrations = await Registration.find({ event: eventId })
      .populate({
        path: 'participant',
        select: 'email',
        populate: { path: 'participantProfile', select: 'firstName lastName contactNumber participantType' }
      })
      .sort({ attended: -1, registrationDate: 1 });

    const headers = ['Ticket ID', 'Name', 'Email', 'Contact', 'Type', 'Attended', 'Attendance Time (UTC+5:30)', 'Reg Status'];
    const csvRows = [headers.join(',')];

    registrations.forEach(reg => {
      const profile = reg.participant?.participantProfile;
      const name = profile ? `${profile.firstName} ${profile.lastName}` : 'Unknown';
      const attendanceTime = reg.attended && reg.attendanceTimestamp ? formatUtcPlus530(reg.attendanceTimestamp) : '';
      const row = [
        reg.ticketId || '',
        `"${name}"`,
        reg.participant?.email || '',
        profile?.contactNumber || '',
        profile?.participantType || '',
        reg.attended ? 'Yes' : 'No',
        `"${attendanceTime}"`,
        reg.status
      ];
      csvRows.push(row.join(','));
    });

    const csvContent = csvRows.join('\n');
    res.setHeader('Content-Type', 'text/csv');
    res.setHeader('Content-Disposition', `attachment; filename="attendance_${eventId}_${Date.now()}.csv"`);
    return res.status(200).send(csvContent);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || 'Failed to export attendance CSV' });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  getEventParticipants,
  getEventAnalytics,
  exportParticipantsCSV,
  getEventPaymentApprovals,
  updateRegistrationPaymentApprovalStatus,
  getDashboardSummary,
  changePassword,
  requestPasswordReset,
  getMyPasswordResetRequests,
  scanQRCode,
  getAttendanceDashboard,
  manualAttendanceOverride,
  exportAttendanceCSV
};
