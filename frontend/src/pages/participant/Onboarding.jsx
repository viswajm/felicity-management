import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../../api/axios';
import { useAuth } from '../../context/AuthContext';
import Spinner from '../../components/ui/Spinner';
import ErrorBanner from '../../components/ui/ErrorBanner';
import PageContainer from '../../components/ui/PageContainer';

const INTEREST_OPTIONS = [
  'Technology', 'Cultural', 'Sports', 'Music', 'Art',
  'Science', 'Literature', 'Gaming', 'Finance', 'Entrepreneurship',
];

export default function Onboarding() {
  const navigate = useNavigate();
  const { setOnboardingComplete } = useAuth();

  const [interests, setInterests] = useState([]);
  const [followedClubs, setFollowedClubs] = useState([]);
  const [organizers, setOrganizers] = useState([]);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/participants/organizers/public')
      .then((res) => setOrganizers(res.data))
      .catch(() => setError('Failed to load organizers.'))
      .finally(() => setLoading(false));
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

  if (loading) return <Spinner />;

  return (
    <PageContainer title="Complete Your Onboarding" width="narrow">
      <ErrorBanner message={error} />

      <form onSubmit={handleSubmit}>
        <fieldset className="mb-2">
          <legend>Select Your Interests</legend>
          <div className="checkbox-group">
            {INTEREST_OPTIONS.map((interest) => (
              <label key={interest} className="checkbox-label">
                <input type="checkbox" checked={interests.includes(interest)}
                  onChange={() => toggleInterest(interest)} />
                {interest}
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="mb-2">
          <legend>Follow Clubs / Organizers</legend>
          {organizers.length === 0 ? (
            <p className="text-muted">No organizers available.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              {organizers.map((org) => (
                <label key={org.id} className="checkbox-label">
                  <input type="checkbox" checked={followedClubs.includes(org.id)}
                    onChange={() => toggleClub(org.id)} />
                  <span><strong>{org.organizationName}</strong>{org.category ? ` — ${org.category}` : ''}</span>
                </label>
              ))}
            </div>
          )}
        </fieldset>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : 'Complete Onboarding'}
        </button>
      </form>
    </PageContainer>
  );
}
