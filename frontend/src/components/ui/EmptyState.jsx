import React from 'react';

export default function EmptyState({ message = 'Nothing here yet.', action = null }) {
  return (
    <div className="empty-state">
      <p className="empty-state-text">{message}</p>
      {action && <div className="mt-2">{action}</div>}
    </div>
  );
}
