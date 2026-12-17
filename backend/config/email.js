// Email configuration using nodemailer

const nodemailer = require('nodemailer');

const hasEmailEnv = Boolean(
  process.env.EMAIL_HOST &&
  process.env.EMAIL_USER &&
  process.env.EMAIL_PASSWORD
);

let transporter;

if (hasEmailEnv) {
  transporter = nodemailer.createTransport(
    {
      host: process.env.EMAIL_HOST || 'smtp.gmail.com',
      port: process.env.EMAIL_PORT || 587,
      secure: false, // true for 465, false for other ports
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
      }
    },
    {
      from: process.env.EMAIL_FROM || process.env.EMAIL_USER
    }
  );

  transporter.verify(function (error, success) {
    if (error) {
      console.error('Email transporter error:', error);
    } else {
      console.log('Email server is ready to send messages');
    }
  });
} else {
  transporter = {
    configured: false,
    verify(callback) {
      if (typeof callback === 'function') {
        callback(null, false);
      }
    },
    async sendMail(options) {
      const to = options && options.to ? options.to : 'unknown';
      const subject = options && options.subject ? options.subject : 'unknown';
      console.log(`[EMAIL PLACEHOLDER] To: ${to}, Subject: ${subject}`);
      console.log('Configure nodemailer to enable email functionality');
      return Promise.resolve();
    }
  };
}

module.exports = transporter;
