const mongoose = require('mongoose');

// Organizer Profile (Subclass of User)
// Represents Clubs / Councils / Fest Teams
// Each organizer must have these details as per requirements
const organizerProfileSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  // Required organizer details
  organizationName: {
    type: String,
    required: true,
    alias: 'organizerName'  // Also called "Organizer Name" in requirements
  },
  description: {
    type: String,
    required: true
  },
  category: {
    type: String,
    required: true
  }, // e.g., Cultural, Tech, Sports, Fest, etc.
  contactEmail: {
    type: String,
    required: true
  },
  // Additional features
  discordWebhook: { type: String }, // For notifications
  isApproved: { type: Boolean, default: true }
}, { timestamps: true });

module.exports = mongoose.model('OrganizerProfile', organizerProfileSchema);