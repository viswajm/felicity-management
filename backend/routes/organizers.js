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
  requestPasswordReset,
  getMyPasswordResetRequests,
  scanQRCode,
  getAttendanceDashboard,
  manualAttendanceOverride,
  exportAttendanceCSV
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
router.get("/password-reset-requests", verifyToken, checkRole(['organizer']), getMyPasswordResetRequests);
router.post("/request-password-reset", verifyToken, checkRole(['organizer']), requestPasswordReset);

// Attendance routes
router.post("/events/:eventId/scan-qr", verifyToken, checkRole(['organizer']), scanQRCode);
router.get("/events/:eventId/attendance", verifyToken, checkRole(['organizer']), getAttendanceDashboard);
router.get("/events/:eventId/attendance-csv", verifyToken, checkRole(['organizer']), exportAttendanceCSV);
router.patch("/registrations/:registrationId/attendance-override", verifyToken, checkRole(['organizer']), manualAttendanceOverride);

module.exports = router;
