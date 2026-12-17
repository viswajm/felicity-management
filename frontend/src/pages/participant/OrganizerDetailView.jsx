import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';

function formatUtcPlus530DateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(date);
}

export default function OrganizerDetailView() {
  const { id } = useParams();
  const [organizer, setOrganizer] = useState(null);
  const [upcoming, setUpcoming] = useState([]);
  const [past, setPast] = useState([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [followLoading, setFollowLoading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get(`/participants/organizers/${id}`),
      api.get('/participants/profile'),
    ])
      .then(([orgRes, profileRes]) => {
        setOrganizer(orgRes.data.organizer);
        setUpcoming(orgRes.data.upcomingEvents || []);
        setPast(orgRes.data.pastEvents || []);
        const followed = (profileRes.data?.user?.followedClubs || []).map(String);
        setIsFollowing(followed.includes(String(id)));
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load organizer.'))
      .finally(() => setLoading(false));
  }, [id]);

  async function handleToggleFollow() {
    setFollowLoading(true);
    try {
      const res = await api.post('/participants/follow', { organizerId: id });
      setIsFollowing(res.data.following);
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update follow status.');
    } finally {
      setFollowLoading(false);
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;
  if (!organizer) return null;

  return (
    <PageContainer
      title={organizer.name}
      description={organizer.category || ''}
      width="narrow"
      actions={(
        <button
          type="button"
          className={`btn ${isFollowing ? 'btn-outline' : 'btn-primary'}`}
          onClick={handleToggleFollow}
          disabled={followLoading}
        >
          {followLoading ? 'Updating…' : isFollowing ? 'Following' : 'Follow'}
        </button>
      )}
    >
      <div className="card mb-3">
        <p className="detail-prose">{organizer.description || '—'}</p>
        <p className="mt-2 text-secondary" style={{ fontSize: '0.875rem' }}>
          Contact: <strong style={{ color: 'var(--ink)' }}>{organizer.contactEmail || '—'}</strong>
        </p>
      </div>

      <h2 className="page-subtitle">Upcoming and ongoing events</h2>
      {upcoming.length === 0 ? (
        <EmptyState message="No upcoming events scheduled." />
      ) : (
        <div className="table-wrapper mb-3">
          <table className="table">
            <thead><tr><th>Title</th><th>Type</th><th>Start date (IST)</th></tr></thead>
            <tbody>
              {upcoming.map((e) => (
                <tr key={e._id}>
                  <td><Link to={`/participant/events/${e._id}`} style={{ fontWeight: 500 }}>{e.title}</Link></td>
                  <td><span className="badge">{e.eventType}</span></td>
                  <td>{formatUtcPlus530DateTime(e.startDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <h2 className="page-subtitle">Past events</h2>
      {past.length === 0 ? (
        <EmptyState message="No past events recorded." />
      ) : (
        <div className="table-wrapper">
          <table className="table">
            <thead><tr><th>Title</th><th>Type</th><th>Start date (IST)</th></tr></thead>
            <tbody>
              {past.map((e) => (
                <tr key={e._id}>
                  <td>{e.title}</td>
                  <td><span className="badge">{e.eventType}</span></td>
                  <td>{formatUtcPlus530DateTime(e.startDate)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </PageContainer>
  );
}
