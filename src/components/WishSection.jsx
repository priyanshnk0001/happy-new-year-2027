import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { STORY_MESSAGES } from '../data/messages';

gsap.registerPlugin(ScrollTrigger);

export default function WishSection({ visitorName, reducedMotion }) {
  const sectionRef = useRef(null);

  useEffect(() => {
    if (!sectionRef.current || reducedMotion) return;

    const ctx = gsap.context(() => {
      const cards = gsap.utils.toArray('.story-line-card');
      cards.forEach((card) => {
        const words = card.querySelectorAll('.word-inner');
        gsap.from(card, {
          opacity: 0,
          x: -24,
          duration: 0.75,
          ease: 'power2.out',
          scrollTrigger: {
            trigger: card,
            start: 'top 84%',
            once: true,
          },
        });

        gsap.from(words, {
          yPercent: 115,
          opacity: 0,
          duration: 0.72,
          stagger: 0.032,
          ease: 'power3.out',
          scrollTrigger: {
            trigger: card,
            start: 'top 82%',
            once: true,
          },
        });
      });
    }, sectionRef);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section ref={sectionRef} id="story" className="section" aria-label="A New Chapter Begins">
      <div className="container">
        <div className="story-header">
          <span className="eyebrow">For You, {visitorName}</span>
          <h2 className="section-heading" style={{ marginTop: '0.8rem' }}>
            A New Chapter <span className="serif-accent gold-text">Begins</span>
          </h2>
          <p className="section-subtitle" style={{ marginTop: '0.85rem' }}>
            Quiet wishes carried forward into the year waiting ahead of you.
          </p>
        </div>

        <div className="story-stack">
          {STORY_MESSAGES.map((item) => (
            <article key={item.index} className="story-line-card">
              <span className="story-line-index">{item.index} / 05</span>
              <p className="story-line-text">
                {item.text.split(' ').map((word, idx) => (
                  <span key={`${item.index}-${idx}`} className="word-mask">
                    <span className="word-inner">{word}</span>
                  </span>
                ))}
              </p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
