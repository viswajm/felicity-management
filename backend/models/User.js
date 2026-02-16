const mongoose = require("mongoose");

// User schema handles authentication only (email, password hash, role)
// Actual user details are stored in subclasses (Participant/Organizer profiles)
const userSchema = new mongoose.Schema({
  email: {
    type: String, 
    required: true, 
    unique: true, 
    lowercase: true
  },
  password: {
    type: String, 
    required: true
  }, // Hashed with bcrypt
  role: {
    type: String,
    enum: ['participant', 'organizer', 'admin'],
    required: true,
    immutable: true  // Role switching is strictly prohibited
  },
  // Subclass references - exactly one will be populated based on role
  participantProfile: {
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'ParticipantProfile'
  },
  organizerProfile: {
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'OrganizerProfile'
  }
},
  {
    timestamps: true
  });

// Ensure role switching is prevented
userSchema.pre('save', function(next) {
  if (this.isModified('role') && !this.isNew) {
    return next(new Error('Role switching is strictly prohibited'));
  }
  next();
});

module.exports = mongoose.model("User", userSchema);
