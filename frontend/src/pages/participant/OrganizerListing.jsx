import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';
import PageContainer from '../../components/ui/PageContainer';
import Card from '../../components/ui/Card';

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
        <PageContainer title="Clubs / Organizers">
            {organizers.length === 0 ? (
                <EmptyState message="No organizers found." icon="🏢" />
            ) : (
                <div className="stat-grid">
                    {organizers.map((org) => {
                        const isFollowing = followedClubs.includes(String(org.id));
                        return (
                            <Link key={org.id} to={`/participant/organizers/${org.id}`} style={{ textDecoration: 'none', color: 'inherit', display: 'block' }}>
                                <Card style={{ cursor: 'pointer', transition: 'box-shadow 0.2s' }} className="card-hover">
                                    <p><strong>{org.name}</strong></p>
                                    <p className="mt-1"><strong>Category:</strong> {org.category || '—'}</p>
                                    <p className="mt-1"><strong>Contact:</strong> {org.contactEmail || '—'}</p>
                                    <p className="mt-1"><strong>Followers:</strong> {org.followerCount ?? 0}</p>
                                    <div className="mt-1" style={{ paddingTop: '0.5rem' }}>
                                        <button type="button"
                                            className={`btn btn-sm ${isFollowing ? 'btn-outline' : 'btn-primary'}`}
                                            onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggleFollow(org.id); }}>
                                            {isFollowing ? 'Unfollow' : 'Follow'}
                                        </button>
                                    </div>
                                </Card>
                            </Link>
                        );
                    })}
                </div>
            )}
        </PageContainer>
    );
}
