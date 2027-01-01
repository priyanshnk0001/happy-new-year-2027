import { useEffect, useRef, useState } from 'react';

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

function formatFullDateFromKey(dateKey, fallbackLabel) {
  if (typeof dateKey !== 'string') return fallbackLabel || '';
  const match = dateKey.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return fallbackLabel || dateKey;
  const [, year, monthStr, day] = match;
  const monthIdx = Number(monthStr) - 1;
  const monthName = MONTH_NAMES[monthIdx];
  if (!monthName) return fallbackLabel || dateKey;
  return `${day} ${monthName} ${year}`;
}

export default function VisitorActivityChart({ data = [], activeEnv = 'production' }) {
  const [activeIdx, setActiveIdx] = useState(null);
  const [pinnedIdx, setPinnedIdx] = useState(null);
  const wrapRef = useRef(null);
  const maxVal = Math.max(1, ...data.map((d) => d.count));

  const currentIdx = activeIdx !== null ? activeIdx : pinnedIdx;
  const envLabel = activeEnv === 'testing' ? 'Testing' : 'Production';

  useEffect(() => {
    const handleOutside = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) {
        setPinnedIdx(null);
        setActiveIdx(null);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setPinnedIdx(null);
        setActiveIdx(null);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  // Reset pinned state when environment or data switches
  useEffect(() => {
    setPinnedIdx(null);
    setActiveIdx(null);
  }, [activeEnv]);

  const getTooltipAlignClass = (idx) => {
    if (idx <= 0) return 'is-align-left';
    if (idx >= data.length - 1) return 'is-align-right';
    return 'is-align-center';
  };

  return (
    <div ref={wrapRef} className="adm-chart-wrap">
      <div className="adm-chart-header">
        <div>
          <h3 className="adm-card-title">Daily Visitor Activity</h3>
          <p className="adm-card-sub">Last 7 days · IST (Asia/Kolkata)</p>
        </div>
      </div>

      <div className="adm-bars-grid" role="group" aria-label="Daily visitor activity bar chart">
        {data.map((item, idx) => {
          const pct = Math.max(item.count > 0 ? 10 : 3, Math.round((item.count / maxVal) * 100));
          const isSelected = currentIdx === idx;
          const fullDate = formatFullDateFromKey(item.key, item.label);
          const countText = `${item.count} ${item.count === 1 ? 'visitor' : 'visitors'}`;

          return (
            <button
              key={item.key}
              type="button"
              className={`adm-bar-col ${isSelected ? 'is-active' : ''}`}
              onMouseEnter={() => setActiveIdx(idx)}
              onMouseLeave={() => setActiveIdx(null)}
              onFocus={() => setActiveIdx(idx)}
              onBlur={() => setActiveIdx(null)}
              onClick={(e) => {
                e.stopPropagation();
                setPinnedIdx((prev) => (prev === idx ? null : idx));
              }}
              aria-label={`${fullDate}: ${countText} (${envLabel})`}
            >
              {isSelected && (
                <div
                  className={`adm-floating-tooltip adm-bar-tooltip ${getTooltipAlignClass(idx)}`}
                  role="tooltip"
                >
                  <span className="adm-tt-heading">{fullDate}</span>
                  <strong className="adm-tt-value">{countText}</strong>
                  <span className={`adm-tt-env is-${activeEnv === 'testing' ? 'testing' : 'production'}`}>
                    {envLabel}
                  </span>
                </div>
              )}
              <span className="adm-bar-value">{item.count}</span>
              <span className="adm-bar-track">
                <span
                  className={`adm-bar-fill ${item.count === 0 ? 'is-empty' : ''}`}
                  style={{ height: `${pct}%` }}
                />
              </span>
              <span className="adm-bar-label">{item.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
