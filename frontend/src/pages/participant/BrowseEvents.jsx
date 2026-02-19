import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

function getOrganizerName(organizer) {
  if (!organizer) return '—';
  return organizer.organizerProfile?.organizationName || organizer.email || '—';
}

export default function BrowseEvents() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  // Followed clubs
  const [followedClubs, setFollowedClubs] = useState([]);
  const [followedClubsMode, setFollowedClubsMode] = useState(false);

  // Filter state
  const [searchTerm, setSearchTerm] = useState('');
  const [eventType, setEventType] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [trending, setTrending] = useState(false);
  const [eligibility, setEligibility] = useState('');
  const [startDateFrom, setStartDateFrom] = useState('');
  const [startDateTo, setStartDateTo] = useState('');

  // Debounce ref for search
  const debounceRef = useRef(null);

  // Derived debounced search value
  const [debouncedSearch, setDebouncedSearch] = useState('');

  // Fetch participant profile once to get followedClubs
  useEffect(() => {
    if (!user) return;
    api.get('/participants/profile')
      .then((res) => {
        const clubs = res.data?.user?.followedClubs || [];
        setFollowedClubs(clubs);
      })
      .catch(() => {
        // Non-critical; button simply won't appear
      });
  }, [user]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      setDebouncedSearch(searchTerm);
    }, 300);
    return () => clearTimeout(debounceRef.current);
  }, [searchTerm]);

  // Fetch whenever any filter changes
  useEffect(() => {
    let cancelled = false;

    async function fetchEvents() {
      setLoading(true);
      setError('');
      try {
        let merged;

        if (followedClubsMode && followedClubs.length > 0) {
          // One request per followed club organizer; merge and deduplicate by _id
          const responses = await Promise.all(
            followedClubs.map((id) => api.get('/events', { params: { organizer: id } }))
          );
          const seen = new Set();
          merged = [];
          for (const res of responses) {
            for (const ev of res.data.events || []) {
              if (!seen.has(ev._id)) {
                seen.add(ev._id);
                merged.push(ev);
              }
            }
          }
        } else {
          const params = {};
          if (debouncedSearch) params.search = debouncedSearch;
          if (eventType) params.eventType = eventType;
          if (tagsInput.trim()) params.tags = tagsInput.trim();
          if (trending) params.trending = 'true';
          if (eligibility) params.eligibility = eligibility;
          if (startDateFrom) params.startDateFrom = startDateFrom;
          if (startDateTo) params.startDateTo = startDateTo;

          const res = await api.get('/events', { params });
          merged = res.data.events || [];
        }

        if (!cancelled) setEvents(merged);
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Failed to load events.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    fetchEvents();
    return () => { cancelled = true; };
  }, [debouncedSearch, eventType, tagsInput, trending, followedClubsMode, followedClubs, eligibility, startDateFrom, startDateTo]);

  return (
    <div>
      <h2>Browse Events</h2>

      {/* Filter controls */}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginBottom: '16px', alignItems: 'center' }}>
        <input
          type="text"
          placeholder="Search events…"
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{ padding: '6px 10px', minWidth: '200px' }}
        />

        <select
          value={eventType}
          onChange={(e) => setEventType(e.target.value)}
          style={{ padding: '6px 10px' }}
        >
          <option value="">All Types</option>
          <option value="Normal">Normal</option>
          <option value="Merchandise">Merchandise</option>
        </select>

        <input
          type="text"
          placeholder="Tags (comma separated)"
          value={tagsInput}
          onChange={(e) => setTagsInput(e.target.value)}
          style={{ padding: '6px 10px', minWidth: '180px' }}
        />

        <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
          <input
            type="checkbox"
            checked={trending}
            onChange={(e) => setTrending(e.target.checked)}
          />
          Trending
        </label>

        <select
          value={eligibility}
          onChange={(e) => setEligibility(e.target.value)}
          style={{ padding: '6px 10px' }}
        >
          <option value="">All Eligibility</option>
          <option value="IIIT students only">IIIT students only</option>
          <option value="Non-IIIT students only">Non-IIIT students only</option>
          <option value="Open to all">Open to all</option>
        </select>

        <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          From:
          <input type="date" value={startDateFrom} onChange={(e) => setStartDateFrom(e.target.value)} />
        </label>
        <label style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
          To:
          <input type="date" value={startDateTo} onChange={(e) => setStartDateTo(e.target.value)} />
        </label>

        {followedClubs.length > 0 && (
          <button
            type="button"
            onClick={() => setFollowedClubsMode((prev) => !prev)}
            style={{ padding: '6px 12px', fontWeight: followedClubsMode ? 'bold' : 'normal' }}
          >
            {followedClubsMode ? 'Show All Events' : 'Show Followed Clubs Events'}
          </button>
        )}
      </div>

      {/* Status messages */}
      {loading && <p>Loading events…</p>}
      {error && <p style={{ color: 'red' }}>{error}</p>}

      {/* Events list */}
      {!loading && !error && events.length === 0 && <p>No events found.</p>}

      {!loading && events.length > 0 && (
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr>
              <th style={thStyle}>Title</th>
              <th style={thStyle}>Type</th>
              <th style={thStyle}>Organizer</th>
              <th style={thStyle}>Start Date</th>
              <th style={thStyle}>Tags</th>
              <th style={thStyle}>Status</th>
            </tr>
          </thead>
          <tbody>
            {events.map((event) => (
              <tr key={event._id}>
                <td style={tdStyle}><Link to={`/participant/events/${event._id}`}>{event.title}</Link></td>
                <td style={tdStyle}>{event.eventType}</td>
                <td style={tdStyle}>{getOrganizerName(event.organizer)}</td>
                <td style={tdStyle}>{formatDate(event.startDate)}</td>
                <td style={tdStyle}>{(event.tags || []).join(', ') || '—'}</td>
                <td style={tdStyle}>{event.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );
}

const thStyle = { textAlign: 'left', padding: '8px', borderBottom: '1px solid #ccc' };
const tdStyle = { padding: '8px', borderBottom: '1px solid #eee', verticalAlign: 'top' };
