import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import PageContainer from '../../components/ui/PageContainer';

function localDateTimeToUTCISOString(value) {
  if (!value) return '';
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return '';
  return parsed.toISOString();
}

function utcToUtcPlus530LocalInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';

  const istDate = new Date(date.getTime() + 330 * 60 * 1000);
  const y = istDate.getUTCFullYear();
  const m = String(istDate.getUTCMonth() + 1).padStart(2, '0');
  const d = String(istDate.getUTCDate()).padStart(2, '0');
  const hh = String(istDate.getUTCHours()).padStart(2, '0');
  const mm = String(istDate.getUTCMinutes()).padStart(2, '0');
  return `${y}-${m}-${d}T${hh}:${mm}`;
}

const DRAFT_ONLY = ['title', 'eventType', 'eligibility', 'startDate', 'endDate', 'registrationFee'];

function newField() { return { label: '', fieldType: 'text', required: false, options: '' }; }
function newVariant() { return { size: '', color: '', stockQuantity: '' }; }
const OPTION_BASED_FIELD_TYPES = ['dropdown', 'checkbox', 'radio'];

function fieldToEditState(field) {
  return {
    label: field.label || '',
    fieldType: field.fieldType || 'text',
    required: field.required || false,
    options: (field.options || []).join(', '),
  };
}

export default function EditEvent() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    title: '', description: '', eventType: 'Normal', eligibility: 'Open to all',
    registrationDeadline: '', startDate: '', endDate: '', registrationLimit: '', registrationFee: '', tags: '',
  });
  const [customFormFields, setCustomFormFields] = useState([]);
  const [merchandiseDetails, setMerchandiseDetails] = useState({
    itemName: '',
    description: '',
    purchaseLimitPerParticipant: 1,
    variants: [newVariant()],
  });
  const [status, setStatus] = useState('');
  const [registrationCount, setRegistrationCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [formError, setFormError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get(`/events/${id}`)
      .then((res) => {
        const e = res.data.event;
        setStatus(e.status);
        setRegistrationCount(res.data.registrationCount ?? 0);
        setForm({
          title: e.title || '', description: e.description || '', eventType: e.eventType || 'Normal',
          eligibility: e.eligibility || 'Open to all', registrationDeadline: utcToUtcPlus530LocalInput(e.registrationDeadline),
          startDate: utcToUtcPlus530LocalInput(e.startDate), endDate: utcToUtcPlus530LocalInput(e.endDate),
          registrationLimit: e.registrationLimit ?? '', registrationFee: e.registrationFee ?? '',
          tags: Array.isArray(e.tags) ? e.tags.join(', ') : (e.tags || ''),
        });
        // Load custom form fields
        if (e.customFormSchema && e.customFormSchema.length > 0) {
          const sorted = [...e.customFormSchema].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
          setCustomFormFields(sorted.map(fieldToEditState));
        }

        const incomingMerchandise = e.merchandiseDetails || {};
        const normalizedVariants = Array.isArray(incomingMerchandise.variants) && incomingMerchandise.variants.length > 0
          ? incomingMerchandise.variants.map((variant) => ({
            size: variant?.size || '',
            color: variant?.color || '',
            stockQuantity: variant?.stockQuantity ?? '',
          }))
          : [newVariant()];

        setMerchandiseDetails({
          itemName: incomingMerchandise.itemName || '',
          description: incomingMerchandise.description || '',
          purchaseLimitPerParticipant:
            incomingMerchandise.purchaseLimitPerParticipant
            ?? incomingMerchandise.purchaseLimitPerUser
            ?? 1,
          variants: normalizedVariants,
        });
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load event.'))
      .finally(() => setLoading(false));
  }, [id]);

  function isDisabled(field) {
    if (status === 'Ongoing' || status === 'Completed') return true;
    if (status === 'Published' && DRAFT_ONLY.includes(field)) return true;
    return false;
  }

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  // Custom form field management
  function addField() { setCustomFormFields((prev) => [...prev, newField()]); }
  function updateField(index, key, value) {
    setCustomFormFields((prev) => prev.map((f, i) => (i === index ? { ...f, [key]: value } : f)));
  }
  function removeField(index) { setCustomFormFields((prev) => prev.filter((_, i) => i !== index)); }
  function moveUp(index) {
    if (index === 0) return;
    setCustomFormFields((prev) => {
      const next = [...prev]; [next[index - 1], next[index]] = [next[index], next[index - 1]]; return next;
    });
  }
  function moveDown(index) {
    setCustomFormFields((prev) => {
      if (index === prev.length - 1) return prev;
      const next = [...prev]; [next[index], next[index + 1]] = [next[index + 1], next[index]]; return next;
    });
  }

  function updateMerchandiseField(key, value) {
    setMerchandiseDetails((prev) => ({ ...prev, [key]: value }));
  }
  function addVariant() {
    setMerchandiseDetails((prev) => ({ ...prev, variants: [...prev.variants, newVariant()] }));
  }
  function updateVariant(index, key, value) {
    setMerchandiseDetails((prev) => ({
      ...prev,
      variants: prev.variants.map((variant, variantIndex) => (variantIndex === index ? { ...variant, [key]: value } : variant)),
    }));
  }
  function removeVariant(index) {
    setMerchandiseDetails((prev) => ({
      ...prev,
      variants: prev.variants.filter((_, variantIndex) => variantIndex !== index),
    }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setFormError(null);
    setSubmitting(true);
    try {
      const payload = status === 'Published'
        ? {
            description: form.description,
            registrationDeadline: localDateTimeToUTCISOString(form.registrationDeadline),
            registrationLimit: Number(form.registrationLimit),
          }
        : {
            ...form,
            registrationDeadline: localDateTimeToUTCISOString(form.registrationDeadline),
            startDate: localDateTimeToUTCISOString(form.startDate),
            endDate: localDateTimeToUTCISOString(form.endDate),
            registrationLimit: Number(form.registrationLimit),
            registrationFee: Number(form.registrationFee),
          };

      if (status === 'Draft' && registrationCount > 0) {
        delete payload.eligibility;
        delete payload.startDate;
        delete payload.endDate;
      }

      // Include custom form schema if it's a Normal event in Draft status without registrations
      if (form.eventType === 'Normal' && status === 'Draft' && registrationCount === 0) {
        payload.customFormSchema = customFormFields.map((f, i) => ({
          label: f.label,
          fieldType: f.fieldType,
          required: f.required,
          options: OPTION_BASED_FIELD_TYPES.includes(f.fieldType)
            ? f.options.split(',').map((o) => o.trim()).filter(Boolean)
            : [],
          order: i,
        }));
        payload.merchandiseDetails = {};
      }

      if (form.eventType === 'Merchandise' && status === 'Draft') {
        const normalizedVariants = (merchandiseDetails.variants || []).map((variant) => ({
          size: (variant.size || '').trim(),
          color: (variant.color || '').trim(),
          stockQuantity: Number(variant.stockQuantity),
        }));

        if (!(merchandiseDetails.itemName || '').trim()) {
          setFormError('Merchandise item name is required.');
          setSubmitting(false);
          return;
        }
        if (normalizedVariants.length === 0) {
          setFormError('At least one merchandise variant is required.');
          setSubmitting(false);
          return;
        }

        const hasInvalidVariant = normalizedVariants.some((variant) => !variant.size || !variant.color || Number.isNaN(variant.stockQuantity) || variant.stockQuantity < 0);
        if (hasInvalidVariant) {
          setFormError('Each variant must include size, color and stock quantity (>= 0).');
          setSubmitting(false);
          return;
        }

        const purchaseLimit = Number(merchandiseDetails.purchaseLimitPerParticipant);
        if (Number.isNaN(purchaseLimit) || purchaseLimit < 1) {
          setFormError('Purchase limit per participant must be at least 1.');
          setSubmitting(false);
          return;
        }

        payload.customFormSchema = [];
        payload.merchandiseDetails = {
          itemName: (merchandiseDetails.itemName || '').trim(),
          description: (merchandiseDetails.description || '').trim(),
          variants: normalizedVariants,
          purchaseLimitPerParticipant: purchaseLimit,
        };
      }

      await api.put(`/events/${id}`, payload);
      navigate('/organizer');
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to update event.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;

  const fullyLocked = status === 'Ongoing' || status === 'Completed';
  const formFieldsLocked = registrationCount > 0 || status !== 'Draft';
  const merchandiseFieldsLocked = status !== 'Draft' || fullyLocked;

  return (
    <PageContainer title="Edit Event" width="narrow">
      {status && (
        <p className="mb-2">
          <strong>Status:</strong>{' '}
          <span className={`badge ${status === 'Published' ? 'badge-success' : status === 'Draft' ? 'badge-info' : 'badge-warning'}`}>{status}</span>
        </p>
      )}

      {status === 'Published' && (
        <div className="alert alert-warning">
          This event is published. Only description, registration deadline, and registration limit can be changed.
        </div>
      )}

      {fullyLocked && (
        <div className="alert alert-warning">
          This event is {status.toLowerCase()} and cannot be edited.
        </div>
      )}

      {registrationCount > 0 && status === 'Draft' && (
        <div className="alert alert-warning">
          {registrationCount} registration(s) exist. The custom registration form cannot be modified.
        </div>
      )}

      {formError && <div className="alert alert-error">{formError}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label">Title</label>
          <input className="input" name="title" value={form.title} onChange={handleChange} disabled={isDisabled('title')} required />
        </div>
        <div className="form-group">
          <label className="form-label">Description</label>
          <textarea className="textarea" name="description" value={form.description} onChange={handleChange} disabled={isDisabled('description')} required />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
          <div className="form-group">
            <label className="form-label">Event Type</label>
            <select className="select" name="eventType" value={form.eventType} onChange={handleChange} disabled={isDisabled('eventType')}>
              <option value="Normal">Event</option>
              <option value="Merchandise">Merchandise</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Eligibility</label>
            <select className="select" name="eligibility" value={form.eligibility} onChange={handleChange} disabled={isDisabled('eligibility')}>
              <option value="Open to all">Open to all</option>
              <option value="IIIT students only">IIIT students only</option>
              <option value="Non-IIIT students only">Non-IIIT students only</option>
            </select>
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Registration Deadline (UTC+5:30)</label>
          <input className="input" type="datetime-local" name="registrationDeadline" value={form.registrationDeadline}
            onChange={handleChange} disabled={isDisabled('registrationDeadline')} required />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
          <div className="form-group">
            <label className="form-label">Start Date (UTC+5:30)</label>
            <input className="input" type="datetime-local" name="startDate" value={form.startDate}
              onChange={handleChange} disabled={isDisabled('startDate')} required />
          </div>
          <div className="form-group">
            <label className="form-label">End Date (UTC+5:30)</label>
            <input className="input" type="datetime-local" name="endDate" value={form.endDate}
              onChange={handleChange} disabled={isDisabled('endDate')} required />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
          <div className="form-group">
            <label className="form-label">Registration Limit</label>
            <input className="input" type="number" name="registrationLimit" value={form.registrationLimit}
              onChange={handleChange} disabled={isDisabled('registrationLimit')} min="1" required />
          </div>
          <div className="form-group">
            <label className="form-label">Registration Fee (₹)</label>
            <input className="input" type="number" name="registrationFee" value={form.registrationFee}
              onChange={handleChange} disabled={isDisabled('registrationFee')} min="0" required />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Tags (comma-separated)</label>
          <input className="input" name="tags" value={form.tags} onChange={handleChange}
            placeholder="Tech, Literature, Arts, Dance etc." disabled={isDisabled('tags')} />
        </div>

        {/* Custom Form Fields — only for Normal events in Draft status */}
        {form.eventType === 'Normal' && status === 'Draft' && (
          <fieldset className="mt-2">
            <legend>Custom Registration Form</legend>
            {formFieldsLocked && (
              <p className="text-muted" style={{ fontSize: '0.85rem', marginBottom: '0.5rem' }}>
                Form fields are locked because registrations exist.
              </p>
            )}
            {customFormFields.map((field, index) => (
              <div key={index} className="card mb-2" style={{ padding: '1rem', opacity: formFieldsLocked ? 0.6 : 1 }}>
                <div className="form-group">
                  <label className="form-label">Field Label</label>
                  <input className="input" value={field.label}
                    onChange={(e) => updateField(index, 'label', e.target.value)}
                    placeholder="Field label" disabled={formFieldsLocked} />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.5rem', alignItems: 'end' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Type</label>
                    <select className="select" value={field.fieldType}
                      onChange={(e) => updateField(index, 'fieldType', e.target.value)} disabled={formFieldsLocked}>
                      <option value="text">text</option>
                      <option value="dropdown">dropdown</option>
                      <option value="checkbox">checkbox</option>
                      <option value="textarea">textarea</option>
                      <option value="number">number</option>
                      <option value="radio">radio</option>
                      <option value="file">file</option>
                    </select>
                  </div>
                  <label className="checkbox-label" style={{ paddingBottom: '0.5rem' }}>
                    <input type="checkbox" checked={field.required}
                      onChange={(e) => updateField(index, 'required', e.target.checked)} disabled={formFieldsLocked} /> Required
                  </label>
                </div>
                {OPTION_BASED_FIELD_TYPES.includes(field.fieldType) && (
                  <div className="form-group mt-1">
                    <label className="form-label">Options (comma-separated)</label>
                    <input className="input" value={field.options}
                      onChange={(e) => updateField(index, 'options', e.target.value)}
                      placeholder="e.g. Small, Medium, Large" disabled={formFieldsLocked} />
                  </div>
                )}
                {!formFieldsLocked && (
                  <div className="btn-group mt-1">
                    <button type="button" className="btn btn-sm btn-outline" onClick={() => moveUp(index)} disabled={index === 0}>↑</button>
                    <button type="button" className="btn btn-sm btn-outline" onClick={() => moveDown(index)} disabled={index === customFormFields.length - 1}>↓</button>
                    <button type="button" className="btn btn-sm btn-danger" onClick={() => removeField(index)}>Remove</button>
                  </div>
                )}
              </div>
            ))}
            {!formFieldsLocked && (
              <button type="button" className="btn btn-outline" onClick={addField}>+ Add Field</button>
            )}
          </fieldset>
        )}

        {/* Read-only display of form fields for Published events */}
        {form.eventType === 'Normal' && status === 'Published' && customFormFields.length > 0 && (
          <fieldset className="mt-2">
            <legend>Custom Registration Form <span className="text-muted">(read-only after publish)</span></legend>
            {customFormFields.map((field, index) => (
              <div key={index} className="card mb-2" style={{ padding: '1rem', opacity: 0.7 }}>
                <p><strong>{field.label}</strong> ({field.fieldType}){field.required ? ' *' : ''}</p>
                {field.fieldType === 'dropdown' && field.options && (
                  <p className="text-muted" style={{ fontSize: '0.85rem' }}>Options: {field.options}</p>
                )}
              </div>
            ))}
          </fieldset>
        )}

        {form.eventType === 'Merchandise' && (
          <fieldset className="mt-2">
            <legend>Merchandise Details {status === 'Draft' ? '' : <span className="text-muted">(read-only after publish)</span>}</legend>

            <div className="form-group">
              <label className="form-label">Item Name</label>
              <input
                className="input"
                value={merchandiseDetails.itemName}
                onChange={(e) => updateMerchandiseField('itemName', e.target.value)}
                disabled={merchandiseFieldsLocked}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Item Description</label>
              <textarea
                className="textarea"
                value={merchandiseDetails.description}
                onChange={(e) => updateMerchandiseField('description', e.target.value)}
                disabled={merchandiseFieldsLocked}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Purchase Limit Per Participant</label>
              <input
                className="input"
                type="number"
                min="1"
                value={merchandiseDetails.purchaseLimitPerParticipant}
                onChange={(e) => updateMerchandiseField('purchaseLimitPerParticipant', e.target.value)}
                disabled={merchandiseFieldsLocked}
                required
              />
            </div>

            {merchandiseDetails.variants.map((variant, index) => (
              <div key={index} className="card mb-2" style={{ padding: '1rem', opacity: merchandiseFieldsLocked ? 0.7 : 1 }}>
                <h4 style={{ marginBottom: '0.75rem' }}>Variant {index + 1}</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0 1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Size</label>
                    <input
                      className="input"
                      value={variant.size}
                      onChange={(e) => updateVariant(index, 'size', e.target.value)}
                      disabled={merchandiseFieldsLocked}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Color</label>
                    <input
                      className="input"
                      value={variant.color}
                      onChange={(e) => updateVariant(index, 'color', e.target.value)}
                      disabled={merchandiseFieldsLocked}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Stock Quantity</label>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      value={variant.stockQuantity}
                      onChange={(e) => updateVariant(index, 'stockQuantity', e.target.value)}
                      disabled={merchandiseFieldsLocked}
                      required
                    />
                  </div>
                </div>
                {!merchandiseFieldsLocked && (
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => removeVariant(index)}
                    disabled={merchandiseDetails.variants.length === 1}
                  >
                    Remove Variant
                  </button>
                )}
              </div>
            ))}

            {!merchandiseFieldsLocked && (
              <button type="button" className="btn btn-outline" onClick={addVariant}>+ Add Variant</button>
            )}
          </fieldset>
        )}

        <div className="mt-2">
          <button type="submit" className="btn btn-primary" disabled={submitting || fullyLocked}>
            {submitting ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </form>
    </PageContainer>
  );
}
