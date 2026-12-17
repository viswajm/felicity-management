import React, { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import PageContainer from '../../components/ui/PageContainer';
import StatusDot from '../../components/ui/StatusDot';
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

function getEventTone(status) {
  if (status === 'Ongoing') return 'live';
  if (status === 'Published') return 'success';
  if (status === 'Completed') return 'neutral';
  return 'info';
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
        setRegSuccess('Successfully registered.');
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
      setPaymentProofSuccess('Payment proof uploaded. Awaiting organizer approval.');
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
  const capacityPct = event.registrationLimit
    ? Math.min(100, Math.round((registrationCount / event.registrationLimit) * 100))
    : 0;

  return (
    <PageContainer>
      <button type="button" className="back-link" onClick={() => navigate(-1)}>
        Back to events
      </button>

      <div className="detail-layout">
        {/* Left Main Content */}
        <div style={{ minWidth: 0 }}>
          <div className="card mb-2">
            <div className="flex items-center gap-2 mb-1">
              <StatusDot label={event.status} tone={getEventTone(event.status)} />
              <span className="badge">{event.eventType}</span>
            </div>
            <h1 className="page-title" style={{ marginBottom: '0.75rem' }}>{event.title}</h1>
            <p className="detail-prose">{event.description || 'No description provided.'}</p>

            {event.tags?.length > 0 && (
              <div className="flex flex-wrap gap-1 mt-2">
                {event.tags.map((tag) => (
                  <span key={tag} className="badge">{tag}</span>
                ))}
              </div>
            )}
          </div>

          {event.eventType === 'Merchandise' && variants.length > 0 && (
            <div className="mb-2">
              <h2 className="page-subtitle" style={{ marginTop: '1.25rem' }}>Available variants</h2>
              <div className="table-wrapper">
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
            </div>
          )}

          {canRegister && (
            <div className="action-box">
              <h4>{event.eventType === 'Merchandise' ? 'Place merchandise order' : 'Register for event'}</h4>

              {event.eventType === 'Normal' && event.customFormSchema?.length > 0 && (
                <fieldset>
                  <legend>Registration form</legend>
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
                      onChange={(e) => setQuantity(e.target.value)} style={{ width: '110px' }} />
                  </div>
                </div>
              )}

              <button type="button" className="btn btn-primary" onClick={handleRegister} disabled={registering}>
                {registering ? 'Registering…' : 'Register for event'}
              </button>
            </div>
          )}

          {showPaymentProofUpload && (
            <div className="action-box">
              <h4>Upload payment proof</h4>
              {currentRegistration?.paymentProofUrl && (
                <p className="text-secondary mb-1" style={{ fontSize: '0.875rem' }}>
                  Existing proof uploaded. Upload a new image to replace it.
                </p>
              )}
              <div className="form-group">
                <label className="form-label">Payment receipt image</label>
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
                {uploadingProof ? 'Uploading…' : 'Upload proof'}
              </button>
              {paymentProofError && <div className="alert alert-error mt-2">{paymentProofError}</div>}
              {paymentProofSuccess && <div className="alert alert-success mt-2">{paymentProofSuccess}</div>}
            </div>
          )}

          {regError && <div className="alert alert-error mt-2">{regError}</div>}
          {regSuccess && <div className="alert alert-success mt-2">{regSuccess}</div>}

          {event.status !== 'Draft' && (
            <DiscussionForum
              eventId={id}
              isOrganizer={false}
              isRegistered={isRegistered}
            />
          )}
        </div>

        {/* Sticky Right Summary Rail */}
        <aside className="detail-sidebar">
          <h2 style={{ fontSize: '1rem', fontWeight: 600, marginBottom: '1rem' }}>Event summary</h2>
          <div className="detail-kv-list">
            <div className="detail-kv-row"><span className="detail-kv-label">Organizer</span><span className="detail-kv-value">{getOrganizerName(event.organizer)}</span></div>
            <div className="detail-kv-row"><span className="detail-kv-label">Starts (IST)</span><span className="detail-kv-value">{formatDate(event.startDate)}</span></div>
            <div className="detail-kv-row"><span className="detail-kv-label">Ends (IST)</span><span className="detail-kv-value">{formatDate(event.endDate)}</span></div>
            <div className="detail-kv-row"><span className="detail-kv-label">Deadline (IST)</span><span className="detail-kv-value">{formatDate(event.registrationDeadline)}</span></div>
            <div className="detail-kv-row"><span className="detail-kv-label">Eligibility</span><span className="detail-kv-value">{event.eligibility || '—'}</span></div>
            <div className="detail-kv-row"><span className="detail-kv-label">Fee</span><span className="detail-kv-value">{Number(event.registrationFee || 0) > 0 ? `₹${event.registrationFee}` : 'Free'}</span></div>
          </div>

          <div className="mb-2">
            <div className="flex" style={{ justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--ink-secondary)' }}>
              <span>Capacity</span>
              <span>{registrationCount}{event.registrationLimit ? ` / ${event.registrationLimit}` : ''}</span>
            </div>
            {event.registrationLimit > 0 && (
              <div className="capacity-bar-track">
                <div className="capacity-bar-fill" style={{ width: `${capacityPct}%` }} />
              </div>
            )}
          </div>

          {isRegistered ? (
            <div className="mt-2">
              <div className="alert alert-success" style={{ marginBottom: '0.75rem' }}>
                <div><strong>Registered</strong></div>
                {isPaidEvent && (
                  <div style={{ fontSize: '0.82rem', marginTop: '0.2rem' }}>
                    Payment status: <strong>{paymentApprovalStatus || 'Pending'}</strong>
                  </div>
                )}
              </div>
              {event.startDate && event.endDate && (
                <div>
                  <p className="form-label mb-1">Add to calendar</p>
                  <div className="btn-group">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline"
                      onClick={() => downloadICS(event, currentRegistration)}
                    >
                      .ics
                    </button>
                    <a
                      href={googleCalendarUrl(event)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm btn-outline"
                    >
                      Google
                    </a>
                    <a
                      href={outlookCalendarUrl(event)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn btn-sm btn-outline"
                    >
                      Outlook
                    </a>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              {deadlinePassed && <p className="text-muted mt-2" style={{ fontSize: '0.875rem' }}>Registration deadline has passed.</p>}
              {limitReached && !deadlinePassed && <p className="text-muted mt-2" style={{ fontSize: '0.875rem' }}>Registration limit reached.</p>}
            </>
          )}
        </aside>
      </div>
    </PageContainer>
  );
}
