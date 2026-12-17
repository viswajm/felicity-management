import React, { useState } from 'react';

export default function NewPasswordModal({ email, organizerName, newPassword, onClose }) {
  const [copied, setCopied] = useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(newPassword).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div className="modal-backdrop">
      <div className="modal-card">
        <div className="alert alert-success">
          <strong>Organizer credentials generated</strong>
        </div>
        <p><strong>Organizer:</strong> {organizerName}</p>
        <p className="mt-1"><strong>Login email:</strong> {email}</p>
        <p className="mt-2 mb-1"><strong>Temporary password:</strong></p>
        <div className="flex items-center gap-1">
          <code style={{
            background: 'var(--bg-subtle)',
            border: '1px solid var(--border-strong)',
            borderRadius: 'var(--radius)',
            padding: '0.5rem 0.75rem',
            fontSize: '1rem',
            letterSpacing: '0.04em',
            flex: 1,
          }}>
            {newPassword}
          </code>
          <button type="button" className="btn btn-outline btn-sm" onClick={handleCopy}>
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
        <p className="text-secondary mt-2" style={{ fontSize: '0.84rem' }}>
          Share these credentials with the organizer now. The password cannot be viewed again after closing.
        </p>
        <div className="flex mt-2" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
        </div>
      </div>
    </div>
  );
}
