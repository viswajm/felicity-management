import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';

const INTEREST_OPTIONS = [
  'Technology',
  'Cultural',
  'Sports',
  'Music',
  'Art',
  'Science',
  'Literature',
  'Gaming',
  'Finance',
  'Entrepreneurship',
];

export default function Onboarding() {
  const navigate = useNavigate();
  const { setOnboardingComplete } = useAuth();

  const [interests, setInterests] = useState([]);
  const [followedClubs, setFollowedClubs] = useState([]);
  const [organizers, setOrganizers] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api
      .get('/participants/organizers/public')
      .then((res) => setOrganizers(res.data))
      .catch(() => setError('Failed to load organizers.'));
  }, []);

  const toggleInterest = (interest) => {
    setInterests((prev) =>
      prev.includes(interest) ? prev.filter((i) => i !== interest) : [...prev, interest]
    );
  };

  const toggleClub = (id) => {
    setFollowedClubs((prev) =>
      prev.includes(id) ? prev.filter((c) => c !== id) : [...prev, id]
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      await api.post('/participants/onboarding', { interests, followedClubs });
      setOnboardingComplete();
      navigate('/participant');
    } catch (err) {
      setError(err.response?.data?.message || 'Onboarding failed.');
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 600, margin: '40px auto', padding: '0 16px' }}>
      <h2>Complete Your Onboarding</h2>

      {error && <p style={{ color: 'red' }}>{error}</p>}

      <form onSubmit={handleSubmit}>
        {/* Interests */}
        <section style={{ marginBottom: 24 }}>
          <h3>Select Your Interests</h3>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            {INTEREST_OPTIONS.map((interest) => (
              <label key={interest} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <input
                  type="checkbox"
                  checked={interests.includes(interest)}
                  onChange={() => toggleInterest(interest)}
                />
                {interest}
              </label>
            ))}
          </div>
        </section>

        {/* Clubs */}
        <section style={{ marginBottom: 24 }}>
          <h3>Follow Clubs / Organizers</h3>
          {organizers.length === 0 ? (
            <p>No organizers available.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {organizers.map((org) => (
                <label key={org.id} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <input
                    type="checkbox"
                    checked={followedClubs.includes(org.id)}
                    onChange={() => toggleClub(org.id)}
                  />
                  <span>
                    <strong>{org.organizationName}</strong>
                    {org.category ? ` — ${org.category}` : ''}
                  </span>
                </label>
              ))}
            </div>
          )}
        </section>

        <button type="submit" disabled={submitting}>
          {submitting ? 'Saving…' : 'Complete Onboarding'}
        </button>
      </form>
    </div>
  );
}
