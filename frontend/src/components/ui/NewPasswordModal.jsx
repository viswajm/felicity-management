import React, { useState } from 'react';

/**
 * Modal shown after a password is generated (organizer creation or reset approval).
 * Props:
 *   email          – organizer login email
 *   organizerName  – display name / org name
 *   newPassword    – the auto-generated plaintext password
 *   onClose        – called when the user clicks Done
 */
export default function NewPasswordModal({ email, organizerName, newPassword, onClose }) {
    const [copied, setCopied] = useState(false);

    function handleCopy() {
        navigator.clipboard.writeText(newPassword).then(() => {
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
        });
    }

    return (
        <div style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)',
            zIndex: 1000, display: 'flex', alignItems: 'center', justifyContent: 'center'
        }}>
            <div className="card" style={{ width: '440px', maxWidth: '95vw' }}>
                <div className="alert alert-success" style={{ marginBottom: '1rem' }}>
                    <p style={{ margin: 0, fontWeight: 700, fontSize: '1.05rem' }}>✓ Organizer credentials generated</p>
                </div>
                <p><strong>Organizer:</strong> {organizerName}</p>
                <p style={{ marginTop: '0.4rem' }}><strong>Login Email:</strong> {email}</p>
                <p style={{ marginTop: '0.75rem', marginBottom: '0.25rem' }}><strong>Auto-generated Password:</strong></p>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                    <code style={{
                        background: '#f3f4f6', border: '1px solid #d1d5db',
                        borderRadius: '6px', padding: '0.5rem 0.75rem',
                        fontSize: '1.1rem', letterSpacing: '0.05em', flex: 1
                    }}>
                        {newPassword}
                    </code>
                    <button type="button" className="btn btn-outline btn-sm" onClick={handleCopy}>
                        {copied ? '✓ Copied' : 'Copy'}
                    </button>
                </div>
                <p style={{ color: '#6b7280', fontSize: '0.85rem', marginTop: '0.75rem' }}>
                    Share these credentials with the organizer. The password cannot be recovered later.
                </p>
                <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '1rem' }}>
                    <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
                </div>
            </div>
        </div>
    );
}
