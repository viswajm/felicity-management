const mongoose = require("mongoose");
const User = require("../models/User");
const ParticipantProfile = require("../models/Participant");
const Registration = require("../models/Registration");
const Event = require("../models/Event");
const OrganizerProfile = require("../models/Organizer");
const bcrypt = require("bcrypt");
const crypto = require("crypto");
const path = require("path");
const transporter = require("../config/email");
const QRCode = require("qrcode");
const {
  findMerchandiseVariantMatch,
  adjustMerchandiseStock,
} = require("../utils/helpers");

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

function isBlank(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

function getUploadedFileUrl(req, absoluteOrRelativePath) {
  const normalizedPath = String(absoluteOrRelativePath || '').split(path.sep).join('/');
  if (!normalizedPath) return null;
  return `${req.protocol}://${req.get('host')}/${normalizedPath.replace(/^\/+/, '')}`;
}

function validateAndNormalizeFormResponses(event, formResponses) {
  const schema = Array.isArray(event.customFormSchema) ? event.customFormSchema : [];
  const input = formResponses && typeof formResponses === 'object' ? formResponses : {};
  const normalized = {};

  for (const field of schema) {
    const label = field?.label;
    if (!label) continue;

    const fieldType = field.fieldType;
    const required = !!field.required;
    const options = Array.isArray(field.options)
      ? field.options.map((opt) => String(opt).trim()).filter(Boolean)
      : [];
    const value = input[label];

    if (fieldType === 'checkbox') {
      if (options.length > 0) {
        const selected = Array.isArray(value)
          ? value.map((v) => String(v).trim()).filter(Boolean)
          : [];
        const valid = selected.filter((v) => options.includes(v));
        if (required && valid.length === 0) {
          throw new Error(`${label} is required.`);
        }
        normalized[label] = valid;
      } else {
        const boolValue = !!value;
        if (required && !boolValue) {
          throw new Error(`${label} is required.`);
        }
        normalized[label] = boolValue;
      }
      continue;
    }

    if (fieldType === 'dropdown' || fieldType === 'radio') {
      if (isBlank(value)) {
        if (required) {
          throw new Error(`${label} is required.`);
        }
        continue;
      }

      const selected = String(value).trim();
      if (options.length > 0 && !options.includes(selected)) {
        throw new Error(`Invalid selection for ${label}.`);
      }
      normalized[label] = selected;
      continue;
    }

    if (fieldType === 'number') {
      if (isBlank(value)) {
        if (required) {
          throw new Error(`${label} is required.`);
        }
        continue;
      }

      const parsed = Number(value);
      if (!Number.isFinite(parsed)) {
        throw new Error(`${label} must be a valid number.`);
      }
      normalized[label] = parsed;
      continue;
    }

    if (fieldType === 'text' || fieldType === 'textarea' || fieldType === 'file') {
      if (isBlank(value)) {
        if (required) {
          throw new Error(`${label} is required.`);
        }
        continue;
      }
      normalized[label] = String(value).trim();
      continue;
    }

    // Unknown type fallback for forward compatibility
    if (!isBlank(value)) {
      normalized[label] = value;
    } else if (required) {
      throw new Error(`${label} is required.`);
    }
  }

  return normalized;
}

// Get participant profile
const getProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user.sub).populate('participantProfile');
    
    if (!user || !user.participantProfile) {
      return res.status(404).json({ message: "Profile not found" });
    }

    const profile = user.participantProfile;
    
    return res.status(200).json({
      user: {
        id: user._id,
        firstName: profile.firstName,
        lastName: profile.lastName,
        email: user.email,
        contactNumber: profile.contactNumber,
        participantType: profile.participantType,
        collegeName: profile.collegeName,
        interests: profile.interests,
        followedClubs: profile.followedClubs,
        onboardingComplete: profile.onboardingComplete
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch profile" });
  }
};

// Update participant profile
const updateProfile = async (req, res) => {
  try {
    const { firstName, lastName, contactNumber, collegeName, interests, followedClubs } = req.body;

    const user = await User.findById(req.user.sub);
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Update participant profile
    const profile = await ParticipantProfile.findById(user.participantProfile);
    
    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }

    // Update profile fields
    if (firstName) profile.firstName = firstName.trim();
    if (lastName) profile.lastName = lastName.trim();
    if (contactNumber) profile.contactNumber = contactNumber.trim();
    if (collegeName && profile.participantType === 'Non-IIIT') {
      profile.collegeName = collegeName.trim();
    }
    if (interests !== undefined) profile.interests = interests;
    if (followedClubs !== undefined) profile.followedClubs = followedClubs;
    
    await profile.save();

    return res.status(200).json({ message: "Profile updated successfully" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to update profile" });
  }
};



// Get participant dashboard
const getDashboard = async (req, res) => {
  try {
    const participantId = req.user.sub;
    const now = new Date();

    // Get all registrations for this participant
    const registrations = await Registration.find({ participant: participantId })
      .populate({
        path: 'event',
        populate: {
          path: 'organizer',
          select: 'organizerProfile',
          populate: {
            path: 'organizerProfile',
            select: 'organizationName'
          }
        }
      })
      .sort({ registrationDate: -1 });

    // Separate into categories
    const upcoming = registrations.filter(reg => 
      reg.event && 
      reg.status === 'Registered' && 
      reg.event.startDate && 
      new Date(reg.event.startDate) > now
    );

    const normal = registrations.filter(reg => 
      reg.event && reg.event.eventType === 'Normal'
    );

    const merchandise = registrations.filter(reg => 
      reg.event && reg.event.eventType === 'Merchandise'
    );

    const completed = registrations.filter(reg => 
      reg.status === 'Completed' || 
      (reg.event && reg.event.status === 'Completed')
    );

    const cancelledOrRejected = registrations.filter(reg => 
      reg.status === 'Cancelled' || reg.status === 'Rejected'
    );

    return res.status(200).json({
      upcoming,
      normal,
      merchandise,
      completed,
      cancelledOrRejected
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch dashboard" });
  }
};

// Register for an event
const registerForEvent = async (req, res) => {
  try {
    const { eventId, formResponses, merchandiseVariant, quantity, merchandiseDetails } = req.body;

    if (!eventId) {
      return res.status(400).json({ message: "Event ID is required" });
    }

    const event = await Event.findById(eventId);
    
    if (!event) {
      return res.status(404).json({ message: "Event not found" });
    }

    // Check if event is open for registration
    if (event.status !== 'Published' && event.status !== 'Ongoing') {
      return res.status(400).json({ message: "Event is not open for registration" });
    }

    // Check registration deadline
    if (new Date() > new Date(event.registrationDeadline)) {
      return res.status(400).json({ message: "Registration deadline has passed" });
    }

    // Check if already registered (allow re-registration if prior registration was Cancelled or Rejected)
    const existingRegistration = await Registration.findOne({
      participant: req.user.sub,
      event: eventId
    });

    if (existingRegistration && !['Cancelled', 'Rejected'].includes(existingRegistration.status)) {
      return res.status(400).json({ message: "You are already registered for this event" });
    }

    // Check registration limit
    const currentRegistrations = await Registration.countDocuments({
      event: eventId,
      status: { $in: ['Registered', 'Completed'] }
    });

    if (event.registrationLimit && currentRegistrations >= event.registrationLimit) {
      return res.status(400).json({ message: "Registration limit reached" });
    }

    // Check eligibility
    if (event.eligibility !== 'Open to all') {
      const participantUser = await User.findById(req.user.sub).populate('participantProfile');
      const participantProfile = participantUser?.participantProfile;

      const eligible =
        (event.eligibility === 'IIIT students only' && participantProfile?.participantType === 'IIIT') ||
        (event.eligibility === 'Non-IIIT students only' && participantProfile?.participantType === 'Non-IIIT');

      if (!eligible) {
        return res.status(403).json({ message: "You are not eligible to register for this event." });
      }
    }

    // For merchandise, validate stock and variant
    if (event.eventType === 'Merchandise') {
      if (!event.merchandiseDetails) {
        return res.status(400).json({ message: "Merchandise details are not configured for this event." });
      }

      const selectedVariant = merchandiseVariant || merchandiseDetails?.variant;
      const requestedQty = Number(quantity ?? merchandiseDetails?.quantity ?? 1);

      if (Number.isNaN(requestedQty) || requestedQty < 1) {
        return res.status(400).json({ message: "Quantity must be at least 1." });
      }

      // Check purchase limit per user
      const purchaseLimit = event.merchandiseDetails.purchaseLimitPerParticipant
        || event.merchandiseDetails.purchaseLimitPerUser;
      if (purchaseLimit && requestedQty > purchaseLimit) {
        return res.status(400).json({ message: `Maximum ${purchaseLimit} items per user` });
      }

      const variants = Array.isArray(event.merchandiseDetails.variants)
        ? event.merchandiseDetails.variants
        : [];

      if (variants.length > 0) {
        if (!selectedVariant) {
          return res.status(400).json({ message: "Please select a merchandise variant." });
        }

        const { index: variantIndex, variant: selected } = findMerchandiseVariantMatch(variants, selectedVariant);
        if (variantIndex === -1 || !selected) {
          return res.status(400).json({ message: "Selected merchandise variant is invalid." });
        }

        if ((selected.stockQuantity ?? 0) < requestedQty) {
          return res.status(400).json({ message: "Insufficient stock available." });
        }
      } else {
        if (event.merchandiseDetails.stockQuantity < requestedQty) {
          return res.status(400).json({ message: "Insufficient stock available" });
        }
      }
    }

    let normalizedFormResponses = {};
    if (event.eventType === 'Normal') {
      try {
        normalizedFormResponses = validateAndNormalizeFormResponses(event, formResponses);
      } catch (validationError) {
        return res.status(400).json({ message: validationError.message || 'Invalid form responses.' });
      }
    }

    const selectedVariant = merchandiseVariant || merchandiseDetails?.variant || {};
    const requestedQty = Number(quantity ?? merchandiseDetails?.quantity ?? 1);
    const isPaidEvent = Number(event.registrationFee || 0) > 0;
    const shouldGenerateTicketNow = !isPaidEvent;
    const shouldDecrementFreeMerchStock = event.eventType === 'Merchandise' && !isPaidEvent;

    let decrementedStock = false;
    const rollbackStock = async () => {
      if (decrementedStock) {
        decrementedStock = false;
        await adjustMerchandiseStock(Event, event, selectedVariant, requestedQty);
      }
    };

    if (shouldDecrementFreeMerchStock) {
      const stockResult = await adjustMerchandiseStock(Event, event, selectedVariant, -requestedQty);
      if (!stockResult.ok) {
        return res.status(400).json({ message: stockResult.message });
      }
      decrementedStock = true;
    }

    // Generate ticket ID with retry on duplicate key collision
    let registration;
    let attempts = 0;

    try {
      while (attempts < 3) {
        try {
          let ticketId;
          let qrCode;
          if (shouldGenerateTicketNow) {
            ticketId = `TKT-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
            const qrPayload = JSON.stringify({ ticketId, eventId, participantId: req.user.sub });
            qrCode = await QRCode.toDataURL(qrPayload);
          }

          const regFields = {
            participant: req.user.sub,
            event: eventId,
            ticketId,
            qrCode,
            formResponses: normalizedFormResponses,
            merchandiseVariant: selectedVariant,
            quantity: requestedQty,
            paymentStatus: isPaidEvent ? 'Pending' : 'Completed',
            paymentAmount: event.registrationFee * requestedQty,
            paymentApprovalStatus: isPaidEvent ? 'Pending' : 'Approved',
            paymentProofUrl: null,
            paymentProofUploadedAt: null,
            paymentApprovalRemark: '',
            paymentApprovedAt: null,
            status: 'Registered',
            registrationDate: new Date(),
            attended: false,
            attendanceTimestamp: null,
            attendanceAuditLog: []
          };

          if (existingRegistration) {
            Object.assign(existingRegistration, regFields);
            registration = await existingRegistration.save();
          } else {
            registration = await Registration.create(regFields);
          }
          break; // Success
        } catch (err) {
          if (err.code === 11000 && err.keyPattern?.ticketId) {
            attempts++;
            if (attempts >= 3) {
              await rollbackStock();
              return res.status(500).json({ message: "Unable to generate unique ticket." });
            }
          } else if (err.code === 11000) {
            await rollbackStock();
            return res.status(400).json({ message: "You are already registered for this event" });
          } else {
            throw err;
          }
        }
      }

      // Guard against concurrent registrations exceeding registrationLimit
      if (event.registrationLimit && registration) {
        const activeRank = await Registration.countDocuments({
          event: eventId,
          status: { $in: ['Registered', 'Completed'] },
          _id: { $lte: registration._id }
        });
        if (activeRank > event.registrationLimit) {
          await Registration.findByIdAndDelete(registration._id);
          await rollbackStock();
          return res.status(400).json({ message: "Registration limit reached" });
        }
      }
    } catch (creationErr) {
      await rollbackStock();
      throw creationErr;
    }

    // Send confirmation email immediately only when QR is generated now
    if (registration.qrCode && registration.ticketId) {
      try {
        const { generateICSContent, googleCalendarUrl, outlookCalendarUrl } = require('../utils/helpers');
        const participantUser = await User.findById(req.user.sub);
        const organizerUser = await User.findById(event.organizer).populate('organizerProfile');
        const organizerName = organizerUser?.organizerProfile?.organizationName || 'Organizer';

        const startDate = formatUtcPlus530(event.startDate);
        const endDate = formatUtcPlus530(event.endDate);

        // Convert DataURL QR to a Buffer attachment + use CID reference
        // Fallback: embed DataURL directly with robust alt text for email clients that block images
        const qrDataUrl = registration.qrCode;
        let qrCid = null;
        let attachments = [];

        // Extract base64 data from DataURL for CID attachment
        const b64Match = qrDataUrl.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/);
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

        const qrImgTag = `<div style="margin:16px 0;text-align:center;">
            <p style="font-weight:600;margin-bottom:8px;">Your Entry QR Code</p>
            <img src="${qrSrc}" alt="QR Code for Ticket ${registration.ticketId}. If this image is not visible, please use the ticket ID at the venue." width="180" height="180" style="display:block;margin:0 auto;border:1px solid #ddd;border-radius:8px;"/>
            <p style="font-size:12px;color:#666;margin-top:4px;">Present this at the venue for entry</p>
          </div>`;

        // Generate .ics attachment
        const icsContent = generateICSContent(event, registration);
        attachments.push({
          filename: `${(event.title || 'event').replace(/\s+/g, '_')}.ics`,
          content: Buffer.from(icsContent, 'utf-8'),
          contentType: 'text/calendar; charset=UTF-8; method=PUBLISH',
        });

        // Calendar links
        const googleUrl = googleCalendarUrl(event);
        const outlookUrl = outlookCalendarUrl(event);

        const calendarLinksHtml = `
          <div style="margin:16px 0;text-align:center;">
            <p style="font-weight:600;margin-bottom:8px;">Add to Calendar</p>
            <a href="${googleUrl}" target="_blank" rel="noopener" style="display:inline-block;padding:8px 16px;margin:0 4px;background:#4285f4;color:#fff;text-decoration:none;border-radius:4px;font-size:13px;">📅 Google Calendar</a>
            <a href="${outlookUrl}" target="_blank" rel="noopener" style="display:inline-block;padding:8px 16px;margin:0 4px;background:#0078d4;color:#fff;text-decoration:none;border-radius:4px;font-size:13px;">📅 Outlook</a>
            <p style="font-size:12px;color:#666;margin-top:8px;">Or use the attached .ics file</p>
          </div>`;

        await transporter.sendMail({
          to: participantUser.email,
          subject: `Registration Confirmed: ${event.title}`,
          attachments,
          html: `
          <div style="font-family:Arial,sans-serif;max-width:520px;margin:auto;border:1px solid #e0e0e0;border-radius:10px;overflow:hidden;">
            <div style="background:#4f46e5;padding:20px 24px;">
              <h1 style="color:#fff;margin:0;font-size:20px;">Registration Confirmed ✓</h1>
            </div>
            <div style="padding:24px;">
              <p style="margin-top:0;">Hello,</p>
              <p>Your registration for <strong>${event.title}</strong> has been confirmed.</p>
              <table style="width:100%;border-collapse:collapse;margin:16px 0;">
                <tr><td style="padding:6px 0;color:#555;width:40%;">Ticket ID</td><td style="padding:6px 0;font-weight:600;">${registration.ticketId}</td></tr>
                <tr><td style="padding:6px 0;color:#555;">Start Date (UTC+5:30)</td><td style="padding:6px 0;">${startDate}</td></tr>
                <tr><td style="padding:6px 0;color:#555;">End Date (UTC+5:30)</td><td style="padding:6px 0;">${endDate}</td></tr>
                <tr><td style="padding:6px 0;color:#555;">Organizer</td><td style="padding:6px 0;">${organizerName}</td></tr>
              </table>
              ${qrImgTag}
              ${calendarLinksHtml}
              <p style="color:#555;font-size:13px;margin-bottom:0;">Thank you for registering. We look forward to seeing you!</p>
            </div>
          </div>`
        });
      } catch (emailError) {
        console.error('Failed to send registration confirmation email:', emailError.message);
      }
    }

    return res.status(201).json({
      message: "Registration successful",
      registration: {
        id: registration._id,
        ticketId: registration.ticketId,
        eventName: event.title,
        status: registration.status,
        qrCode: registration.qrCode,
        paymentApprovalStatus: registration.paymentApprovalStatus,
        paymentProofUrl: registration.paymentProofUrl,
        paymentStatus: registration.paymentStatus
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Registration failed" });
  }
};

// Upload payment proof for merchandise registrations
const uploadMerchandisePaymentProof = async (req, res) => {
  try {
    const { registrationId } = req.params;

    if (!req.file) {
      return res.status(400).json({ message: 'Payment proof image is required.' });
    }

    const registration = await Registration.findById(registrationId).populate('event');
    if (!registration) {
      return res.status(404).json({ message: 'Registration not found.' });
    }

    if (registration.participant.toString() !== req.user.sub) {
      return res.status(403).json({ message: 'You are not authorized to upload proof for this registration.' });
    }

    if (!registration.event || Number(registration.event.registrationFee || 0) <= 0) {
      return res.status(400).json({ message: 'Payment proof is only applicable to paid orders.' });
    }

    if (registration.paymentApprovalStatus === 'Approved') {
      return res.status(400).json({ message: 'Payment already approved for this order.' });
    }

    if (registration.status === 'Rejected' && registration.event.registrationLimit) {
      const currentRegistrations = await Registration.countDocuments({
        event: registration.event._id,
        status: { $in: ['Registered', 'Completed'] }
      });
      if (currentRegistrations >= registration.event.registrationLimit) {
        return res.status(400).json({ message: 'Registration limit reached; cannot resubmit payment proof.' });
      }
    }

    registration.paymentProofUrl = getUploadedFileUrl(req, req.file.path);
    registration.paymentProofUploadedAt = new Date();
    registration.paymentApprovalStatus = 'Pending';
    registration.paymentApprovalRemark = '';
    registration.paymentStatus = 'Pending';
    if (registration.status === 'Rejected') {
      registration.status = 'Registered';
    }
    await registration.save();

    return res.status(200).json({
      message: 'Payment proof uploaded. Awaiting organizer approval.',
      registration: {
        id: registration._id,
        status: registration.status,
        paymentProofUrl: registration.paymentProofUrl,
        paymentApprovalStatus: registration.paymentApprovalStatus,
        paymentStatus: registration.paymentStatus
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || 'Failed to upload payment proof.' });
  }
};

// Get registration by ticket ID
const getRegistrationByTicket = async (req, res) => {
  try {
    const { ticketId } = req.params;

    const registration = await Registration.findOne({ ticketId })
      .populate('event')
      .populate({
        path: 'participant',
        select: 'email',
        populate: {
          path: 'participantProfile',
          select: 'firstName lastName contactNumber'
        }
      });

    if (!registration) {
      return res.status(404).json({ message: "Ticket not found" });
    }

    // Check if the requesting user is the participant or the event organizer
    if (req.user.sub !== registration.participant._id.toString() && 
        req.user.sub !== registration.event.organizer.toString()) {
      return res.status(403).json({ message: "You are not authorized to view this ticket" });
    }

    return res.status(200).json({ registration });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch ticket" });
  }
};

// Get all organizers/clubs
const getAllOrganizers = async (req, res) => {
  try {
    const organizers = await User.find({ role: 'organizer' })
      .populate('organizerProfile')
      .select('email organizerProfile');

    const approved = organizers.filter(org => org.organizerProfile && org.organizerProfile.isApproved);

    // Count followers for each organizer in parallel
    const followerCounts = await Promise.all(
      approved.map(org =>
        ParticipantProfile.countDocuments({ followedClubs: org._id })
      )
    );

    const organizerList = approved.map((org, i) => ({
      id: org._id,
      name: org.organizerProfile.organizationName,
      email: org.email,
      category: org.organizerProfile.category,
      description: org.organizerProfile.description,
      contactEmail: org.organizerProfile.contactEmail,
      followerCount: followerCounts[i],
    }));

    return res.status(200).json({ organizers: organizerList });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch organizers" });
  }
};

// Get organizer details
const getOrganizerDetails = async (req, res) => {
  try {
    const { syncEventStatuses } = require('./eventController');
    await syncEventStatuses();

    const { id } = req.params;

    const organizer = await User.findById(id).populate('organizerProfile');
    
    if (!organizer || organizer.role !== 'organizer' || !organizer.organizerProfile || organizer.organizerProfile.isApproved === false) {
      return res.status(404).json({ message: "Organizer not found" });
    }

    // Get upcoming (including ongoing) and past events
    const now = new Date();
    const upcomingEvents = await Event.find({
      organizer: id,
      status: { $in: ['Published', 'Ongoing'] },
      endDate: { $gte: now }
    }).select('title eventType startDate endDate registrationDeadline status');

    const pastEvents = await Event.find({
      organizer: id,
      status: 'Completed'
    }).select('title eventType startDate endDate');

    return res.status(200).json({
      organizer: {
        id: organizer._id,
        name: organizer.organizerProfile.organizationName,
        category: organizer.organizerProfile.category,
        description: organizer.organizerProfile.description,
        contactEmail: organizer.organizerProfile.contactEmail
      },
      upcomingEvents,
      pastEvents
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch organizer details" });
  }
};

// Follow/Unfollow an organizer
const toggleFollowOrganizer = async (req, res) => {
  try {
    const { organizerId } = req.body;

    if (!organizerId) {
      return res.status(400).json({ message: "Organizer ID is required" });
    }

    if (!mongoose.Types.ObjectId.isValid(organizerId)) {
      return res.status(400).json({ message: "Invalid Organizer ID" });
    }

    const targetOrganizer = await User.findById(organizerId).populate('organizerProfile');
    if (!targetOrganizer || targetOrganizer.role !== 'organizer' || !targetOrganizer.organizerProfile || targetOrganizer.organizerProfile.isApproved === false) {
      return res.status(404).json({ message: "Organizer not found" });
    }

    const user = await User.findById(req.user.sub);
    const profile = user && user.participantProfile
      ? await ParticipantProfile.findById(user.participantProfile)
      : null;

    if (!profile) {
      return res.status(404).json({ message: "Profile not found" });
    }

    const isFollowing = profile.followedClubs.some(
      id => id.toString() === String(organizerId)
    );
    const orgObjectId = new mongoose.Types.ObjectId(organizerId);

    if (isFollowing) {
      await ParticipantProfile.updateOne(
        { _id: profile._id },
        { $pull: { followedClubs: orgObjectId } }
      );
      return res.status(200).json({ message: "Unfollowed successfully", following: false });
    }

    await ParticipantProfile.updateOne(
      { _id: profile._id },
      { $addToSet: { followedClubs: orgObjectId } }
    );
    return res.status(200).json({ message: "Followed successfully", following: true });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to update follow status" });
  }
};

// Change password
const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;

    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Current password and new password are required" });
    }

    const user = await User.findById(req.user.sub);
    
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    // Verify current password
    const matches = await bcrypt.compare(currentPassword, user.password);
    if (!matches) {
      return res.status(401).json({ message: "Current password is incorrect" });
    }

    // Hash and save new password
    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();

    return res.status(200).json({ message: "Password changed successfully" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to change password" });
  }
};

// Complete onboarding
const completeOnboarding = async (req, res) => {
  try {
    const { interests, followedClubs } = req.body;

    if (!Array.isArray(interests)) {
      return res.status(400).json({ message: "interests must be an array" });
    }
    if (!Array.isArray(followedClubs)) {
      return res.status(400).json({ message: "followedClubs must be an array" });
    }

    const user = await User.findById(req.user.sub);
    if (!user || !user.participantProfile) {
      return res.status(404).json({ message: "Participant profile not found" });
    }

    const profile = await ParticipantProfile.findById(user.participantProfile);
    if (!profile) {
      return res.status(404).json({ message: "Participant profile not found" });
    }

    profile.interests = interests;
    profile.followedClubs = followedClubs.map((id) => new mongoose.Types.ObjectId(id));
    profile.onboardingComplete = true;

    await profile.save();

    return res.status(200).json({ message: "Onboarding completed" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to complete onboarding" });
  }
};

// Get approved organizers list (public)
const getOrganizersList = async (req, res) => {
  try {
    // Must return User._id (not OrganizerProfile._id) since followedClubs stores User IDs
    const users = await User.find({ role: 'organizer' })
      .populate({ path: 'organizerProfile', select: 'organizationName category isApproved' })
      .select('_id organizerProfile');

    const list = users
      .filter(u => u.organizerProfile && u.organizerProfile.isApproved)
      .map(u => ({
        id: u._id,                                  // User._id — matches followedClubs
        organizationName: u.organizerProfile.organizationName,
        category: u.organizerProfile.category,
      }));

    return res.status(200).json(list);
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || 'Failed to fetch organizers' });
  }
};

module.exports = {
  getProfile,
  updateProfile,
  completeOnboarding,
  getDashboard,
  registerForEvent,
  getRegistrationByTicket,
  getAllOrganizers,
  getOrganizerDetails,
  getOrganizersList,
  toggleFollowOrganizer,
  changePassword,
  uploadMerchandisePaymentProof
};
