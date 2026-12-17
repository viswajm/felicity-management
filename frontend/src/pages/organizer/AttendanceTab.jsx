import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Html5QrcodeScanner, Html5Qrcode } from 'html5-qrcode';
import api from '../../api/axios';
import StatusDot from '../../components/ui/StatusDot';
import { downloadCsv } from '../../utils/exportCsv';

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
  const [scanResult, setScanResult] = useState(null);
  const [scanning, setScanning] = useState(false);
  const scanningRef = useRef(false);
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
    if (scanningRef.current) return;
    scanningRef.current = true;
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
      scanningRef.current = false;
      setScanning(false);
    }
  }, [eventId, onScanSuccess, startSuccessCooldown]);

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
      },
      () => { }
    );
    html5ScannerRef.current = scanner;
    setCameraActive(true);
  }, [sendPayload]);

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

  const alertClass = scanResult?.type === 'success' ? 'alert-success'
    : scanResult?.type === 'duplicate' ? 'alert-warning'
    : 'alert-error';

  return (
    <div className="card">
      <h3 style={{ fontSize: '0.98rem', fontWeight: 600, marginBottom: '0.75rem' }}>QR gate scanner</h3>
      <div className="btn-group mb-2">
        {!cameraActive ? (
          <button type="button" className="btn btn-primary btn-sm" onClick={startCamera}>
            Start camera
          </button>
        ) : (
          <button type="button" className="btn btn-danger btn-sm" onClick={stopCamera}>
            Stop camera
          </button>
        )}
        <button type="button" className="btn btn-outline btn-sm" onClick={() => fileInputRef.current?.click()} disabled={scanning}>
          Upload QR image
        </button>
        <input
          ref={fileInputRef}
          type="file"
          accept="image/*"
          style={{ display: 'none' }}
          onChange={handleFileUpload}
        />
      </div>

      <div ref={scannerRef} id="qr-camera-reader" style={{ maxWidth: '420px', marginBottom: '0.75rem' }} />

      {scanResult && (
        <div className={`alert ${alertClass} flex`} style={{ alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.5rem', marginBottom: 0 }}>
          <div>
            <strong>{scanResult.message}</strong>
            {scanResult.detail && <div style={{ fontSize: '0.82rem', marginTop: '2px' }}>{scanResult.detail}</div>}
          </div>
          <button type="button" onClick={() => setScanResult(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: '1rem', color: 'inherit' }}>×</button>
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
    <div className="modal-backdrop">
      <div className="modal-card">
        <h3 style={{ marginTop: 0, marginBottom: '0.5rem', fontSize: '1.05rem' }}>Manual attendance override</h3>
        <p className="text-secondary mb-2" style={{ fontSize: '0.875rem' }}>
          <strong style={{ color: 'var(--ink)' }}>{registration.participantName}</strong> ({registration.email})<br />
          Ticket: <code>{registration.ticketId}</code>
        </p>
        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Mark as</label>
            <select className="select" value={attended ? 'present' : 'absent'} onChange={(e) => setAttended(e.target.value === 'present')}>
              <option value="present">Present (Attended)</option>
              <option value="absent">Absent (Not attended)</option>
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">Reason <span className="form-required">*</span></label>
            <textarea
              className="textarea"
              rows={3}
              placeholder="Explain the reason for manual override…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          {error && <div className="alert alert-error">{error}</div>}
          <div className="btn-group" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn btn-outline" onClick={onClose} disabled={loading}>Cancel</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Saving…' : 'Confirm override'}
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
    <div className="modal-backdrop">
      <div className="modal-card" style={{ width: '520px' }}>
        <div className="flex items-center mb-2" style={{ justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0, fontSize: '1.05rem' }}>Audit log — {registration.participantName}</h3>
          <button type="button" className="btn btn-sm btn-outline" onClick={onClose}>Close</button>
        </div>
        {log.length === 0 ? (
          <p className="text-muted">No audit entries yet.</p>
        ) : (
          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr><th>Action</th><th>Reason</th><th>Time (IST)</th></tr>
              </thead>
              <tbody>
                {log.map((entry, i) => (
                  <tr key={i}>
                    <td>
                      <StatusDot
                        label={entry.action.replace('_', ' ')}
                        tone={entry.action === 'marked_present' || entry.action === 'qr_scan' ? 'success' : 'danger'}
                      />
                    </td>
                    <td style={{ fontSize: '0.84rem' }}>{entry.reason || '—'}</td>
                    <td style={{ whiteSpace: 'nowrap', fontSize: '0.82rem' }}>{formatUtcPlus530DateTime(entry.timestamp)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

function buildSearchRegex(raw) {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const literalFallback = () => new RegExp(trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (trimmed.length > 100) return literalFallback();
  try {
    return new RegExp(trimmed, 'i');
  } catch {
    return literalFallback();
  }
}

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
  const [actionId, setActionId] = useState(null);
  const [flashMap, setFlashMap] = useState({});

  const regex = useMemo(() => buildSearchRegex(query), [query]);

  const results = useMemo(() => {
    if (!regex) return [];
    return attendees.filter(r =>
      regex.test(r.ticketId) ||
      regex.test(r.participantName) ||
      regex.test(r.email)
    );
  }, [attendees, regex]);

  function handleSearch(e) {
    setQuery(e.target.value);
    setFlashMap({});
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
        [reg.id]: { type: 'success', message: `Marked ${attended ? 'present' : 'absent'}` }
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
    setFlashMap({});
  }

  return (
    <div className="card">
      <h3 style={{ fontSize: '0.98rem', fontWeight: 600, marginBottom: '0.35rem' }}>Quick ticket lookup</h3>
      <p className="text-secondary mb-2" style={{ fontSize: '0.82rem' }}>
        Search by ticket ID, name, or email (supports regex patterns).
      </p>

      <div className="flex gap-1 mb-2" style={{ alignItems: 'center' }}>
        <input
          className="input"
          placeholder="Ticket ID, name, or email…"
          value={query}
          onChange={handleSearch}
          autoComplete="off"
          spellCheck={false}
        />
        {query && (
          <button type="button" className="btn btn-outline btn-sm" onClick={handleClear}>Clear</button>
        )}
      </div>

      {query && results.length === 0 && (
        <p className="text-danger" style={{ fontSize: '0.84rem' }}>
          No participants match &ldquo;{query}&rdquo;.
        </p>
      )}

      {results.length > 0 && (
        <>
          <div className="form-group">
            <label className="form-label">Override reason <span className="form-required">*</span></label>
            <textarea
              className="textarea"
              rows={2}
              placeholder="Reason for manual attendance change…"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              style={{ minHeight: '60px' }}
            />
          </div>

          <div className="table-wrapper">
            <table className="table">
              <thead>
                <tr>
                  <th>Participant</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {results.map((r) => {
                  const flash = flashMap[r.id];
                  const busy = actionId === r.id;
                  return (
                    <tr key={r.id}>
                      <td>
                        <div style={{ fontWeight: 500 }}><Highlight text={r.participantName} regex={regex} /></div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--ink-secondary)' }}>
                          <code><Highlight text={r.ticketId} regex={regex} /></code>
                        </div>
                      </td>
                      <td>
                        <StatusDot label={r.attended ? 'Present' : 'Not yet'} tone={r.attended ? 'success' : 'warning'} />
                        {flash && (
                          <div style={{ fontSize: '0.75rem', color: flash.type === 'success' ? 'var(--success)' : 'var(--danger)', marginTop: '2px' }}>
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
                          >
                            {busy ? '…' : 'Present'}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline"
                            onClick={() => handleMark(r, false)}
                            disabled={busy || !r.attended}
                          >
                            {busy ? '…' : 'Absent'}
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
  const [filterAttended, setFilterAttended] = useState('all');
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

  async function handleExportCSV() {
    try {
      await downloadCsv(`/organizers/events/${eventId}/attendance-csv`, `attendance_${eventId}.csv`);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to export attendance CSV.');
    }
  }

  if (loading) return <p className="text-muted">Loading attendance data…</p>;
  if (error) return <div className="alert alert-error">{error}</div>;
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

      <div className="two-col-grid mb-3">
        <QRScanPanel eventId={eventId} onScanSuccess={fetchData} />
        <TicketLookupPanel attendees={data.attendees || []} onSuccess={fetchData} />
      </div>

      <div className="metric-strip">
        <div className="metric-item"><span className="metric-label">Total registrants</span><span className="metric-value">{data.total}</span></div>
        <div className="metric-item"><span className="metric-label">Attended</span><span className="metric-value text-success">{data.attendedCount}</span></div>
        <div className="metric-item"><span className="metric-label">Not yet scanned</span><span className="metric-value">{data.notAttendedCount}</span></div>
        <div className="metric-item"><span className="metric-label">Attendance rate</span><span className="metric-value">{data.total > 0 ? ((data.attendedCount / data.total) * 100).toFixed(1) : 0}%</span></div>
      </div>

      <div className="filter-bar">
        <input className="input" placeholder="Search name, email or ticket…" value={search} onChange={(e) => setSearch(e.target.value)} />
        <select className="select" value={filterAttended} onChange={(e) => setFilterAttended(e.target.value)}>
          <option value="all">All attendees</option>
          <option value="yes">Attended only</option>
          <option value="no">Not yet scanned</option>
        </select>
        <button type="button" className="btn btn-outline" onClick={fetchData}>Refresh</button>
        <button type="button" className="btn btn-outline" onClick={handleExportCSV}>Export CSV</button>
      </div>

      {filtered.length === 0 ? (
        <p className="text-muted" style={{ textAlign: 'center', padding: '2rem 0' }}>No participants match the filter.</p>
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Participant</th>
                <th>Type</th>
                <th>Ticket ID</th>
                <th>Reg status</th>
                <th>Attended</th>
                <th>Time (IST)</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id}>
                  <td>
                    <div style={{ fontWeight: 500 }}>{r.participantName}</div>
                    <div className="text-secondary" style={{ fontSize: '0.8rem' }}>{r.email}</div>
                  </td>
                  <td>{r.participantType ? <span className="badge">{r.participantType}</span> : '—'}</td>
                  <td><code>{r.ticketId}</code></td>
                  <td><StatusDot label={r.status} tone={r.status === 'Completed' ? 'success' : 'info'} /></td>
                  <td><StatusDot label={r.attended ? 'Yes' : 'No'} tone={r.attended ? 'success' : 'neutral'} /></td>
                  <td style={{ fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                    {r.attended ? formatUtcPlus530DateTime(r.attendanceTimestamp) : '—'}
                  </td>
                  <td>
                    <div className="btn-group">
                      <button type="button" className="btn btn-sm btn-outline" onClick={() => setOverrideTarget(r)}>
                        Override
                      </button>
                      {r.auditLog && r.auditLog.length > 0 && (
                        <button type="button" className="btn btn-sm btn-outline" onClick={() => setAuditTarget(r)}>
                          Log ({r.auditLog.length})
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
