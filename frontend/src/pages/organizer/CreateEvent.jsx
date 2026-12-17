import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import PageContainer from '../../components/ui/PageContainer';
import { istLocalInputToUTCISOString } from '../../utils/dateTime';

const initialState = {
  title: '', description: '', eventType: 'Normal', eligibility: 'Open to all',
  registrationDeadline: '', startDate: '', endDate: '', registrationLimit: '', registrationFee: '', tags: '',
};

function newField() { return { label: '', fieldType: 'text', required: false, options: '' }; }
function newVariant() { return { size: '', color: '', stockQuantity: '' }; }
const OPTION_BASED_FIELD_TYPES = ['dropdown', 'checkbox', 'radio'];

function getFieldOptions(optionsText) {
  return (optionsText || '').split(',').map((opt) => opt.trim()).filter(Boolean);
}


export default function CreateEvent() {
  const [form, setForm] = useState(initialState);
  const [customFormFields, setCustomFormFields] = useState([]);
  const [merchandiseDetails, setMerchandiseDetails] = useState({
    itemName: '',
    description: '',
    purchaseLimitPerParticipant: 1,
    variants: [newVariant()],
  });
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  function handleChange(e) {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  }

  function addField() { setCustomFormFields((prev) => [...prev, newField()]); }
  function updateField(index, key, value) {
    setCustomFormFields((prev) => prev.map((f, i) => (i === index ? { ...f, [key]: value } : f)));
  }
  function removeField(index) { setCustomFormFields((prev) => prev.filter((_, i) => i !== index)); }
  function moveUp(index) {
    if (index === 0) return;
    setCustomFormFields((prev) => {
      const next = [...prev];[next[index - 1], next[index]] = [next[index], next[index - 1]]; return next;
    });
  }
  function moveDown(index) {
    setCustomFormFields((prev) => {
      if (index === prev.length - 1) return prev;
      const next = [...prev];[next[index], next[index + 1]] = [next[index + 1], next[index]]; return next;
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
    setError(null);
    setSubmitting(true);

    // Frontend date validation
    const now = new Date();
    const deadline = new Date(istLocalInputToUTCISOString(form.registrationDeadline));
    const start = new Date(istLocalInputToUTCISOString(form.startDate));
    const end = new Date(istLocalInputToUTCISOString(form.endDate));

    if (deadline <= now) {
      setError('Registration deadline must be in the future.');
      setSubmitting(false);
      return;
    }
    if (start <= now) {
      setError('Start date must be in the future.');
      setSubmitting(false);
      return;
    }
    if (end <= start) {
      setError('End date must be after start date.');
      setSubmitting(false);
      return;
    }
    if (deadline >= start) {
      setError('Registration deadline must be before the event start date.');
      setSubmitting(false);
      return;
    }

    try {
      const customFormSchema = customFormFields.map((f, i) => ({
        label: f.label.trim(), fieldType: f.fieldType, required: f.required,
        options: OPTION_BASED_FIELD_TYPES.includes(f.fieldType)
          ? getFieldOptions(f.options)
          : [],
        order: i,
      }));

      if (form.eventType === 'Normal' && customFormSchema.length > 0) {
        if (customFormSchema.some((f) => !f.label)) {
          setError('Every custom form field must have a non-empty label.');
          setSubmitting(false);
          return;
        }
        const labels = customFormSchema.map((f) => f.label.toLowerCase());
        if (new Set(labels).size !== labels.length) {
          setError('Custom form field labels must be unique.');
          setSubmitting(false);
          return;
        }
        const missingOptionsField = customFormSchema.find(
          (f) => ['dropdown', 'radio'].includes(f.fieldType) && f.options.length === 0
        );
        if (missingOptionsField) {
          setError(`Field "${missingOptionsField.label}" requires at least one option.`);
          setSubmitting(false);
          return;
        }
      }

      const payload = {
        ...form,
        registrationDeadline: istLocalInputToUTCISOString(form.registrationDeadline),
        startDate: istLocalInputToUTCISOString(form.startDate),
        endDate: istLocalInputToUTCISOString(form.endDate),
        registrationLimit: Number(form.registrationLimit),
        registrationFee: Number(form.registrationFee),
      };

      if (form.eventType === 'Merchandise') {
        const normalizedVariants = (merchandiseDetails.variants || []).map((variant) => ({
          size: (variant.size || '').trim(),
          color: (variant.color || '').trim(),
          stockQuantity: Number(variant.stockQuantity),
        }));

        if (!(merchandiseDetails.itemName || '').trim()) {
          setError('Merchandise item name is required.');
          setSubmitting(false);
          return;
        }
        if (normalizedVariants.length === 0) {
          setError('At least one merchandise variant is required.');
          setSubmitting(false);
          return;
        }
        const hasInvalidVariant = normalizedVariants.some((variant) => !variant.size || !variant.color || Number.isNaN(variant.stockQuantity) || variant.stockQuantity < 0);
        if (hasInvalidVariant) {
          setError('Each variant must include size, color and stock quantity (>= 0).');
          setSubmitting(false);
          return;
        }

        const purchaseLimit = Number(merchandiseDetails.purchaseLimitPerParticipant);
        if (Number.isNaN(purchaseLimit) || purchaseLimit < 1) {
          setError('Purchase limit per participant must be at least 1.');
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
      } else {
        payload.customFormSchema = customFormSchema;
        payload.merchandiseDetails = {};
      }

      await api.post('/events', payload);
      navigate('/organizer');
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to create event.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageContainer title="Create Event" width="narrow">
      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <div className="form-group">
          <label className="form-label">Title <span className="form-required">*</span></label>
          <input className="input" name="title" value={form.title} onChange={handleChange} required />
        </div>
        <div className="form-group">
          <label className="form-label">Description <span className="form-required">*</span></label>
          <textarea className="textarea" name="description" value={form.description} onChange={handleChange} required />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
          <div className="form-group">
            <label className="form-label">Event Type</label>
            <select className="select" name="eventType" value={form.eventType} onChange={handleChange}>
              <option value="Normal">Normal</option>
              <option value="Merchandise">Merchandise</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Eligibility</label>
            <select className="select" name="eligibility" value={form.eligibility} onChange={handleChange}>
              <option value="Open to all">Open to all</option>
              <option value="IIIT students only">IIIT students only</option>
              <option value="Non-IIIT students only">Non-IIIT students only</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Tags (comma-separated)</label>
            <input className="input" name="tags" value={form.tags} onChange={(e) => setForm((prev) => ({ ...prev, tags: e.target.value }))} placeholder="Tech, Literature, Arts, Dance etc." />
          </div>
        </div>

        <div className="form-group">
          <label className="form-label">Registration Deadline (UTC+5:30) <span className="form-required">*</span></label>
          <input className="input" type="datetime-local" name="registrationDeadline" value={form.registrationDeadline} onChange={handleChange} required />
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
          <div className="form-group">
            <label className="form-label">Start Date (UTC+5:30) <span className="form-required">*</span></label>
            <input className="input" type="datetime-local" name="startDate" value={form.startDate} onChange={(e) => setForm((prev) => ({ ...prev, startDate: e.target.value }))} required />
          </div>
          <div className="form-group">
            <label className="form-label">End Date (UTC+5:30) <span className="form-required">*</span></label>
            <input className="input" type="datetime-local" name="endDate" value={form.endDate} onChange={handleChange} required />
          </div>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0 1rem' }}>
          <div className="form-group">
            <label className="form-label">Registration Limit <span className="form-required">*</span></label>
            <input className="input" type="number" name="registrationLimit" value={form.registrationLimit} onChange={handleChange} min="1" required />
          </div>
          <div className="form-group">
            <label className="form-label">Registration Fee (₹) <span className="form-required">*</span></label>
            <input className="input" type="number" name="registrationFee" value={form.registrationFee} onChange={handleChange} min="0" required />
          </div>
        </div>

        {form.eventType === 'Normal' && (
          <fieldset className="mt-2">
            <legend>Custom Registration Form</legend>
            {customFormFields.map((field, index) => (
              <div key={index} className="card mb-2" style={{ padding: '1rem' }}>
                <div className="form-group">
                  <label className="form-label">Field Label</label>
                  <input className="input" value={field.label}
                    onChange={(e) => updateField(index, 'label', e.target.value)} placeholder="Field label" />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr auto', gap: '0.5rem', alignItems: 'end' }}>
                  <div className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">Type</label>
                    <select className="select" value={field.fieldType}
                      onChange={(e) => updateField(index, 'fieldType', e.target.value)}>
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
                      onChange={(e) => updateField(index, 'required', e.target.checked)} /> Required
                  </label>
                </div>
                {OPTION_BASED_FIELD_TYPES.includes(field.fieldType) && (
                  <div className="form-group mt-1">
                    <label className="form-label">Options (comma-separated)</label>
                    <input className="input" value={field.options}
                      onChange={(e) => updateField(index, 'options', e.target.value)} placeholder="e.g. Small, Medium, Large" />
                  </div>
                )}

                <div className="btn-group mt-1">
                  <button type="button" className="btn btn-sm btn-outline" onClick={() => moveUp(index)} disabled={index === 0}>↑</button>
                  <button type="button" className="btn btn-sm btn-outline" onClick={() => moveDown(index)} disabled={index === customFormFields.length - 1}>↓</button>
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => removeField(index)}>Remove</button>
                </div>
              </div>
            ))}
            <button type="button" className="btn btn-outline" onClick={addField}>+ Add Field</button>
          </fieldset>
        )}

        {form.eventType === 'Merchandise' && (
          <fieldset className="mt-2">
            <legend>Merchandise Details</legend>
            <div className="form-group">
              <label className="form-label">Item Name <span className="form-required">*</span></label>
              <input
                className="input"
                value={merchandiseDetails.itemName}
                onChange={(e) => updateMerchandiseField('itemName', e.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label">Item Description</label>
              <textarea
                className="textarea"
                value={merchandiseDetails.description}
                onChange={(e) => updateMerchandiseField('description', e.target.value)}
              />
            </div>
            <div className="form-group">
              <label className="form-label">Purchase Limit Per Participant <span className="form-required">*</span></label>
              <input
                className="input"
                type="number"
                min="1"
                value={merchandiseDetails.purchaseLimitPerParticipant}
                onChange={(e) => updateMerchandiseField('purchaseLimitPerParticipant', e.target.value)}
                required
              />
            </div>

            {merchandiseDetails.variants.map((variant, index) => (
              <div key={index} className="card mb-2" style={{ padding: '1rem' }}>
                <h4 style={{ marginBottom: '0.75rem' }}>Variant {index + 1}</h4>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '0 1rem' }}>
                  <div className="form-group">
                    <label className="form-label">Size <span className="form-required">*</span></label>
                    <input
                      className="input"
                      value={variant.size}
                      onChange={(e) => updateVariant(index, 'size', e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Color <span className="form-required">*</span></label>
                    <input
                      className="input"
                      value={variant.color}
                      onChange={(e) => updateVariant(index, 'color', e.target.value)}
                      required
                    />
                  </div>
                  <div className="form-group">
                    <label className="form-label">Stock Quantity <span className="form-required">*</span></label>
                    <input
                      className="input"
                      type="number"
                      min="0"
                      value={variant.stockQuantity}
                      onChange={(e) => updateVariant(index, 'stockQuantity', e.target.value)}
                      required
                    />
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-danger"
                  onClick={() => removeVariant(index)}
                  disabled={merchandiseDetails.variants.length === 1}
                >
                  Remove Variant
                </button>
              </div>
            ))}
            <button type="button" className="btn btn-outline" onClick={addVariant}>+ Add Variant</button>
          </fieldset>
        )}

        <div className="mt-3">
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Creating…' : 'Create Event'}
          </button>
        </div>
      </form>
    </PageContainer>
  );
}
