import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
import StatusDot from '../../components/ui/StatusDot';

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

function getDateChipParts(value) {
  if (!value) return { month: 'TBA', day: '—' };
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return { month: 'TBA', day: '—' };
  const parts = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    month: 'short',
    day: '2-digit',
  }).formatToParts(date);
  return {
    month: parts.find((p) => p.type === 'month')?.value || '—',
    day: parts.find((p) => p.type === 'day')?.value || '—',
  };
}

function getOrganizerName(organizer) {
  if (!organizer) return '—';
  return organizer.organizerProfile?.organizationName || organizer.email || '—';
}

function getEventStatusMeta(status) {
  if (status === 'Ongoing') return { label: 'Ongoing', tone: 'live' };
  if (status === 'Completed') return { label: 'Completed', tone: 'neutral' };
  return { label: 'Upcoming', tone: 'success' };
}

export default function BrowseEvents() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [filtersOpen, setFiltersOpen] = useState(false);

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
        const sharedParams = {};
        if (debouncedSearch) sharedParams.search = debouncedSearch;
        if (eventType) sharedParams.eventType = eventType;
        if (tagsInput.trim()) sharedParams.tags = tagsInput.trim();
        if (trending) sharedParams.trending = 'true';
        if (eligibility) sharedParams.eligibility = eligibility;
        if (startDateFrom) sharedParams.startDateFrom = startDateFrom;
        if (startDateTo) sharedParams.startDateTo = startDateTo;

        if (followedClubsMode && followedClubs.length > 0) {
          sharedParams.organizers = followedClubs.join(',');
        }
        const res = await api.get('/events', { params: sharedParams });
        const merged = res.data.events || [];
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

  function handleReset() {
    setSearchTerm('');
    setEventType('');
    setTagsInput('');
    setTrending(false);
    setEligibility('');
    setStartDateFrom('');
    setStartDateTo('');
    setFollowedClubsMode(false);
  }

  return (
    <PageContainer title="Browse events" description="Discover competitions, workshops, talks, and fest merchandise.">
      <button
        type="button"
        className="btn btn-outline btn-sm filter-mobile-toggle"
        onClick={() => setFiltersOpen((prev) => !prev)}
      >
        {filtersOpen ? 'Hide filters' : 'Show filters'}
      </button>

      <div className="browse-layout">
        {/* Left Filter Rail */}
        <aside className={`filter-rail${filtersOpen ? ' open' : ''}`}>
          <div className="filter-rail-section">
            <label className="filter-rail-label" htmlFor="browse-search">Search</label>
            <input
              id="browse-search"
              className="input"
              type="text"
              placeholder="Event, club, or tag…"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="filter-rail-section">
            <label className="filter-rail-label" htmlFor="browse-type">Event type</label>
            <select id="browse-type" className="select" value={eventType} onChange={(e) => setEventType(e.target.value)}>
              <option value="">All types</option>
              <option value="Normal">Normal</option>
              <option value="Merchandise">Merchandise</option>
            </select>
          </div>

          <div className="filter-rail-section">
            <label className="filter-rail-label" htmlFor="browse-eligibility">Eligibility</label>
            <select id="browse-eligibility" className="select" value={eligibility} onChange={(e) => setEligibility(e.target.value)}>
              <option value="">All participants</option>
              <option value="Open to all">Open to all</option>
              <option value="IIIT students only">IIIT students only</option>
              <option value="Non-IIIT students only">Non-IIIT students only</option>
            </select>
          </div>

          <div className="filter-rail-section">
            <label className="filter-rail-label" htmlFor="browse-tags">Tags</label>
            <input
              id="browse-tags"
              className="input"
              type="text"
              placeholder="Tech, Music…"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
            />
          </div>

          <div className="filter-rail-section">
            <label className="filter-rail-label" htmlFor="browse-from">Start date from</label>
            <input id="browse-from" className="input" type="date" value={startDateFrom} onChange={(e) => setStartDateFrom(e.target.value)} />
          </div>

          <div className="filter-rail-section">
            <label className="filter-rail-label" htmlFor="browse-to">Start date to</label>
            <input id="browse-to" className="input" type="date" value={startDateTo} onChange={(e) => setStartDateTo(e.target.value)} />
          </div>

          <div className="filter-rail-section" style={{ display: 'grid', gap: '0.55rem', paddingTop: '0.5rem', borderTop: '1px solid var(--border)' }}>
            <label className="checkbox-label">
              <input type="checkbox" checked={trending} onChange={(e) => setTrending(e.target.checked)} />
              <span>Trending (24h)</span>
            </label>
            {followedClubs.length > 0 && (
              <label className="checkbox-label">
                <input type="checkbox" checked={followedClubsMode} onChange={(e) => setFollowedClubsMode(e.target.checked)} />
                <span>Followed clubs only</span>
              </label>
            )}
          </div>

          <button type="button" className="btn btn-outline btn-sm" onClick={handleReset} style={{ width: '100%' }}>
            Reset filters
          </button>
        </aside>

        {/* Event Agenda Results */}
        <section style={{ minWidth: 0 }}>
          {!loading && !error && (
            <div className="flex items-center mb-2" style={{ justifyContent: 'space-between' }}>
              <span className="text-secondary" style={{ fontSize: '0.85rem' }}>
                {events.length} {events.length === 1 ? 'event' : 'events'}
              </span>
            </div>
          )}

          {loading && <Spinner />}
          {error && <ErrorBanner message={error} />}

          {!loading && !error && events.length === 0 && (
            <EmptyState
              message="No events match your current filters."
              action={<button type="button" className="btn btn-outline btn-sm" onClick={handleReset}>Clear filters</button>}
            />
          )}

          {!loading && events.length > 0 && (
            <div className="agenda-list">
              {events.map((event) => {
                const dateParts = getDateChipParts(event.startDate);
                const statusMeta = getEventStatusMeta(event.status);
                const feeText = Number(event.registrationFee || 0) > 0 ? `₹${event.registrationFee}` : 'Free';
                return (
                  <Link
                    to={`/participant/events/${event._id}`}
                    key={event._id}
                    className="agenda-row agenda-row-interactive"
                    style={{ textDecoration: 'none', color: 'inherit' }}
                  >
                    <div className="agenda-main">
                      <div className="date-chip" aria-hidden="true">
                        <div className="date-chip-month">{dateParts.month}</div>
                        <div className="date-chip-day">{dateParts.day}</div>
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div className="agenda-title">{event.title}</div>
                        <div className="agenda-meta">
                          <span>{getOrganizerName(event.organizer)}</span>
                          <span>{event.eventType}</span>
                          <span>{formatUtcPlus530Date(event.startDate)}</span>
                          {event.tags?.length > 0 && <span>{event.tags.slice(0, 3).join(', ')}</span>}
                        </div>
                      </div>
                    </div>

                    <div className="agenda-aside">
                      <StatusDot label={statusMeta.label} tone={statusMeta.tone} />
                      <span style={{ fontWeight: 600, fontSize: '0.9rem', minWidth: '48px', textAlign: 'right' }}>
                        {feeText}
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </PageContainer>
  );
}
