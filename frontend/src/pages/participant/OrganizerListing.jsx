import React, { useEffect, useState } from 'react';
import { Link } from 'react-router';
import api from '../../api/axios';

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

    if (loading) return <p>Loading organizers…</p>;
    if (error) return <p style={{ color: 'red' }}>{error}</p>;

    return (
        <div>
            <h2>Clubs / Organizers</h2>
            {organizers.length === 0 ? (
                <p>No organizers found.</p>
            ) : (
                <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                    <thead>
                        <tr>
                            <th style={thStyle}>Name</th>
                            <th style={thStyle}>Category</th>
                            <th style={thStyle}>Contact</th>
                            <th style={thStyle}>Action</th>
                        </tr>
                    </thead>
                    <tbody>
                        {organizers.map((org) => {
                            const isFollowing = followedClubs.includes(String(org.id));
                            return (
                                <tr key={org.id}>
                                    <td style={tdStyle}>
                                        <Link to={`/participant/organizers/${org.id}`}>{org.name}</Link>
                                    </td>
                                    <td style={tdStyle}>{org.category || '—'}</td>
                                    <td style={tdStyle}>{org.contactEmail || '—'}</td>
                                    <td style={tdStyle}>
                                        <button type="button" onClick={() => toggleFollow(org.id)}>
                                            {isFollowing ? 'Unfollow' : 'Follow'}
                                        </button>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            )}
        </div>
    );
}

const thStyle = { textAlign: 'left', padding: '8px', borderBottom: '1px solid #ccc' };
const tdStyle = { padding: '8px', borderBottom: '1px solid #eee' };
