const User = require("../models/User");
const OrganizerProfile = require("../models/Organizer");
const bcrypt = require("bcrypt");
const crypto = require("crypto");

// Create a new organizer account
const createOrganizer = async (req, res) => {
  try {
    const { firstName, lastName, category, description, contactEmail } = req.body;

    if (!firstName || !lastName || !category || !contactEmail) {
      return res.status(400).json({ message: "First name, last name, category, and contact email are required" });
    }

    // Auto-generate email and password
    const organizerEmail = `${firstName.toLowerCase()}.${lastName.toLowerCase()}@felicity.org`;
    const autoPassword = crypto.randomBytes(8).toString('hex');

    // Check if email already exists
    const existing = await User.findOne({ email: organizerEmail });
    if (existing) {
      return res.status(409).json({ message: "Organizer with similar name already exists. Please use a unique name." });
    }

    const hashedPassword = await bcrypt.hash(autoPassword, 10);

    // Create user
    const user = await User.create({
      firstName: firstName.trim(),
      lastName: lastName.trim(),
      email: organizerEmail,
      password: hashedPassword,
      role: "organizer",
      contactNumber: "",
    });

    // Create organizer profile
    const organizerProfile = await OrganizerProfile.create({
      user: user._id,
      category: category.trim(),
      description: description ? description.trim() : "",
      contactEmail: contactEmail.trim(),
      isApproved: true,
    });

    // Link profile to user
    user.organizerProfile = organizerProfile._id;
    await user.save();

    return res.status(201).json({
      message: "Organizer account created successfully",
      credentials: {
        email: organizerEmail,
        password: autoPassword,
        organizerId: user._id
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to create organizer" });
  }
};

// Get all organizers
const getAllOrganizers = async (req, res) => {
  try {
    const organizers = await User.find({ role: 'organizer' })
      .populate('organizerProfile')
      .select('firstName lastName email contactNumber organizerProfile createdAt')
      .sort({ createdAt: -1 });

    const organizerList = organizers.map(org => ({
      id: org._id,
      name: `${org.firstName} ${org.lastName}`,
      email: org.email,
      contactNumber: org.contactNumber,
      category: org.organizerProfile?.category,
      description: org.organizerProfile?.description,
      contactEmail: org.organizerProfile?.contactEmail,
      isApproved: org.organizerProfile?.isApproved,
      createdAt: org.createdAt
    }));

    return res.status(200).json({ 
      organizers: organizerList,
      count: organizerList.length
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to fetch organizers" });
  }
};

// Get organizer by ID
const getOrganizerById = async (req, res) => {
  try {
    const { id } = req.params;

    const organizer = await User.findById(id).populate('organizerProfile');
    
    if (!organizer || organizer.role !== 'organizer') {
      return res.status(404).json({ message: "Organizer not found" });
    }

    return res.status(200).json({
      organizer: {
        id: organizer._id,
        name: `${organizer.firstName} ${organizer.lastName}`,
        email: organizer.email,
        contactNumber: organizer.contactNumber,
        category: organizer.organizerProfile.category,
        description: organizer.organizerProfile.description,
        contactEmail: organizer.organizerProfile.contactEmail,
        isApproved: organizer.organizerProfile.isApproved,
        createdAt: organizer.createdAt
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to fetch organizer" });
  }
};

// Disable/Enable organizer account
const toggleOrganizerStatus = async (req, res) => {
  try {
    const { id } = req.params;

    const organizer = await User.findById(id).populate('organizerProfile');
    
    if (!organizer || organizer.role !== 'organizer') {
      return res.status(404).json({ message: "Organizer not found" });
    }

    const profile = organizer.organizerProfile;
    profile.isApproved = !profile.isApproved;
    await profile.save();

    return res.status(200).json({
      message: `Organizer ${profile.isApproved ? 'enabled' : 'disabled'} successfully`,
      isApproved: profile.isApproved
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to update organizer status" });
  }
};

// Delete organizer account (permanently)
const deleteOrganizer = async (req, res) => {
  try {
    const { id } = req.params;

    const organizer = await User.findById(id);
    
    if (!organizer || organizer.role !== 'organizer') {
      return res.status(404).json({ message: "Organizer not found" });
    }

    // Delete organizer profile
    if (organizer.organizerProfile) {
      await OrganizerProfile.findByIdAndDelete(organizer.organizerProfile);
    }

    // Delete user
    await User.findByIdAndDelete(id);

    return res.status(200).json({ message: "Organizer deleted successfully" });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to delete organizer" });
  }
};

// Reset organizer password
const resetOrganizerPassword = async (req, res) => {
  try {
    const { id } = req.params;

    const organizer = await User.findById(id);
    
    if (!organizer || organizer.role !== 'organizer') {
      return res.status(404).json({ message: "Organizer not found" });
    }

    // Generate new password
    const newPassword = crypto.randomBytes(8).toString('hex');
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    organizer.password = hashedPassword;
    await organizer.save();

    return res.status(200).json({
      message: "Password reset successfully",
      credentials: {
        email: organizer.email,
        newPassword: newPassword
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to reset password" });
  }
};

// Get admin dashboard summary
const getDashboardSummary = async (req, res) => {
  try {
    const User = require("../models/User");
    const Event = require("../models/Event");
    const Registration = require("../models/Registration");

    const totalParticipants = await User.countDocuments({ role: 'participant' });
    const totalOrganizers = await User.countDocuments({ role: 'organizer' });
    const totalEvents = await Event.countDocuments();
    const publishedEvents = await Event.countDocuments({ status: 'Published' });
    const ongoingEvents = await Event.countDocuments({ status: 'Ongoing' });
    const totalRegistrations = await Registration.countDocuments();

    return res.status(200).json({
      summary: {
        participants: totalParticipants,
        organizers: totalOrganizers,
        events: {
          total: totalEvents,
          published: publishedEvents,
          ongoing: ongoingEvents
        },
        registrations: totalRegistrations
      }
    });
  } catch (error) {
    return res.status(500).json({ message: error.message || "Failed to fetch dashboard summary" });
  }
};

module.exports = {
  createOrganizer,
  getAllOrganizers,
  getOrganizerById,
  toggleOrganizerStatus,
  deleteOrganizer,
  resetOrganizerPassword,
  getDashboardSummary
};
