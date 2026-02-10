// Email configuration using nodemailer

const nodemailer = require('nodemailer');

// Create transporter
const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST || 'smtp.gmail.com',
  port: process.env.EMAIL_PORT || 587,
  secure: false, // true for 465, false for other ports
  auth: {
    user: process.env.EMAIL_USER,
    pass: process.env.EMAIL_PASSWORD
  }
});

// Verify transporter configuration
transporter.verify(function (error, success) {
  if (error) {
    console.error('Email transporter error:', error);
  } else {
    console.log('Email server is ready to send messages');
  }
});

module.exports = transporter;


// Placeholder configuration
const emailConfig = {
  configured: false,
  sendEmail: async (to, subject, html) => {
    console.log(`[EMAIL PLACEHOLDER] To: ${to}, Subject: ${subject}`);
    console.log('Configure nodemailer to enable email functionality');
    return Promise.resolve();
  }
};

module.exports = emailConfig;
