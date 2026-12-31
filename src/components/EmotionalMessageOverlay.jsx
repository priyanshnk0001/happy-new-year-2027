import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { Sparkles } from 'lucide-react';
import {
  EMOTIONAL_MESSAGE_PARAGRAPHS,
  EMOTIONAL_FINAL_LINE,
  EMOTIONAL_SIGN_OFF,
} from '../data/emotionalMessage';

function renderWithHighlightedName(text, name, isGreetingLine = false) {
  if (!name) return text;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const parts = text.split(new RegExp(`(${escaped})`, 'g'));
  return parts.map((part, idx) => {
    if (part === name) {
      return (
        <span key={idx} className="em-name-highlight">
          {part}
        </span>
      );
    }
    if (isGreetingLine && idx === 0 && part.startsWith('Dear')) {
      return (
        <span key={idx}>
          <span className="em-dear-word">Dear</span>
          {part.slice(4)}
        </span>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

const GOLD_SPECKS = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  left: `${6 + ((i * 37) % 88)}%`,
  top: `${8 + ((i * 53) % 84)}%`,
  size: 2 + (i % 3),
  delay: `${(i * 0.45) % 4}s`,
  dur: `${4.5 + (i % 4)}s`,
}));

export default function EmotionalMessageOverlay({
  visitorName,
  onOpenWishes,
  reducedMotion = false,
}) {
  const containerRef = useRef(null);
  const scrollBodyRef = useRef(null);
  const lastScrollHeightRef = useRef(0);
  const resolvedParagraphs = useMemo(
    () => EMOTIONAL_MESSAGE_PARAGRAPHS.map((p) => p.replaceAll('{{NAME}}', visitorName)),
    [visitorName]
  );

  const totalChars = useMemo(
    () => resolvedParagraphs.reduce((sum, p) => sum + Array.from(p).length, 0),
    [resolvedParagraphs]
  );

  const [typedCount, setTypedCount] = useState(reducedMotion ? totalChars : 0);
  const [typingDone, setTypingDone] = useState(reducedMotion);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return undefined;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.em-shell',
        { opacity: 0, y: 18 },
        { opacity: 1, y: 0, duration: reducedMotion ? 0.35 : 0.95, ease: 'power3.out' }
      );
    }, el);

    if (reducedMotion) {
      setTypedCount(totalChars);
      setTypingDone(true);
      return () => ctx.revert();
    }

    const proxy = { count: 0 };
    const tween = gsap.to(proxy, {
      count: totalChars,
      duration: Math.max(4.5, totalChars * 0.032),
      ease: 'none',
      onUpdate: () => {
        setTypedCount(Math.floor(proxy.count));
      },
      onComplete: () => {
        setTypedCount(totalChars);
        setTypingDone(true);
      },
    });

    return () => {
      tween.kill();
      ctx.revert();
    };
  }, [totalChars, reducedMotion]);

  // Auto-scroll only the message container as new lines appear during typing
  useEffect(() => {
    const el = scrollBodyRef.current;
    if (!el) return;
    if (el.scrollHeight > lastScrollHeightRef.current + 4) {
      lastScrollHeightRef.current = el.scrollHeight;
      el.scrollTo({
        top: el.scrollHeight,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    }
  }, [typedCount, reducedMotion]);

  useEffect(() => {
    if (!typingDone || !containerRef.current) return undefined;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.em-finale-reveal',
        { opacity: 0, y: 16 },
        { opacity: 1, y: 0, duration: reducedMotion ? 0.2 : 0.85, stagger: 0.28, ease: 'power3.out' }
      );
    }, containerRef);

    // Ensure final sign-off, closing line, and Replay button scroll fully into view
    const scrollEl = scrollBodyRef.current;
    const scrollEnd = () => {
      if (!scrollEl) return;
      scrollEl.scrollTo({
        top: scrollEl.scrollHeight,
        behavior: reducedMotion ? 'auto' : 'smooth',
      });
    };
    scrollEnd();
    const rafId = requestAnimationFrame(scrollEnd);

    return () => {
      cancelAnimationFrame(rafId);
      ctx.revert();
    };
  }, [typingDone, reducedMotion]);

  let consumed = 0;

  return (
    <div ref={containerRef} className="em-overlay" role="dialog" aria-label="Personalized New Year 2027 message">
      {/* Subtle floating golden particles around text */}
      <div className="em-dust-layer" aria-hidden="true">
        {GOLD_SPECKS.map((s) => (
          <span
            key={s.id}
            className="em-dust-dot"
            style={{
              left: s.left,
              top: s.top,
              width: `${s.size}px`,
              height: `${s.size}px`,
              animationDelay: s.delay,
              animationDuration: s.dur,
            }}
          />
        ))}
      </div>

      <div className="em-shell">
        <div ref={scrollBodyRef} className="em-scroll-body">
          {resolvedParagraphs.map((para, idx) => {
            const chars = Array.from(para);
            const start = consumed;
            consumed += chars.length;
            const visibleChars = Math.max(0, Math.min(chars.length, typedCount - start));
            const sliceText = chars.slice(0, visibleChars).join('');
            const isActivePara = !typingDone && typedCount >= start && typedCount < consumed;

            if (visibleChars === 0 && idx > 0) return null;

            return (
              <p key={idx} className="em-paragraph">
                {renderWithHighlightedName(sliceText, visitorName, idx === 0)}
                {isActivePara && <span className="fn-caret" aria-hidden="true" />}
              </p>
            );
          })}

          {typingDone && (
            <>
              <p className="em-signoff gold-text em-finale-reveal">
                {EMOTIONAL_SIGN_OFF.replaceAll('{{NAME}}', visitorName)}
              </p>
              <p className="em-final-line em-finale-reveal">
                {EMOTIONAL_FINAL_LINE}
              </p>
              <div className="em-action-row em-finale-reveal">
                <button
                  type="button"
                  className="btn-primary em-wish-cta"
                  onClick={onOpenWishes}
                >
                  <Sparkles size={16} aria-hidden="true" />
                  <span>Write Your Wish / Thought for This New Year ✨</span>
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
