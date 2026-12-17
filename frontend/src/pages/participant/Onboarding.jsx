import React, { useEffect, useMemo, useState } from 'react';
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

  const [step, setStep] = useState(1);
  const [stepDirection, setStepDirection] = useState('initial');
  const [interests, setInterests] = useState([]);
  const [followedClubs, setFollowedClubs] = useState([]);
  const [organizers, setOrganizers] = useState([]);
  const [clubQuery, setClubQuery] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/participants/organizers/public')
      .then((res) => setOrganizers(Array.isArray(res.data) ? res.data : []))
      .catch(() => setError('Failed to load organizers.'))
      .finally(() => setLoading(false));
  }, []);

  const filteredOrganizers = useMemo(() => {
    const q = clubQuery.trim().toLowerCase();
    if (!q) return organizers;
    return organizers.filter((org) => {
      const name = (org.organizationName || '').toLowerCase();
      const cat = (org.category || '').toLowerCase();
      return name.includes(q) || cat.includes(q);
    });
  }, [organizers, clubQuery]);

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

  const savePreferences = async (selectedInterests, selectedClubs) => {
    setSubmitting(true);
    setError('');
    try {
      await api.post('/participants/onboarding', {
        interests: selectedInterests,
        followedClubs: selectedClubs,
      });
      setOnboardingComplete();
      navigate('/participant');
    } catch (err) {
      setError(err.response?.data?.message || 'Onboarding failed.');
      setSubmitting(false);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (step === 1) {
      setStepDirection('forward');
      setStep(2);
      return;
    }
    savePreferences(interests, followedClubs);
  };

  if (loading) return <Spinner />;

  const selectionSummary = `${interests.length} topic${interests.length === 1 ? '' : 's'} · ${followedClubs.length} club${followedClubs.length === 1 ? '' : 's'} selected`;
  const stepAnimClass =
    stepDirection === 'forward'
      ? 'onboard-slide-forward'
      : stepDirection === 'back'
        ? 'onboard-slide-back'
        : 'onboard-settle';

  return (
    <PageContainer
      title={step === 1 ? 'What are you interested in?' : 'Follow campus clubs'}
      description={
        step === 1
          ? 'Select topics so matching workshops, talks, and competitions surface first.'
          : 'Events from followed clubs are prioritized when you browse Felicity.'
      }
      width="narrow"
    >
      <div className="onboard-progress-meta">
        <span>Step {step} of 2 · {step === 1 ? 'Topics' : 'Clubs'}</span>
        <span>{selectionSummary}</span>
      </div>
      <div className="onboard-progress-track" aria-hidden="true">
        <div
          className="onboard-progress-fill"
          style={{ width: step === 1 ? '50%' : '100%' }}
        />
      </div>

      <ErrorBanner message={error} />

      <form onSubmit={handleSubmit}>
        {step === 1 ? (
          <div key="step-1" className={`card ${stepAnimClass}`}>
            <div className="topic-chip-group" role="group" aria-label="Areas of interest">
              {INTEREST_OPTIONS.map((interest, idx) => {
                const selected = interests.includes(interest);
                return (
                  <button
                    key={interest}
                    type="button"
                    className={`topic-chip${selected ? ' selected' : ''}${stepDirection === 'initial' ? ' onboard-settle' : ''}`}
                    style={stepDirection === 'initial' ? { animationDelay: `${idx * 18}ms` } : undefined}
                    aria-pressed={selected}
                    onClick={() => toggleInterest(interest)}
                  >
                    <span className="topic-chip-check" aria-hidden="true">✓</span>
                    <span>{interest}</span>
                  </button>
                );
              })}
            </div>
          </div>
        ) : (
          <div key="step-2" className={stepAnimClass}>
            {organizers.length > 5 && (
              <div className="mb-2">
                <input
                  className="input"
                  type="text"
                  placeholder="Filter clubs by name or category…"
                  value={clubQuery}
                  onChange={(e) => setClubQuery(e.target.value)}
                />
              </div>
            )}

            {organizers.length === 0 ? (
              <div className="card">
                <p className="text-muted">No organizers available yet.</p>
              </div>
            ) : filteredOrganizers.length === 0 ? (
              <div className="card">
                <p className="text-muted">No clubs match &ldquo;{clubQuery}&rdquo;.</p>
              </div>
            ) : (
              <div className="club-select-list" role="group" aria-label="Clubs and organizers to follow">
                {filteredOrganizers.map((org) => {
                  const followed = followedClubs.includes(org.id);
                  return (
                    <button
                      key={org.id}
                      type="button"
                      className={`club-select-row${followed ? ' followed' : ''}`}
                      aria-pressed={followed}
                      onClick={() => toggleClub(org.id)}
                    >
                      <div style={{ minWidth: 0 }}>
                        <div className="flex items-center flex-wrap gap-1">
                          <span style={{ fontWeight: 600, fontSize: '0.925rem', color: 'var(--ink)' }}>
                            {org.organizationName}
                          </span>
                          {org.category && <span className="badge">{org.category}</span>}
                        </div>
                      </div>
                      <span className="club-follow-pill">
                        {followed ? '✓ Following' : 'Follow'}
                      </span>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className="onboard-actions">
          {step === 1 ? (
            <button
              type="button"
              className="btn btn-outline"
              disabled={submitting}
              onClick={() => savePreferences([], [])}
            >
              Skip for now
            </button>
          ) : (
            <button
              type="button"
              className="btn btn-outline"
              disabled={submitting}
              onClick={() => {
                setStepDirection('back');
                setStep(1);
              }}
            >
              ← Back
            </button>
          )}

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {step === 1
              ? 'Continue →'
              : submitting
                ? 'Saving preferences…'
                : 'Finish setup'}
          </button>
        </div>
      </form>
    </PageContainer>
  );
}
