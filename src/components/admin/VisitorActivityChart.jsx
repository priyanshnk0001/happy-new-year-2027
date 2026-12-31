import { useState } from 'react';

export default function VisitorActivityChart({ data = [] }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);
  const maxVal = Math.max(1, ...data.map((d) => d.count));

  return (
    <div className="adm-chart-wrap">
      <div className="adm-chart-header">
        <div>
          <h3 className="adm-card-title">Daily Visitor Activity</h3>
          <p className="adm-card-sub">Last 7 days · IST (Asia/Kolkata)</p>
        </div>
        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="adm-chart-tooltip">
            <span>{data[hoveredIdx].label}</span>
            <strong>{data[hoveredIdx].count} visitors</strong>
          </div>
        )}
      </div>

      <div className="adm-bars-grid" role="img" aria-label="Daily visitor activity bar chart">
        {data.map((item, idx) => {
          const pct = Math.max(item.count > 0 ? 10 : 3, Math.round((item.count / maxVal) * 100));
          const isHovered = hoveredIdx === idx;
          return (
            <button
              key={item.key}
              type="button"
              className={`adm-bar-col ${isHovered ? 'is-active' : ''}`}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              onFocus={() => setHoveredIdx(idx)}
              onBlur={() => setHoveredIdx(null)}
              aria-label={`${item.label}: ${item.count} visitors`}
            >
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
