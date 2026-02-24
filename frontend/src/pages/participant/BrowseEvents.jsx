import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
import Card from '../../components/ui/Card';

function formatUtcPlus530Date(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  }).format(date);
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

        // Build shared filter params (applied in both modes)
        const sharedParams = {};
        if (debouncedSearch) sharedParams.search = debouncedSearch;
        if (eventType) sharedParams.eventType = eventType;
        if (tagsInput.trim()) sharedParams.tags = tagsInput.trim();
        if (trending) sharedParams.trending = 'true';
        if (eligibility) sharedParams.eligibility = eligibility;
        if (startDateFrom) sharedParams.startDateFrom = startDateFrom;
        if (startDateTo) sharedParams.startDateTo = startDateTo;

        if (followedClubsMode && followedClubs.length > 0) {
          const responses = await Promise.all(
            followedClubs.map((id) => api.get('/events', { params: { ...sharedParams, organizer: id } }))
          );
          const seen = new Set();
          merged = [];
          for (const res of responses) {
            for (const ev of res.data.events || []) {
              if (!seen.has(ev._id)) { seen.add(ev._id); merged.push(ev); }
            }
          }
        } else {
          const res = await api.get('/events', { params: sharedParams });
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
    <PageContainer title="Browse Events">
      <div className="filter-bar">
        <input className="input" type="text" placeholder="Search events or organizers…"
          value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} />
        <select className="select" value={eventType} onChange={(e) => setEventType(e.target.value)}>
          <option value="">All Types</option>
          <option value="Normal">Normal</option>
          <option value="Merchandise">Merchandise</option>
        </select>
        <select className="select" value={eligibility} onChange={(e) => setEligibility(e.target.value)}>
          <option value="">All Eligibility</option>
          <option value="Open to all">Open to all</option>
          <option value="IIIT students only">IIIT students only</option>
          <option value="Non-IIIT students only">Non-IIIT students only</option>
        </select>
        <input className="input" type="text" placeholder="Tags (comma separated)"
          value={tagsInput} onChange={(e) => setTagsInput(e.target.value)} />
        <label className="checkbox-label">
          From: <input className="input" type="date" value={startDateFrom} onChange={(e) => setStartDateFrom(e.target.value)} style={{ width: 'auto' }} />
        </label>
        <label className="checkbox-label">
          To: <input className="input" type="date" value={startDateTo} onChange={(e) => setStartDateTo(e.target.value)} style={{ width: 'auto' }} />
        </label>
        <label className="checkbox-label">
          <input type="checkbox" checked={trending} onChange={(e) => setTrending(e.target.checked)} />
          🔥 Trending (24h)
        </label>
        {followedClubs.length > 0 && (
          <button type="button" className={`btn ${followedClubsMode ? 'btn-primary' : 'btn-outline'}`}
            onClick={() => setFollowedClubsMode((prev) => !prev)}>
            {followedClubsMode ? '★ Followed Clubs' : '☆ Followed Clubs'}
          </button>
        )}
        <button
          type="button"
          className="btn btn-outline"
          onClick={() => {
            setSearchTerm('');
            setEventType('');
            setTagsInput('');
            setTrending(false);
            setEligibility('');
            setStartDateFrom('');
            setStartDateTo('');
            setFollowedClubsMode(false);
          }}
        >
          All Events
        </button>
      </div>

      {loading && <Spinner />}
      {error && <ErrorBanner message={error} />}

      {!loading && !error && events.length === 0 && <EmptyState message="No events found." icon="🎪" />}

      {!loading && events.length > 0 && (
        <div className="stat-grid">
          {events.map((event) => (
            <Link to={`/participant/events/${event._id}`} key={event._id} style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>
              <Card style={{ cursor: 'pointer', transition: 'box-shadow 0.2s' }} className="card-hover">
                <div className="flex items-center" style={{ justifyContent: 'space-between', gap: '0.75rem' }}>
                  <strong>{event.title}</strong>
                  <span className={`badge ${event.eventType === 'Normal' ? 'badge-info' : 'badge-warning'}`}>{event.eventType}</span>
                </div>
                <p className="mt-1"><strong>Organizer:</strong> {getOrganizerName(event.organizer)}</p>
                <p className="mt-1"><strong>Start Date (UTC+5:30):</strong> {formatUtcPlus530Date(event.startDate)}</p>
                <p className="mt-1"><strong>Tags:</strong> {(event.tags || []).join(', ') || '—'}</p>
                <div className="mt-1">
                  <span style={{
                    display: 'inline-block',
                    padding: '2px 10px',
                    borderRadius: '4px',
                    fontWeight: 'bold',
                    color: '#fff',
                    fontSize: '0.78rem',
                    background:
                      event.status === 'Ongoing' ? '#d97706' :
                      event.status === 'Completed' ? '#16a34a' :
                      '#dc2626',
                  }}>
                    {event.status === 'Ongoing' ? 'Ongoing' : event.status === 'Completed' ? 'Completed' : 'Upcoming'}
                  </span>
                </div>
              </Card>
            </Link>
          ))}
        </div>
      )}
    </PageContainer>
  );
}
