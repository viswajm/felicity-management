import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import PageContainer from '../../components/ui/PageContainer';
import DiscussionForum from '../../components/DiscussionForum';
import { downloadICS, googleCalendarUrl, outlookCalendarUrl } from '../../utils/calendar';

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

function formatDate(dateStr) {
  return formatUtcPlus530DateTime(dateStr);
}

function getOrganizerName(organizer) {
  if (!organizer) return '—';
  return organizer.organizerProfile?.organizationName || organizer.email || '—';
}

function isBlank(value) {
  return value === undefined || value === null || String(value).trim() === '';
}

function validateCustomFormSchema(schema, responses) {
  for (const field of (schema || [])) {
    const value = responses[field.label];
    const options = (field.options || []).filter(Boolean);

    if (field.fieldType === 'checkbox') {
      if (options.length > 0) {
        const selected = Array.isArray(value) ? value : [];
        if (field.required && selected.length === 0) {
          return `${field.label} is required.`;
        }
      } else if (field.required && !value) {
        return `${field.label} is required.`;
      }
      continue;
    }

    if ((field.fieldType === 'dropdown' || field.fieldType === 'radio') && field.required && isBlank(value)) {
      return `${field.label} is required.`;
    }

    if ((field.fieldType === 'text' || field.fieldType === 'textarea' || field.fieldType === 'number' || field.fieldType === 'file') && field.required && isBlank(value)) {
      return `${field.label} is required.`;
    }
  }

  return null;
}

function getVariantLabel(variant) {
  if (typeof variant === 'string') return variant;
  if (variant?.name) return variant.name;

  const parts = [variant?.size, variant?.color].filter(Boolean);
  return parts.length > 0 ? parts.join(' - ') : 'Variant';
}

function getVariantStock(variant) {
  if (typeof variant === 'string') return '—';
  if (variant?.stockQuantity != null) return variant.stockQuantity;
  if (variant?.stock != null) return variant.stock;
  return '—';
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
  const [currentRegistration, setCurrentRegistration] = useState(null);
  const [paymentProofFile, setPaymentProofFile] = useState(null);
  const [uploadingProof, setUploadingProof] = useState(false);
  const [paymentProofError, setPaymentProofError] = useState('');
  const [paymentProofSuccess, setPaymentProofSuccess] = useState('');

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
          setCurrentRegistration(res.data.myRegistration || null);
          setIsRegistered(Boolean(res.data.myRegistration) || (res.data.isRegistered ?? false));
        }
      })
      .catch((err) => { if (!cancelled) setError(err.response?.data?.message || 'Failed to load event.'); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  function handleFormChange(label, value) {
    setFormResponses((prev) => ({ ...prev, [label]: value }));
  }

  function handleCheckboxOptionChange(label, option, checked) {
    setFormResponses((prev) => {
      const current = Array.isArray(prev[label]) ? prev[label] : [];
      const next = checked
        ? Array.from(new Set([...current, option]))
        : current.filter((item) => item !== option);
      return { ...prev, [label]: next };
    });
  }

  async function handleRegister() {
    setRegError('');
    setRegSuccess('');
    setRegistering(true);
    try {
      const body = { eventId: id };
      if (event.eventType === 'Normal' && event.customFormSchema?.length > 0) {
        const validationError = validateCustomFormSchema(event.customFormSchema, formResponses);
        if (validationError) {
          setRegError(validationError);
          setRegistering(false);
          return;
        }
        body.formResponses = formResponses;
      }
      if (event.eventType === 'Merchandise') {
        if (variants.length > 0 && selectedVariant === '') {
          setRegError('Please select a merchandise variant.');
          setRegistering(false);
          return;
        }

        const variantObject = variants.length > 0 ? variants[Number(selectedVariant)] : null;
        const qty = Number(quantity);
        body.merchandiseVariant = variantObject || selectedVariant;
        body.quantity = qty;
        body.merchandiseDetails = { variant: variantObject || selectedVariant, quantity: qty };
      }
      const registrationResponse = await api.post('/participants/register-event', body);
      const newRegistration = registrationResponse.data?.registration || null;
      setIsRegistered(true);
      setRegistrationCount((c) => c + 1);
      setCurrentRegistration(newRegistration);
      if (Number(event.registrationFee || 0) > 0) {
        setRegSuccess('Registration submitted. Upload payment proof to proceed for approval.');
      } else {
        setRegSuccess('Successfully registered!');
      }
    } catch (err) {
      setRegError(err.response?.data?.message || 'Registration failed.');
    } finally {
      setRegistering(false);
    }
  }

  async function handleUploadPaymentProof() {
    setPaymentProofError('');
    setPaymentProofSuccess('');

    if (!currentRegistration?.id) {
      setPaymentProofError('Registration not found. Please refresh and try again.');
      return;
    }

    if (!paymentProofFile) {
      setPaymentProofError('Please choose a payment proof image.');
      return;
    }

    try {
      setUploadingProof(true);
      const formData = new FormData();
      formData.append('paymentProof', paymentProofFile);

      const response = await api.post(
        `/participants/registrations/${currentRegistration.id}/payment-proof`,
        formData,
        { headers: { 'Content-Type': 'multipart/form-data' } }
      );

      const updatedRegistration = response.data?.registration || {};
      setCurrentRegistration((prev) => ({ ...prev, ...updatedRegistration }));
      setPaymentProofSuccess('Payment proof uploaded successfully. Awaiting organizer approval.');
      setPaymentProofFile(null);
    } catch (err) {
      setPaymentProofError(err.response?.data?.message || 'Failed to upload payment proof.');
    } finally {
      setUploadingProof(false);
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;
  if (!event) return null;

  const deadlinePassed = event.registrationDeadline && new Date(event.registrationDeadline) < new Date();
  const limitReached = event.registrationLimit && registrationCount >= event.registrationLimit;
  const isPaidEvent = Number(event.registrationFee || 0) > 0;
  const canRegister = !isRegistered && !deadlinePassed && !limitReached && event.status !== 'Completed' && event.status !== 'Cancelled';
  const paymentApprovalStatus = currentRegistration?.paymentApprovalStatus;
  const showPaymentProofUpload = isPaidEvent
    && isRegistered
    && paymentApprovalStatus !== 'Approved';
  const merchandiseDetails = event.merchandiseDetails || {};
  const variants = merchandiseDetails.variants || [];

  return (
    <PageContainer width="narrow">
      <button type="button" className="btn btn-outline mb-2" onClick={() => navigate(-1)}>← Back</button>

      <h1 className="page-title" style={{ marginBottom: '0.5rem' }}>{event.title}</h1>
      <p className="text-secondary mb-2">
        <span className={`badge ${event.status === 'Published' ? 'badge-success' : 'badge-info'}`}>{event.status}</span>
        {' · '}
        <span className={`badge ${event.eventType === 'Normal' ? 'badge-info' : 'badge-warning'}`}>{event.eventType}</span>
      </p>

      <table className="detail-table">
        <tbody>
          <tr><td className="detail-label">Organizer</td><td className="detail-value">{getOrganizerName(event.organizer)}</td></tr>
          <tr><td className="detail-label">Start Date (UTC+5:30)</td><td className="detail-value">{formatDate(event.startDate)}</td></tr>
          <tr><td className="detail-label">End Date (UTC+5:30)</td><td className="detail-value">{formatDate(event.endDate)}</td></tr>
          <tr><td className="detail-label">Registration Deadline (UTC+5:30)</td><td className="detail-value">{formatDate(event.registrationDeadline)}</td></tr>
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
                    <td>{getVariantLabel(v)}</td>
                    <td>₹{v.price ?? event.registrationFee ?? 0}</td>
                    <td>{getVariantStock(v)}</td>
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
        {isRegistered && (
          <>
            <div className="alert alert-success">
              ✓ You are registered for this event.
              {isPaidEvent && (
                <span>
                  {' '}Payment approval status:{' '}
                  <strong>{paymentApprovalStatus || 'Pending'}</strong>
                </span>
              )}
            </div>
            {event.startDate && event.endDate && (
              <div className="action-box mt-2">
                <h4>Add to Calendar</h4>
                <div className="flex" style={{ gap: '0.75rem', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => downloadICS(event, currentRegistration)}
                  >
                    ⬇ Download .ics
                  </button>
                  <a
                    href={googleCalendarUrl(event)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline"
                  >
                    📅 Google Calendar
                  </a>
                  <a
                    href={outlookCalendarUrl(event)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-outline"
                  >
                    📅 Outlook
                  </a>
                </div>
              </div>
            )}
          </>
        )}

        {canRegister && (
          <div className="action-box">
            <h4>Register</h4>

            {event.eventType === 'Normal' && event.customFormSchema?.length > 0 && (
              <fieldset style={{ marginBottom: '1rem' }}>
                <legend>Registration Form</legend>
                {[...event.customFormSchema]
                  .sort((a, b) => (a.order ?? 0) - (b.order ?? 0))
                  .map((field, fieldIndex) => (
                    <div className="form-group" key={`${field.label}-${fieldIndex}`}>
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
                        (field.options || []).length > 0 ? (
                          <div style={{ display: 'grid', gap: '0.5rem' }}>
                            {(field.options || []).map((opt) => (
                              <label className="checkbox-label" key={`${field.label}-${opt}`}>
                                <input
                                  type="checkbox"
                                  checked={Array.isArray(formResponses[field.label]) && formResponses[field.label].includes(opt)}
                                  onChange={(e) => handleCheckboxOptionChange(field.label, opt, e.target.checked)}
                                />
                                {opt}
                              </label>
                            ))}
                          </div>
                        ) : (
                          <label className="checkbox-label">
                            <input type="checkbox" checked={!!formResponses[field.label]}
                              onChange={(e) => handleFormChange(field.label, e.target.checked)} />
                            Yes
                          </label>
                        )
                      )}
                      {field.fieldType === 'textarea' && (
                        <textarea className="textarea" value={formResponses[field.label] || ''}
                          onChange={(e) => handleFormChange(field.label, e.target.value)} required={field.required} />
                      )}
                      {field.fieldType === 'number' && (
                        <input className="input" type="number" value={formResponses[field.label] ?? ''}
                          onChange={(e) => handleFormChange(field.label, e.target.value)} required={field.required} />
                      )}
                      {field.fieldType === 'radio' && (
                        <div style={{ display: 'grid', gap: '0.5rem' }}>
                          {(field.options || []).map((opt) => (
                            <label key={`${field.label}-${opt}`} className="checkbox-label">
                              <input
                                type="radio"
                                name={`radio-${field.label}`}
                                value={opt}
                                checked={formResponses[field.label] === opt}
                                onChange={(e) => handleFormChange(field.label, e.target.value)}
                              />
                              {opt}
                            </label>
                          ))}
                        </div>
                      )}
                      {field.fieldType === 'file' && (
                        <input
                          className="input"
                          type="file"
                          onChange={(e) => handleFormChange(field.label, e.target.files?.[0]?.name || '')}
                        />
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
                      {variants.map((v, i) => <option key={i} value={String(i)}>{getVariantLabel(v)}</option>)}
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
        {showPaymentProofUpload && (
          <div className="action-box mt-2">
            <h4>Upload Payment Proof</h4>
            {currentRegistration?.paymentProofUrl && (
              <p className="text-secondary" style={{ marginBottom: '0.75rem' }}>
                Existing proof uploaded. Upload a new image to replace it.
              </p>
            )}
            <div className="form-group">
              <label className="form-label">Payment Screenshot / Receipt</label>
              <input
                className="input"
                type="file"
                accept="image/*"
                onChange={(e) => setPaymentProofFile(e.target.files?.[0] || null)}
              />
            </div>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleUploadPaymentProof}
              disabled={uploadingProof}
            >
              {uploadingProof ? 'Uploading…' : 'Upload Proof'}
            </button>
            {paymentProofError && <div className="alert alert-error mt-2">{paymentProofError}</div>}
            {paymentProofSuccess && <div className="alert alert-success mt-2">{paymentProofSuccess}</div>}
          </div>
        )}
        {regError && <div className="alert alert-error mt-2">{regError}</div>}
        {regSuccess && <div className="alert alert-success mt-2">{regSuccess}</div>}
      </div>

      {/* Discussion Forum */}
      {event.status !== 'Draft' && (
        <div className="mt-3">
          <DiscussionForum
            eventId={id}
            isOrganizer={false}
            isRegistered={isRegistered}
          />
        </div>
      )}
    </PageContainer>
  );
}
