const mongoose = require('mongoose');
const Message = require('../models/Message');
const Event = require('../models/Event');
const Registration = require('../models/Registration');

/**
 * Check if a user is the organizer of the given event.
 */
async function isEventOrganizer(userId, eventId) {
  const event = await Event.findById(eventId);
  return event && event.organizer.toString() === userId;
}

/**
 * Check if a user is a registered participant for the given event.
 */
async function isRegisteredParticipant(userId, eventId) {
  const reg = await Registration.findOne({
    participant: userId,
    event: eventId,
    status: { $in: ['Registered', 'Completed'] }
  });
  return Boolean(reg);
}

/**
 * Populate author details on a message document.
 */
function populateAuthor(query) {
  return query.populate({
    path: 'author',
    select: 'email role participantProfile organizerProfile',
    populate: [
      { path: 'participantProfile', select: 'firstName lastName' },
      { path: 'organizerProfile', select: 'organizationName' }
    ]
  });
}

/**
 * Format a populated author into a simple object.
 */
function formatAuthor(author) {
  if (!author) return { id: null, name: 'Unknown', role: 'participant' };
  let name = author.email;
  if (author.role === 'participant' && author.participantProfile) {
    const p = author.participantProfile;
    name = [p.firstName, p.lastName].filter(Boolean).join(' ') || author.email;
  } else if (author.role === 'organizer' && author.organizerProfile) {
    name = author.organizerProfile.organizationName || author.email;
  } else if (author.role === 'admin') {
    name = 'Admin';
  }
  return { id: author._id, name, role: author.role };
}

/**
 * Format a message for API responses.
 */
function formatMessage(msg) {
  // Convert reaction user IDs to strings for consistent frontend comparison
  const reactions = {};
  if (msg.reactions) {
    for (const [emoji, users] of msg.reactions) {
      reactions[emoji] = (users || []).map(id => id.toString());
    }
  }
  return {
    id: msg._id,
    event: msg.event,
    author: formatAuthor(msg.author),
    content: msg.isDeleted ? '[This message has been deleted]' : msg.content,
    parentMessage: msg.parentMessage,
    isPinned: msg.isPinned,
    isAnnouncement: msg.isAnnouncement,
    isDeleted: msg.isDeleted,
    reactions,
    createdAt: msg.createdAt,
    updatedAt: msg.updatedAt
  };
}

function canAccessEventForum(event, user) {
  if (event.status !== 'Draft') return true;
  return user?.role === 'admin' || event.organizer.toString() === user?.sub;
}

/**
 * GET /events/:eventId/forum/messages
 * Fetch all messages for an event (top-level and threaded).
 */
const getMessages = async (req, res) => {
  try {
    const { eventId } = req.params;
    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found.' });
    }

    if (!canAccessEventForum(event, req.user)) {
      return res.status(403).json({ message: 'Forum is not available for unpublished events.' });
    }

    const messages = await populateAuthor(
      Message.find({ event: eventId }).sort({ createdAt: 1 })
    );

    const formatted = messages.map(formatMessage);
    return res.status(200).json({ messages: formatted });
  } catch (err) {
    console.error('getMessages error:', err);
    return res.status(500).json({ message: 'Failed to fetch messages.' });
  }
};

/**
 * POST /events/:eventId/forum/messages
 * Post a new message. Only registered participants and the event organizer can post.
 */
const postMessage = async (req, res) => {
  try {
    const { eventId } = req.params;
    const userId = req.user.sub;
    const { content, parentMessage, isAnnouncement } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ message: 'Message content is required.' });
    }

    const event = await Event.findById(eventId);
    if (!event) {
      return res.status(404).json({ message: 'Event not found.' });
    }

    if (!canAccessEventForum(event, req.user)) {
      return res.status(403).json({ message: 'Forum is not available for unpublished events.' });
    }

    // Authorization: must be either the organizer or a registered participant
    const isOrganizer = event.organizer.toString() === userId;
    const isParticipant = await isRegisteredParticipant(userId, eventId);

    if (!isOrganizer && !isParticipant) {
      return res.status(403).json({ message: 'You must be registered for this event to post messages.' });
    }

    // Validate parent message if threading
    if (parentMessage) {
      const parent = await Message.findById(parentMessage);
      if (!parent || parent.event.toString() !== eventId) {
        return res.status(400).json({ message: 'Invalid parent message.' });
      }
    }

    // Only organizers can post announcements
    const announcement = isAnnouncement && isOrganizer ? true : false;

    const message = await Message.create({
      event: eventId,
      author: userId,
      content: content.trim(),
      parentMessage: parentMessage || null,
      isAnnouncement: announcement
    });

    const populated = await populateAuthor(Message.findById(message._id));
    const formatted = formatMessage(populated);

    // Emit via Socket.IO if available
    const io = req.app.get('io');
    if (io) {
      io.to(`event-forum-${eventId}`).emit('new-message', formatted);
    }

    return res.status(201).json({ message: formatted });
  } catch (err) {
    console.error('postMessage error:', err);
    return res.status(500).json({ message: 'Failed to post message.' });
  }
};

/**
 * DELETE /events/:eventId/forum/messages/:messageId
 * Soft-delete a message. Organizers can delete any message; authors can delete their own.
 */
const deleteMessage = async (req, res) => {
  try {
    const { eventId, messageId } = req.params;
    const userId = req.user.sub;

    const message = await Message.findById(messageId);
    if (!message || message.event.toString() !== eventId) {
      return res.status(404).json({ message: 'Message not found.' });
    }

    const isOrganizer = await isEventOrganizer(userId, eventId);
    const isAuthor = message.author.toString() === userId;
    const isAdmin = req.user.role === 'admin';

    if (!isOrganizer && !isAuthor && !isAdmin) {
      return res.status(403).json({ message: 'You are not authorized to delete this message.' });
    }

    message.isDeleted = true;
    await message.save();

    // Emit via Socket.IO
    const io = req.app.get('io');
    if (io) {
      io.to(`event-forum-${eventId}`).emit('message-deleted', { messageId });
    }

    return res.status(200).json({ message: 'Message deleted.' });
  } catch (err) {
    console.error('deleteMessage error:', err);
    return res.status(500).json({ message: 'Failed to delete message.' });
  }
};

/**
 * PATCH /events/:eventId/forum/messages/:messageId/pin
 * Toggle pin status. Organizer only.
 */
const togglePin = async (req, res) => {
  try {
    const { eventId, messageId } = req.params;
    const userId = req.user.sub;

    const isOrganizer = await isEventOrganizer(userId, eventId);
    if (!isOrganizer) {
      return res.status(403).json({ message: 'Only the organizer can pin/unpin messages.' });
    }

    const message = await Message.findById(messageId);
    if (!message || message.event.toString() !== eventId) {
      return res.status(404).json({ message: 'Message not found.' });
    }

    message.isPinned = !message.isPinned;
    await message.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`event-forum-${eventId}`).emit('message-pinned', {
        messageId,
        isPinned: message.isPinned
      });
    }

    return res.status(200).json({ messageId, isPinned: message.isPinned });
  } catch (err) {
    console.error('togglePin error:', err);
    return res.status(500).json({ message: 'Failed to toggle pin.' });
  }
};

/**
 * PATCH /events/:eventId/forum/messages/:messageId/announcement
 * Toggle announcement status. Organizer only.
 */
const toggleAnnouncement = async (req, res) => {
  try {
    const { eventId, messageId } = req.params;
    const userId = req.user.sub;

    const isOrganizer = await isEventOrganizer(userId, eventId);
    if (!isOrganizer) {
      return res.status(403).json({ message: 'Only the organizer can mark announcements.' });
    }

    const message = await Message.findById(messageId);
    if (!message || message.event.toString() !== eventId) {
      return res.status(404).json({ message: 'Message not found.' });
    }

    message.isAnnouncement = !message.isAnnouncement;
    await message.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`event-forum-${eventId}`).emit('message-announcement', {
        messageId,
        isAnnouncement: message.isAnnouncement
      });
    }

    return res.status(200).json({ messageId, isAnnouncement: message.isAnnouncement });
  } catch (err) {
    console.error('toggleAnnouncement error:', err);
    return res.status(500).json({ message: 'Failed to toggle announcement.' });
  }
};

/**
 * POST /events/:eventId/forum/messages/:messageId/react
 * Toggle a reaction on a message.
 */
const toggleReaction = async (req, res) => {
  try {
    const { eventId, messageId } = req.params;
    const userId = req.user.sub;
    const { emoji } = req.body;

    if (!emoji || typeof emoji !== 'string' || emoji.includes('.') || emoji.includes('$')) {
      return res.status(400).json({ message: 'Valid emoji is required.' });
    }

    const message = await Message.findById(messageId);
    if (!message || message.event.toString() !== eventId) {
      return res.status(404).json({ message: 'Message not found.' });
    }

    // Check authorization
    const isOrganizer = await isEventOrganizer(userId, eventId);
    const isParticipant = await isRegisteredParticipant(userId, eventId);
    if (!isOrganizer && !isParticipant) {
      return res.status(403).json({ message: 'You must be registered for this event to react.' });
    }

    const userObjectId = new mongoose.Types.ObjectId(userId);
    const reactionPath = `reactions.${emoji}`;

    // Atomically remove if present, otherwise atomically add
    let updatedMessage = await Message.findOneAndUpdate(
      { _id: messageId, [reactionPath]: userObjectId },
      { $pull: { [reactionPath]: userObjectId } },
      { new: true }
    );
    if (!updatedMessage) {
      updatedMessage = await Message.findOneAndUpdate(
        { _id: messageId },
        { $addToSet: { [reactionPath]: userObjectId } },
        { new: true }
      );
    }

    // Convert to string-keyed reactions (omitting empty arrays) for consistent frontend comparison
    const reactions = {};
    if (updatedMessage?.reactions) {
      for (const [em, users] of updatedMessage.reactions) {
        const list = (users || []).map(id => id.toString());
        if (list.length > 0) {
          reactions[em] = list;
        }
      }
    }

    const io = req.app.get('io');
    if (io) {
      io.to(`event-forum-${eventId}`).emit('reaction-updated', {
        messageId,
        reactions
      });
    }

    return res.status(200).json({ messageId, reactions });
  } catch (err) {
    console.error('toggleReaction error:', err);
    return res.status(500).json({ message: 'Failed to toggle reaction.' });
  }
};

module.exports = {
  getMessages,
  postMessage,
  deleteMessage,
  togglePin,
  toggleAnnouncement,
  toggleReaction
};
