const express = require('express');
const { verifyToken } = require('../middleware/auth');
const {
  getMessages,
  postMessage,
  deleteMessage,
  togglePin,
  toggleAnnouncement,
  toggleReaction
} = require('../controllers/forumController');

const router = express.Router({ mergeParams: true });

// All forum routes require authentication
router.get('/messages', verifyToken, getMessages);
router.post('/messages', verifyToken, postMessage);
router.delete('/messages/:messageId', verifyToken, deleteMessage);
router.patch('/messages/:messageId/pin', verifyToken, togglePin);
router.patch('/messages/:messageId/announcement', verifyToken, toggleAnnouncement);
router.post('/messages/:messageId/react', verifyToken, toggleReaction);

module.exports = router;
