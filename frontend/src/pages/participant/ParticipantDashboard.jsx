import React, { useEffect, useState } from 'react';
import api from '../../api/axios';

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

const DASHBOARD_CATEGORIES = ['upcoming', 'normal', 'merchandise', 'completed', 'cancelledOrRejected'];

/** Deduplicate registrations across all dashboard categories by ticketId. */
function buildRegistrationsFromDashboard(dashboardData) {
  const seen = new Set();
  const all = [];
  for (const cat of DASHBOARD_CATEGORIES) {
    for (const reg of dashboardData[cat] || []) {
      if (reg.ticketId && !seen.has(reg.ticketId)) {
        seen.add(reg.ticketId);
        all.push(reg);
      }
    }
  }
  return all;
}

/** Collect registered event IDs from the deduplicated registration list. */
function buildRegisteredSet(registrations) {
  const ids = new Set();
  for (const reg of registrations) {
    const eventId = reg.event?._id || reg.event;
    if (eventId) ids.add(String(eventId));
  }
  return ids;
}

export default function ParticipantDashboard() {
  const [events, setEvents] = useState([]);
  const [registeredIds, setRegisteredIds] = useState(new Set());
  const [registering, setRegistering] = useState(null); // eventId currently in-flight
  const [rowErrors, setRowErrors] = useState({}); // eventId → error message
  const [tickets, setTickets] = useState({}); // eventId → { ticketId, qrCode }
  const [myRegistrations, setMyRegistrations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;

    async function fetchData() {
      try {
        const [eventsRes, dashboardRes] = await Promise.all([
          api.get('/events'),
          api.get('/participants/dashboard'),
        ]);
        if (!cancelled) {
          const registrations = buildRegistrationsFromDashboard(dashboardRes.data);
          setEvents(eventsRes.data.events || []);
          setMyRegistrations(registrations);
          setRegisteredIds(buildRegisteredSet(registrations));
        }
      } catch (err) {
        if (!cancelled) {
          setError(err.response?.data?.message || 'Failed to load data.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    fetchData();
    return () => { cancelled = true; };
  }, []);

  async function handleRegister(eventId) {
    // Clear any previous error for this row
    setRowErrors((prev) => { const next = { ...prev }; delete next[eventId]; return next; });

    // Optimistic update
    setRegisteredIds((prev) => new Set([...prev, String(eventId)]));
    setRegistering(eventId);

    try {
      const res = await api.post('/participants/register-event', { eventId });
      const { registration } = res.data;
      if (registration?.ticketId) {
        setTickets((prev) => ({
          ...prev,
          [String(eventId)]: {
            ticketId: registration.ticketId,
            qrCode: registration.qrCode || null,
          },
        }));
        // Append to My Registrations immediately (optimistic)
        setMyRegistrations((prev) => [
          { ticketId: registration.ticketId, qrCode: registration.qrCode || null, registrationDate: new Date().toISOString(), event: events.find((e) => String(e._id) === String(eventId)) },
          ...prev,
        ]);
      }
    } catch (err) {
      // Revert optimistic update
      setRegisteredIds((prev) => {
        const next = new Set(prev);
        next.delete(String(eventId));
        return next;
      });
      const msg = err.response?.data?.message || 'Registration failed. Please try again.';
      setRowErrors((prev) => ({ ...prev, [eventId]: msg }));
    } finally {
      setRegistering(null);
    }
  }

  if (loading) {
    return <p>Loading events…</p>;
  }

  if (error) {
    return <p role="alert">Error: {error}</p>;
  }

  if (events.length === 0) {
    return <p>No events available at this time.</p>;
  }

  return (
    <div>
      <h1>Events</h1>

      <table>
        <thead>
          <tr>
            <th>Event Name</th>
            <th>Type</th>
            <th>Start Date</th>
            <th>Registration Deadline</th>
            <th>Organizer</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {events.map((event) => {
            const id = String(event._id);
            const isRegistered = registeredIds.has(id);
            const isPending = registering === event._id;
            const rowError = rowErrors[event._id];
            const ticket = tickets[id];
            return (
              <React.Fragment key={event._id}>
                <tr>
                  <td>{event.title}</td>
                  <td>{event.eventType}</td>
                  <td>{formatDate(event.startDate)}</td>
                  <td>{formatDate(event.registrationDeadline)}</td>
                  <td>{getOrganizerName(event.organizer)}</td>
                  <td>
                    {isRegistered ? (
                      <span>Registered</span>
                    ) : (
                      <>
                        <button
                          onClick={() => handleRegister(event._id)}
                          disabled={isPending}
                        >
                          {isPending ? 'Registering…' : 'Register'}
                        </button>
                        {rowError && (
                          <p role="alert" style={{ margin: '4px 0 0', color: 'red' }}>
                            {rowError}
                          </p>
                        )}
                      </>
                    )}
                  </td>
                </tr>
                {ticket && (
                  <tr>
                    <td colSpan={6}>
                      <p><strong>Ticket ID:</strong> {ticket.ticketId}</p>
                      {ticket.qrCode && (
                        <img
                          src={ticket.qrCode}
                          alt="QR Code"
                          width={128}
                          height={128}
                        />
                      )}
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>

      <hr />

      <h2>My Registrations</h2>
      {myRegistrations.length === 0 ? (
        <p>No registrations yet.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Event Name</th>
              <th>Ticket ID</th>
              <th>Registered On</th>
              <th>QR Code</th>
            </tr>
          </thead>
          <tbody>
            {myRegistrations.map((reg) => {
              const eventName = reg.event?.title || '—';
              return (
                <tr key={reg.ticketId}>
                  <td>{eventName}</td>
                  <td>{reg.ticketId}</td>
                  <td>{formatDate(reg.registrationDate)}</td>
                  <td>
                    {reg.qrCode ? (
                      <img src={reg.qrCode} alt="QR Code" width={80} height={80} />
                    ) : (
                      <span>—</span>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
