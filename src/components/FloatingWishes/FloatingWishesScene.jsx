import { useCallback, useEffect, useMemo, useState } from 'react';
import { X, ArrowLeft, Pencil, Sparkles } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getAppEnvironment } from '../../utils/envUtils';
import FloatingWishesModal from './FloatingWishesModal';
import '../../styles/floating-wishes.css';

// Tasteful display fallback used ONLY for empty lantern slots when fewer than 5
// approved wishes exist in Supabase yet. Approved database wishes always take priority.
const FALLBACK_WISHES = [
  { id: 'seed-1', message: 'May 2027 bring good health and success to my family.', name: 'Priya', is_anonymous: false, isSeed: true },
  { id: 'seed-2', message: 'A new year, a new chapter, full of hope and positivity.', name: null, is_anonymous: true, isSeed: true },
  { id: 'seed-3', message: 'Let 2027 be the year of peace, progress and happiness for all.', name: 'Naresh', is_anonymous: false, isSeed: true },
  { id: 'seed-4', message: 'More travels, more learning and a better me in 2027.', name: 'Niraj', is_anonymous: false, isSeed: true },
  { id: 'seed-5', message: 'May we all be kinder, healthier and more grateful in 2027.', name: 'Manya', is_anonymous: false, isSeed: true },
];

const DISTANT_LANTERNS = [
  { id: 'd1', left: '61%', top: '21%', scale: 0.72, delay: '0s' },
  { id: 'd2', left: '49%', top: '26%', scale: 0.56, delay: '1.3s' },
  { id: 'd3', left: '16%', top: '46%', scale: 0.55, delay: '0.7s' },
  { id: 'd4', left: '72%', top: '52%', scale: 0.62, delay: '2.1s' },
  { id: 'd5', left: '88%', top: '52.5%', scale: 0.85, delay: '0.4s' },
  { id: 'd6', left: '42%', top: '69%', scale: 0.72, delay: '1.8s' },
];

const STARS = [
  { x: 10, y: 12, s: 1.5, d: '0.2s' },
  { x: 24, y: 8, s: 2, d: '1.1s' },
  { x: 42, y: 16, s: 1.4, d: '2.3s' },
  { x: 68, y: 9, s: 1.8, d: '0.7s' },
  { x: 14, y: 31, s: 2, d: '1.6s' },
  { x: 35, y: 24, s: 1.2, d: '0.4s' },
  { x: 56, y: 19, s: 1.6, d: '2.8s' },
  { x: 76, y: 22, s: 1.4, d: '1.9s' },
  { x: 92, y: 28, s: 1.8, d: '0.9s' },
  { x: 7, y: 54, s: 1.6, d: '2.0s' },
  { x: 28, y: 58, s: 1.3, d: '0.5s' },
  { x: 62, y: 46, s: 1.5, d: '1.4s' },
  { x: 90, y: 44, s: 1.4, d: '2.6s' },
  { x: 52, y: 66, s: 1.8, d: '1.0s' },
  { x: 32, y: 74, s: 1.4, d: '2.2s' },
  { x: 67, y: 71, s: 1.5, d: '0.8s' },
];

const SPARKLE_CROSSES = [
  { left: '6%', top: '16%', size: 14 },
  { left: '8%', top: '52%', size: 12 },
  { left: '54%', top: '21%', size: 10 },
  { left: '78%', top: '44%', size: 12 },
  { left: '48%', top: '65%', size: 10 },
];

function getWishFontSize(text = '') {
  const len = text.length;
  if (len <= 42) return 'clamp(0.76rem, 2.75vw, 0.96rem)';
  if (len <= 68) return 'clamp(0.71rem, 2.45vw, 0.88rem)';
  if (len <= 110) return 'clamp(0.64rem, 2.1vw, 0.78rem)';
  if (len <= 180) return 'clamp(0.58rem, 1.85vw, 0.7rem)';
  return 'clamp(0.53rem, 1.65vw, 0.64rem)';
}

function formatAuthor(wish) {
  if (!wish || wish.is_anonymous || !wish.name || !wish.name.trim()) {
    return 'Anonymous';
  }
  return wish.name.trim();
}

function LanternCard({ wish, slotIndex, onSelect }) {
  const author = formatAuthor(wish);
  const displayMsg =
    wish.message.length > 135 ? `${wish.message.slice(0, 132).trim()}…` : wish.message;

  return (
    <button
      type="button"
      className={`fw-lantern fw-slot-${slotIndex}`}
      onClick={() => onSelect(wish)}
      aria-label={`Open wish from ${author}: ${wish.message}`}
    >
      <div className="fw-lantern-glow" aria-hidden="true" />
      <svg
        className="fw-lantern-svg"
        viewBox="0 0 220 260"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id={`fw-paper-${slotIndex}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#9fa0c8" stopOpacity="0.96" />
            <stop offset="20%" stopColor="#cfc0c6" stopOpacity="0.97" />
            <stop offset="48%" stopColor="#e8cca8" stopOpacity="0.98" />
            <stop offset="76%" stopColor="#ffd894" stopOpacity="0.99" />
            <stop offset="100%" stopColor="#ffb84d" stopOpacity="1" />
          </linearGradient>
          <radialGradient id={`fw-inner-${slotIndex}`} cx="50%" cy="88%" r="58%">
            <stop offset="0%" stopColor="#fff8d6" stopOpacity="0.95" />
            <stop offset="32%" stopColor="#ffd073" stopOpacity="0.72" />
            <stop offset="70%" stopColor="#ff9e38" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#ff8822" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`fw-rim-${slotIndex}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ffdca1" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#fff5df" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#ffdca1" stopOpacity="0.85" />
          </linearGradient>
        </defs>

        {/* Main paper lantern silhouette */}
        <path
          d="M 16 42 Q 110 10 204 42 Q 194 148 176 226 Q 110 242 44 226 Q 26 148 16 42 Z"
          fill={`url(#fw-paper-${slotIndex})`}
          stroke={`url(#fw-rim-${slotIndex})`}
          strokeWidth="2.2"
        />
        {/* Subtle vertical paper ribs */}
        <path d="M 62 28 Q 58 130 68 232" stroke="#a68a7c" strokeOpacity="0.26" strokeWidth="1.2" />
        <path d="M 158 28 Q 162 130 152 232" stroke="#a68a7c" strokeOpacity="0.26" strokeWidth="1.2" />
        {/* Warm internal radial illumination */}
        <path
          d="M 16 42 Q 110 10 204 42 Q 194 148 176 226 Q 110 242 44 226 Q 26 148 16 42 Z"
          fill={`url(#fw-inner-${slotIndex})`}
        />
        {/* Bottom warm opening rim */}
        <ellipse cx="110" cy="226" rx="64" ry="12" fill="#5e3214" fillOpacity="0.38" />
        <ellipse cx="110" cy="226" rx="60" ry="10" fill="#ffbe55" fillOpacity="0.82" />
        <ellipse cx="110" cy="226" rx="34" ry="8" fill="#fff0be" fillOpacity="0.95" />
        {/* Inner glowing flame */}
        <g className="fw-flame-group">
          <ellipse cx="110" cy="222" rx="14" ry="18" fill="#ffb845" fillOpacity="0.55" />
          <path
            d="M 110 206 C 118 216 119 224 110 228 C 101 224 102 216 110 206 Z"
            fill="#fffef2"
          />
        </g>
      </svg>

      <div className="fw-lantern-content">
        <p className="fw-lantern-quote" style={{ fontSize: getWishFontSize(displayMsg) }}>
          <span className="fw-qmark">“</span>
          {displayMsg}
          <span className="fw-qmark">”</span>
        </p>
        <span className="fw-lantern-author">— {author}</span>
      </div>
    </button>
  );
}

export default function FloatingWishesScene({ visitorName = '', onClose, reducedMotion = false }) {
  const [approvedWishes, setApprovedWishes] = useState([]);
  const [selectedWish, setSelectedWish] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(false);

  const appEnv = useMemo(() => getAppEnvironment(), []);

  // Query strictly scoped to current environment.
  // - On Production: RLS allows reading status='approved' AND environment='production'.
  // - On Testing (localhost): anonymous callers receive 0 rows (RLS blocks testing
  //   wishes from public REST/Realtime); signed-in authorized admins can preview
  //   approved testing wishes through their existing admin SELECT policy.
  const fetchApprovedWishes = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from('public_wishes')
        .select('id, name, is_anonymous, message, status, environment, created_at')
        .eq('status', 'approved')
        .eq('environment', appEnv)
        .order('created_at', { ascending: false })
        .limit(5);

      if (!error && Array.isArray(data)) {
        setApprovedWishes(data);
      }
    } catch {
      // Fail gracefully; fallback display stays intact
    }
  }, [appEnv]);

  useEffect(() => {
    fetchApprovedWishes();

    // Realtime subscription scoped to this environment so newly approved wishes
    // appear live without refreshing and never leak across environments.
    let channel = null;
    if (supabase) {
      channel = supabase
        .channel(`public_wishes_approved_${appEnv}`)
        .on(
          'postgres_changes',
          {
            event: '*',
            schema: 'public',
            table: 'public_wishes',
            filter: `environment=eq.${appEnv}`,
          },
          () => {
            fetchApprovedWishes();
          }
        )
        .subscribe();
    }

    // Gentle polling fallback if Realtime is unavailable
    const interval = window.setInterval(() => {
      if (!document.hidden) fetchApprovedWishes();
    }, 30000);

    return () => {
      window.clearInterval(interval);
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [fetchApprovedWishes, appEnv]);

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape' && !isModalOpen) {
        if (selectedWish) setSelectedWish(null);
        else onClose?.();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isModalOpen, selectedWish, onClose]);

  // Display 5 lanterns: real approved wishes first, seeded fallback for empty slots
  const displayLanterns = useMemo(() => {
    const out = [];
    for (let i = 0; i < 5; i += 1) {
      out.push(approvedWishes[i] || FALLBACK_WISHES[i]);
    }
    return out;
  }, [approvedWishes]);

  return (
    <section
      className={`fw-scene ${reducedMotion ? 'is-reduced' : ''}`}
      aria-label="Floating Wishes for 2027"
    >
      {/* Back button */}
      <button
        type="button"
        className="fw-back-btn"
        onClick={onClose}
        aria-label="Back to celebration"
      >
        <ArrowLeft size={17} aria-hidden="true" />
        <span>Back</span>
      </button>

      {/* Starry Midnight Sky */}
      <div className="fw-sky-bg" aria-hidden="true">
        {STARS.map((star, idx) => (
          <span
            key={idx}
            className="fw-star"
            style={{
              left: `${star.x}%`,
              top: `${star.y}%`,
              width: `${star.s}px`,
              height: `${star.s}px`,
              animationDelay: star.d,
            }}
          />
        ))}
        {SPARKLE_CROSSES.map((sp, idx) => (
          <span
            key={idx}
            className="fw-cross-sparkle"
            style={{
              left: sp.left,
              top: sp.top,
              width: `${sp.size}px`,
              height: `${sp.size}px`,
            }}
          />
        ))}
      </div>

      {/* Glowing Full Moon (Upper-Right) */}
      <div className="fw-moon-wrap" aria-hidden="true">
        <div className="fw-moon-halo" />
        <div className="fw-moon-disc" />
      </div>

      {/* Distant Small Floating Lanterns */}
      <div className="fw-distant-layer" aria-hidden="true">
        {DISTANT_LANTERNS.map((dl) => (
          <span
            key={dl.id}
            className="fw-distant-lantern"
            style={{
              left: dl.left,
              top: dl.top,
              transform: `scale(${dl.scale})`,
              animationDelay: dl.delay,
            }}
          />
        ))}
      </div>

      {/* Heading */}
      <header className="fw-header">
        <h1 className="fw-title">
          <Sparkles className="fw-title-star" size={20} aria-hidden="true" />
          <span>Floating Wishes</span>
          <Sparkles className="fw-title-star" size={20} aria-hidden="true" />
        </h1>
        <p className="fw-subtitle">Let your wishes rise to the sky for 2027 ✨</p>
      </header>

      {/* Five Large Interactive Wish Lanterns */}
      <div className="fw-stage">
        {displayLanterns.map((wish, idx) => (
          <LanternCard
            key={wish.id || `slot-${idx}`}
            wish={wish}
            slotIndex={idx}
            onSelect={setSelectedWish}
          />
        ))}
      </div>

      {/* Mountain Silhouettes & Moonlit Lake Reflection */}
      <div className="fw-landscape" aria-hidden="true">
        <div className="fw-horizon-glow" />
        <svg className="fw-mountains" viewBox="0 0 1000 180" preserveAspectRatio="none">
          <path
            d="M0,180 L0,78 L80,66 L150,92 L235,108 L325,134 L420,148 L500,152 L575,142 L670,126 L755,96 L845,78 L930,68 L1000,76 L1000,180 Z"
            fill="#141a35"
          />
          <path
            d="M0,180 L0,118 L70,104 L145,122 L240,140 L355,156 L470,164 L575,160 L690,146 L795,124 L895,108 L1000,112 L1000,180 Z"
            fill="#0a0e20"
          />
        </svg>
        <div className="fw-shore-lights">
          <span style={{ left: '5%', bottom: '18%' }} />
          <span style={{ left: '12%', bottom: '15%' }} />
          <span style={{ left: '22%', bottom: '14%' }} />
          <span style={{ left: '78%', bottom: '14%' }} />
          <span style={{ left: '86%', bottom: '17%' }} />
          <span style={{ left: '94%', bottom: '16%' }} />
        </div>
        <div className="fw-lake">
          <div className="fw-lake-reflection" />
        </div>
      </div>

      {/* Bottom Gold Pill Button */}
      <div className="fw-cta-wrap">
        <button
          type="button"
          className="fw-pill-btn"
          onClick={() => setIsModalOpen(true)}
        >
          <Pencil size={17} aria-hidden="true" />
          <span>Add Your Floating Wish</span>
          <Sparkles size={16} aria-hidden="true" />
        </button>
      </div>

      {/* Focused Wish Viewer */}
      {selectedWish && (
        <div className="fw-modal-overlay" role="dialog" aria-modal="true" aria-label="Full wish view">
          <button
            type="button"
            className="fw-modal-backdrop"
            onClick={() => setSelectedWish(null)}
            aria-label="Close wish view"
          />
          <div className="fw-focus-card">
            <button
              type="button"
              className="fw-modal-close fw-focus-close"
              onClick={() => setSelectedWish(null)}
              aria-label="Close"
            >
              <X size={18} />
            </button>
            <div className="fw-focus-lantern-glow" aria-hidden="true" />
            <span className="fw-focus-kicker">✨ 2027 Floating Wish</span>
            <p className="fw-focus-quote">“{selectedWish.message}”</p>
            <strong className="fw-focus-author">— {formatAuthor(selectedWish)}</strong>
          </div>
        </div>
      )}

      {/* Add Wish Submission Modal */}
      <FloatingWishesModal
        isOpen={isModalOpen}
        defaultName={visitorName}
        onClose={() => setIsModalOpen(false)}
      />
    </section>
  );
}
