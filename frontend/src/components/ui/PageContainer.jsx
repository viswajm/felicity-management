import React from 'react';

/**
 * Reusable PageContainer component for consistent page layout.
 */
export default function PageContainer({
  children,
  width = 'normal',
  title,
  description,
  actions,
  className = '',
  ...rest
}) {
  const containerClass = width === 'narrow' ? 'page-container-narrow' : 'page-container';
  const classes = `${containerClass}${className ? ` ${className}` : ''}`;

  return (
    <div className={classes} {...rest}>
      {(title || actions) && (
        <div className={actions || description ? 'page-header' : ''}>
          <div>
            {title && <h1 className="page-title">{title}</h1>}
            {description && <p className="page-description">{description}</p>}
          </div>
          {actions && <div>{actions}</div>}
        </div>
      )}
      {children}
    </div>
  );
}
