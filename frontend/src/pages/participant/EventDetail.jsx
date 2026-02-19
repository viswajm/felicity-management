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

  // Custom form responses (for Normal events)
  const [formResponses, setFormResponses] = useState({});

  // Merchandise selections
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);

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

  function handleFormChange(label, value) {
    setFormResponses((prev) => ({ ...prev, [label]: value }));
  }

  async function handleRegister() {
    setRegError('');
    setRegSuccess('');
    setRegistering(true);
    try {
      const body = { eventId: id };

      // Attach custom form responses for Normal events
      if (event.eventType === 'Normal' && event.customFormSchema?.length > 0) {
        body.formResponses = formResponses;
      }

      // Attach merchandise details for Merchandise events
      if (event.eventType === 'Merchandise') {
        body.merchandiseDetails = {
          variant: selectedVariant,
          quantity: Number(quantity),
        };
      }

      await api.post('/participants/register-event', body);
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

  // Merchandise stock info
  const merchandiseDetails = event.merchandiseDetails || {};
  const variants = merchandiseDetails.variants || [];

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

      {/* Merchandise details */}
      {event.eventType === 'Merchandise' && variants.length > 0 && (
        <>
          <h3>Merchandise Variants</h3>
          <table style={{ borderCollapse: 'collapse', marginBottom: 12, width: '100%' }}>
            <thead>
              <tr>
                <th style={{ padding: 4, textAlign: 'left' }}>Variant</th>
                <th style={{ padding: 4, textAlign: 'left' }}>Price</th>
                <th style={{ padding: 4, textAlign: 'left' }}>Stock</th>
              </tr>
            </thead>
            <tbody>
              {variants.map((v, i) => (
                <tr key={i}>
                  <td style={{ padding: 4 }}>{v.name || v}</td>
                  <td style={{ padding: 4 }}>₹{v.price ?? event.registrationFee ?? 0}</td>
                  <td style={{ padding: 4 }}>{v.stock != null ? v.stock : '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}

      {event.eventType === 'Merchandise' && Object.keys(merchandiseDetails).length > 0 && variants.length === 0 && (
        <>
          <h3>Merchandise Details</h3>
          <pre style={{ background: '#f5f5f5', padding: '10px', borderRadius: '4px' }}>
            {JSON.stringify(merchandiseDetails, null, 2)}
          </pre>
        </>
      )}

      {/* Registration section */}
      <div style={{ marginTop: '20px' }}>
        {isRegistered && <p style={{ color: 'green' }}>✓ You are registered for this event.</p>}

        {canRegister && (
          <div style={{ border: '1px solid #e2e8f0', padding: 16, borderRadius: 8, marginBottom: 12 }}>
            <h4 style={{ marginTop: 0 }}>Register</h4>

            {/* Custom form for Normal events */}
            {event.eventType === 'Normal' && event.customFormSchema?.length > 0 && (
              <fieldset style={{ marginBottom: 12 }}>
                <legend>Registration Form</legend>
                {event.customFormSchema
                  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
                  .map((field) => (
                    <div key={field.label} style={{ marginBottom: 8 }}>
                      <label><strong>{field.label}</strong>{field.required && ' *'}</label><br />
                      {field.fieldType === 'text' && (
                        <input
                          value={formResponses[field.label] || ''}
                          onChange={(e) => handleFormChange(field.label, e.target.value)}
                          required={field.required}
                        />
                      )}
                      {field.fieldType === 'dropdown' && (
                        <select
                          value={formResponses[field.label] || ''}
                          onChange={(e) => handleFormChange(field.label, e.target.value)}
                          required={field.required}
                        >
                          <option value="">Select…</option>
                          {(field.options || []).map((opt) => (
                            <option key={opt} value={opt}>{opt}</option>
                          ))}
                        </select>
                      )}
                      {field.fieldType === 'checkbox' && (
                        <input
                          type="checkbox"
                          checked={!!formResponses[field.label]}
                          onChange={(e) => handleFormChange(field.label, e.target.checked)}
                        />
                      )}
                    </div>
                  ))}
              </fieldset>
            )}

            {/* Merchandise variant + quantity */}
            {event.eventType === 'Merchandise' && (
              <div style={{ marginBottom: 12 }}>
                {variants.length > 0 && (
                  <div style={{ marginBottom: 8 }}>
                    <label><strong>Variant</strong></label><br />
                    <select value={selectedVariant} onChange={(e) => setSelectedVariant(e.target.value)} required>
                      <option value="">Select variant…</option>
                      {variants.map((v, i) => (
                        <option key={i} value={v.name || v}>{v.name || v}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div>
                  <label><strong>Quantity</strong></label><br />
                  <input type="number" min={1} value={quantity} onChange={(e) => setQuantity(e.target.value)} style={{ width: 80 }} />
                </div>
              </div>
            )}

            <button type="button" onClick={handleRegister} disabled={registering} style={{ padding: '8px 18px' }}>
              {registering ? 'Registering…' : 'Register'}
            </button>
          </div>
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
