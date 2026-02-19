import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../../api/axios';

export default function OrganizerDashboard() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  function fetchEvents() {
    setLoading(true);
    api.get('/events/organizer/my-events')
      .then((res) => {
        setEvents(res.data.events);
      })
      .catch((err) => {
        setError(err.response?.data?.message || 'Failed to load events.');
      })
      .finally(() => {
        setLoading(false);
      });
  }

  useEffect(() => {
    fetchEvents();
  }, []);

  async function publishEvent(eventId) {
    try {
      await api.patch(`/events/${eventId}`, { status: 'Published' });
      fetchEvents();
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to publish event.');
    }
  }

  if (loading) return <p>Loading events...</p>;
  if (error) return <p style={{ color: 'red' }}>{error}</p>;

  const totalRegistrations = events.reduce((sum, e) => sum + (e.registrations ?? 0), 0);
  const totalRevenue = events.reduce(
    (sum, e) => sum + (e.revenue ?? (e.registrations ?? 0) * (e.registrationFee ?? 0)),
    0
  );

  return (
    <div>
      <h2>My Events</h2>
      <Link to="/organizer/create">+ Create Event</Link>

      {events.length === 0 ? (
        <p>No events found.</p>
      ) : (
        <>
          <table border="1" cellPadding="8" cellSpacing="0" style={{ marginTop: '1rem', borderCollapse: 'collapse' }}>
            <thead>
              <tr>
                <th>Title</th>
                <th>Type</th>
                <th>Start Date</th>
                <th>Registration Deadline</th>
                <th>Status</th>
                <th>Registrations</th>
                <th>Revenue (₹)</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {events.map((event) => {
                const regs = event.registrations ?? 0;
                const rev = event.revenue ?? regs * (event.registrationFee ?? 0);
                return (
                  <tr key={event._id}>
                    <td>{event.title}</td>
                    <td>{event.eventType}</td>
                    <td>{new Date(event.startDate).toLocaleDateString()}</td>
                    <td>{new Date(event.registrationDeadline).toLocaleDateString()}</td>
                    <td>{event.status}</td>
                    <td>{regs}</td>
                    <td>₹{rev.toLocaleString()}</td>
                    <td>
                      <Link to={`/organizer/events/${event._id}`}>View</Link>
                      {' | '}
                      <Link to={`/organizer/edit/${event._id}`}>Edit</Link>
                      {event.status === 'Draft' && (
                        <>
                          {' | '}
                          <button type="button" onClick={() => publishEvent(event._id)}>
                            Publish Event
                          </button>
                        </>
                      )}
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
        </>
      )}
    </div>
  );
}
