const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const User = require("../models/User");
const ParticipantProfile = require("../models/Participant");
const OrganizerProfile = require("../models/Organizer");

const signToken = (user) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT secret not configured");
  }

  const payload = {
    sub: user._id.toString(),
    id: user._id.toString(),
    role: user.role,
  };

  return jwt.sign(payload, secret, {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
};

const register = async (req, res) => {
  try {
    const { firstName, lastName, email, password, contactNumber, collegeName, role } = req.body || {};

    if (role === "admin") {
      return res.status(403).json({ message: "Admin registration is not allowed." });
    }

    if (!firstName || !lastName || !email || !password) {
      return res.status(400).json({ message: "First name, last name, email and password are required" });
    }

    if (!contactNumber || !String(contactNumber).trim()) {
      return res.status(400).json({ message: "Contact number is required." });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail });

    if (existing) {
      return res.status(409).json({ message: "Email already registered!" });
    }

    // Basic email format validation
    if (!normalizedEmail.match(/^[^\s@]+@[^\s@]+\.[^\s@]+$/)) {
      return res.status(400).json({ message: "Invalid email format" });
    }

    // Determine participant type based on email domain
    const isIIITEmail = normalizedEmail.endsWith("@iiit.ac.in") || normalizedEmail.endsWith("@students.iiit.ac.in") || normalizedEmail.endsWith("@research.iiit.ac.in");
    const participantType = isIIITEmail ? "IIIT" : "Non-IIIT";

    // Validate college name for non-IIIT participants
    const normalizedCollege = collegeName ? String(collegeName).trim() : "";
    if (!isIIITEmail && !normalizedCollege) {
      return res.status(400).json({ message: "College/Organization name is required for non-IIIT participants" });
    }
    if (!isIIITEmail && normalizedCollege.toLowerCase() === "iiit hyderabad") {
      return res.status(400).json({ message: "College/Organization name cannot be IIIT Hyderabad for non-IIIT participants" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const user = await User.create({
      email: normalizedEmail,
      password: hashedPassword,
      role: "participant",
    });

    // Create participant profile
    const participantProfile = await ParticipantProfile.create({
      user: user._id,
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      contactNumber: String(contactNumber).trim(),
      participantType,
      collegeName: isIIITEmail ? "IIIT Hyderabad" : collegeName.trim(),
      interests: [],
      followedClubs: [],
      onboardingComplete: false,
    });

    // Link profile to user
    user.participantProfile = participantProfile._id;
    await user.save();

    const token = signToken(user);

    return res.status(201).json({
      token,
      user: {
        id: user._id,
        firstName: participantProfile.firstName,
        lastName: participantProfile.lastName,
        email: user.email,
        role: user.role,
        participantType,
        onboardingComplete: false,
      },
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Registration failed" });
  }
};

const login = async (req, res) => {
  try {
    const { email, password } = req.body || {};

    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required" });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail })
      .populate('participantProfile')
      .populate('organizerProfile');

    if (!user) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    const matches = await bcrypt.compare(password, user.password);
    if (!matches) {
      return res.status(401).json({ message: "Invalid credentials" });
    }

    if (user.role === 'organizer') {
      const organizerProfile = await OrganizerProfile.findOne({ user: user._id });

      if (organizerProfile && organizerProfile.isApproved === false) {
        return res.status(403).json({ message: "Organizer account is disabled." });
      }

      user.organizerProfile = organizerProfile;
    }

    const token = signToken(user);

    const userResponse = {
      id: user._id,
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
    };

    // Add role-specific data from subclass profiles
    if (user.role === 'participant' && user.participantProfile) {
      userResponse.firstName = user.participantProfile.firstName;
      userResponse.lastName = user.participantProfile.lastName;
      userResponse.participantType = user.participantProfile.participantType;
      userResponse.onboardingComplete = user.participantProfile.onboardingComplete;
    } else if (user.role === 'organizer' && user.organizerProfile) {
      userResponse.organizerName = user.organizerProfile.organizationName;
      userResponse.category = user.organizerProfile.category;
    } else if (user.role === 'admin') {
      // Admin has no profile, only authentication data
      userResponse.firstName = process.env.ADMIN_FIRST_NAME || 'Admin';
      userResponse.lastName = process.env.ADMIN_LAST_NAME || 'User';
    }

    return res.status(200).json({
      token,
      user: userResponse,
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Login failed" });
  }
};

module.exports = { register, login };
