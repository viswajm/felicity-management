mongoose = require('mongoose');

const participantProfileSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  participantType: { type: String, enum: ['IIIT', 'Non-IIIT'], required: true },
  collegeName: { type: String, required: true },
  interests: [{ type: String }], // Areas of Interest (Section 5)
  followedClubs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // Array of Organizer IDs
  onboardingComplete: { type: Boolean, default: false }
});

module.exports = mongoose.model('ParticipantProfile', participantProfileSchema);