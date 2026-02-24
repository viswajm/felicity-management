const express = require("express");
const { verifyToken, optionalVerifyToken, checkRole } = require("../middleware/auth");
const {
  createEvent,
  getAllEvents,
  getTrendingEvents,
  getEventById,
  updateEvent,
  deleteEvent,
  getOrganizerEvents,
  publishEvent
} = require("../controllers/eventController");

const router = express.Router();

// Public routes (no auth required)
router.get("/", optionalVerifyToken, getAllEvents); // Accessible to all; token decoded when present for role-based filtering/personalization
router.get("/trending", getTrendingEvents);

// Organizer-only routes
router.post("/", verifyToken, checkRole(['organizer']), createEvent);
router.get("/organizer/my-events", verifyToken, checkRole(['organizer']), getOrganizerEvents);
router.get("/:id", optionalVerifyToken, getEventById);
router.put("/:id", verifyToken, checkRole(['organizer']), updateEvent);
router.patch("/:id", verifyToken, checkRole(['organizer']), updateEvent);
router.delete("/:id", verifyToken, checkRole(['organizer']), deleteEvent);
router.post("/:id/publish", verifyToken, checkRole(['organizer']), publishEvent);

// Forum routes (nested under /events/:eventId/forum)
router.use("/:eventId/forum", require("./forum"));

module.exports = router;
