const mongoose = require('mongoose');

// Participant Profile (Subclass of User)
// Each participant must have these details as per requirements
const participantProfileSchema = new mongoose.Schema({
  user: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  // Required participant details
  firstName: { 
    type: String, 
    required: true 
  },
  lastName: { 
    type: String, 
    required: true 
  },
  participantType: { 
    type: String, 
    enum: ['IIIT', 'Non-IIIT'],  // IIIT Student or Non-IIIT Participant
    required: true 
  },
  collegeName: { 
    type: String, 
    required: true,
    alias: 'organizationName'  // Also called "College / Org Name" in requirements
  },
  contactNumber: { 
    type: String, 
    required: true 
  },
  // Additional features
  interests: [{ type: String }], // Areas of interest
  followedClubs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // Array of Organizer IDs
  onboardingComplete: { type: Boolean, default: false }
}, { timestamps: true });

module.exports = mongoose.model('ParticipantProfile', participantProfileSchema);