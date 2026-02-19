const https = require('https');
const http = require('http');

const sendDiscordWebhook = async (webhookUrl, event) => {
  if (!webhookUrl) return;

  const body = JSON.stringify({
    content: `📢 New Event Published!\n\n${event.title}\n\n${event.description}\n\nStarts: ${event.startDate}`,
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
