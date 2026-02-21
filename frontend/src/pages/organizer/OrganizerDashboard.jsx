import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';

function formatDate(d) {
  if (!d) return '—';
  return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function OrganizerDashboard() {
  const { user } = useAuth();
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
    <div>
      <div className="flex items-center" style={{ justifyContent: 'space-between', marginBottom: '1.5rem', flexWrap: 'wrap', gap: '1rem' }}>
        <h2 className="page-title" style={{ marginBottom: 0 }}>
            {user?.displayName ? `Welcome back, ${user.displayName}!` : 'My Events'}
          </h2>
        <Link to="/organizer/create" className="btn btn-primary">+ Create Event</Link>
      </div>

      {events.length === 0 ? (
        <EmptyState message="No events yet. Create your first event!" icon="🎉" />
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Title</th>
                <th>Type</th>
                <th>Start Date</th>
                <th>Deadline</th>
                <th>Status</th>
                <th>Regs</th>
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
                    <td><strong>{event.title}</strong></td>
                    <td><span className={`badge ${event.eventType === 'Normal' ? 'badge-info' : 'badge-warning'}`}>{event.eventType}</span></td>
                    <td>{formatDate(event.startDate)}</td>
                    <td>{formatDate(event.registrationDeadline)}</td>
                    <td><span className={`badge ${event.status === 'Published' ? 'badge-success' : event.status === 'Draft' ? 'badge-info' : 'badge-warning'}`}>{event.status}</span></td>
                    <td>{regs}</td>
                    <td>₹{rev.toLocaleString()}</td>
                    <td>
                      <div className="btn-group">
                        <Link to={`/organizer/events/${event._id}`} className="btn btn-sm btn-outline">View</Link>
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
            <tfoot>
              <tr>
                <td colSpan={5}><strong>Total</strong></td>
                <td><strong>{totalRegistrations}</strong></td>
                <td><strong>₹{totalRevenue.toLocaleString()}</strong></td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
