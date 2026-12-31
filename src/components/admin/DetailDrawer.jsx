import { useEffect } from 'react';
import { X, Smartphone, Users, MapPin, Globe, Monitor, Clock, AlertCircle } from 'lucide-react';
import { formatISTDate, formatISTTime, formatLocation, shortDeviceId } from '../../utils/adminUtils';

export default function DetailDrawer({ mode, deviceProfile, nameProfile, onClose, onSelectDevice, onSelectName }) {
  const isOpen = Boolean((mode === 'device' && deviceProfile) || (mode === 'name' && nameProfile));

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="adm-drawer-overlay" role="dialog" aria-modal="true">
      <button
        type="button"
        className="adm-drawer-backdrop"
        onClick={onClose}
        aria-label="Close detail panel"
      />

      <aside className="adm-drawer">
        <div className="adm-drawer-head">
          <div className="adm-drawer-title-group">
            <span className="adm-kpi-icon adm-drawer-icon" aria-hidden="true">
              {mode === 'device' ? <Smartphone size={18} /> : <Users size={18} />}
            </span>
            <div>
              <span className="adm-brand-kicker">
                {mode === 'device' ? 'Browser Profile' : 'Matching Name Profile'}
              </span>
              <h2 className="adm-drawer-title">
                {mode === 'device' ? shortDeviceId(deviceProfile.deviceId) : nameProfile.displayName}
              </h2>
            </div>
          </div>

          <button type="button" className="adm-icon-btn" onClick={onClose} aria-label="Close panel">
            <X size={18} />
          </button>
        </div>

        <div className="adm-drawer-body">
          {mode === 'device' && deviceProfile && (
            <>
              <div className="adm-disclaimer-box">
                <AlertCircle size={15} aria-hidden="true" />
                <span>
                  Identified via a random browser-stored UUID (<strong>browser profile</strong>),
                  not guaranteed physical-device identification. Clearing browser data generates a new ID.
                </span>
              </div>

              <div className="adm-drawer-meta-grid">
                <div className="adm-meta-tile">
                  <span className="adm-meta-label">Full Browser Profile ID</span>
                  <code className="adm-meta-code">{deviceProfile.deviceId}</code>
                </div>
                <div className="adm-meta-tile">
                  <span className="adm-meta-label">Device Type</span>
                  <strong>{deviceProfile.deviceType}</strong>
                </div>
                <div className="adm-meta-tile">
                  <span className="adm-meta-label">Browser &amp; OS</span>
                  <strong>{deviceProfile.browser} · {deviceProfile.operatingSystem}</strong>
                </div>
                <div className="adm-meta-tile">
                  <span className="adm-meta-label">Screen / Timezone</span>
                  <strong>{deviceProfile.screenResolution} · {deviceProfile.timezone}</strong>
                </div>
                <div className="adm-meta-tile">
                  <span className="adm-meta-label">Total Submissions</span>
                  <strong className="adm-gold">{deviceProfile.totalSubmissions}</strong>
                </div>
                <div className="adm-meta-tile">
                  <span className="adm-meta-label">First / Latest (IST)</span>
                  <strong>
                    {formatISTDate(deviceProfile.firstSubmittedAt)}, {formatISTTime(deviceProfile.firstSubmittedAt)}
                    <br />→ {formatISTDate(deviceProfile.latestSubmittedAt)}, {formatISTTime(deviceProfile.latestSubmittedAt)}
                  </strong>
                </div>
              </div>

              <div className="adm-drawer-section">
                <h3>Distinct Names Submitted ({deviceProfile.uniqueNames.length})</h3>
                <div className="adm-chip-row">
                  {deviceProfile.uniqueNames.map((n) => (
                    <button
                      key={n}
                      type="button"
                      className="adm-tag-chip is-clickable"
                      onClick={() => onSelectName?.(n)}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="adm-drawer-section">
                <h3>Submission History ({deviceProfile.submissions.length})</h3>
                <ul className="adm-history-list">
                  {deviceProfile.submissions.map((sub) => (
                    <li key={sub.id} className="adm-history-item">
                      <div>
                        <strong className="adm-history-name">{sub.name}</strong>
                        <span className="adm-history-meta">
                          <MapPin size={12} aria-hidden="true" /> {formatLocation(sub)}
                        </span>
                      </div>
                      <div className="adm-history-time">
                        <span>{formatISTDate(sub.created_at)}</span>
                        <small>{formatISTTime(sub.created_at)}</small>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}

          {mode === 'name' && nameProfile && (
            <>
              <div className="adm-disclaimer-box">
                <AlertCircle size={15} aria-hidden="true" />
                <span>
                  <strong>Matching names do not confirm these submissions are from the same person.</strong>{' '}
                  Grouped using case-insensitive, whitespace-normalized name matching.
                </span>
              </div>

              <div className="adm-drawer-meta-grid">
                <div className="adm-meta-tile">
                  <span className="adm-meta-label">Total Submissions</span>
                  <strong className="adm-gold">{nameProfile.totalSubmissions}</strong>
                </div>
                <div className="adm-meta-tile">
                  <span className="adm-meta-label">Unique Browser Profiles</span>
                  <strong>{nameProfile.uniqueDeviceCount}</strong>
                </div>
                <div className="adm-meta-tile">
                  <span className="adm-meta-label">Device Types</span>
                  <strong>{nameProfile.deviceTypes.join(', ')}</strong>
                </div>
                <div className="adm-meta-tile">
                  <span className="adm-meta-label">Distinct Locations</span>
                  <strong>{nameProfile.locations.length}</strong>
                </div>
              </div>

              <div className="adm-drawer-section">
                <h3>Observed Locations (Approximate)</h3>
                <div className="adm-chip-row">
                  {nameProfile.locations.map((loc) => (
                    <span key={loc} className="adm-tag-chip">
                      <Globe size={12} aria-hidden="true" /> {loc}
                    </span>
                  ))}
                </div>
              </div>

              <div className="adm-drawer-section">
                <h3>Submission History ({nameProfile.submissions.length})</h3>
                <ul className="adm-history-list">
                  {nameProfile.submissions.map((sub) => (
                    <li key={sub.id} className="adm-history-item">
                      <div>
                        <strong className="adm-history-name">
                          {sub.device_id ? (
                            <button
                              type="button"
                              className="adm-link-btn"
                              onClick={() => onSelectDevice?.(sub.device_id)}
                            >
                              <Monitor size={12} aria-hidden="true" /> {shortDeviceId(sub.device_id)}
                            </button>
                          ) : (
                            'Legacy / Unknown Profile'
                          )}
                        </strong>
                        <span className="adm-history-meta">
                          {sub.device_type || 'Unknown'} · {sub.browser || 'Unknown'} · {formatLocation(sub)}
                        </span>
                      </div>
                      <div className="adm-history-time">
                        <span>{formatISTDate(sub.created_at)}</span>
                        <small>
                          <Clock size={11} aria-hidden="true" /> {formatISTTime(sub.created_at)}
                        </small>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </div>
      </aside>
    </div>
  );
}
