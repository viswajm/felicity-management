const express = require("express");
const { verifyToken, checkRole } = require("../middleware/auth");
const {
  getProfile,
  updateProfile,
  completeOnboarding,
  getDashboard,
  registerForEvent,
  getRegistrationByTicket,
  getAllOrganizers,
  getOrganizerDetails,
  getOrganizersList,
  toggleFollowOrganizer,
  changePassword
} = require("../controllers/participantController");

const router = express.Router();

// All routes require participant authentication
router.get("/profile", verifyToken, checkRole(['participant']), getProfile);
router.put("/profile", verifyToken, checkRole(['participant']), updateProfile);
router.post("/onboarding", verifyToken, checkRole(['participant']), completeOnboarding);
router.get("/dashboard", verifyToken, checkRole(['participant']), getDashboard);
router.post("/register-event", verifyToken, checkRole(['participant']), registerForEvent);
router.get("/ticket/:ticketId", verifyToken, getRegistrationByTicket); // Can be accessed by participant or organizer
router.post("/follow", verifyToken, checkRole(['participant']), toggleFollowOrganizer);
router.post("/change-password", verifyToken, checkRole(['participant']), changePassword);

// Organizers listing (can be public or authenticated)
router.get("/organizers/public", getOrganizersList);
router.get("/organizers", getAllOrganizers);
router.get("/organizers/:id", getOrganizerDetails);

module.exports = router;
