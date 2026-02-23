import React from 'react';

/**
 * Reusable Input component with consistent styling.
 * 
 * @param {Object} props
 * @param {string} [props.label] - Label text
 * @param {string} [props.error] - Error message
 * @param {boolean} [props.required] - Show required indicator
 * @param {string} [props.type='text'] - Input type
 * @param {string} [props.className] - Additional CSS classes
 */
export default function Input({
  label,
  error,
  required = false,
  type = 'text',
  className = '',
  id,
  ...rest
}) {
  const inputId = id || label?.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className="form-group">
      {label && (
        <label className="form-label" htmlFor={inputId}>
          {label}
          {required && <span className="form-required"> *</span>}
        </label>
      )}
      <input
        id={inputId}
        type={type}
        className={`input${className ? ` ${className}` : ''}`}
        {...rest}
      />
      {error && <span className="text-danger" style={{ fontSize: '0.8rem' }}>{error}</span>}
    </div>
  );
}

/**
 * Reusable Textarea component.
 */
export function Textarea({ label, error, required = false, className = '', id, ...rest }) {
  const textareaId = id || label?.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className="form-group">
      {label && (
        <label className="form-label" htmlFor={textareaId}>
          {label}
          {required && <span className="form-required"> *</span>}
        </label>
      )}
      <textarea
        id={textareaId}
        className={`textarea${className ? ` ${className}` : ''}`}
        {...rest}
      />
      {error && <span className="text-danger" style={{ fontSize: '0.8rem' }}>{error}</span>}
    </div>
  );
}

/**
 * Reusable Select component.
 */
export function Select({ label, error, required = false, className = '', id, children, ...rest }) {
  const selectId = id || label?.toLowerCase().replace(/\s+/g, '-');

  return (
    <div className="form-group">
      {label && (
        <label className="form-label" htmlFor={selectId}>
          {label}
          {required && <span className="form-required"> *</span>}
        </label>
      )}
      <select
        id={selectId}
        className={`select${className ? ` ${className}` : ''}`}
        {...rest}
      >
        {children}
      </select>
      {error && <span className="text-danger" style={{ fontSize: '0.8rem' }}>{error}</span>}
    </div>
  );
}
