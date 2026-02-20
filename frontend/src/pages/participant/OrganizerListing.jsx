import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../../api/axios';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import EmptyState from '../../components/ui/EmptyState';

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
            if (res.data.following) {
                setFollowedClubs((prev) => [...prev, String(organizerId)]);
            } else {
                setFollowedClubs((prev) => prev.filter((id) => id !== String(organizerId)));
            }
        } catch (err) {
            alert(err.response?.data?.message || 'Failed to update follow status.');
        }
    }

    if (loading) return <Spinner />;
    if (error) return <ErrorBanner message={error} />;

    return (
        <div>
            <h2 className="page-title">Clubs / Organizers</h2>
            {organizers.length === 0 ? (
                <EmptyState message="No organizers found." icon="🏢" />
            ) : (
                <div className="table-wrapper">
                    <table className="table">
                        <thead>
                            <tr>
                                <th>Name</th>
                                <th>Category</th>
                                <th>Contact</th>
                                <th>Action</th>
                            </tr>
                        </thead>
                        <tbody>
                            {organizers.map((org) => {
                                const isFollowing = followedClubs.includes(String(org.id));
                                return (
                                    <tr key={org.id}>
                                        <td><Link to={`/participant/organizers/${org.id}`}>{org.name}</Link></td>
                                        <td>{org.category || '—'}</td>
                                        <td>{org.contactEmail || '—'}</td>
                                        <td>
                                            <button type="button"
                                                className={`btn btn-sm ${isFollowing ? 'btn-outline' : 'btn-primary'}`}
                                                onClick={() => toggleFollow(org.id)}>
                                                {isFollowing ? 'Unfollow' : 'Follow'}
                                            </button>
                                        </td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
