import React from 'react';

/**
 * Reusable PageContainer component for consistent page layout.
 * 
 * @param {Object} props
 * @param {React.ReactNode} props.children - Page content
 * @param {('normal'|'narrow')} [props.width='normal'] - Container width
 * @param {string} [props.title] - Page title
 * @param {string} [props.className] - Additional CSS classes
 */
export default function PageContainer({
  children,
  width = 'normal',
  title,
  className = '',
  ...rest
}) {
  const containerClass = width === 'narrow' ? 'page-container-narrow' : 'page-container';
  const classes = `${containerClass}${className ? ` ${className}` : ''}`;

  return (
    <div className={classes} {...rest}>
      {title && <h1 className="page-title">{title}</h1>}
      {children}
    </div>
  );
}
