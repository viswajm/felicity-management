import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';

function formatDate(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleDateString(undefined, {
    year: 'numeric', month: 'short', day: 'numeric',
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

  const [followedClubs, setFollowedClubs] = useState([]);
  const [followedClubsMode, setFollowedClubsMode] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [eventType, setEventType] = useState('');
  const [tagsInput, setTagsInput] = useState('');
  const [trending, setTrending] = useState(false);
  const [eligibility, setEligibility] = useState('');
  const [startDateFrom, setStartDateFrom] = useState('');
  const [startDateTo, setStartDateTo] = useState('');

  const debounceRef = useRef(null);
  const [debouncedSearch, setDebouncedSearch] = useState('');

  useEffect(() => {
    if (!user) return;
    api.get('/participants/profile')
      .then((res) => setFollowedClubs(res.data?.user?.followedClubs || []))
      .catch(() => { });
  }, [user]);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => setDebouncedSearch(searchTerm), 300);
    return () => clearTimeout(debounceRef.current);
  }, [searchTerm]);

  useEffect(() => {
    let cancelled = false;
    async function fetchEvents() {
      setLoading(true);
      setError('');
      try {
        let merged;
        if (followedClubsMode && followedClubs.length > 0) {
          const responses = await Promise.all(
            followedClubs.map((id) => api.get('/events', { params: { organizer: id } }))
          );
          const seen = new Set();
          merged = [];
          for (const res of responses) {
            for (const ev of res.data.events || []) {
              if (!seen.has(ev._id)) { seen.add(ev._id); merged.push(ev); }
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
        if (!cancelled) setError(err.response?.data?.message || 'Failed to load events.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    fetchEvents();
    return () => { cancelled = true; };
  }, [debouncedSearch, eventType, tagsInput, trending, followedClubsMode, followedClubs, eligibility, startDateFrom, startDateTo]);

  return (
    <div>
      <h2 className="page-title">Browse Events</h2>

      <div className="filter-bar">
        <input className="input" type="text" placeholder="Search events…"
          value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
        <select className="select" value={eventType} onChange={(e) => setEventType(e.target.value)}>
          <option value="">All Types</option>
          <option value="Normal">Normal</option>
          <option value="Merchandise">Merchandise</option>
        </select>
        <input className="input" type="text" placeholder="Tags (comma separated)"
          value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} />
        <label className="checkbox-label">
          <input type="checkbox" checked={trending} onChange={(e) => setTrending(e.target.checked)} />
          Trending
        </label>
        <select className="select" value={eligibility} onChange={(e) => setEligibility(e.target.value)}>
          <option value="">All Eligibility</option>
          <option value="Open to all">Open to all</option>
          <option value="IIIT students only">IIIT students only</option>
          <option value="Non-IIIT students only">Non-IIIT students only</option>
          
        </select>
        <label className="checkbox-label">
          From: <input className="input" type="date" value={startDateFrom} onChange={(e) => setStartDateFrom(e.target.value)} style={{ width: 'auto' }} />
        </label>
        <label className="checkbox-label">
          To: <input className="input" type="date" value={startDateTo} onChange={(e) => setStartDateTo(e.target.value)} style={{ width: 'auto' }} />
        </label>
        {followedClubs.length > 0 && (
          <button type="button" className={`btn ${followedClubsMode ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setFollowedClubsMode((prev) => !prev)}>
            {followedClubsMode ? 'Show All Events' : 'Followed Clubs'}
          </button>
        )}
      </div>

      {loading && <Spinner />}
      {error && <ErrorBanner message={error} />}

      {!loading && !error && events.length === 0 && <EmptyState message="No events found." icon="🎪" />}

      {!loading && events.length > 0 && (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Type</th>
                <th>Organizer</th>
                <th>Start Date</th>
                <th>Tags</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => (
                <tr key={event._id}>
                  <td><Link to={`/participant/events/${event._id}`}>{event.title}</Link></td>
                  <td><span className={`badge ${event.eventType === 'Normal' ? 'badge-info' : 'badge-warning'}`}>{event.eventType}</span></td>
                  <td>{getOrganizerName(event.organizer)}</td>
                  <td>{formatDate(event.startDate)}</td>
                  <td>{(event.tags || []).join(', ') || '—'}</td>
                  <td><span className={`badge ${event.status === 'Published' ? 'badge-success' : 'badge-info'}`}>{event.status}</span></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
