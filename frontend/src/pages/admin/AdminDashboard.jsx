import React, { useEffect, useState } from 'react';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [resetFeedback, setResetFeedback] = useState({});
  const [resetting, setResetting] = useState({});

  useEffect(() => {
    Promise.all([api.get('/admin/dashboard'), api.get('/admin/organizers')])
      .then(([dashRes, orgRes]) => {
        setSummary(dashRes.data.summary);
        setOrganizers(orgRes.data.organizers);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

  const handleResetPassword = async (id) => {
    setResetting((prev) => ({ ...prev, [id]: true }));
    setResetFeedback((prev) => ({ ...prev, [id]: null }));
    try {
      const { data } = await api.post(`/admin/organizers/${id}/reset-password`);
      setResetFeedback((prev) => ({
        ...prev,
        [id]: { status: 'success', message: data.message, email: data.credentials.email, newPassword: data.credentials.newPassword },
      }));
    } catch (err) {
      setResetFeedback((prev) => ({
        ...prev,
        [id]: { status: 'error', message: err.response?.data?.message || 'Failed to reset password.' },
      }));
    } finally {
      setResetting((prev) => ({ ...prev, [id]: false }));
    }
  };

  const handleToggleStatus = async (id) => {
    try {
      await api.patch(`/admin/organizers/${id}/toggle-status`);
      setOrganizers((prev) =>
        prev.map((o) => (o.id === id ? { ...o, isApproved: !o.isApproved } : o))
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

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;
  if (!summary) return <EmptyState message="No data available." />;

  const stats = [
    { label: 'Participants', value: summary.participants ?? '-' },
    { label: 'Organizers', value: summary.organizers ?? '-' },
    { label: 'Total Events', value: summary.events?.total ?? '-' },
    { label: 'Published Events', value: summary.events?.published ?? '-' },
    { label: 'Ongoing Events', value: summary.events?.ongoing ?? '-' },
    { label: 'Total Registrations', value: summary.registrations ?? '-' },
  ];

  return (
    <div>
      <h2 className="page-title">Admin Dashboard</h2>

      <div className="stat-grid">
        {stats.map(({ label, value }) => (
          <div key={label} className="stat-card">
            <p className="stat-label">{label}</p>
            <p className="stat-value">{value}</p>
          </div>
        ))}
      </div>

      <h3 className="page-subtitle">Organizers</h3>
      {organizers.length === 0 ? (
        <EmptyState message="No organizers found." icon="🏢" />
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Name</th>
                <th>Login Email</th>
                <th>Contact Email</th>
                <th>Category</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {organizers.map((org) => {
                const fb = resetFeedback[org.id];
                return (
                  <React.Fragment key={org.id}>
                    <tr>
                      <td><strong>{org.name}</strong></td>
                      <td>{org.email}</td>
                      <td>{org.contactEmail}</td>
                      <td>{org.category}</td>
                      <td>
                        <span className={`badge ${org.isApproved ? 'badge-success' : 'badge-danger'}`}>
                          {org.isApproved ? 'Active' : 'Disabled'}
                        </span>
                      </td>
                      <td>
                        <div className="btn-group">
                          <button className="btn btn-sm btn-warning" onClick={() => handleResetPassword(org.id)} disabled={resetting[org.id]}>
                            {resetting[org.id] ? '…' : 'Reset Password'}
                          </button>
                          <button className={`btn btn-sm ${org.isApproved ? 'btn-danger' : 'btn-success'}`}
                            onClick={() => handleToggleStatus(org.id)}>
                            {org.isApproved ? 'Disable' : 'Enable'}
                          </button>
                          <button className="btn btn-sm btn-danger" onClick={() => handleDelete(org.id)}>Delete</button>
                        </div>
                      </td>
                    </tr>
                    {fb && (
                      <tr>
                        <td colSpan={6} style={{ padding: '0.5rem 1rem' }}>
                          {fb.status === 'success' ? (
                            <div className="alert alert-success" style={{ marginBottom: 0 }}>
                              <strong>{fb.message}</strong>
                              {' | '}Email: <strong>{fb.email}</strong>
                              {' | '}New password: <strong>{fb.newPassword}</strong>
                            </div>
                          ) : (
                            <div className="alert alert-error" style={{ marginBottom: 0 }}>{fb.message}</div>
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
