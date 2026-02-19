import React, { useEffect, useState } from 'react';
import api from '../../api/axios';

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  // { [organizerId]: { status: 'success'|'error', message, newPassword? } }
  const [resetFeedback, setResetFeedback] = useState({});
  const [resetting, setResetting] = useState({});

  useEffect(() => {
    Promise.all([
      api.get('/admin/dashboard'),
      api.get('/admin/organizers'),
    ])
      .then(([dashRes, orgRes]) => {
        setSummary(dashRes.data.summary);
        setOrganizers(orgRes.data.organizers);
      })
      .catch((err) =>
        setError(err.response?.data?.message || 'Failed to load dashboard.')
      )
      .finally(() => setLoading(false));
  }, []);

  const handleResetPassword = async (id) => {
    setResetting((prev) => ({ ...prev, [id]: true }));
    setResetFeedback((prev) => ({ ...prev, [id]: null }));
    try {
      const { data } = await api.post(`/admin/organizers/${id}/reset-password`);
      setResetFeedback((prev) => ({
        ...prev,
        [id]: {
          status: 'success',
          message: data.message,
          email: data.credentials.email,
          newPassword: data.credentials.newPassword,
        },
      }));
    } catch (err) {
      setResetFeedback((prev) => ({
        ...prev,
        [id]: {
          status: 'error',
          message: err.response?.data?.message || 'Failed to reset password.',
        },
      }));
    } finally {
      setResetting((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleToggleStatus = async (id, currentlyApproved) => {
    try {
      await api.put(`/admin/organizers/${id}`, { isApproved: !currentlyApproved });
      setOrganizers((prev) =>
        prev.map((o) => (o.id === id ? { ...o, isApproved: !currentlyApproved } : o))
      );
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update organizer status.');
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm('Are you sure you want to delete this organizer?')) return;
    try {
      await api.delete(`/admin/organizers/${id}`);
      setOrganizers((prev) => prev.filter((o) => o.id !== id));
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to delete organizer.');
    }
  };

  if (loading) return <p style={styles.status}>Loading...</p>;
  if (error) return <p style={{ ...styles.status, color: 'red' }}>{error}</p>;
  if (!summary) return <p style={styles.status}>No data available.</p>;

  const stats = [
    { label: 'Participants', value: summary.participants ?? '-' },
    { label: 'Organizers', value: summary.organizers ?? '-' },
    { label: 'Total Events', value: summary.events?.total ?? '-' },
    { label: 'Published Events', value: summary.events?.published ?? '-' },
    { label: 'Ongoing Events', value: summary.events?.ongoing ?? '-' },
    { label: 'Total Registrations', value: summary.registrations ?? '-' },
  ];

  return (
    <div style={styles.container}>
      <h2 style={styles.heading}>Admin Dashboard</h2>

      {/* Summary stats */}
      <div style={styles.grid}>
        {stats.map(({ label, value }) => (
          <div key={label} style={styles.card}>
            <p style={styles.cardLabel}>{label}</p>
            <p style={styles.cardValue}>{value}</p>
          </div>
        ))}
      </div>

      {/* Organizers table */}
      <h3 style={styles.subheading}>Organizers</h3>
      {organizers.length === 0 ? (
        <p style={styles.empty}>No organizers found.</p>
      ) : (
        <div style={styles.tableWrapper}>
          <table style={styles.table}>
            <thead>
              <tr>
                <th style={styles.th}>Name</th>
                <th style={styles.th}>Login Email</th>
                <th style={styles.th}>Contact Email</th>
                <th style={styles.th}>Category</th>
                <th style={styles.th}>Status</th>
                <th style={styles.th}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {organizers.map((org) => {
                const fb = resetFeedback[org.id];
                return (
                  <React.Fragment key={org.id}>
                    <tr style={styles.tr}>
                      <td style={styles.td}>{org.name}</td>
                      <td style={styles.td}>{org.email}</td>
                      <td style={styles.td}>{org.contactEmail}</td>
                      <td style={styles.td}>{org.category}</td>
                      <td style={styles.td}>
                        <span style={org.isApproved ? styles.badgeActive : styles.badgeInactive}>
                          {org.isApproved ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td style={styles.td}>
                        <button
                          onClick={() => handleResetPassword(org.id)}
                          disabled={resetting[org.id]}
                          style={styles.resetBtn}
                        >
                          {resetting[org.id] ? 'Resetting…' : 'Reset Password'}
                        </button>
                        {' '}
                        <button
                          onClick={() => handleToggleStatus(org.id, org.isApproved)}
                          style={{ ...styles.resetBtn, backgroundColor: org.isApproved ? '#ef4444' : '#22c55e' }}
                        >
                          {org.isApproved ? 'Disable' : 'Enable'}
                        </button>
                        {' '}
                        <button
                          onClick={() => handleDelete(org.id)}
                          style={{ ...styles.resetBtn, backgroundColor: '#991b1b' }}
                        >
                          Delete
                        </button>
                      </td>
                    </tr>
                    {fb && (
                      <tr>
                        <td colSpan={6} style={{ padding: '0.5rem 0.75rem' }}>
                          {fb.status === 'success' ? (
                            <div style={styles.successBox}>
                              <strong>{fb.message}</strong>
                              <span style={{ margin: '0 0.5rem' }}>|</span>
                              Email: <strong>{fb.email}</strong>
                              <span style={{ margin: '0 0.5rem' }}>|</span>
                              New password: <strong>{fb.newPassword}</strong>
                            </div>
                          ) : (
                            <div style={styles.errorBox}>{fb.message}</div>
                          )}
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

const styles = {
  container: {
    padding: '2rem',
    maxWidth: '960px',
    margin: '0 auto',
  },
  heading: {
    marginBottom: '1.5rem',
    fontSize: '1.5rem',
    fontWeight: '600',
  },
  subheading: {
    margin: '2rem 0 1rem',
    fontSize: '1.15rem',
    fontWeight: '600',
  },
  grid: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
    gap: '1rem',
  },
  card: {
    border: '1px solid #e2e8f0',
    borderRadius: '8px',
    padding: '1.25rem',
    backgroundColor: '#f8fafc',
    textAlign: 'center',
  },
  cardLabel: {
    fontSize: '0.8rem',
    color: '#64748b',
    marginBottom: '0.5rem',
  },
  cardValue: {
    fontSize: '1.75rem',
    fontWeight: '700',
    color: '#1e293b',
    margin: 0,
  },
  tableWrapper: {
    overflowX: 'auto',
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse',
    fontSize: '0.9rem',
  },
  th: {
    textAlign: 'left',
    padding: '0.6rem 0.75rem',
    backgroundColor: '#f1f5f9',
    borderBottom: '1px solid #e2e8f0',
    fontWeight: '600',
    color: '#334155',
    whiteSpace: 'nowrap',
  },
  tr: {
    borderBottom: '1px solid #e2e8f0',
  },
  td: {
    padding: '0.6rem 0.75rem',
    color: '#475569',
    verticalAlign: 'middle',
  },
  badgeActive: {
    padding: '0.15rem 0.5rem',
    backgroundColor: '#dcfce7',
    color: '#166534',
    borderRadius: '4px',
    fontSize: '0.78rem',
    fontWeight: '500',
  },
  badgeInactive: {
    padding: '0.15rem 0.5rem',
    backgroundColor: '#fee2e2',
    color: '#991b1b',
    borderRadius: '4px',
    fontSize: '0.78rem',
    fontWeight: '500',
  },
  resetBtn: {
    padding: '0.3rem 0.75rem',
    backgroundColor: '#f59e0b',
    color: '#fff',
    border: 'none',
    borderRadius: '5px',
    fontSize: '0.82rem',
    fontWeight: '500',
    cursor: 'pointer',
    whiteSpace: 'nowrap',
  },
  successBox: {
    display: 'inline-block',
    padding: '0.4rem 0.75rem',
    backgroundColor: '#f0fdf4',
    border: '1px solid #86efac',
    borderRadius: '5px',
    color: '#166534',
    fontSize: '0.85rem',
  },
  errorBox: {
    display: 'inline-block',
    padding: '0.4rem 0.75rem',
    backgroundColor: '#fef2f2',
    border: '1px solid #fca5a5',
    borderRadius: '5px',
    color: '#991b1b',
    fontSize: '0.85rem',
  },
  empty: {
    color: '#94a3b8',
    fontStyle: 'italic',
  },
  status: {
    padding: '2rem',
    textAlign: 'center',
    color: '#64748b',
  },
};
