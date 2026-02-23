import React from 'react';

/**
 * Reusable Card component for uniform styling across the app.
 * 
 * @param {Object} props
 * @param {React.ReactNode} props.children - Card content
 * @param {string} [props.className] - Additional CSS classes
 * @param {boolean} [props.hover] - Enable hover shadow effect
 * @param {React.CSSProperties} [props.style] - Inline styles
 */
export default function Card({ children, className = '', hover = false, style, ...rest }) {
  const classes = `card${hover ? ' card-hover' : ''}${className ? ` ${className}` : ''}`;
  
  return (
    <div className={classes} style={style} {...rest}>
      {children}
    </div>
  );
}
