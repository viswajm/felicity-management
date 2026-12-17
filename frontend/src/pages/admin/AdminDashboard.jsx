import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
import StatusDot from '../../components/ui/StatusDot';

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([api.get('/admin/dashboard'), api.get('/admin/organizers')])
      .then(([dashRes, orgRes]) => {
        setSummary(dashRes.data.summary);
        setOrganizers(orgRes.data.organizers);
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load dashboard.'))
      .finally(() => setLoading(false));
  }, []);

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
    if (!window.confirm('Delete this organizer and all of their events and registrations?')) return;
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
    { label: 'Total events', value: summary.events?.total ?? '-' },
    { label: 'Published', value: summary.events?.published ?? '-' },
    { label: 'Ongoing', value: summary.events?.ongoing ?? '-' },
    { label: 'Registrations', value: summary.registrations ?? '-' },
  ];

  return (
    <PageContainer
      title="Admin overview"
      description="Monitor fest activity and manage organizer accounts."
      actions={<Link to="/admin/create-organizer" className="btn btn-primary">Add organizer</Link>}
    >
      <div className="metric-strip">
        {stats.map(({ label, value }) => (
          <div key={label} className="metric-item">
            <span className="metric-label">{label}</span>
            <span className="metric-value">{value}</span>
          </div>
        ))}
      </div>

      <h2 className="page-subtitle">Organizer accounts</h2>
      {organizers.length === 0 ? (
        <EmptyState
          message="No organizers created yet."
          action={<Link to="/admin/create-organizer" className="btn btn-primary btn-sm">Add organizer</Link>}
        />
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead>
              <tr>
                <th>Organization</th>
                <th>Email</th>
                <th>Category</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {organizers.map((org) => (
                <tr key={org.id}>
                  <td style={{ fontWeight: 600 }}>{org.name}</td>
                  <td style={{ color: 'var(--ink-secondary)' }}>{org.email}</td>
                  <td><span className="badge">{org.category || '—'}</span></td>
                  <td>
                    <StatusDot
                      label={org.isApproved ? 'Active' : 'Disabled'}
                      tone={org.isApproved ? 'success' : 'danger'}
                    />
                  </td>
                  <td>
                    <div className="btn-group">
                      <button
                        type="button"
                        className="btn btn-sm btn-outline"
                        onClick={() => handleToggleStatus(org.id)}
                      >
                        {org.isApproved ? 'Disable' : 'Enable'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm btn-danger"
                        onClick={() => handleDelete(org.id)}
                      >
                        Delete
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  );
}
