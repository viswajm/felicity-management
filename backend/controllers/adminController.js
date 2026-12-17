const User = require("../models/User");
const OrganizerProfile = require("../models/Organizer");
const Event = require("../models/Event");
const Registration = require("../models/Registration");
const PasswordResetRequest = require("../models/PasswordResetRequest");
const Message = require("../models/Message");
const ParticipantProfile = require("../models/Participant");
const bcrypt = require("bcrypt");
const crypto = require("crypto");

// Create a new organizer account
const createOrganizer = async (req, res) => {
  try {
    const { organizationName, category, description, contactEmail } = req.body;

    if (!organizationName || !category || !contactEmail) {
      return res.status(400).json({ message: "Organization name, category, and contact email are required" });
    }

    if (!description || !description.trim()) {
      return res.status(400).json({ message: "Description is required." });
    }

    // Use contactEmail (lowercased) as the login email
    const organizerEmail = contactEmail.trim().toLowerCase();
    const autoPassword = crypto.randomBytes(8).toString('hex');

    // Check if email already exists
    const existing = await User.findOne({ email: organizerEmail });
    if (existing) {
      return res.status(400).json({ message: "Email already exists" });
    }

    const hashedPassword = await bcrypt.hash(autoPassword, 10);

    // Create user
    const user = await User.create({
      email: organizerEmail,
      password: hashedPassword,
      role: "organizer",
    });

    // Create organizer profile
    const organizerProfile = await OrganizerProfile.create({
      user: user._id,
      organizationName: organizationName.trim(),
      category: category.trim(),
      description: description.trim(),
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
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to create organizer" });
  }
};

// Get all organizers
const getAllOrganizers = async (req, res) => {
  try {
    const organizers = await User.find({ role: 'organizer' })
      .populate('organizerProfile')
      .select('email organizerProfile createdAt')
      .sort({ createdAt: -1 });

    const organizerList = organizers.map(org => ({
      id: org._id,
      name: org.organizerProfile?.organizationName || 'Unknown',
      email: org.email,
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
    console.error(error);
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
      name: organizer.organizerProfile?.organizationName,
      email: organizer.email,
      category: organizer.organizerProfile?.category,
      description: organizer.organizerProfile?.description,
      contactEmail: organizer.organizerProfile?.contactEmail,
      isApproved: organizer.organizerProfile?.isApproved,
        createdAt: organizer.createdAt
      }
    });
  } catch (error) {
    console.error(error);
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
    if (!profile) {
      return res.status(404).json({ message: "Organizer profile not found" });
    }
    profile.isApproved = !profile.isApproved;
    await profile.save();

    return res.status(200).json({
      message: `Organizer ${profile.isApproved ? 'enabled' : 'disabled'} successfully`,
      isApproved: profile.isApproved
    });
  } catch (error) {
    console.error(error);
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

    // Cascade: delete all events by this organizer, their registrations, and forum messages
    const organizerEvents = await Event.find({ organizer: id }).select('_id');
    const eventIds = organizerEvents.map(e => e._id);
    if (eventIds.length > 0) {
      await Message.deleteMany({ event: { $in: eventIds } });
      await Registration.deleteMany({ event: { $in: eventIds } });
      await Event.deleteMany({ organizer: id });
    }

    // Remove organizer password reset requests and participant follow references
    await PasswordResetRequest.deleteMany({ organizer: id });
    await ParticipantProfile.updateMany(
      { followedClubs: id },
      { $pull: { followedClubs: id } }
    );

    // Delete organizer profile
    if (organizer.organizerProfile) {
      await OrganizerProfile.findByIdAndDelete(organizer.organizerProfile);
    }

    // Delete user
    await User.findByIdAndDelete(id);

    return res.status(200).json({ message: "Organizer deleted successfully" });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to delete organizer" });
  }
};

// Reset organizer password — restricted to only work via a PasswordResetRequest
const resetOrganizerPassword = async (req, res) => {
  try {
    const { id } = req.params;

    // Verify there is a pending PasswordResetRequest for this organizer
    const pendingRequest = await PasswordResetRequest.findOne({
      organizer: id,
      status: 'Pending'
    });

    if (!pendingRequest) {
      return res.status(403).json({
        message: "Password reset can only be performed via an approved Password Reset Request. Please use the Password Reset Requests page."
      });
    }

    const organizer = await User.findById(id);

    if (!organizer || organizer.role !== 'organizer') {
      return res.status(404).json({ message: "Organizer not found" });
    }

    // Generate new password
    const newPassword = crypto.randomBytes(8).toString('hex');
    const hashedPassword = await bcrypt.hash(newPassword, 10);

    organizer.password = hashedPassword;
    await organizer.save();

    // Mark the request as approved
    pendingRequest.status = 'Approved';
    pendingRequest.handledBy = req.user.sub;
    pendingRequest.handledAt = new Date();
    await pendingRequest.save();

    return res.status(200).json({
      message: "Password reset successfully",
      credentials: {
        email: organizer.email,
        newPassword: newPassword
      }
    });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to reset password" });
  }
};

// Get admin dashboard summary
const getDashboardSummary = async (req, res) => {
  try {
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
    console.error(error);
    return res.status(500).json({ message: error.message || "Failed to fetch dashboard summary" });
  }
};

// Get password reset requests (admin only)
// ?status=Pending|Approved|Rejected|all (default: Pending)
const getPasswordResetRequests = async (req, res) => {
  try {
    const { status = 'Pending' } = req.query;
    const query = status && status !== 'all' ? { status } : {};

    const requests = await PasswordResetRequest.find(query)
      .populate({
        path: 'organizer',
        select: 'email',
        populate: { path: 'organizerProfile', select: 'organizationName category' }
      })
      .sort({ createdAt: -1 });

    return res.status(200).json({ requests });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || 'Failed to fetch password reset requests' });
  }
};

// Handle (approve/reject) a password reset request
const handlePasswordResetRequest = async (req, res) => {
  try {
    const { id } = req.params;
    const { action, adminComment } = req.body;

    if (!['approve', 'reject'].includes(action)) {
      return res.status(400).json({ message: "action must be 'approve' or 'reject'" });
    }

    const request = await PasswordResetRequest.findById(id).populate({
      path: 'organizer',
      select: 'email',
      populate: { path: 'organizerProfile', select: 'organizationName' }
    });
    if (!request) {
      return res.status(404).json({ message: 'Password reset request not found' });
    }

    if (request.status !== 'Pending') {
      return res.status(400).json({ message: 'Request has already been handled' });
    }

    request.handledBy = req.user.sub;
    request.handledAt = new Date();
    if (adminComment && typeof adminComment === 'string') {
      request.adminComment = adminComment.trim();
    }

    if (action === 'approve') {
      const newPassword = crypto.randomBytes(8).toString('hex');
      const hashed = await bcrypt.hash(newPassword, 10);

      await User.findByIdAndUpdate(request.organizer._id, { password: hashed });

      request.status = 'Approved';
      await request.save();

      return res.status(200).json({
        message: 'Password reset approved.',
        newPassword,
        organizerEmail: request.organizer.email,
        organizerName: request.organizer.organizerProfile?.organizationName || request.organizer.email,
      });
    }

    // reject
    request.status = 'Rejected';
    await request.save();

    return res.status(200).json({ message: 'Password reset request rejected.' });
  } catch (error) {
    console.error(error);
    return res.status(500).json({ message: error.message || 'Failed to handle password reset request' });
  }
};

module.exports = {
  createOrganizer,
  getAllOrganizers,
  getOrganizerById,
  toggleOrganizerStatus,
  deleteOrganizer,
  resetOrganizerPassword,
  getDashboardSummary,
  getPasswordResetRequests,
  handlePasswordResetRequest
};
