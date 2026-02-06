const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({
  email: { type: String, required: true, unique: true, lowercase: true },
  password: { type: String, required: true }, // Hashed with bcrypt
  role: { 
    type: String, 
    enum: ['participant', 'organizer', 'admin'], 
    required: true 
  },
  firstName: { type: String, required: true },
  lastName: { type: String, required: true },
  contactNumber: { type: String },
  // Linked Profiles
  participantProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'ParticipantProfile' },
  organizerProfile: { type: mongoose.Schema.Types.ObjectId, ref: 'OrganizerProfile' }
}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
