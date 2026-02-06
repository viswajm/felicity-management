mongoose = require('mongoose');

const organizerProfileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  description: { type: String },
  category: { type: String, required: true }, // Cultural, Tech, Sports, etc.
  contactEmail: { type: String, required: true },
  discordWebhook: { type: String }, // For Section 10.5
  isApproved: { type: Boolean, default: true }
});

module.exports = mongoose.model('OrganizerProfile', organizerProfileSchema);