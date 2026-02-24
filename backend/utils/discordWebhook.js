const https = require('https');
const http = require('http');
const { googleCalendarUrl, outlookCalendarUrl } = require('./helpers');

const FRONTEND_URL = process.env.FRONTEND_URL || 'http://localhost:5173';

const sendDiscordWebhook = async (webhookUrl, event) => {
  if (!webhookUrl) return;

  const startDate = event.startDate
    ? new Date(event.startDate).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata', dateStyle: 'medium', timeStyle: 'short' })
    : 'TBA';

  const description = event.description
    ? (event.description.length > 300 ? event.description.slice(0, 297) + '...' : event.description)
    : 'No description provided.';

  const eventUrl = `${FRONTEND_URL}/participant/events/${event._id}`;

  const embed = {
    title: `📢 ${event.title}`,
    url: eventUrl,
    color: event.eventType === 'Merchandise' ? 0xf59e0b : 0x4f46e5,
    description,
    fields: [
      { name: 'Type', value: event.eventType || '—', inline: true },
      { name: 'Category', value: event.tags?.length ? event.tags.join(', ') : '—', inline: true },
      { name: 'Eligibility', value: event.eligibility || 'Open to all', inline: true },
      { name: 'Start Date (IST)', value: startDate, inline: true },
      { name: 'Registration Fee', value: event.registrationFee ? `₹${event.registrationFee}` : 'Free', inline: true },
      { name: 'Registration Limit', value: event.registrationLimit ? String(event.registrationLimit) : '—', inline: true },
      { name: '📅 Add to Calendar', value: `[Google Calendar](${googleCalendarUrl(event)}) | [Outlook](${outlookCalendarUrl(event)})`, inline: false },
    ],
    footer: { text: 'Felicity Event Management System' },
    timestamp: new Date().toISOString(),
  };

  const body = JSON.stringify({
    content: '🎉 **New Event Published!**',
    embeds: [embed],
  });

  try {
    await new Promise((resolve, reject) => {
      const url = new URL(webhookUrl);
      const transport = url.protocol === 'https:' ? https : http;
      const req = transport.request(
        {
          hostname: url.hostname,
          port: url.port || (url.protocol === 'https:' ? 443 : 80),
          path: url.pathname + url.search,
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(body),
          },
        },
        (res) => {
          res.resume(); // drain response
          resolve();
        }
      );
      req.on('error', reject);
      req.write(body);
      req.end();
    });
  } catch (err) {
    console.error('Discord webhook failed:', err.message);
  }
};

module.exports = { sendDiscordWebhook };
