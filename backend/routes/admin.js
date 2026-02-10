const express = require("express");
const { verifyToken, checkRole } = require("../middleware/auth");
const {
  createOrganizer,
  getAllOrganizers,
  getOrganizerById,
  toggleOrganizerStatus,
  deleteOrganizer,
  resetOrganizerPassword,
  getDashboardSummary
} = require("../controllers/adminController");

const router = express.Router();

// All routes require admin authentication
router.get("/dashboard", verifyToken, checkRole(['admin']), getDashboardSummary);
router.post("/organizers", verifyToken, checkRole(['admin']), createOrganizer);
router.get("/organizers", verifyToken, checkRole(['admin']), getAllOrganizers);
router.get("/organizers/:id", verifyToken, checkRole(['admin']), getOrganizerById);
router.patch("/organizers/:id/toggle-status", verifyToken, checkRole(['admin']), toggleOrganizerStatus);
router.delete("/organizers/:id", verifyToken, checkRole(['admin']), deleteOrganizer);
router.post("/organizers/:id/reset-password", verifyToken, checkRole(['admin']), resetOrganizerPassword);

module.exports = router;
