import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Html5QrcodeScanner, Html5Qrcode } from 'html5-qrcode';
import api from '../../api/axios';

function formatUtcPlus530DateTime(value) {
    if (!value) return '—';
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '—';
    return new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric', month: 'short', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hour12: true,
    }).format(date);
}

// ─── QR SCANNER PANEL ───────────────────────────────────────────────────────
function QRScanPanel({ eventId, onScanSuccess }) {
    const scannerRef = useRef(null);
    const html5ScannerRef = useRef(null);
    const successCooldownUntilRef = useRef(0);
    const successCooldownTimerRef = useRef(null);
    const [cameraActive, setCameraActive] = useState(false);
    const [scanResult, setScanResult] = useState(null); // { type: 'success'|'error'|'duplicate', message, detail }
    const [scanning, setScanning] = useState(false);
    const fileInputRef = useRef(null);

    const startSuccessCooldown = useCallback(() => {
        successCooldownUntilRef.current = Date.now() + 2000;
        if (successCooldownTimerRef.current) {
            clearTimeout(successCooldownTimerRef.current);
        }
        successCooldownTimerRef.current = setTimeout(() => {
            successCooldownUntilRef.current = 0;
            successCooldownTimerRef.current = null;
        }, 2000);
    }, []);

    const sendPayload = useCallback(async (payload) => {
        if (scanning) return;
        setScanning(true);
        setScanResult(null);
        try {
            let parsed;
            try {
                parsed = typeof payload === 'string' ? JSON.parse(payload) : payload;
            } catch {
                setScanResult({ type: 'error', message: 'Invalid QR code format — not a Felicity ticket.' });
                return;
            }
            const { ticketId, participantId } = parsed;
            if (!ticketId || !participantId) {
                setScanResult({ type: 'error', message: 'QR code does not contain valid ticket data.' });
                return;
            }
            const res = await api.post(`/organizers/events/${eventId}/scan-qr`, { ticketId, participantId });
            startSuccessCooldown();
            setScanResult({ type: 'success', message: res.data.message, detail: `Ticket: ${res.data.ticketId} · ${formatUtcPlus530DateTime(res.data.attendanceTimestamp)}` });
            onScanSuccess();
        } catch (err) {
            const status = err.response?.status;
            const msg = err.response?.data?.message || 'Scan failed.';
            if (status === 409) {
                const dup = err.response.data;
                setScanResult({ type: 'duplicate', message: msg, detail: dup.attendanceTimestamp ? `First scanned at ${formatUtcPlus530DateTime(dup.attendanceTimestamp)}` : '' });
            } else {
                setScanResult({ type: 'error', message: msg });
            }
        } finally {
            setScanning(false);
        }
    }, [eventId, onScanSuccess, scanning, startSuccessCooldown]);

    // Start camera scanner
    const startCamera = useCallback(() => {
        if (!scannerRef.current) return;
        const scanner = new Html5QrcodeScanner(
            'qr-camera-reader',
            { fps: 10, qrbox: { width: 250, height: 250 }, supportedScanTypes: [0] },
            false
        );
        scanner.render(
            (decodedText) => {
                if (Date.now() < successCooldownUntilRef.current) return;
                sendPayload(decodedText);
                // Don't auto-stop so organizer can scan multiple
            },
            () => { }
        );
        html5ScannerRef.current = scanner;
        setCameraActive(true);
    }, [sendPayload]);

    // Stop camera scanner
    const stopCamera = useCallback(() => {
        if (html5ScannerRef.current) {
            html5ScannerRef.current.clear().catch(() => { });
            html5ScannerRef.current = null;
        }
        setCameraActive(false);
    }, []);

    useEffect(() => {
        return () => {
            if (successCooldownTimerRef.current) {
                clearTimeout(successCooldownTimerRef.current);
            }
            if (html5ScannerRef.current) {
                html5ScannerRef.current.clear().catch(() => { });
            }
        };
    }, []);

    // File upload scan
    async function handleFileUpload(e) {
        const file = e.target.files[0];
        if (!file) return;
        const tempId = 'qr-file-temp-' + Date.now();
        const div = document.createElement('div');
        div.id = tempId;
        div.style.display = 'none';
        document.body.appendChild(div);
        try {
            const qr = new Html5Qrcode(tempId);
            const decodedText = await qr.scanFile(file, true);
            await qr.clear();
            sendPayload(decodedText);
        } catch {
            setScanResult({ type: 'error', message: 'Could not decode QR code from the uploaded image.' });
        } finally {
            document.body.removeChild(div);
            e.target.value = '';
        }
    }

    const resultColors = {
        success: { border: '#16a34a', bg: '#f0fdf4', text: '#166534' },
        error: { border: '#dc2626', bg: '#fef2f2', text: '#991b1b' },
        duplicate: { border: '#d97706', bg: '#fffbeb', text: '#92400e' },
    };

    return (
        <div>
            <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginBottom: '1rem' }}>
                {!cameraActive ? (
                    <button type="button" className="btn btn-primary" onClick={startCamera}>
                        📷 Start Camera Scanner
                    </button>
                ) : (
                    <button type="button" className="btn btn-danger" onClick={stopCamera}>
                        ⏹ Stop Camera
                    </button>
                )}
                <button type="button" className="btn btn-outline" onClick={() => fileInputRef.current?.click()}>
                    📁 Upload QR Image
                </button>
                <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={handleFileUpload}
                />
            </div>

            {/* Camera scanner mount point */}
            <div ref={scannerRef} id="qr-camera-reader" style={{ maxWidth: '480px', marginBottom: '1rem' }} />

            {/* Result banner */}
            {scanResult && (
                <div style={{
                    border: `1.5px solid ${resultColors[scanResult.type].border}`,
                    background: resultColors[scanResult.type].bg,
                    color: resultColors[scanResult.type].text,
                    borderRadius: '8px',
                    padding: '0.75rem 1rem',
                    marginBottom: '1rem',
                    display: 'flex',
                    alignItems: 'flex-start',
                    gap: '0.5rem'
                }}>
                    <span style={{ fontSize: '1.2rem' }}>
                        {scanResult.type === 'success' ? '✅' : scanResult.type === 'duplicate' ? '⚠️' : '❌'}
                    </span>
                    <div>
                        <strong>{scanResult.message}</strong>
                        {scanResult.detail && <div style={{ fontSize: '0.85rem', marginTop: '2px' }}>{scanResult.detail}</div>}
                    </div>
                    <button type="button" onClick={() => setScanResult(null)} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem' }}>✕</button>
                </div>
            )}
        </div>
    );
}

// ─── MANUAL OVERRIDE MODAL ──────────────────────────────────────────────────
function OverrideModal({ registration, onClose, onSuccess }) {
    const [attended, setAttended] = useState(!registration.attended);
    const [reason, setReason] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    async function handleSubmit(e) {
        e.preventDefault();
        if (!reason.trim()) { setError('Please provide a reason for the override.'); return; }
        setLoading(true);
        setError('');
        try {
            await api.patch(`/organizers/registrations/${registration.id}/attendance-override`, { attended, reason: reason.trim() });
            onSuccess();
        } catch (err) {
            setError(err.response?.data?.message || 'Override failed.');
        } finally {
            setLoading(false);
        }
    }

    return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="card" style={{ width: '420px', maxWidth: '95vw' }}>
                <h3 style={{ marginTop: 0 }}>Manual Attendance Override</h3>
                <p style={{ color: '#555', fontSize: '0.9rem' }}>
                    <strong>{registration.participantName}</strong> ({registration.email})<br />
                    Ticket: <code>{registration.ticketId}</code>
                </p>
                <form onSubmit={handleSubmit}>
                    <div style={{ marginBottom: '0.75rem' }}>
                        <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600 }}>Mark as</label>
                        <select className="select" value={attended ? 'present' : 'absent'} onChange={(e) => setAttended(e.target.value === 'present')}>
                            <option value="present">Present (Attended)</option>
                            <option value="absent">Absent (Not Attended)</option>
                        </select>
                    </div>
                    <div style={{ marginBottom: '0.75rem' }}>
                        <label style={{ display: 'block', marginBottom: '0.4rem', fontWeight: 600 }}>Reason <span style={{ color: '#dc2626' }}>*</span></label>
                        <textarea
                            className="input"
                            rows={3}
                            placeholder="Explain the reason for manual override…"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            style={{ resize: 'vertical' }}
                        />
                    </div>
                    {error && <p style={{ color: '#dc2626', fontSize: '0.85rem' }}>{error}</p>}
                    <div style={{ display: 'flex', gap: '0.5rem', justifyContent: 'flex-end' }}>
                        <button type="button" className="btn btn-outline" onClick={onClose} disabled={loading}>Cancel</button>
                        <button type="submit" className="btn btn-primary" disabled={loading}>
                            {loading ? 'Saving…' : 'Confirm Override'}
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
}

// ─── AUDIT LOG MODAL ────────────────────────────────────────────────────────
function AuditLogModal({ registration, onClose }) {
    const log = registration.auditLog || [];
    return (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', zIndex: 999, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div className="card" style={{ width: '520px', maxWidth: '95vw', maxHeight: '80vh', overflowY: 'auto' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                    <h3 style={{ margin: 0 }}>Audit Log — {registration.participantName}</h3>
                    <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', fontSize: '1.25rem', cursor: 'pointer' }}>✕</button>
                </div>
                {log.length === 0 ? (
                    <p style={{ color: '#888' }}>No audit entries yet.</p>
                ) : (
                    <table className="table">
                        <thead>
                            <tr><th>Action</th><th>Reason</th><th>Time (UTC+5:30)</th></tr>
                        </thead>
                        <tbody>
                            {log.map((entry, i) => (
                                <tr key={i}>
                                    <td><span className={`badge ${entry.action === 'marked_present' || entry.action === 'qr_scan' ? 'badge-success' : 'badge-danger'}`}>{entry.action.replace('_', ' ')}</span></td>
                                    <td style={{ fontSize: '0.85rem' }}>{entry.reason || '—'}</td>
                                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.85rem' }}>{formatUtcPlus530DateTime(entry.timestamp)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                )}
            </div>
        </div>
    );
}

// Build a case-insensitive regex from the query; fall back to literal substring matching
function buildSearchRegex(raw) {
    const trimmed = raw.trim();
    if (!trimmed) return null;
    try {
        return new RegExp(trimmed, 'i');
    } catch {
        // Invalid regex pattern — escape it and use as a literal substring match
        return new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    }
}

// Highlight the matching portion of a string
function Highlight({ text, regex }) {
    if (!regex || !text) return <>{text}</>;
    const match = regex.exec(text);
    if (!match) return <>{text}</>;
    const start = match.index;
    const end = start + match[0].length;
    return (
        <>
            {text.slice(0, start)}
            <mark style={{ background: '#fef08a', borderRadius: '2px', padding: '0 1px' }}>{text.slice(start, end)}</mark>
            {text.slice(end)}
        </>
    );
}

// ─── QUICK TICKET LOOKUP PANEL ─────────────────────────────────────────────
function TicketLookupPanel({ attendees, onSuccess }) {
    const [query, setQuery] = useState('');
    const [reason, setReason] = useState('');
    const [actionId, setActionId] = useState(null); // registrationId currently being saved
    const [results, setResults] = useState([]);
    const [flashMap, setFlashMap] = useState({});   // { [id]: { type, message } }

    const regex = buildSearchRegex(query);

    function handleSearch(e) {
        const val = e.target.value;
        setQuery(val);
        setFlashMap({});
        const re = buildSearchRegex(val);
        if (!re) { setResults([]); return; }
        setResults(
            attendees.filter(r =>
                re.test(r.ticketId) ||
                re.test(r.participantName) ||
                re.test(r.email)
            )
        );
    }

    async function handleMark(reg, attended) {
        if (!reason.trim()) {
            setFlashMap(prev => ({ ...prev, [reg.id]: { type: 'error', message: 'Enter a reason first.' } }));
            return;
        }
        setActionId(reg.id);
        setFlashMap(prev => { const n = { ...prev }; delete n[reg.id]; return n; });
        try {
            await api.patch(`/organizers/registrations/${reg.id}/attendance-override`, {
                attended,
                reason: reason.trim()
            });
            setFlashMap(prev => ({
                ...prev,
                [reg.id]: { type: 'success', message: `Marked as ${attended ? 'Present ✓' : 'Absent'}` }
            }));
            onSuccess();
        } catch (err) {
            setFlashMap(prev => ({
                ...prev,
                [reg.id]: { type: 'error', message: err.response?.data?.message || 'Override failed.' }
            }));
        } finally {
            setActionId(null);
        }
    }

    function handleClear() {
        setQuery('');
        setReason('');
        setResults([]);
        setFlashMap({});
    }

    return (
        <div className="card mb-3">
            <h3 className="page-subtitle" style={{ marginTop: 0 }}>🔍 Quick Ticket Lookup</h3>
            <p style={{ color: '#6b7280', fontSize: '0.875rem', marginBottom: '0.75rem' }}>
                Search by ticket ID, name, or email — supports regex patterns (e.g. <code>TKT-17</code>, <code>^john</code>, <code>iiit\.ac</code>).
            </p>

            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.75rem', alignItems: 'center' }}>
                <input
                    className="input"
                    placeholder="Ticket ID / name / email (regex OK)…"
                    value={query}
                    onChange={handleSearch}
                    style={{ flex: '1 1 280px', maxWidth: '420px' }}
                    autoComplete="off"
                    spellCheck={false}
                />
                {query && (
                    <button type="button" className="btn btn-outline btn-sm" onClick={handleClear}>Clear</button>
                )}
            </div>

            {query && results.length === 0 && (
                <p style={{ color: '#dc2626', fontSize: '0.875rem', marginBottom: '0.5rem' }}>
                    ❌ No participants match <em>{query}</em>.
                </p>
            )}

            {results.length > 0 && (
                <>
                    <div style={{ marginBottom: '0.6rem' }}>
                        <label style={{ fontWeight: 600, fontSize: '0.875rem', display: 'block', marginBottom: '0.35rem' }}>
                            Reason for override <span style={{ color: '#dc2626' }}>*</span>
                            <span style={{ fontWeight: 400, color: '#6b7280', marginLeft: '0.4rem' }}>(applies to all actions below)</span>
                        </label>
                        <textarea
                            className="input"
                            rows={2}
                            placeholder="Describe why you are manually overriding attendance…"
                            value={reason}
                            onChange={(e) => setReason(e.target.value)}
                            style={{ resize: 'vertical', maxWidth: '520px', width: '100%' }}
                        />
                    </div>

                    <p style={{ color: '#6b7280', fontSize: '0.8rem', marginBottom: '0.5rem' }}>
                        {results.length} match{results.length !== 1 ? 'es' : ''}
                    </p>

                    <div className="table-wrapper">
                        <table className="table">
                            <thead>
                                <tr>
                                    <th>Ticket ID</th>
                                    <th>Name</th>
                                    <th>Email</th>
                                    <th>Status</th>
                                    <th>Actions</th>
                                </tr>
                            </thead>
                            <tbody>
                                {results.map((r) => {
                                    const flash = flashMap[r.id];
                                    const busy = actionId === r.id;
                                    return (
                                        <tr key={r.id}>
                                            <td><code style={{ fontSize: '0.8rem' }}><Highlight text={r.ticketId} regex={regex} /></code></td>
                                            <td><Highlight text={r.participantName} regex={regex} /></td>
                                            <td style={{ fontSize: '0.82rem' }}><Highlight text={r.email} regex={regex} /></td>
                                            <td>
                                                <span className={`badge ${r.attended ? 'badge-success' : 'badge-warning'}`}>
                                                    {r.attended ? '✓ Attended' : 'Not Yet'}
                                                </span>
                                                {r.attended && r.attendanceTimestamp && (
                                                    <div style={{ fontSize: '0.75rem', color: '#6b7280', marginTop: '2px' }}>
                                                        {formatUtcPlus530DateTime(r.attendanceTimestamp)}
                                                    </div>
                                                )}
                                                {flash && (
                                                    <div style={{
                                                        fontSize: '0.75rem',
                                                        color: flash.type === 'success' ? '#166534' : '#dc2626',
                                                        marginTop: '3px'
                                                    }}>
                                                        {flash.message}
                                                    </div>
                                                )}
                                            </td>
                                            <td>
                                                <div className="btn-group">
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-success"
                                                        onClick={() => handleMark(r, true)}
                                                        disabled={busy || r.attended}
                                                        title={r.attended ? 'Already marked present' : 'Mark present'}
                                                    >
                                                        {busy ? '…' : '✓ Present'}
                                                    </button>
                                                    <button
                                                        type="button"
                                                        className="btn btn-sm btn-danger"
                                                        onClick={() => handleMark(r, false)}
                                                        disabled={busy || !r.attended}
                                                        title={!r.attended ? 'Already not attended' : 'Mark absent'}
                                                    >
                                                        {busy ? '…' : '✗ Absent'}
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })}
                            </tbody>
                        </table>
                    </div>
                </>
            )}
        </div>
    );
}

// ─── MAIN ATTENDANCE TAB ────────────────────────────────────────────────────
export default function AttendanceTab({ eventId }) {
    const [data, setData] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [overrideTarget, setOverrideTarget] = useState(null);
    const [auditTarget, setAuditTarget] = useState(null);
    const [filterAttended, setFilterAttended] = useState('all'); // 'all' | 'yes' | 'no'
    const [search, setSearch] = useState('');

    const fetchData = useCallback(async () => {
        try {
            const res = await api.get(`/organizers/events/${eventId}/attendance`);
            setData(res.data);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to load attendance data.');
        } finally {
            setLoading(false);
        }
    }, [eventId]);

    useEffect(() => { fetchData(); }, [fetchData]);

    function handleExportCSV() {
        const token = localStorage.getItem('token');
        const url = `${import.meta.env.VITE_API_URL}/organizers/events/${eventId}/attendance-csv`;
        fetch(url, { headers: { Authorization: `Bearer ${token}` } })
            .then((res) => res.blob())
            .then((blob) => {
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = `attendance_${eventId}.csv`;
                a.click();
            })
            .catch(() => alert('Failed to export attendance CSV.'));
    }

    if (loading) return <p style={{ color: '#888' }}>Loading attendance data…</p>;
    if (error) return <p style={{ color: '#dc2626' }}>{error}</p>;
    if (!data) return null;

    const attendees = data.attendees || [];
    const filtered = attendees.filter(r => {
        if (filterAttended === 'yes' && !r.attended) return false;
        if (filterAttended === 'no' && r.attended) return false;
        if (search) {
            const s = search.toLowerCase();
            if (!r.participantName.toLowerCase().includes(s) && !r.email.toLowerCase().includes(s) && !r.ticketId.toLowerCase().includes(s)) return false;
        }
        return true;
    });

    return (
        <div>
            {/* Modals */}
            {overrideTarget && (
                <OverrideModal
                    registration={overrideTarget}
                    onClose={() => setOverrideTarget(null)}
                    onSuccess={() => { setOverrideTarget(null); fetchData(); }}
                />
            )}
            {auditTarget && (
                <AuditLogModal
                    registration={auditTarget}
                    onClose={() => setAuditTarget(null)}
                />
            )}

            {/* Quick Ticket Lookup */}
            <TicketLookupPanel attendees={data.attendees || []} onSuccess={fetchData} />

            {/* QR Scanner */}
            <div className="card mb-3">
                <h3 className="page-subtitle" style={{ marginTop: 0 }}>QR Code Scanner</h3>
                <QRScanPanel eventId={eventId} onScanSuccess={fetchData} />
            </div>

            {/* Stats */}
            <div className="stat-grid" style={{ marginBottom: '1rem' }}>
                <div className="stat-card">
                    <p className="stat-label">Total Registrants</p>
                    <p className="stat-value">{data.total}</p>
                </div>
                <div className="stat-card">
                    <p className="stat-label">Attended</p>
                    <p className="stat-value" style={{ color: '#16a34a' }}>{data.attendedCount}</p>
                </div>
                <div className="stat-card">
                    <p className="stat-label">Not Yet Scanned</p>
                    <p className="stat-value" style={{ color: '#d97706' }}>{data.notAttendedCount}</p>
                </div>
                <div className="stat-card">
                    <p className="stat-label">Attendance %</p>
                    <p className="stat-value">{data.total > 0 ? ((data.attendedCount / data.total) * 100).toFixed(1) : 0}%</p>
                </div>
            </div>

            {/* Filters + Export */}
            <div className="filter-bar" style={{ marginBottom: '1rem' }}>
                <input className="input" placeholder="Search name, email or ticket…" value={search} onChange={(e) => setSearch(e.target.value)} />
                <select className="select" value={filterAttended} onChange={(e) => setFilterAttended(e.target.value)}>
                    <option value="all">All</option>
                    <option value="yes">Attended Only</option>
                    <option value="no">Not Yet Scanned</option>
                </select>
                <button type="button" className="btn btn-outline" onClick={fetchData}>🔄 Refresh</button>
                <button type="button" className="btn btn-outline" onClick={handleExportCSV}>📥 Export CSV</button>
            </div>

            {/* Attendance table */}
            {filtered.length === 0 ? (
                <p style={{ color: '#888', textAlign: 'center', padding: '2rem 0' }}>No participants match the filter.</p>
            ) : (
                <div className="table-wrapper">
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Email</th>
                                <th>Type</th>
                                <th>Ticket ID</th>
                                <th>Status</th>
                                <th>Attended?</th>
                                <th>Time (UTC+5:30)</th>
                                <th>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filtered.map((r) => (
                                <tr key={r.id}>
                                    <td>{r.participantName}</td>
                                    <td style={{ fontSize: '0.85rem' }}>{r.email}</td>
                                    <td>
                                        {r.participantType ? (
                                            <span className={`badge ${r.participantType === 'IIIT' ? 'badge-info' : 'badge-warning'}`}>{r.participantType}</span>
                                        ) : '—'}
                                    </td>
                                    <td><code style={{ fontSize: '0.8rem' }}>{r.ticketId}</code></td>
                                    <td><span className={`badge ${r.status === 'Completed' ? 'badge-success' : 'badge-info'}`}>{r.status}</span></td>
                                    <td>
                                        {r.attended
                                            ? <span style={{ color: '#16a34a', fontWeight: 600 }}>✓ Yes</span>
                                            : <span style={{ color: '#9ca3af' }}>—</span>}
                                    </td>
                                    <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                                        {r.attended ? formatUtcPlus530DateTime(r.attendanceTimestamp) : '—'}
                                    </td>
                                    <td>
                                        <div className="btn-group">
                                            <button
                                                type="button"
                                                className="btn btn-sm btn-outline"
                                                title="Manual override"
                                                onClick={() => setOverrideTarget(r)}
                                            >
                                                ✏️ Override
                                            </button>
                                            {r.auditLog && r.auditLog.length > 0 && (
                                                <button
                                                    type="button"
                                                    className="btn btn-sm btn-outline"
                                                    title="View audit log"
                                                    onClick={() => setAuditTarget(r)}
                                                >
                                                    📋 Log ({r.auditLog.length})
                                                </button>
                                            )}
                                        </div>
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
