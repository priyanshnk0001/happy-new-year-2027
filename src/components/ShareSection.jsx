import { useMemo, useState } from 'react';
import { Share2, Copy, MessageCircle } from 'lucide-react';
import { useShare } from '../hooks/useShare';

export default function ShareSection({ visitorName }) {
  const [recipientName, setRecipientName] = useState(visitorName);
  const { feedback, copyShareLink, shareNative, shareWhatsApp, buildShareUrl } = useShare();

  const shareUrl = useMemo(() => buildShareUrl(recipientName), [buildShareUrl, recipientName]);

  return (
    <section id="share" className="section" aria-label="Share this personalized New Year greeting">
      <div className="container">
        <div className="cosmic-card share-card">
          <span className="eyebrow">Spread the Light</span>
          <h2 className="section-heading" style={{ marginTop: '0.75rem' }}>
            Send a Personal <span className="serif-accent gold-text">2027 Greeting</span>
          </h2>
          <p className="section-subtitle" style={{ marginTop: '0.7rem', maxWidth: '42ch', marginInline: 'auto' }}>
            Enter anyone&apos;s name below to craft a private link just for them — ready for WhatsApp, Instagram, or SMS.
          </p>

          <div className="share-preview-box">
            <label htmlFor="share-recipient-input" className="share-link-label">
              Personalize link for
            </label>
            <div className="share-link-input-row">
              <input
                id="share-recipient-input"
                type="text"
                className="share-name-input"
                value={recipientName}
                onChange={(e) => setRecipientName(e.target.value)}
                placeholder="Enter a name (e.g. Priya, Alex, Sam)"
                maxLength={60}
              />
            </div>
            <div className="share-url-readout" aria-label="Generated shareable link">
              {shareUrl}
            </div>
          </div>

          <div className="share-buttons-row">
            <button type="button" className="btn-primary" onClick={() => shareNative(recipientName)}>
              <Share2 size={16} aria-hidden="true" />
              <span>Share This Wish</span>
            </button>

            <button type="button" className="btn-secondary" onClick={() => shareWhatsApp(recipientName)}>
              <MessageCircle size={16} aria-hidden="true" />
              <span>WhatsApp</span>
            </button>

            <button type="button" className="btn-secondary" onClick={() => copyShareLink(recipientName)}>
              <Copy size={16} aria-hidden="true" />
              <span>Copy Link</span>
            </button>
          </div>

          <p className="share-feedback" role="status" aria-live="polite">
            {feedback}
          </p>
        </div>
      </div>
    </section>
  );
}
