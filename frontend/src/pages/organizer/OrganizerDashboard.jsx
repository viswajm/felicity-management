import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
import Card from '../../components/ui/Card';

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

function formatDate(d) {
  return formatUtcPlus530DateTime(d);
}

export default function OrganizerDashboard() {
  const { user } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  function fetchEvents() {
    setLoading(true);
    api.get('/events/organizer/my-events')
      .then((res) => {
        console.log('Organizer Dashboard response:', res.data);
        setEvents(res.data.events);
      })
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
    <PageContainer title={user?.displayName ? `Welcome back, ${user.displayName}!` : 'My Events'}>
      <div className="flex items-center" style={{ justifyContent: 'flex-end', marginBottom: '1.5rem' }}>
        <Link to="/organizer/create" className="btn btn-primary">+ Create Event</Link>
      </div>

      {events.length === 0 ? (
        <EmptyState message="No events yet. Create your first event!" icon="🎉" />
      ) : (
        <>
          <div className="stat-grid">
            {events.map((event) => {
              const regs = event.registrations ?? 0;
              const rev = event.revenue ?? regs * (event.registrationFee ?? 0);
              return (
                <Link to={`/organizer/events/${event._id}`} key={event._id} style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>
                <Card style={{ cursor: 'pointer', transition: 'box-shadow 0.2s' }} className="card-hover">
                  <div className="flex items-center" style={{ justifyContent: 'space-between', gap: '0.75rem' }}>
                    <strong>{event.title}</strong>
                    <span className={`badge ${event.eventType === 'Normal' ? 'badge-info' : 'badge-warning'}`}>{event.eventType}</span>
                  </div>
                  <p className="mt-1"><strong>Start Date (UTC+5:30):</strong> {formatDate(event.startDate)}</p>
                  <p className="mt-1"><strong>Deadline (UTC+5:30):</strong> {formatDate(event.registrationDeadline)}</p>
                  <p className="mt-1">
                    <strong>Status:</strong>{' '}
                    <span className={`badge ${event.status === 'Published' ? 'badge-success' : event.status === 'Draft' ? 'badge-info' : 'badge-warning'}`}>{event.status}</span>
                  </p>
                  <p className="mt-1"><strong>Registrations:</strong> {regs}</p>
                  <p className="mt-1"><strong>Revenue:</strong> ₹{rev.toLocaleString()}</p>
                  <div className="btn-group mt-1" style={{ paddingTop: '0.5rem' }} onClick={(e) => e.preventDefault()}>
                    <Link to={`/organizer/events/${event._id}`} className="btn btn-sm btn-outline" onClick={(e) => e.stopPropagation()}>View</Link>
                    <Link to={`/organizer/edit/${event._id}`} className="btn btn-sm btn-outline" onClick={(e) => e.stopPropagation()}>Edit</Link>
                    {event.status === 'Draft' && (
                      <button type="button" className="btn btn-sm btn-success" onClick={(e) => { e.preventDefault(); e.stopPropagation(); publishEvent(event._id); }}>
                        Publish
                      </button>
                    )}
                  </div>
                </Card>
                </Link>
              );
            })}
          </div>

          <div className="card" style={{ marginTop: '1rem' }}>
            <p><strong>Total Registrations:</strong> {totalRegistrations}</p>
            <p className="mt-1"><strong>Total Revenue:</strong> ₹{totalRevenue.toLocaleString()}</p>
          </div>
        </>
      )}
    </PageContainer>
  );
}
