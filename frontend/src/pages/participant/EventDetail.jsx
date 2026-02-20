import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';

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

  const [formResponses, setFormResponses] = useState({});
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
      .catch((err) => { if (!cancelled) setError(err.response?.data?.message || 'Failed to load event.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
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
      if (event.eventType === 'Normal' && event.customFormSchema?.length > 0) {
        body.formResponses = formResponses;
      }
      if (event.eventType === 'Merchandise') {
        body.merchandiseDetails = { variant: selectedVariant, quantity: Number(quantity) };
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

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;
  if (!event) return null;

  const deadlinePassed = event.registrationDeadline && new Date(event.registrationDeadline) < new Date();
  const limitReached = event.registrationLimit && registrationCount >= event.registrationLimit;
  const canRegister = !isRegistered && !deadlinePassed && !limitReached && event.status !== 'Completed' && event.status !== 'Cancelled';
  const merchandiseDetails = event.merchandiseDetails || {};
  const variants = merchandiseDetails.variants || [];

  return (
    <div className="page-container-narrow" style={{ padding: 0 }}>
      <button type="button" className="btn btn-outline mb-2" onClick={() => navigate(-1)}>← Back</button>

      <h2 className="page-title" style={{ marginBottom: '0.5rem' }}>{event.title}</h2>
      <p className="text-secondary mb-2">
        <span className={`badge ${event.status === 'Published' ? 'badge-success' : 'badge-info'}`}>{event.status}</span>
        {' · '}
        <span className={`badge ${event.eventType === 'Normal' ? 'badge-info' : 'badge-warning'}`}>{event.eventType}</span>
      </p>

      <table className="detail-table">
        <tbody>
          <tr><td className="detail-label">Organizer</td><td className="detail-value">{getOrganizerName(event.organizer)}</td></tr>
          <tr><td className="detail-label">Start Date</td><td className="detail-value">{formatDate(event.startDate)}</td></tr>
          <tr><td className="detail-label">End Date</td><td className="detail-value">{formatDate(event.endDate)}</td></tr>
          <tr><td className="detail-label">Registration Deadline</td><td className="detail-value">{formatDate(event.registrationDeadline)}</td></tr>
          <tr><td className="detail-label">Registration Fee</td><td className="detail-value">{event.registrationFee != null ? `₹${event.registrationFee}` : '—'}</td></tr>
          <tr><td className="detail-label">Eligibility</td><td className="detail-value">{event.eligibility || '—'}</td></tr>
          <tr><td className="detail-label">Tags</td><td className="detail-value">{(event.tags || []).join(', ') || '—'}</td></tr>
          <tr><td className="detail-label">Registrations</td><td className="detail-value">{registrationCount}{event.registrationLimit ? ` / ${event.registrationLimit}` : ''}</td></tr>
        </tbody>
      </table>

      <h3 className="page-subtitle">Description</h3>
      <p style={{ whiteSpace: 'pre-wrap', marginBottom: '1.5rem' }}>{event.description || '—'}</p>

      {event.eventType === 'Merchandise' && variants.length > 0 && (
        <>
          <h3 className="page-subtitle">Merchandise Variants</h3>
          <div className="table-wrapper mb-2">
            <table className="table">
              <thead><tr><th>Variant</th><th>Price</th><th>Stock</th></tr></thead>
              <tbody>
                {variants.map((v, i) => (
                  <tr key={i}>
                    <td>{v.name || v}</td>
                    <td>₹{v.price ?? event.registrationFee ?? 0}</td>
                    <td>{v.stock != null ? v.stock : '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {event.eventType === 'Merchandise' && Object.keys(merchandiseDetails).length > 0 && variants.length === 0 && (
        <>
          <h3 className="page-subtitle">Merchandise Details</h3>
          <pre style={{ background: '#f1f5f9', padding: '1rem', borderRadius: 'var(--radius)', fontSize: '0.85rem' }}>
            {JSON.stringify(merchandiseDetails, null, 2)}
          </pre>
        </>
      )}

      <div className="mt-3">
        {isRegistered && <div className="alert alert-success">✓ You are registered for this event.</div>}

        {canRegister && (
          <div className="action-box">
            <h4>Register</h4>

            {event.eventType === 'Normal' && event.customFormSchema?.length > 0 && (
              <fieldset style={{ marginBottom: '1rem' }}>
                <legend>Registration Form</legend>
                {event.customFormSchema
                  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
                  .map((field) => (
                    <div className="form-group" key={field.label}>
                      <label className="form-label">
                        {field.label}{field.required && <span className="form-required"> *</span>}
                      </label>
                      {field.fieldType === 'text' && (
                        <input className="input" value={formResponses[field.label] || ''}
                          onChange={(e) => handleFormChange(field.label, e.target.value)} required={field.required} />
                      )}
                      {field.fieldType === 'dropdown' && (
                        <select className="select" value={formResponses[field.label] || ''}
                          onChange={(e) => handleFormChange(field.label, e.target.value)} required={field.required}>
                          <option value="">Select…</option>
                          {(field.options || []).map((opt) => <option key={opt} value={opt}>{opt}</option>)}
                        </select>
                      )}
                      {field.fieldType === 'checkbox' && (
                        <label className="checkbox-label">
                          <input type="checkbox" checked={!!formResponses[field.label]}
                            onChange={(e) => handleFormChange(field.label, e.target.checked)} />
                          Yes
                        </label>
                      )}
                    </div>
                  ))}
              </fieldset>
            )}

            {event.eventType === 'Merchandise' && (
              <div className="mb-2">
                {variants.length > 0 && (
                  <div className="form-group">
                    <label className="form-label">Variant</label>
                    <select className="select" value={selectedVariant}
                      onChange={(e) => setSelectedVariant(e.target.value)} required>
                      <option value="">Select variant…</option>
                      {variants.map((v, i) => <option key={i} value={v.name || v}>{v.name || v}</option>)}
                    </select>
                  </div>
                )}
                <div className="form-group">
                  <label className="form-label">Quantity</label>
                  <input className="input" type="number" min={1} value={quantity}
                    onChange={(e) => setQuantity(e.target.value)} style={{ width: 100 }} />
                </div>
              </div>
            )}

            <button type="button" className="btn btn-primary" onClick={handleRegister} disabled={registering}>
              {registering ? 'Registering…' : 'Register'}
            </button>
          </div>
        )}

        {deadlinePassed && !isRegistered && <p className="text-muted mt-2">Registration deadline has passed.</p>}
        {limitReached && !isRegistered && <p className="text-muted mt-2">This event is full.</p>}
        {regError && <div className="alert alert-error mt-2">{regError}</div>}
        {regSuccess && <div className="alert alert-success mt-2">{regSuccess}</div>}
      </div>
    </div>
  );
}
