const express = require("express");
const { verifyToken, checkRole } = require("../middleware/auth");
const {
  getProfile,
  updateProfile,
  getEventParticipants,
  getEventAnalytics,
  exportParticipantsCSV,
  getEventPaymentApprovals,
  updateRegistrationPaymentApprovalStatus,
  getDashboardSummary,
  changePassword,
  requestPasswordReset
} = require("../controllers/organizerController");

const router = express.Router();

// All routes require organizer authentication
router.get("/profile", verifyToken, checkRole(['organizer']), getProfile);
router.put("/profile", verifyToken, checkRole(['organizer']), updateProfile);
router.get("/dashboard", verifyToken, checkRole(['organizer']), getDashboardSummary);
router.get("/events/:eventId/participants", verifyToken, checkRole(['organizer']), getEventParticipants);
router.get("/events/:eventId/payment-approvals", verifyToken, checkRole(['organizer']), getEventPaymentApprovals);
router.get("/events/:eventId/analytics", verifyToken, checkRole(['organizer']), getEventAnalytics);
router.get("/events/:eventId/export-csv", verifyToken, checkRole(['organizer']), exportParticipantsCSV);
router.patch("/registrations/:registrationId/payment-approval", verifyToken, checkRole(['organizer']), updateRegistrationPaymentApprovalStatus);
router.post("/change-password", verifyToken, checkRole(['organizer']), changePassword);
router.post("/request-password-reset", verifyToken, checkRole(['organizer']), requestPasswordReset);

module.exports = router;
