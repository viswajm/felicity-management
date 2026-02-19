const axios = require('axios');

const sendDiscordWebhook = async (webhookUrl, event) => {
  if (!webhookUrl) return;

  try {
    await axios.post(webhookUrl, {
      content: `📢 New Event Published!\n\n${event.title}\n\n${event.description}\n\nStarts: ${event.startDate}`,
    });
  } catch (err) {
    console.error('Discord webhook failed:', err.message);
  }
};

module.exports = { sendDiscordWebhook };
