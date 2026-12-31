import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { X, ArrowLeft, Pencil, Sparkles } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { getAppEnvironment } from '../../utils/envUtils';
import FloatingWishesModal from './FloatingWishesModal';
import '../../styles/floating-wishes.css';

const BATCH_SIZE = 100;
const TOAST_DURATION_MS = 1800;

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
  if (len <= 42) return 'clamp(0.84rem, 2.7vw, 0.98rem)';
  if (len <= 68) return 'clamp(0.76rem, 2.35vw, 0.9rem)';
  if (len <= 110) return 'clamp(0.68rem, 2.05vw, 0.8rem)';
  if (len <= 180) return 'clamp(0.62rem, 1.8vw, 0.72rem)';
  return 'clamp(0.56rem, 1.6vw, 0.65rem)';
}

function formatAuthor(wish) {
  if (!wish || wish.is_anonymous || !wish.name || !wish.name.trim()) {
    return 'Anonymous';
  }
  return wish.name.trim();
}

// Deduplicate wishes strictly by unique ID, preserving newest-first order
function mergeWishesUnique(existing = [], incoming = []) {
  const map = new Map();
  for (const w of existing) {
    if (w?.id) map.set(w.id, w);
  }
  for (const w of incoming) {
    if (w?.id) map.set(w.id, w);
  }
  return Array.from(map.values()).sort((a, b) => {
    const ta = new Date(a.created_at || 0).getTime();
    const tb = new Date(b.created_at || 0).getTime();
    return tb - ta;
  });
}

function LanternCard({ wish, index, onSelect }) {
  const author = formatAuthor(wish);
  const displayMsg =
    wish.message.length > 140 ? `${wish.message.slice(0, 137).trim()}…` : wish.message;
  const safeId = `l-${index}`;
  const driftVariant = index % 5;
  const staggerClass = `fw-stagger-${index % 4}`;
  const delayStyle = { animationDelay: `${(index % 6) * 0.55}s` };

  return (
    <button
      type="button"
      className={`fw-lantern fw-drift-${driftVariant} ${staggerClass}`}
      style={delayStyle}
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
          <linearGradient id={`fw-paper-${safeId}`} x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#9fa0c8" stopOpacity="0.96" />
            <stop offset="20%" stopColor="#cfc0c6" stopOpacity="0.97" />
            <stop offset="48%" stopColor="#e8cca8" stopOpacity="0.98" />
            <stop offset="76%" stopColor="#ffd894" stopOpacity="0.99" />
            <stop offset="100%" stopColor="#ffb84d" stopOpacity="1" />
          </linearGradient>
          <radialGradient id={`fw-inner-${safeId}`} cx="50%" cy="88%" r="58%">
            <stop offset="0%" stopColor="#fff8d6" stopOpacity="0.95" />
            <stop offset="32%" stopColor="#ffd073" stopOpacity="0.72" />
            <stop offset="70%" stopColor="#ff9e38" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#ff8822" stopOpacity="0" />
          </radialGradient>
          <linearGradient id={`fw-rim-${safeId}`} x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#ffdca1" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#fff5df" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#ffdca1" stopOpacity="0.85" />
          </linearGradient>
        </defs>

        <path
          d="M 16 42 Q 110 10 204 42 Q 194 148 176 226 Q 110 242 44 226 Q 26 148 16 42 Z"
          fill={`url(#fw-paper-${safeId})`}
          stroke={`url(#fw-rim-${safeId})`}
          strokeWidth="2.2"
        />
        <path d="M 62 28 Q 58 130 68 232" stroke="#a68a7c" strokeOpacity="0.26" strokeWidth="1.2" />
        <path d="M 158 28 Q 162 130 152 232" stroke="#a68a7c" strokeOpacity="0.26" strokeWidth="1.2" />
        <path
          d="M 16 42 Q 110 10 204 42 Q 194 148 176 226 Q 110 242 44 226 Q 26 148 16 42 Z"
          fill={`url(#fw-inner-${safeId})`}
        />
        <ellipse cx="110" cy="226" rx="64" ry="12" fill="#5e3214" fillOpacity="0.38" />
        <ellipse cx="110" cy="226" rx="60" ry="10" fill="#ffbe55" fillOpacity="0.82" />
        <ellipse cx="110" cy="226" rx="34" ry="8" fill="#fff0be" fillOpacity="0.95" />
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

export default function FloatingWishesScene({
  visitorName = '',
  autoOpenModal = false,
  onClose,
  reducedMotion = false,
}) {
  const [approvedWishes, setApprovedWishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [selectedWish, setSelectedWish] = useState(null);
  const [isModalOpen, setIsModalOpen] = useState(Boolean(autoOpenModal));
  const fetchIdRef = useRef(0);

  useEffect(() => {
    if (autoOpenModal) {
      setIsModalOpen(true);
    }
  }, [autoOpenModal]);

  // Reusable single top-right toast state (prevents duplicate stacked toasts)
  const [toast, setToast] = useState(null); // { message, type: 'success' | 'error', id }
  const toastTimerRef = useRef(null);

  const showToast = useCallback((message, type = 'success') => {
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast({ message, type, id: Date.now() });
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, TOAST_DURATION_MS);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const appEnv = useMemo(() => getAppEnvironment(), []);

  // Batched fetch — retrieves ALL approved wishes for the active environment
  // without any fixed 5-wish cap or silent Supabase response truncation.
  // Production: RLS permits status='approved' AND environment='production'.
  // Testing (localhost): anonymous callers receive []; signed-in admins see testing wishes.
  const fetchAllApprovedWishes = useCallback(
    async (isInitial = false) => {
      if (!supabase) {
        setApprovedWishes([]);
        setLoading(false);
        setFetchError(true);
        return;
      }
      const reqId = ++fetchIdRef.current;
      if (isInitial) {
        setLoading(true);
        setFetchError(false);
      }

      try {
        const collected = [];
        let from = 0;

        while (true) {
          const to = from + BATCH_SIZE - 1;
          const { data, error } = await supabase
            .from('public_wishes')
            .select('id, name, is_anonymous, message, status, environment, created_at')
            .eq('status', 'approved')
            .eq('environment', appEnv)
            .order('created_at', { ascending: false })
            .range(from, to);

          if (reqId !== fetchIdRef.current) return;

          if (error || !Array.isArray(data)) {
            if (isInitial) setFetchError(true);
            break;
          }
          collected.push(...data);
          if (data.length < BATCH_SIZE) break;
          from += BATCH_SIZE;
        }

        if (reqId !== fetchIdRef.current) return;
        setApprovedWishes(mergeWishesUnique([], collected));
        setFetchError(false);
      } catch {
        if (reqId === fetchIdRef.current && isInitial) {
          setFetchError(true);
        }
      } finally {
        if (reqId === fetchIdRef.current) {
          setLoading(false);
        }
      }
    },
    [appEnv]
  );

  useEffect(() => {
    setApprovedWishes([]);
    fetchAllApprovedWishes(true);

    // Realtime subscription appends/updates/removes by unique wish ID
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
          (payload) => {
            if (payload.eventType === 'DELETE') {
              const deletedId = payload.old?.id;
              if (deletedId) {
                setApprovedWishes((prev) => prev.filter((w) => w.id !== deletedId));
              }
              return;
            }

            const row = payload.new;
            if (!row?.id) return;

            if (row.status === 'approved' && row.environment === appEnv) {
              // Append/upsert newly approved wish without replacing existing wishes
              setApprovedWishes((prev) => mergeWishesUnique(prev, [row]));
            } else {
              // If rejected/moved back to pending, remove from public scene
              setApprovedWishes((prev) => prev.filter((w) => w.id !== row.id));
            }
          }
        )
        .subscribe();
    }

    const interval = window.setInterval(() => {
      if (!document.hidden) fetchAllApprovedWishes(false);
    }, 30000);

    return () => {
      window.clearInterval(interval);
      if (channel && supabase) {
        supabase.removeChannel(channel);
      }
    };
  }, [fetchAllApprovedWishes, appEnv]);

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

  // Render ONLY verified approved wishes from Supabase — zero hardcoded fallbacks.
  const displayLanterns = approvedWishes;

  return (
    <section
      className={`fw-scene ${reducedMotion ? 'is-reduced' : ''}`}
      aria-label="Floating Wishes for 2027"
    >
      {/* Continuous Fixed Sky Backdrop (Stars, Moon, Distant Lanterns, Mountains & Lake) */}
      <div className="fw-fixed-backdrop" aria-hidden="true">
        <div className="fw-sky-bg">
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

        <div className="fw-moon-wrap">
          <div className="fw-moon-halo" />
          <div className="fw-moon-disc" />
        </div>

        <div className="fw-distant-layer">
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

        <div className="fw-landscape">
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
      </div>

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

      {/* Top-Right Auto-Dismiss Toast Notification */}
      {toast && (
        <div
          key={toast.id}
          className={`fw-toast is-${toast.type}`}
          role="status"
          aria-live="polite"
        >
          {toast.message}
        </div>
      )}

      {/* Vertically Scrollable Foreground Content */}
      <div className="fw-scroll-layer">
        <header className="fw-header">
          <h1 className="fw-title">
            <Sparkles className="fw-title-star" size={20} aria-hidden="true" />
            <span>Floating Wishes</span>
            <Sparkles className="fw-title-star" size={20} aria-hidden="true" />
          </h1>
          <p className="fw-subtitle">Let your wishes rise to the sky for 2027 ✨</p>
        </header>

        {loading ? (
          <div className="fw-sky-status" role="status" aria-live="polite">
            <span className="fw-loading-dot" aria-hidden="true" />
            <span>Loading floating wishes...</span>
          </div>
        ) : fetchError ? (
          <div className="fw-sky-status" role="alert">
            <span>Unable to load floating wishes right now.</span>
          </div>
        ) : displayLanterns.length === 0 ? (
          <div className="fw-sky-status">
            <span>No floating wishes yet. Be the first to send one into the 2027 sky ✨</span>
          </div>
        ) : (
          <div className="fw-lantern-grid" role="list" aria-label={`${displayLanterns.length} floating wishes`}>
            {displayLanterns.map((wish, idx) => (
              <div key={wish.id || `wish-${idx}`} className="fw-lantern-cell" role="listitem">
                <LanternCard
                  wish={wish}
                  index={idx}
                  onSelect={setSelectedWish}
                />
              </div>
            ))}
          </div>
        )}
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

      {/* Add Wish Submission Modal (closes immediately & triggers toast on confirm) */}
      <FloatingWishesModal
        isOpen={isModalOpen}
        defaultName={visitorName}
        onClose={() => setIsModalOpen(false)}
        onSuccess={(msg) => showToast(msg, 'success')}
        onError={(msg) => showToast(msg, 'error')}
      />
    </section>
  );
}
