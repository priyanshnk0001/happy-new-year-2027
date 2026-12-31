import { useEffect, useState } from 'react';
import { X, Sparkles, CheckCircle2, AlertCircle } from 'lucide-react';
import { supabase } from '../../lib/supabase';

const MAX_WISH_LEN = 300;
const MAX_NAME_LEN = 40;

export default function FloatingWishesModal({ isOpen, defaultName = '', onClose }) {
  const [name, setName] = useState(defaultName);
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setError('');
      setSubmitted(false);
      if (defaultName && !name) setName(defaultName.slice(0, MAX_NAME_LEN));
    }
  }, [isOpen, defaultName]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const trimmedLen = message.trim().length;
  const remaining = MAX_WISH_LEN - message.length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const cleanMessage = message.replace(/\r\n/g, '\n').trim();
    if (!cleanMessage) {
      setError('Please write a wish before releasing your lantern.');
      return;
    }
    if (cleanMessage.length > MAX_WISH_LEN) {
      setError(`Wishes must be ${MAX_WISH_LEN} characters or fewer.`);
      return;
    }

    const cleanName = isAnonymous ? null : name.trim().slice(0, MAX_NAME_LEN) || null;
    if (!supabase) {
      setError('Wish service is currently unavailable. Please try again later.');
      return;
    }

    setSubmitting(true);
    setError('');

    try {
      // Route submission through the submit-wish Edge Function, which validates
      // allowed Origin server-side and assigns environment + pending status.
      // Never send environment or status from the frontend.
      const { data, error: fnErr } = await supabase.functions.invoke('submit-wish', {
        body: {
          name: cleanName,
          is_anonymous: isAnonymous || !cleanName,
          message: cleanMessage,
        },
      });

      if (fnErr || !data?.ok) {
        setError('Could not save your wish right now. Please try again.');
      } else {
        setSubmitted(true);
        setMessage('');
      }
    } catch {
      setError('Network error while sending your wish. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fw-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="fw-modal-title">
      <button type="button" className="fw-modal-backdrop" onClick={onClose} aria-label="Close wish form" />
      <div className="fw-modal-card">
        <div className="fw-modal-head">
          <div>
            <h2 id="fw-modal-title" className="fw-modal-title">
              Add Your Floating Wish <Sparkles size={18} aria-hidden="true" />
            </h2>
            <p className="fw-modal-sub">Share a warm hope for 2027. Wishes appear after review.</p>
          </div>
          <button type="button" className="fw-modal-close" onClick={onClose} aria-label="Close modal">
            <X size={18} />
          </button>
        </div>

        {submitted ? (
          <div className="fw-modal-success">
            <CheckCircle2 size={42} aria-hidden="true" />
            <h3>Your lantern is awaiting release!</h3>
            <p>Thank you for sharing your 2027 wish. Once approved, it will float in the sky automatically.</p>
            <button type="button" className="fw-pill-btn fw-pill-btn-sm" onClick={onClose}>
              Return to Wishes Sky
            </button>
          </div>
        ) : (
          <form className="fw-form" onSubmit={handleSubmit} noValidate>
            {error && (
              <div className="fw-form-error" role="alert">
                <AlertCircle size={15} aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <div className="fw-field">
              <div className="fw-field-row">
                <label htmlFor="fw-wish-name">Your Name (optional)</label>
                <label className="fw-anon-toggle">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                  />
                  <span>Post as Anonymous</span>
                </label>
              </div>
              <input
                id="fw-wish-name"
                type="text"
                maxLength={MAX_NAME_LEN}
                placeholder={isAnonymous ? 'Anonymous' : 'e.g. Priya'}
                value={isAnonymous ? '' : name}
                disabled={isAnonymous || submitting}
                onChange={(e) => setName(e.target.value)}
              />
            </div>

            <div className="fw-field">
              <div className="fw-field-row">
                <label htmlFor="fw-wish-message">Your 2027 Wish</label>
                <span className={`fw-char-count ${remaining < 30 ? 'is-low' : ''}`}>
                  {message.length}/{MAX_WISH_LEN}
                </span>
              </div>
              <textarea
                id="fw-wish-message"
                rows={4}
                maxLength={MAX_WISH_LEN}
                placeholder="May 2027 bring good health, peace, and happiness to everyone..."
                value={message}
                disabled={submitting}
                onChange={(e) => {
                  setMessage(e.target.value);
                  if (error) setError('');
                }}
              />
            </div>

            <button
              type="submit"
              className="fw-pill-btn fw-pill-btn-full"
              disabled={submitting || trimmedLen === 0}
            >
              {submitting ? 'Sending Wish...' : 'Release Floating Wish ✨'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
