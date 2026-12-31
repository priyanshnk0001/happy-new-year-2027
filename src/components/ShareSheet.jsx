import { useMemo, useState } from 'react';
import { X, Share2, Copy, MessageCircle } from 'lucide-react';
import { useShare } from '../hooks/useShare';

export default function ShareSheet({ open, initialName, onClose }) {
  const [recipientName, setRecipientName] = useState(initialName || '');
  const { feedback, copyShareLink, shareNative, shareWhatsApp, buildShareUrl } = useShare();

  const shareUrl = useMemo(() => buildShareUrl(recipientName), [buildShareUrl, recipientName]);

  if (!open) return null;

  return (
    <div className="share-modal-backdrop" role="dialog" aria-modal="true" aria-label="Share this personalized 2027 greeting">
      <div className="cosmic-card share-modal-card">
        <button type="button" className="share-modal-close" onClick={onClose} aria-label="Close share dialog">
          <X size={18} />
        </button>

        <span className="eyebrow">Spread the Happiness</span>
        <h2 className="share-modal-title">
          Send a Personal <span className="serif-accent gold-text">2027 Surprise</span>
        </h2>

        <div className="share-preview-box">
          <label htmlFor="share-modal-name" className="share-link-label">
            Personalize link for
          </label>
          <input
            id="share-modal-name"
            type="text"
            className="share-name-input"
            value={recipientName}
            onChange={(e) => setRecipientName(e.target.value)}
            placeholder="Enter a name (works in any language)"
            maxLength={60}
          />
          <div className="share-url-readout" aria-label="Shareable link">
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
  );
}
