import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';

export default function OrganizerListing() {
  const [organizers, setOrganizers] = useState([]);
  const [followedClubs, setFollowedClubs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    Promise.all([
      api.get('/participants/organizers'),
      api.get('/participants/profile'),
    ])
      .then(([orgRes, profileRes]) => {
        setOrganizers(orgRes.data.organizers || []);
        setFollowedClubs((profileRes.data?.user?.followedClubs || []).map(String));
      })
      .catch((err) => setError(err.response?.data?.message || 'Failed to load organizers.'))
      .finally(() => setLoading(false));
  }, []);

  async function toggleFollow(organizerId) {
    try {
      const res = await api.post('/participants/follow', { organizerId });
      const isNowFollowing = res.data.following;
      if (isNowFollowing) {
        setFollowedClubs((prev) => [...prev, String(organizerId)]);
      } else {
        setFollowedClubs((prev) => prev.filter((id) => id !== String(organizerId)));
      }
      setOrganizers((prev) =>
        prev.map((o) =>
          String(o.id) === String(organizerId)
            ? { ...o, followerCount: (o.followerCount ?? 0) + (isNowFollowing ? 1 : -1) }
            : o
        )
      );
    } catch (err) {
      alert(err.response?.data?.message || 'Failed to update follow status.');
    }
  }

  if (loading) return <Spinner />;
  if (error) return <ErrorBanner message={error} />;

  return (
    <PageContainer title="Clubs and organizers" description="Follow clubs to prioritize their events when browsing.">
      {organizers.length === 0 ? (
        <EmptyState message="No organizers available yet." />
      ) : (
        <div className="agenda-list">
          {organizers.map((org) => {
            const isFollowing = followedClubs.includes(String(org.id));
            return (
              <div key={org.id} className="agenda-row agenda-row-interactive">
                <div style={{ minWidth: 0, flex: '1 1 280px' }}>
                  <Link
                    to={`/participant/organizers/${org.id}`}
                    className="agenda-title"
                    style={{ color: 'var(--ink)', display: 'inline-block' }}
                  >
                    {org.name}
                  </Link>
                  <div className="agenda-meta">
                    <span>{org.category || 'Club'}</span>
                    <span>{org.contactEmail || '—'}</span>
                    <span>{org.followerCount ?? 0} followers</span>
                  </div>
                </div>

                <div className="agenda-aside">
                  <Link to={`/participant/organizers/${org.id}`} className="btn btn-sm btn-outline">
                    View events
                  </Link>
                  <button
                    type="button"
                    className={`btn btn-sm ${isFollowing ? 'btn-outline' : 'btn-primary'}`}
                    onClick={() => toggleFollow(org.id)}
                  >
                    {isFollowing ? 'Following' : 'Follow'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </PageContainer>
  );
}
