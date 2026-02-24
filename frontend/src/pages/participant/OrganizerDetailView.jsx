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

function formatDate(d) {
    return formatUtcPlus530DateTime(d);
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
        <PageContainer title={organizer.name} width="narrow">
            <div className="card mb-3">
                <p><strong>Category:</strong> {organizer.category || '—'}</p>
                <p className="mt-1"><strong>Description:</strong> {organizer.description || '—'}</p>
                <p className="mt-1"><strong>Contact:</strong> {organizer.contactEmail || '—'}</p>
                <div className="mt-2">
                    <button
                        type="button"
                        className={`btn btn-sm ${isFollowing ? 'btn-outline' : 'btn-primary'}`}
                        onClick={handleToggleFollow}
                        disabled={followLoading}
                    >
                        {followLoading ? '...' : isFollowing ? 'Unfollow' : 'Follow'}
                    </button>
                </div>
            </div>

            <h3 className="page-subtitle">Upcoming Events</h3>
            {upcoming.length === 0 ? (
                <EmptyState message="No upcoming events." icon="📅" />
            ) : (
                <div className="table-wrapper mb-3">
                    <table className="table">
                        <thead><tr><th>Title</th><th>Type</th><th>Start Date (UTC+5:30)</th></tr></thead>
                        <tbody>
                            {upcoming.map((e) => (
                                <tr key={e._id}>
                                    <td><Link to={`/participant/events/${e._id}`}>{e.title}</Link></td>
                                    <td><span className={`badge ${e.eventType === 'Normal' ? 'badge-info' : 'badge-warning'}`}>{e.eventType}</span></td>
                                    <td>{formatDate(e.startDate)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}

            <h3 className="page-subtitle">Past Events</h3>
            {past.length === 0 ? (
                <EmptyState message="No past events." icon="📋" />
            ) : (
                <div className="table-wrapper">
                    <table className="table">
                        <thead><tr><th>Title</th><th>Type</th><th>Start Date (UTC+5:30)</th></tr></thead>
                        <tbody>
                            {past.map((e) => (
                                <tr key={e._id}>
                                    <td>{e.title}</td>
                                    <td><span className="badge badge-info">{e.eventType}</span></td>
                                    <td>{formatDate(e.startDate)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </PageContainer>
    );
}
