import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router';
import api from '../../api/axios';

function formatDate(d) {
    if (!d) return '—';
    return new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
}

export default function OrganizerDetailView() {
    const { id } = useParams();
    const [organizer, setOrganizer] = useState(null);
    const [upcoming, setUpcoming] = useState([]);
    const [past, setPast] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        api.get(`/participants/organizers/${id}`)
            .then((res) => {
                setOrganizer(res.data.organizer);
                setUpcoming(res.data.upcomingEvents || []);
                setPast(res.data.pastEvents || []);
            })
            .catch((err) => setError(err.response?.data?.message || 'Failed to load organizer.'))
            .finally(() => setLoading(false));
    }, [id]);

    if (loading) return <p>Loading…</p>;
    if (error) return <p style={{ color: 'red' }}>{error}</p>;
    if (!organizer) return null;

    return (
        <div style={{ maxWidth: 700 }}>
            <h2>{organizer.name}</h2>
            <p><strong>Category:</strong> {organizer.category || '—'}</p>
            <p><strong>Description:</strong> {organizer.description || '—'}</p>
            <p><strong>Contact:</strong> {organizer.contactEmail || '—'}</p>

            <h3>Upcoming Events</h3>
            {upcoming.length === 0 ? <p>No upcoming events.</p> : (
                <ul>
                    {upcoming.map((e) => (
                        <li key={e._id}>
                            <Link to={`/participant/events/${e._id}`}>{e.title}</Link> — {e.eventType} — {formatDate(e.startDate)}
                        </li>
                    ))}
                </ul>
            )}

            <h3>Past Events</h3>
            {past.length === 0 ? <p>No past events.</p> : (
                <ul>
                    {past.map((e) => (
                        <li key={e._id}>{e.title} — {e.eventType} — {formatDate(e.startDate)}</li>
                    ))}
                </ul>
            )}
        </div>
    );
}
