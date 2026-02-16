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
 * Generate QR code data URL for a ticket
 * This is a placeholder - will require 'qrcode' package
 * @param {Object} ticketData - Ticket information
 * @returns {Promise<string>} QR code as data URL
 */
const generateQRCode = async (ticketData) => {
  try {
    // TODO: Install and import qrcode package
    // const QRCode = require('qrcode');
    // const qrData = JSON.stringify(ticketData);
    // return await QRCode.toDataURL(qrData);
    
    // Placeholder return
    return `QR_CODE_PLACEHOLDER_${ticketData.ticketId}`;
  } catch (error) {
    console.error('Error generating QR code:', error);
    throw error;
  }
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
  const email = `${emailPrefix}@felicity.org`;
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

module.exports = {
  generateTicketId,
  generateQRCode,
  sendEmail,
  generateTicketEmail,
  validateRegistrationEligibility,
  formatDate,
  generateOrganizerCredentials,
  sanitizeFilename,
  calculateEventStats
};
