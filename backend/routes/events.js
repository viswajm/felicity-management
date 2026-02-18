const express = require("express");
const { verifyToken, checkRole } = require("../middleware/auth");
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
router.get("/", getAllEvents); // Can be accessed by anyone but filters apply based on role
router.get("/trending", getTrendingEvents);

// Organizer-only routes
router.post("/", verifyToken, checkRole(['organizer']), createEvent);
router.get("/organizer/my-events", verifyToken, checkRole(['organizer']), getOrganizerEvents);
router.get("/:id", getEventById);
router.put("/:id", verifyToken, checkRole(['organizer']), updateEvent);
router.delete("/:id", verifyToken, checkRole(['organizer']), deleteEvent);
router.post("/:id/publish", verifyToken, checkRole(['organizer']), publishEvent);

module.exports = router;
