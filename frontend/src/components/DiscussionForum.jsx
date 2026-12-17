import React, { useEffect, useState, useRef, useCallback } from 'react';
import { io } from 'socket.io-client';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';

const REACTION_EMOJIS = ['👍', '❤️', '😂', '🎉', '🤔', '👏'];
const SOCKET_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000';

function timeAgo(dateStr) {
  const now = new Date();
  const date = new Date(dateStr);
  const seconds = Math.floor((now - date) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export default function DiscussionForum({ eventId, isOrganizer = false, isRegistered = false }) {
  const { user, token } = useAuth();
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState('');
  const [replyTo, setReplyTo] = useState(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');
  const [showReactions, setShowReactions] = useState(null);
  const [expandedThreads, setExpandedThreads] = useState(new Set());
  const [notification, setNotification] = useState(null);
  const [isAnnouncementPost, setIsAnnouncementPost] = useState(false);

  const messagesEndRef = useRef(null);
  const socketRef = useRef(null);
  const notificationTimeoutRef = useRef(null);
  const shouldScrollOnNextMessageRef = useRef(false);

  const canPost = isOrganizer || isRegistered;

  const fetchMessages = useCallback(async () => {
    try {
      setError('');
      const res = await api.get(`/events/${eventId}/forum/messages`);
      setMessages(res.data.messages || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load discussion.');
    } finally {
      setLoading(false);
    }
  }, [eventId]);

  useEffect(() => {
    fetchMessages();

    const socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      auth: { token: token || localStorage.getItem('token') || '' },
    });
    socketRef.current = socket;

    socket.on('connect', () => {
      socket.emit('join-event-forum', eventId);
    });

    socket.on('new-message', (msg) => {
      shouldScrollOnNextMessageRef.current = true;
      setMessages(prev => {
        if (prev.some(m => m.id === msg.id)) return prev;
        return [...prev, msg];
      });
      if (msg.author?.id !== user?.id) {
        showNotification(
          msg.isAnnouncement
            ? `Announcement from ${msg.author?.name}`
            : `New message from ${msg.author?.name}`
        );
      }
    });

    socket.on('message-deleted', ({ messageId }) => {
      setMessages(prev =>
        prev.map(m => m.id === messageId ? { ...m, isDeleted: true, content: '[This message has been deleted]' } : m)
      );
    });

    socket.on('message-pinned', ({ messageId, isPinned }) => {
      setMessages(prev =>
        prev.map(m => m.id === messageId ? { ...m, isPinned } : m)
      );
    });

    socket.on('message-announcement', ({ messageId, isAnnouncement }) => {
      setMessages(prev =>
        prev.map(m => m.id === messageId ? { ...m, isAnnouncement } : m)
      );
    });

    socket.on('reaction-updated', ({ messageId, reactions }) => {
      setMessages(prev =>
        prev.map(m => m.id === messageId ? { ...m, reactions } : m)
      );
    });

    return () => {
      if (notificationTimeoutRef.current) clearTimeout(notificationTimeoutRef.current);
      socket.emit('leave-event-forum', eventId);
      socket.disconnect();
    };
  }, [eventId, fetchMessages, token, user?.id]);

  useEffect(() => {
    if (shouldScrollOnNextMessageRef.current && messagesEndRef.current) {
      messagesEndRef.current.scrollIntoView({ behavior: 'smooth' });
      shouldScrollOnNextMessageRef.current = false;
    }
  }, [messages]);

  function showNotification(text) {
    setNotification(text);
    if (notificationTimeoutRef.current) clearTimeout(notificationTimeoutRef.current);
    notificationTimeoutRef.current = setTimeout(() => setNotification(null), 4000);
  }

  async function handleSend() {
    if (!newMessage.trim() || sending) return;

    setSending(true);
    try {
      shouldScrollOnNextMessageRef.current = true;
      await api.post(`/events/${eventId}/forum/messages`, {
        content: newMessage.trim(),
        parentMessage: replyTo?.id || null,
        isAnnouncement: isAnnouncementPost && isOrganizer
      });
      setNewMessage('');
      setReplyTo(null);
      setIsAnnouncementPost(false);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send message.');
    } finally {
      setSending(false);
    }
  }

  function handleKeyDown(e) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  }

  async function handleDelete(messageId) {
    try {
      await api.delete(`/events/${eventId}/forum/messages/${messageId}`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to delete message.');
    }
  }

  async function handlePin(messageId) {
    try {
      await api.patch(`/events/${eventId}/forum/messages/${messageId}/pin`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to pin message.');
    }
  }

  async function handleToggleAnnouncement(messageId) {
    try {
      await api.patch(`/events/${eventId}/forum/messages/${messageId}/announcement`);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to toggle announcement.');
    }
  }

  async function handleReaction(messageId, emoji) {
    try {
      await api.post(`/events/${eventId}/forum/messages/${messageId}/react`, { emoji });
      setShowReactions(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to react.');
    }
  }

  function toggleThread(messageId) {
    setExpandedThreads(prev => {
      const next = new Set(prev);
      if (next.has(messageId)) next.delete(messageId);
      else next.add(messageId);
      return next;
    });
  }

  const topLevelMessages = messages.filter(m => !m.parentMessage);
  const repliesMap = {};
  messages.forEach(m => {
    if (m.parentMessage) {
      if (!repliesMap[m.parentMessage]) repliesMap[m.parentMessage] = [];
      repliesMap[m.parentMessage].push(m);
    }
  });

  const pinnedMessages = messages.filter(m => m.isPinned);
  const announcements = messages.filter(m => m.isAnnouncement && !m.isPinned);
  const regularMessages = topLevelMessages.filter(m => !m.isPinned && !m.isAnnouncement);

  function renderMessage(msg, isReply = false) {
    const replies = repliesMap[msg.id] || [];
    const isAuthor = msg.author?.id === user?.id;
    const reactionEntries = Object.entries(msg.reactions || {}).filter(([, users]) => (users || []).length > 0);
    const threadExpanded = expandedThreads.has(msg.id);

    return (
      <div
        key={msg.id}
        className={`forum-message${isReply ? ' forum-message-reply' : ''}${msg.isPinned ? ' forum-message-pinned' : ''}${msg.isAnnouncement ? ' forum-message-announcement' : ''}`}
      >
        <div className="forum-message-header">
          <span className="forum-author">
            <span>{msg.author?.name || 'Unknown'}</span>
            {msg.author?.role === 'organizer' && (
              <span className="badge badge-info">Organizer</span>
            )}
            {msg.isPinned && <span className="forum-tag-text">Pinned</span>}
            {msg.isAnnouncement && <span className="forum-tag-text">Announcement</span>}
          </span>
          <span className="forum-time">{timeAgo(msg.createdAt)}</span>
        </div>

        <div className="forum-message-content">{msg.content}</div>

        {reactionEntries.length > 0 && (
          <div className="forum-reactions">
            {reactionEntries.map(([emoji, users]) => (
              <button
                key={emoji}
                type="button"
                className={`forum-reaction-btn${(users || []).includes(user?.id) ? ' active' : ''}`}
                onClick={() => canPost && handleReaction(msg.id, emoji)}
                title={`${(users || []).length} reaction(s)`}
              >
                {emoji} {(users || []).length}
              </button>
            ))}
          </div>
        )}

        {!msg.isDeleted && (
          <div className="forum-message-actions">
            {canPost && (
              <>
                <button type="button" className="forum-action-btn" onClick={() => setReplyTo(msg)}>
                  Reply
                </button>
                <div className="forum-reaction-picker-wrapper">
                  <button
                    type="button"
                    className="forum-action-btn"
                    onClick={() => setShowReactions(showReactions === msg.id ? null : msg.id)}
                  >
                    React
                  </button>
                  {showReactions === msg.id && (
                    <div className="forum-reaction-picker">
                      {REACTION_EMOJIS.map(emoji => (
                        <button
                          key={emoji}
                          type="button"
                          className="forum-reaction-pick"
                          onClick={() => handleReaction(msg.id, emoji)}
                        >
                          {emoji}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </>
            )}
            {isOrganizer && (
              <>
                <button type="button" className="forum-action-btn" onClick={() => handlePin(msg.id)}>
                  {msg.isPinned ? 'Unpin' : 'Pin'}
                </button>
                <button type="button" className="forum-action-btn" onClick={() => handleToggleAnnouncement(msg.id)}>
                  {msg.isAnnouncement ? 'Unmark announcement' : 'Mark announcement'}
                </button>
                <button type="button" className="forum-action-btn forum-action-delete" onClick={() => handleDelete(msg.id)}>
                  Delete
                </button>
              </>
            )}
            {isAuthor && !isOrganizer && (
              <button type="button" className="forum-action-btn forum-action-delete" onClick={() => handleDelete(msg.id)}>
                Delete
              </button>
            )}
          </div>
        )}

        {!isReply && replies.length > 0 && (
          <div className="forum-thread">
            <button type="button" className="forum-thread-toggle" onClick={() => toggleThread(msg.id)}>
              {threadExpanded ? 'Hide' : 'Show'} {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
            </button>
            {threadExpanded && (
              <div className="mt-1">
                {replies.map(reply => renderMessage(reply, true))}
              </div>
            )}
          </div>
        )}
      </div>
    );
  }

  if (loading) {
    return (
      <div className="forum-container">
        <div className="forum-header">Discussion</div>
        <div className="forum-loading">Loading discussion…</div>
      </div>
    );
  }

  return (
    <div className="forum-container">
      <div className="forum-header">Discussion</div>

      {notification && (
        <div className="forum-notification">
          <span>{notification}</span>
          <button type="button" className="forum-notification-close" onClick={() => setNotification(null)}>×</button>
        </div>
      )}

      {error && <div className="alert alert-error" style={{ margin: '0.75rem 1rem 0' }}>{error}</div>}

      {!canPost && (
        <div className="alert alert-info" style={{ margin: '0.75rem 1rem 0' }}>
          Register for this event to post or reply in the discussion.
        </div>
      )}

      <div className="forum-messages">
        {messages.length === 0 ? (
          <div className="forum-empty">
            No messages yet. {canPost ? 'Start the discussion below.' : ''}
          </div>
        ) : (
          <>
            {pinnedMessages.map(m => renderMessage(m))}
            {announcements.map(m => renderMessage(m))}
            {regularMessages.map(m => renderMessage(m))}
          </>
        )}
        <div ref={messagesEndRef} />
      </div>

      {canPost && (
        <div className="forum-input-area">
          {replyTo && (
            <div className="forum-reply-indicator">
              <span>Replying to <strong>{replyTo.author?.name}</strong></span>
              <button type="button" className="forum-reply-cancel" onClick={() => setReplyTo(null)}>×</button>
            </div>
          )}
          <div className="forum-input-row">
            <textarea
              className="forum-textarea"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={replyTo ? 'Write a reply…' : 'Ask a question or post an update…'}
              rows={2}
              maxLength={2000}
            />
            <div className="forum-input-controls">
              {isOrganizer && (
                <label className="forum-announcement-toggle">
                  <input
                    type="checkbox"
                    checked={isAnnouncementPost}
                    onChange={(e) => setIsAnnouncementPost(e.target.checked)}
                  />
                  <span>Announcement</span>
                </label>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleSend}
                disabled={sending || !newMessage.trim()}
              >
                {sending ? 'Sending…' : 'Post'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
