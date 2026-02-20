import React from 'react';

export default function EmptyState({ icon = '📭', message = 'No data available.' }) {
    return (
        <div className="empty-state">
            <div className="empty-state-icon">{icon}</div>
            <p className="empty-state-text">{message}</p>
        </div>
    );
}
