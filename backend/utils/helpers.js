// Utility functions for the Felicity Event Management System

/**
 * Generate a unique ticket ID
 * Format: TKT-{timestamp}-{random}
 */
const generateTicketId = () => {
  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `TKT-${timestamp}-${random}`;
};

/**
 * Send email notification
 * This is a placeholder - will require 'nodemailer' package and email configuration
 * @param {string} to - Recipient email
 * @param {string} subject - Email subject
 * @param {string} html - HTML content
 * @returns {Promise}
 */
const sendEmail = async (to, subject, html) => {
  try {
    // TODO: Install nodemailer and configure email service
    // const nodemailer = require('nodemailer');
    // const transporter = nodemailer.createTransport({...});
    // await transporter.sendMail({ from, to, subject, html });

    console.log(`[EMAIL] To: ${to}, Subject: ${subject}`);
    return Promise.resolve();
  } catch (error) {
    console.error('Error sending email:', error);
    throw error;
  }
};

/**
 * Generate ticket email HTML
 * @param {Object} ticket - Ticket data
 * @param {Object} event - Event data
 * @param {Object} participant - Participant data object with firstName, lastName, email
 *                                Note: Pass profile data, not the User model directly
 *                                Expected: { firstName, lastName, email }
 * @returns {string} HTML content
 */
const generateTicketEmail = (ticket, event, participant) => {
  return `
    <!DOCTYPE html>
    <html>
    <head>
      <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: #4CAF50; color: white; padding: 20px; text-align: center; }
        .content { padding: 20px; background: #f9f9f9; }
        .ticket { background: white; border: 2px solid #4CAF50; padding: 20px; margin: 20px 0; }
        .ticket-id { font-size: 24px; font-weight: bold; color: #4CAF50; text-align: center; margin: 10px 0; }
        .qr-code { text-align: center; margin: 20px 0; }
        .details { margin: 10px 0; }
        .footer { text-align: center; padding: 20px; color: #666; font-size: 12px; }
      </style>
    </head>
    <body>
      <div class="container">
        <div class="header">
          <h1>🎉 Registration Confirmed!</h1>
        </div>
        <div class="content">
          <p>Dear ${participant.firstName} ${participant.lastName},</p>
          <p>Your registration for <strong>${event.title}</strong> has been confirmed!</p>
          
          <div class="ticket">
            <div class="ticket-id">${ticket.ticketId}</div>
            <div class="qr-code">
              <img src="${ticket.qrCode}" alt="QR Code" width="200" height="200" />
            </div>
            <div class="details">
              <p><strong>Event:</strong> ${event.title}</p>
              <p><strong>Type:</strong> ${event.eventType}</p>
              <p><strong>Date:</strong> ${event.startDate ? new Date(event.startDate).toLocaleDateString() : 'TBA'}</p>
              ${event.registrationFee > 0 ? `<p><strong>Fee:</strong> ₹${event.registrationFee}</p>` : ''}
            </div>
          </div>
          
          <p>Please bring this ticket (digital or printed) to the event venue.</p>
          <p>We look forward to seeing you there!</p>
        </div>
        <div class="footer">
          <p>Felicity Event Management System</p>
          <p>This is an automated email. Please do not reply.</p>
        </div>
      </div>
    </body>
    </html>
  `;
};

/**
 * Validate event registration eligibility
 * @param {Object} event - Event object
 * @param {Object} participant - Participant object
 * @returns {Object} { valid: boolean, message: string }
 */
const validateRegistrationEligibility = (event, participant) => {
  // Check if event is published/ongoing
  if (event.status !== 'Published' && event.status !== 'Ongoing') {
    return { valid: false, message: 'Event is not open for registration' };
  }

  // Check registration deadline
  if (new Date() > new Date(event.registrationDeadline)) {
    return { valid: false, message: 'Registration deadline has passed' };
  }

  // Check eligibility criteria
  if (event.eligibility) {
    const eligibility = event.eligibility.toLowerCase();

    if (eligibility.includes('iiit') && participant.participantType !== 'IIIT') {
      return { valid: false, message: 'This event is only for IIIT students' };
    }
  }

  return { valid: true, message: 'Eligible' };
};

/**
 * Format date for display
 * @param {Date} date - Date object
 * @returns {string} Formatted date string
 */
const formatDate = (date) => {
  if (!date) return 'N/A';
  const d = new Date(date);
  return d.toLocaleDateString('en-IN', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
};

/**
 * Generate auto-login credentials for organizers
 * @param {string} organizationName - Organization name
 * @returns {Object} { email, password }
 */
const generateOrganizerCredentials = (organizationName) => {
  const emailPrefix = organizationName.toLowerCase().replace(/[^a-z0-9]/g, '');
  const email = `${emailPrefix}@iiit.ac.in`;
  const password = Math.random().toString(36).substring(2, 12) + Math.random().toString(36).substring(2, 12);
  return { email, password };
};

/**
 * Sanitize filename for uploads
 * @param {string} filename - Original filename
 * @returns {string} Sanitized filename
 */
const sanitizeFilename = (filename) => {
  return filename.replace(/[^a-zA-Z0-9.-]/g, '_');
};

/**
 * Calculate event statistics
 * @param {Array} registrations - Array of registration objects
 * @returns {Object} Statistics object
 */
const calculateEventStats = (registrations) => {
  const total = registrations.length;
  const attended = registrations.filter(r => r.attended).length;
  const pending = registrations.filter(r => r.paymentStatus === 'Pending').length;
  const revenue = registrations.reduce((sum, r) => sum + (r.paymentAmount || 0), 0);

  return {
    totalRegistrations: total,
    attendedCount: attended,
    attendanceRate: total > 0 ? ((attended / total) * 100).toFixed(2) : 0,
    pendingPayments: pending,
    totalRevenue: revenue
  };
};

/**
 * Format a date for ICS (YYYYMMDDTHHMMSSZ)
 */
const formatICSDate = (dateValue) => {
  const d = new Date(dateValue);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
};

/**
 * Generate ICS calendar content for an event
 * @param {Object} event - Event object
 * @param {Object} [registration] - Registration object (optional)
 * @returns {string} ICS file content
 */
const generateICSContent = (event, registration = null) => {
  const uid = `${event._id || Date.now()}@felicity`;
  const now = formatICSDate(new Date());
  const start = formatICSDate(event.startDate);
  const end = formatICSDate(event.endDate);

  const descParts = [
    event.description || '',
    registration ? `Ticket ID: ${registration.ticketId || registration._id}` : '',
    event.eligibility ? `Eligibility: ${event.eligibility}` : '',
    event.registrationFee ? `Fee: INR ${event.registrationFee}` : '',
  ].filter(Boolean).join('\\n');

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Felicity Event Management//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${now}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${(event.title || '').replace(/[;,\\]/g, '')}`,
    `DESCRIPTION:${descParts}`,
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return lines.join('\r\n');
};

/**
 * Generate Google Calendar URL for an event
 */
const googleCalendarUrl = (event) => {
  const fmt = (d) => new Date(d).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: event.title || '',
    dates: `${fmt(event.startDate)}/${fmt(event.endDate)}`,
    details: [
      event.description || '',
      event.eligibility ? `Eligibility: ${event.eligibility}` : '',
      event.registrationFee ? `Fee: INR ${event.registrationFee}` : '',
    ].filter(Boolean).join('\n\n'),
    sf: 'true',
    output: 'xml',
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
};

/**
 * Generate Outlook Calendar URL for an event
 */
const outlookCalendarUrl = (event) => {
  const fmt = (d) => new Date(d).toISOString().replace(/\.\d{3}/, '');
  const params = new URLSearchParams({
    path: '/calendar/action/compose',
    rru: 'addevent',
    startdt: fmt(event.startDate),
    enddt: fmt(event.endDate),
    subject: event.title || '',
    body: [
      event.description || '',
      event.eligibility ? `Eligibility: ${event.eligibility}` : '',
      event.registrationFee ? `Fee: INR ${event.registrationFee}` : '',
    ].filter(Boolean).join('\n\n'),
  });
  return `https://outlook.live.com/calendar/0/deeplink/compose?${params.toString()}`;
};

const findMerchandiseVariantMatch = (variants = [], selectedVariant) => {
  if (!Array.isArray(variants) || variants.length === 0 || !selectedVariant) {
    return { index: -1, variant: null };
  }

  const selectedSize = typeof selectedVariant === 'object' ? selectedVariant.size : null;
  const selectedColor = typeof selectedVariant === 'object' ? selectedVariant.color : null;
  const selectedName = typeof selectedVariant === 'string' ? selectedVariant : selectedVariant?.name;

  const index = variants.findIndex((variant) => {
    if (selectedSize && selectedColor) {
      return variant.size === selectedSize && variant.color === selectedColor;
    }
    const variantName = [variant.size, variant.color].filter(Boolean).join(' - ');
    return variantName === selectedName;
  });

  return { index, variant: index === -1 ? null : variants[index] };
};

const adjustMerchandiseStock = async (EventModel, event, selectedVariant, delta) => {
  const variants = Array.isArray(event.merchandiseDetails?.variants)
    ? event.merchandiseDetails.variants
    : [];

  if (variants.length > 0) {
    const { index, variant } = findMerchandiseVariantMatch(variants, selectedVariant);
    if (index === -1 || !variant) {
      return { ok: false, message: 'Selected merchandise variant is invalid.' };
    }

    if (variant.size && variant.color) {
      const elemMatch = { size: variant.size, color: variant.color };
      if (delta < 0) elemMatch.stockQuantity = { $gte: Math.abs(delta) };
      const updated = await EventModel.findOneAndUpdate(
        { _id: event._id, 'merchandiseDetails.variants': { $elemMatch: elemMatch } },
        {
          $inc: {
            'merchandiseDetails.variants.$.stockQuantity': delta,
            'merchandiseDetails.stockQuantity': delta,
          },
        },
        { new: true }
      );
      if (!updated) {
        return { ok: false, message: 'Insufficient stock available.' };
      }
      return { ok: true, event: updated };
    }

    const stockPath = `merchandiseDetails.variants.${index}.stockQuantity`;
    const filter = { _id: event._id };
    if (delta < 0) filter[stockPath] = { $gte: Math.abs(delta) };
    const updated = await EventModel.findOneAndUpdate(
      filter,
      {
        $inc: {
          [stockPath]: delta,
          'merchandiseDetails.stockQuantity': delta,
        },
      },
      { new: true }
    );
    if (!updated) {
      return { ok: false, message: 'Insufficient stock available.' };
    }
    return { ok: true, event: updated };
  }

  const filter = { _id: event._id };
  if (delta < 0) filter['merchandiseDetails.stockQuantity'] = { $gte: Math.abs(delta) };
  const updated = await EventModel.findOneAndUpdate(
    filter,
    { $inc: { 'merchandiseDetails.stockQuantity': delta } },
    { new: true }
  );
  if (!updated) {
    return { ok: false, message: 'Insufficient stock available.' };
  }
  return { ok: true, event: updated };
};

const escapeCsvCell = (value) => {
  let str = value === undefined || value === null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
};

module.exports = {
  generateTicketId,
  sendEmail,
  generateTicketEmail,
  validateRegistrationEligibility,
  formatDate,
  generateOrganizerCredentials,
  sanitizeFilename,
  calculateEventStats,
  generateICSContent,
  googleCalendarUrl,
  outlookCalendarUrl,
  findMerchandiseVariantMatch,
  adjustMerchandiseStock,
  escapeCsvCell
};
