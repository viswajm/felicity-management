import React from 'react';

/**
 * Reusable Button component with consistent styling.
 * 
 * @param {Object} props
 * @param {React.ReactNode} props.children - Button content
 * @param {('primary'|'success'|'danger'|'warning'|'outline')} [props.variant='primary'] - Button variant
 * @param {('sm'|'md')} [props.size='md'] - Button size
 * @param {boolean} [props.fullWidth] - Make button full width
 * @param {string} [props.className] - Additional CSS classes
 * @param {boolean} [props.disabled] - Disabled state
 * @param {string} [props.type='button'] - Button type
 */
export default function Button({
  children,
  variant = 'primary',
  size = 'md',
  fullWidth = false,
  className = '',
  disabled = false,
  type = 'button',
  ...rest
}) {
  const variantClass = variant === 'primary' ? 'btn-primary'
    : variant === 'success' ? 'btn-success'
    : variant === 'danger' ? 'btn-danger'
    : variant === 'warning' ? 'btn-warning'
    : variant === 'outline' ? 'btn-outline'
    : '';

  const sizeClass = size === 'sm' ? 'btn-sm' : '';

  const classes = `btn${variantClass ? ` ${variantClass}` : ''}${sizeClass ? ` ${sizeClass}` : ''}${className ? ` ${className}` : ''}`;

  const style = fullWidth ? { width: '100%' } : undefined;

  return (
    <button
      type={type}
      className={classes}
      disabled={disabled}
      style={style}
      {...rest}
    >
      {children}
    </button>
  );
}
