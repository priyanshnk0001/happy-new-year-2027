import { useEffect, useMemo, useRef, useState } from 'react';
import { shortDeviceId } from '../../utils/adminUtils';

const DONUT_SIZE = 132;
const DONUT_STROKE = 22;
const DONUT_RADIUS = (DONUT_SIZE - DONUT_STROKE) / 2;
const DONUT_CIRCUMFERENCE = 2 * Math.PI * DONUT_RADIUS;

function HorizontalBarList({ title, subtitle, items, emptyText, accent = '#e8c77b', onItemClick }) {
  const maxVal = Math.max(1, ...items.map((i) => i.count));

  return (
    <div className="adm-card adm-insight-card">
      <div className="adm-insight-head">
        <div>
          <h3 className="adm-card-title">{title}</h3>
          <p className="adm-card-sub">{subtitle}</p>
        </div>
      </div>

      {items.length === 0 ? (
        <div className="adm-insight-empty">{emptyText}</div>
      ) : (
        <ul className="adm-hbar-list">
          {items.map((item) => {
            const pct = Math.max(4, Math.round((item.count / maxVal) * 100));
            const content = (
              <>
                <div className="adm-hbar-meta">
                  <span className="adm-hbar-label" title={item.title || item.label}>
                    {item.label}
                  </span>
                  <strong className="adm-hbar-count">{item.count}</strong>
                </div>
                <div className="adm-hbar-track">
                  <div
                    className="adm-hbar-fill"
                    style={{ width: `${pct}%`, background: item.color || accent }}
                  />
                </div>
              </>
            );

            return (
              <li key={item.key || item.label}>
                {onItemClick ? (
                  <button
                    type="button"
                    className="adm-hbar-row is-clickable"
                    onClick={() => onItemClick(item)}
                  >
                    {content}
                  </button>
                ) : (
                  <div className="adm-hbar-row">{content}</div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default function VisitorInsightsCharts({ stats, onSelectDevice }) {
  const totalTyped = stats.deviceTypeSeries.reduce((s, d) => s + d.count, 0);
  const [hoveredLabel, setHoveredLabel] = useState(null);
  const [pinnedLabel, setPinnedLabel] = useState(null);
  const donutCardRef = useRef(null);

  const activeLabel = hoveredLabel ?? pinnedLabel;

  useEffect(() => {
    const handleOutside = (e) => {
      if (donutCardRef.current && !donutCardRef.current.contains(e.target)) {
        setPinnedLabel(null);
        setHoveredLabel(null);
      }
    };
    const handleKey = (e) => {
      if (e.key === 'Escape') {
        setPinnedLabel(null);
        setHoveredLabel(null);
      }
    };
    document.addEventListener('pointerdown', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('pointerdown', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, []);

  const donutSegments = useMemo(() => {
    if (totalTyped <= 0) return [];
    let offsetFraction = 0;
    return stats.deviceTypeSeries
      .filter((d) => d.count > 0)
      .map((d) => {
        const fraction = d.count / totalTyped;
        const pct = Math.round(fraction * 100);
        const dashLength = fraction * DONUT_CIRCUMFERENCE;
        const dashOffset = -offsetFraction * DONUT_CIRCUMFERENCE;
        offsetFraction += fraction;
        return {
          ...d,
          pct,
          dashLength,
          dashOffset,
        };
      });
  }, [stats.deviceTypeSeries, totalTyped]);

  const activeSegment = useMemo(() => {
    if (!activeLabel) return null;
    const item = stats.deviceTypeSeries.find((d) => d.label === activeLabel);
    if (!item) return null;
    return {
      ...item,
      pct: totalTyped > 0 ? Math.round((item.count / totalTyped) * 100) : 0,
    };
  }, [activeLabel, stats.deviceTypeSeries, totalTyped]);

  const repeatItems = (stats.repeatDeviceSeries || []).map((dev) => ({
    key: dev.deviceId,
    label: `${shortDeviceId(dev.deviceId)} · ${dev.deviceType}`,
    title: dev.deviceId,
    count: dev.totalSubmissions,
    deviceId: dev.deviceId,
    color: 'linear-gradient(90deg, #b69148 0%, #f7e4b2 100%)',
  }));

  return (
    <div className="adm-insights-grid">
      {/* Device Type Distribution */}
      <div ref={donutCardRef} className="adm-card adm-insight-card adm-donut-card">
        <div className="adm-insight-head">
          <div>
            <h3 className="adm-card-title">Mobile vs Desktop vs Tablet</h3>
            <p className="adm-card-sub">Submissions by detected device class</p>
          </div>
        </div>

        <div className="adm-donut-layout">
          <div className="adm-donut-wrap">
            {activeSegment && (
              <div className="adm-floating-tooltip adm-donut-tooltip" role="tooltip">
                <div className="adm-tt-row">
                  <span className="adm-tt-dot" style={{ background: activeSegment.color }} />
                  <span className="adm-tt-heading">{activeSegment.label}</span>
                </div>
                <strong className="adm-tt-value">
                  {activeSegment.count} {activeSegment.count === 1 ? 'submission' : 'submissions'}
                </strong>
                <span className="adm-tt-meta">{activeSegment.pct}%</span>
              </div>
            )}

            <svg
              className="adm-donut-svg"
              width={DONUT_SIZE}
              height={DONUT_SIZE}
              viewBox={`0 0 ${DONUT_SIZE} ${DONUT_SIZE}`}
              role="group"
              aria-label="Device type distribution chart"
            >
              <g transform={`rotate(-90 ${DONUT_SIZE / 2} ${DONUT_SIZE / 2})`}>
                <circle
                  cx={DONUT_SIZE / 2}
                  cy={DONUT_SIZE / 2}
                  r={DONUT_RADIUS}
                  fill="none"
                  stroke="#1b2238"
                  strokeWidth={DONUT_STROKE}
                />
                {donutSegments.map((seg) => {
                  const isActive = activeLabel === seg.label;
                  const isDimmed = activeLabel !== null && !isActive;
                  return (
                    <circle
                      key={seg.label}
                      cx={DONUT_SIZE / 2}
                      cy={DONUT_SIZE / 2}
                      r={DONUT_RADIUS}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth={isActive ? DONUT_STROKE + 3 : DONUT_STROKE}
                      strokeDasharray={`${seg.dashLength} ${DONUT_CIRCUMFERENCE}`}
                      strokeDashoffset={seg.dashOffset}
                      className={`adm-donut-segment ${isActive ? 'is-active' : ''} ${isDimmed ? 'is-dimmed' : ''}`}
                      tabIndex={0}
                      role="button"
                      aria-label={`${seg.label}: ${seg.count} ${seg.count === 1 ? 'submission' : 'submissions'} (${seg.pct}%)`}
                      onMouseEnter={() => setHoveredLabel(seg.label)}
                      onMouseLeave={() => setHoveredLabel(null)}
                      onFocus={() => setHoveredLabel(seg.label)}
                      onBlur={() => setHoveredLabel(null)}
                      onClick={(e) => {
                        e.stopPropagation();
                        setPinnedLabel((prev) => (prev === seg.label ? null : seg.label));
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setPinnedLabel((prev) => (prev === seg.label ? null : seg.label));
                        }
                      }}
                    />
                  );
                })}
              </g>
            </svg>

            <div className="adm-donut-hole" aria-hidden="true">
              <strong>{activeSegment ? activeSegment.count : totalTyped}</strong>
              <span>{activeSegment ? activeSegment.label : 'Total'}</span>
            </div>
          </div>

          <ul className="adm-donut-legend">
            {stats.deviceTypeSeries.map((item) => {
              const pct = totalTyped > 0 ? Math.round((item.count / totalTyped) * 100) : 0;
              const isActive = activeLabel === item.label;
              return (
                <li key={item.label}>
                  <button
                    type="button"
                    className={`adm-legend-item ${isActive ? 'is-active' : ''}`}
                    onMouseEnter={() => setHoveredLabel(item.label)}
                    onMouseLeave={() => setHoveredLabel(null)}
                    onFocus={() => setHoveredLabel(item.label)}
                    onBlur={() => setHoveredLabel(null)}
                    onClick={(e) => {
                      e.stopPropagation();
                      setPinnedLabel((prev) => (prev === item.label ? null : item.label));
                    }}
                    aria-label={`${item.label}: ${item.count} ${item.count === 1 ? 'submission' : 'submissions'} (${pct}%)`}
                  >
                    <span className="adm-legend-dot" style={{ background: item.color }} />
                    <span className="adm-legend-label">{item.label}</span>
                    <strong className="adm-legend-val">
                      {item.count} <small>({pct}%)</small>
                    </strong>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      </div>

      <HorizontalBarList
        title="Visitors by Country"
        subtitle="Approximate IP-based country lookup"
        items={stats.countrySeries}
        emptyText="No country data recorded yet."
        accent="linear-gradient(90deg, #4b6cb7 0%, #7ea6ff 100%)"
      />

      <HorizontalBarList
        title="Top Cities"
        subtitle="Most frequent approximate cities"
        items={stats.citySeries}
        emptyText="No city data recorded yet."
        accent="linear-gradient(90deg, #7c5ac2 0%, #b492ff 100%)"
      />

      <HorizontalBarList
        title="Repeat Submissions by Browser Profile"
        subtitle="Click a profile to inspect full submission history"
        items={repeatItems}
        emptyText="No repeat submissions from the same browser profile yet."
        onItemClick={(item) => onSelectDevice?.(item.deviceId)}
      />
    </div>
  );
}
