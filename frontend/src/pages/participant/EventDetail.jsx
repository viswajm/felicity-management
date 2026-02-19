import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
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

export default function EventDetail() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [event, setEvent] = useState(null);
  const [registrationCount, setRegistrationCount] = useState(0);
  const [isRegistered, setIsRegistered] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [registering, setRegistering] = useState(false);
  const [regError, setRegError] = useState('');
  const [regSuccess, setRegSuccess] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');

    api.get(`/events/${id}`)
      .then((res) => {
        if (!cancelled) {
          setEvent(res.data.event);
          setRegistrationCount(res.data.registrationCount ?? 0);
          setIsRegistered(res.data.isRegistered ?? false);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.response?.data?.message || 'Failed to load event.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => { cancelled = true; };
  }, [id]);

  async function handleRegister() {
    setRegError('');
    setRegSuccess('');
    setRegistering(true);
    try {
      await api.post('/participants/register-event', { eventId: id });
      setIsRegistered(true);
      setRegistrationCount((c) => c + 1);
      setRegSuccess('Successfully registered!');
    } catch (err) {
      setRegError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setRegistering(false);
    }
  }

  if (loading) return <p>Loading event…</p>;
  if (error) return <p style={{ color: 'red' }}>{error}</p>;
  if (!event) return null;

  const deadlinePassed = event.registrationDeadline && new Date(event.registrationDeadline) < new Date();
  const limitReached = event.registrationLimit && registrationCount >= event.registrationLimit;
  const canRegister = !isRegistered && !deadlinePassed && !limitReached && event.status !== 'Completed' && event.status !== 'Cancelled';

  return (
    <div style={{ maxWidth: '720px' }}>
      <button type="button" onClick={() => navigate(-1)} style={{ marginBottom: '16px' }}>
        ← Back
      </button>

      <h2>{event.title}</h2>
      <p style={{ color: '#555' }}>{event.status} · {event.eventType}</p>

      <table style={{ borderCollapse: 'collapse', marginBottom: '20px', width: '100%' }}>
        <tbody>
          <Row label="Organizer" value={getOrganizerName(event.organizer)} />
          <Row label="Start Date" value={formatDate(event.startDate)} />
          <Row label="End Date" value={formatDate(event.endDate)} />
          <Row label="Registration Deadline" value={formatDate(event.registrationDeadline)} />
          <Row label="Registration Fee" value={event.registrationFee != null ? `₹${event.registrationFee}` : '—'} />
          <Row label="Eligibility" value={event.eligibility || '—'} />
          <Row label="Tags" value={(event.tags || []).join(', ') || '—'} />
          <Row label="Registrations" value={`${registrationCount}${event.registrationLimit ? ` / ${event.registrationLimit}` : ''}`} />
        </tbody>
      </table>

      <h3>Description</h3>
      <p style={{ whiteSpace: 'pre-wrap' }}>{event.description || '—'}</p>

      {event.eventType === 'Merchandise' && event.merchandiseDetails && Object.keys(event.merchandiseDetails).length > 0 && (
        <>
          <h3>Merchandise Details</h3>
          <pre style={{ background: '#f5f5f5', padding: '10px', borderRadius: '4px' }}>
            {JSON.stringify(event.merchandiseDetails, null, 2)}
          </pre>
        </>
      )}

      <div style={{ marginTop: '20px' }}>
        {isRegistered && <p style={{ color: 'green' }}>✓ You are registered for this event.</p>}
        {canRegister && (
          <button type="button" onClick={handleRegister} disabled={registering} style={{ padding: '8px 18px' }}>
            {registering ? 'Registering…' : 'Register'}
          </button>
        )}
        {deadlinePassed && !isRegistered && <p style={{ color: '#888' }}>Registration deadline has passed.</p>}
        {limitReached && !isRegistered && <p style={{ color: '#888' }}>This event is full.</p>}
        {regError && <p style={{ color: 'red' }}>{regError}</p>}
        {regSuccess && <p style={{ color: 'green' }}>{regSuccess}</p>}
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <tr>
      <td style={{ padding: '6px 12px 6px 0', fontWeight: '600', whiteSpace: 'nowrap', verticalAlign: 'top' }}>{label}</td>
      <td style={{ padding: '6px 0', verticalAlign: 'top' }}>{value}</td>
    </tr>
  );
}
