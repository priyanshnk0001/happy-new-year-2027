import { shortDeviceId } from '../../utils/adminUtils';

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

  // Build CSS conic-gradient for crisp zero-dependency donut ring
  let cursor = 0;
  const segments =
    totalTyped > 0
      ? stats.deviceTypeSeries
          .filter((d) => d.count > 0)
          .map((d) => {
            const start = cursor;
            const span = (d.count / totalTyped) * 100;
            cursor += span;
            return `${d.color} ${start.toFixed(1)}% ${cursor.toFixed(1)}%`;
          })
          .join(', ')
      : '#1b2238 0% 100%';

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
      <div className="adm-card adm-insight-card">
        <div className="adm-insight-head">
          <div>
            <h3 className="adm-card-title">Mobile vs Desktop vs Tablet</h3>
            <p className="adm-card-sub">Submissions by detected device class</p>
          </div>
        </div>

        <div className="adm-donut-layout">
          <div
            className="adm-donut"
            style={{ background: `conic-gradient(${segments})` }}
            role="img"
            aria-label="Device type distribution chart"
          >
            <div className="adm-donut-hole">
              <strong>{totalTyped}</strong>
              <span>Total</span>
            </div>
          </div>

          <ul className="adm-donut-legend">
            {stats.deviceTypeSeries.map((item) => {
              const pct = totalTyped > 0 ? Math.round((item.count / totalTyped) * 100) : 0;
              return (
                <li key={item.label} className="adm-legend-item">
                  <span className="adm-legend-dot" style={{ background: item.color }} />
                  <span className="adm-legend-label">{item.label}</span>
                  <strong className="adm-legend-val">
                    {item.count} <small>({pct}%)</small>
                  </strong>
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
