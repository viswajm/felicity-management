import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
import StatusDot from '../../components/ui/StatusDot';

function formatUtcPlus530DateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

function getStatusTone(status) {
  if (status === 'Ongoing') return 'live';
  if (status === 'Published') return 'success';
  if (status === 'Draft') return 'warning';
  return 'neutral';
}

export default function OrganizerDashboard() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  function fetchEvents() {
    setLoading(true);
    api.get('/events/organizer/my-events')
      .then((res) => setEvents(res.data.events))
      .catch((err) => setError(err.response?.data?.message || 'Failed to load events.'))
      .finally(() => setLoading(false));
  }

  useEffect(() => { fetchEvents(); }, []);

  async function publishEvent(eventId) {
    try {
      await api.patch(`/events/${eventId}`, { status: 'Published' });
      fetchEvents();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to publish event.');
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;

  const totalRegistrations = events.reduce((sum, e) => sum + (e.registrations ?? 0), 0);
  const totalRevenue = events.reduce(
    (sum, e) => sum + (e.revenue ?? (e.registrations ?? 0) * (e.registrationFee ?? 0)), 0
  );

  return (
    <PageContainer
      title="Organizer events"
      description="Manage drafts, publish listings, and track registrations."
      actions={<Link to="/organizer/create" className="btn btn-primary">Create event</Link>}
    >
      <div className="metric-strip">
        <div className="metric-item">
          <span className="metric-label">Events</span>
          <span className="metric-value">{events.length}</span>
        </div>
        <div className="metric-item">
          <span className="metric-label">Total registrations</span>
          <span className="metric-value">{totalRegistrations}</span>
        </div>
        <div className="metric-item">
          <span className="metric-label">Total revenue</span>
          <span className="metric-value">₹{totalRevenue.toLocaleString()}</span>
        </div>
      </div>

      {events.length === 0 ? (
        <EmptyState
          message="No events created yet."
          action={<Link to="/organizer/create" className="btn btn-primary btn-sm">Create your first event</Link>}
        />
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Event</th>
                <th>Type</th>
                <th>Status</th>
                <th>Starts (IST)</th>
                <th>Deadline (IST)</th>
                <th>Registrations</th>
                <th>Revenue</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => {
                const regs = event.registrations ?? 0;
                const rev = event.revenue ?? regs * (event.registrationFee ?? 0);
                return (
                  <tr key={event._id}>
                    <td>
                      <Link to={`/organizer/events/${event._id}`} style={{ fontWeight: 600, color: 'var(--ink)' }}>
                        {event.title}
                      </Link>
                    </td>
                    <td><span className="badge">{event.eventType}</span></td>
                    <td><StatusDot label={event.status} tone={getStatusTone(event.status)} /></td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatUtcPlus530DateTime(event.startDate)}</td>
                    <td style={{ whiteSpace: 'nowrap' }}>{formatUtcPlus530DateTime(event.registrationDeadline)}</td>
                    <td>{regs}</td>
                    <td>₹{rev.toLocaleString()}</td>
                    <td>
                      <div className="btn-group">
                        <Link to={`/organizer/events/${event._id}`} className="btn btn-sm btn-outline">Manage</Link>
                        <Link to={`/organizer/edit/${event._id}`} className="btn btn-sm btn-outline">Edit</Link>
                        {event.status === 'Draft' && (
                          <button type="button" className="btn btn-sm btn-success" onClick={() => publishEvent(event._id)}>
                            Publish
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  );
}
