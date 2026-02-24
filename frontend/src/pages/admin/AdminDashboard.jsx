import React, { useEffect, useState } from 'react';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
import Card from '../../components/ui/Card';

export default function AdminDashboard() {
  const [summary, setSummary] = useState(null);
  const [organizers, setOrganizers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    Promise.all([api.get('/admin/dashboard'), api.get('/admin/organizers')])
      .then(([dashRes, orgRes]) => {
        console.log('Admin Dashboard response:', { summary: dashRes.data.summary, organizers: orgRes.data.organizers });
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
    <PageContainer title="Admin Dashboard">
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
        <div className="stat-grid">
          {organizers.map((org) => {
            return (
              <Card key={org.id}>
                <p><strong>{org.name}</strong></p>
                <p className="mt-1"><strong>Email:</strong> {org.email}</p>
                <p className="mt-1"><strong>Category:</strong> {org.category || '—'}</p>
                <p className="mt-1">
                  <strong>Status:</strong>{' '}
                  <span className={`badge ${org.isApproved ? 'badge-success' : 'badge-danger'}`}>
                    {org.isApproved ? 'Active' : 'Disabled'}
                  </span>
                </p>

                <div className="btn-group mt-1" style={{ paddingTop: '0.5rem' }}>
                  <button className={`btn btn-sm ${org.isApproved ? 'btn-danger' : 'btn-success'}`}
                    onClick={() => handleToggleStatus(org.id)}>
                    {org.isApproved ? 'Disable' : 'Enable'}
                  </button>
                  <button className="btn btn-sm btn-danger" onClick={() => handleDelete(org.id)}>Delete</button>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
