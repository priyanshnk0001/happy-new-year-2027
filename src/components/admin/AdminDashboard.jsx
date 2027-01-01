import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  Smartphone,
  Monitor,
  Tablet,
  Repeat,
  CopyCheck,
  RefreshCw,
  Download,
  LogOut,
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  MessageSquare,
  Menu,
  X,
  AlertCircle,
  ExternalLink,
  ShieldCheck,
  Filter,
  Copy,
  Check,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  computeVisitorStats,
  exportVisitorsToCsv,
  formatISTDate,
  formatISTTime,
  getISTDateKey,
  normalizeVisitorName,
  shortDeviceId,
} from '../../utils/adminUtils';
import VisitorActivityChart from './VisitorActivityChart';
import VisitorInsightsCharts from './VisitorInsightsCharts';
import DetailDrawer from './DetailDrawer';
import AdminWishesTab from './AdminWishesTab';

const PAGE_SIZE = 25;
const AUTO_REFRESH_MS = 30000;

export default function AdminDashboard({ adminEmail, onLogout }) {
  const [activeEnv, setActiveEnv] = useState('production'); // 'production' | 'testing'
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  // Table search, sort, filters & pagination
  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('newest');
  const [deviceFilter, setDeviceFilter] = useState('all');
  const [countryFilter, setCountryFilter] = useState('all');
  const [cityFilter, setCityFilter] = useState('all');
  const [repeatFilter, setRepeatFilter] = useState('all'); // 'all' | 'repeat' | 'single'
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  // Detail profile drawer state
  const [drawerMode, setDrawerMode] = useState(null); // 'device' | 'name' | null
  const [selectedDeviceId, setSelectedDeviceId] = useState(null);
  const [selectedNameKey, setSelectedNameKey] = useState(null);
  const [copiedDeviceId, setCopiedDeviceId] = useState(null);
  const [wishesRefreshTick, setWishesRefreshTick] = useState(0);
  const [wishesExportFn, setWishesExportFn] = useState(null);

  const handleCopyDeviceId = async (deviceId) => {
    if (!deviceId) return;
    try {
      await navigator.clipboard.writeText(deviceId);
      setCopiedDeviceId(deviceId);
      window.setTimeout(() => {
        setCopiedDeviceId((cur) => (cur === deviceId ? null : cur));
      }, 1800);
    } catch {
      // Clipboard API unavailable (e.g., insecure context or denied)
    }
  };

  const fetchVisitors = useCallback(async (isManual = false) => {
    if (!supabase) return;
    if (isManual) setRefreshing(true);

    try {
      const { data, error: fetchErr } = await supabase
        .from('new_year_visitors')
        .select(
          'id, name, created_at, environment, device_id, device_type, operating_system, browser, screen_resolution, timezone, country, region, city, country_code'
        )
        .order('created_at', { ascending: false });

      if (fetchErr) {
        setError(fetchErr.message || 'Unable to load visitor records.');
      } else {
        setRecords(Array.isArray(data) ? data : []);
        setError('');
        setLastSyncedAt(new Date());
      }
    } catch {
      setError('Network error while loading visitors.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchVisitors(false);
    const interval = window.setInterval(() => {
      if (!document.hidden) fetchVisitors(false);
    }, AUTO_REFRESH_MS);
    return () => clearInterval(interval);
  }, [fetchVisitors]);

  const envCounts = useMemo(() => {
    let production = 0;
    let testing = 0;
    for (const r of records) {
      if ((r.environment || 'production') === 'testing') testing += 1;
      else production += 1;
    }
    return { production, testing };
  }, [records]);

  // Strictly isolate ALL dashboard stats, charts, profiles, tables, and exports
  // to the currently selected environment.
  const envRecords = useMemo(
    () => records.filter((r) => (r.environment || 'production') === activeEnv),
    [records, activeEnv]
  );

  const stats = useMemo(() => computeVisitorStats(envRecords), [envRecords]);

  const deviceCountMap = useMemo(() => {
    const map = new Map();
    for (const p of stats.deviceProfiles) {
      map.set(p.deviceId, p.totalSubmissions);
    }
    return map;
  }, [stats.deviceProfiles]);

  const countryOptions = useMemo(() => {
    const set = new Set();
    for (const r of envRecords) {
      set.add(r.country && r.country.trim() ? r.country.trim() : 'Unknown');
    }
    return Array.from(set).sort();
  }, [envRecords]);

  const cityOptions = useMemo(() => {
    const set = new Set();
    for (const r of envRecords) {
      const c = r.country && r.country.trim() ? r.country.trim() : 'Unknown';
      if (countryFilter !== 'all' && c !== countryFilter) continue;
      set.add(r.city && r.city.trim() ? r.city.trim() : 'Unknown');
    }
    return Array.from(set).sort();
  }, [envRecords, countryFilter]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = envRecords.filter((r) => {
      if (q) {
        const hay = [
          r.name,
          r.city,
          r.region,
          r.country,
          r.browser,
          r.operating_system,
          r.device_id,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }

      const dtype = r.device_type || 'Unknown';
      if (deviceFilter !== 'all' && dtype !== deviceFilter) return false;

      const country = r.country && r.country.trim() ? r.country.trim() : 'Unknown';
      if (countryFilter !== 'all' && country !== countryFilter) return false;

      const city = r.city && r.city.trim() ? r.city.trim() : 'Unknown';
      if (cityFilter !== 'all' && city !== cityFilter) return false;

      if (repeatFilter !== 'all') {
        const count = r.device_id ? deviceCountMap.get(r.device_id) || 1 : 1;
        if (repeatFilter === 'repeat' && count <= 1) return false;
        if (repeatFilter === 'single' && count > 1) return false;
      }

      if (dateFrom || dateTo) {
        const rowKey = getISTDateKey(r.created_at);
        if (!rowKey) return false;
        if (dateFrom && rowKey < dateFrom) return false;
        if (dateTo && rowKey > dateTo) return false;
      }

      return true;
    });

    list.sort((a, b) => {
      const ta = new Date(a.created_at).getTime();
      const tb = new Date(b.created_at).getTime();
      return sortOrder === 'newest' ? tb - ta : ta - tb;
    });

    return list;
  }, [
    envRecords,
    searchQuery,
    deviceFilter,
    countryFilter,
    cityFilter,
    repeatFilter,
    dateFrom,
    dateTo,
    sortOrder,
    deviceCountMap,
  ]);

  const hasActiveFilters =
    deviceFilter !== 'all' ||
    countryFilter !== 'all' ||
    cityFilter !== 'all' ||
    repeatFilter !== 'all' ||
    Boolean(dateFrom) ||
    Boolean(dateTo) ||
    Boolean(searchQuery.trim());

  const resetFilters = () => {
    setSearchQuery('');
    setDeviceFilter('all');
    setCountryFilter('all');
    setCityFilter('all');
    setRepeatFilter('all');
    setDateFrom('');
    setDateTo('');
    setPage(1);
  };

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const paginatedRecords = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, safePage]);

  useEffect(() => {
    setPage(1);
    setDrawerMode(null);
    setSelectedDeviceId(null);
    setSelectedNameKey(null);
  }, [activeEnv]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, sortOrder, deviceFilter, countryFilter, cityFilter, repeatFilter, dateFrom, dateTo]);

  useEffect(() => {
    if (cityFilter !== 'all' && !cityOptions.includes(cityFilter)) {
      setCityFilter('all');
    }
  }, [cityFilter, cityOptions]);

  const selectedDeviceProfile = useMemo(
    () => stats.deviceProfiles.find((d) => d.deviceId === selectedDeviceId) || null,
    [stats.deviceProfiles, selectedDeviceId]
  );

  const selectedNameProfile = useMemo(
    () => stats.nameProfiles.find((n) => n.normalizedKey === selectedNameKey) || null,
    [stats.nameProfiles, selectedNameKey]
  );

  const openDeviceProfile = (deviceId) => {
    if (!deviceId) return;
    setSelectedDeviceId(deviceId);
    setDrawerMode('device');
  };

  const openNameProfile = (rawName) => {
    const key = normalizeVisitorName(rawName);
    if (!key) return;
    setSelectedNameKey(key);
    setDrawerMode('name');
  };

  const closeDrawer = () => {
    setDrawerMode(null);
  };

  const handleNav = (tab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const handleRefresh = () => {
    fetchVisitors(true);
    if (activeTab === 'wishes') {
      setWishesRefreshTick((t) => t + 1);
    }
  };

  const handleExport = () => {
    if (activeTab === 'wishes' && typeof wishesExportFn === 'function') {
      wishesExportFn();
      return;
    }
    exportVisitorsToCsv(filteredRecords);
  };

  const multiDeviceNames = useMemo(
    () => stats.nameProfiles.filter((n) => n.uniqueDeviceCount > 1),
    [stats.nameProfiles]
  );

  const pageTitles = {
    overview: 'Dashboard Overview',
    visitors: 'Visitor Management',
    devices: 'Browser Profiles & Repeats',
    names: 'Matching Names Across Profiles',
    wishes: 'Floating Wishes Moderation',
  };

  return (
    <div className="adm-shell">
      {sidebarOpen && (
        <button
          type="button"
          className="adm-sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation menu"
        />
      )}

      <aside className={`adm-sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Admin navigation">
        <div className="adm-sidebar-head">
          <div className="adm-sidebar-brand">
            <span className="adm-gold-dot" aria-hidden="true" />
            <div>
              <span className="adm-sidebar-title">2027 Admin</span>
              <span className="adm-sidebar-sub">Visitor Intelligence</span>
            </div>
          </div>
          <button
            type="button"
            className="adm-icon-btn adm-mobile-only"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
          >
            <X size={18} />
          </button>
        </div>

        <div className="adm-env-switcher" role="group" aria-label="Dashboard environment">
          <button
            type="button"
            className={`adm-env-btn is-prod ${activeEnv === 'production' ? 'is-active' : ''}`}
            onClick={() => setActiveEnv('production')}
          >
            <span>Production</span>
            <strong className="adm-env-count">{envCounts.production}</strong>
          </button>
          <button
            type="button"
            className={`adm-env-btn is-test ${activeEnv === 'testing' ? 'is-active' : ''}`}
            onClick={() => setActiveEnv('testing')}
          >
            <span>Testing</span>
            <strong className="adm-env-count">{envCounts.testing}</strong>
          </button>
        </div>

        <nav className="adm-nav">
          <button
            type="button"
            className={`adm-nav-item ${activeTab === 'overview' ? 'is-active' : ''}`}
            onClick={() => handleNav('overview')}
          >
            <LayoutDashboard size={18} aria-hidden="true" />
            <span>Overview</span>
          </button>
          <button
            type="button"
            className={`adm-nav-item ${activeTab === 'visitors' ? 'is-active' : ''}`}
            onClick={() => handleNav('visitors')}
          >
            <Users size={18} aria-hidden="true" />
            <span>Visitors</span>
            <span className="adm-nav-badge">{stats.total}</span>
          </button>
          <button
            type="button"
            className={`adm-nav-item ${activeTab === 'devices' ? 'is-active' : ''}`}
            onClick={() => handleNav('devices')}
          >
            <Smartphone size={18} aria-hidden="true" />
            <span>Browser Profiles</span>
            <span className="adm-nav-badge">{stats.uniqueDevices}</span>
          </button>
          <button
            type="button"
            className={`adm-nav-item ${activeTab === 'names' ? 'is-active' : ''}`}
            onClick={() => handleNav('names')}
          >
            <CopyCheck size={18} aria-hidden="true" />
            <span>Matching Names</span>
            <span className="adm-nav-badge">{stats.multiDeviceNamesCount}</span>
          </button>
          <button
            type="button"
            className={`adm-nav-item ${activeTab === 'wishes' ? 'is-active' : ''}`}
            onClick={() => handleNav('wishes')}
          >
            <MessageSquare size={18} aria-hidden="true" />
            <span>Your Wishes</span>
          </button>
        </nav>

        <div className="adm-sidebar-footer">
          <a href="#/" className="adm-nav-item adm-nav-external">
            <ExternalLink size={16} aria-hidden="true" />
            <span>Public Site</span>
          </a>
          <div className="adm-admin-chip" title={adminEmail}>
            <span className="adm-admin-avatar" aria-hidden="true">
              {(adminEmail || 'A').charAt(0).toUpperCase()}
            </span>
            <span className="adm-admin-email">{adminEmail}</span>
          </div>
          <button type="button" className="adm-logout-btn" onClick={onLogout}>
            <LogOut size={16} aria-hidden="true" />
            <span>Sign Out</span>
          </button>
        </div>
      </aside>

      <div className="adm-main">
        <header className="adm-topbar">
          <div className="adm-topbar-left">
            <button
              type="button"
              className="adm-icon-btn adm-mobile-only"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
            >
              <Menu size={20} />
            </button>
            <div>
              <div className="adm-title-row">
                <h1 className="adm-page-title">{pageTitles[activeTab]}</h1>
                <span className={`adm-env-indicator is-${activeEnv}`}>
                  {activeEnv === 'production' ? 'Production Data' : 'Testing Data (Localhost)'}
                </span>
              </div>
              <p className="adm-page-meta">
                {lastSyncedAt
                  ? `Synced ${formatISTTime(lastSyncedAt)} · Auto-refresh 30s`
                  : 'Syncing with Supabase...'}
              </p>
            </div>
          </div>

          <div className="adm-topbar-actions">
            <button
              type="button"
              className="adm-btn-secondary"
              onClick={handleRefresh}
              disabled={refreshing}
            >
              <RefreshCw size={15} className={refreshing ? 'adm-spin' : ''} aria-hidden="true" />
              <span className="adm-hide-xs">Refresh</span>
            </button>
            <button
              type="button"
              className="adm-btn-primary adm-btn-sm"
              onClick={handleExport}
              disabled={activeTab !== 'wishes' && filteredRecords.length === 0}
            >
              <Download size={15} aria-hidden="true" />
              <span className="adm-hide-xs">Export CSV</span>
            </button>
          </div>
        </header>

        <main className="adm-content">
          {error && (
            <div className="adm-alert" role="alert">
              <AlertCircle size={16} aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <>
              <section className="adm-kpi-grid" aria-label="Core visitor statistics">
                <div className="adm-kpi-card">
                  <span className="adm-kpi-icon" aria-hidden="true">
                    <Users size={18} />
                  </span>
                  <span className="adm-kpi-label">Total Visitors</span>
                  <strong className="adm-kpi-value">
                    {loading ? '—' : stats.total.toLocaleString('en-IN')}
                  </strong>
                  <span className="adm-kpi-hint">All recorded submissions</span>
                </div>

                <div className="adm-kpi-card">
                  <span className="adm-kpi-icon" aria-hidden="true">
                    <Calendar size={18} />
                  </span>
                  <span className="adm-kpi-label">Today&apos;s Visitors</span>
                  <strong className="adm-kpi-value adm-gold">
                    {loading ? '—' : stats.todayCount.toLocaleString('en-IN')}
                  </strong>
                  <span className="adm-kpi-hint">IST calendar day</span>
                </div>

                <div className="adm-kpi-card">
                  <span className="adm-kpi-icon" aria-hidden="true">
                    <Clock size={18} />
                  </span>
                  <span className="adm-kpi-label">Yesterday&apos;s Visitors</span>
                  <strong className="adm-kpi-value">
                    {loading ? '—' : stats.yesterdayCount.toLocaleString('en-IN')}
                  </strong>
                  <span className="adm-kpi-hint">Previous IST day</span>
                </div>

                <div className="adm-kpi-card">
                  <span className="adm-kpi-icon" aria-hidden="true">
                    <Clock size={18} />
                  </span>
                  <span className="adm-kpi-label">Latest Visitor</span>
                  <strong className="adm-kpi-value adm-kpi-name">
                    {loading ? '—' : stats.latest?.name || 'None yet'}
                  </strong>
                  <span className="adm-kpi-hint">
                    {stats.latest ? formatISTTime(stats.latest.created_at) : 'Waiting for submissions'}
                  </span>
                </div>
              </section>

              {/* Visitor Intelligence KPI Cards */}
              <section className="adm-kpi-grid adm-kpi-grid-intel" aria-label="Visitor intelligence statistics">
                <div className="adm-kpi-card">
                  <span className="adm-kpi-icon" aria-hidden="true">
                    <Smartphone size={18} />
                  </span>
                  <span className="adm-kpi-label">Unique Browser Profiles</span>
                  <strong className="adm-kpi-value">
                    {loading ? '—' : stats.uniqueDevices.toLocaleString('en-IN')}
                  </strong>
                  <span className="adm-kpi-hint">Random localStorage UUIDs</span>
                </div>

                <div className="adm-kpi-card">
                  <span className="adm-kpi-icon" aria-hidden="true">
                    <Smartphone size={18} />
                  </span>
                  <span className="adm-kpi-label">Mobile Visitors</span>
                  <strong className="adm-kpi-value adm-gold">
                    {loading ? '—' : stats.mobileCount.toLocaleString('en-IN')}
                  </strong>
                  <span className="adm-kpi-hint">Submissions on mobile</span>
                </div>

                <div className="adm-kpi-card">
                  <span className="adm-kpi-icon" aria-hidden="true">
                    <Monitor size={18} />
                  </span>
                  <span className="adm-kpi-label">Desktop Visitors</span>
                  <strong className="adm-kpi-value">
                    {loading ? '—' : stats.desktopCount.toLocaleString('en-IN')}
                  </strong>
                  <span className="adm-kpi-hint">Submissions on desktop</span>
                </div>

                <div className="adm-kpi-card">
                  <span className="adm-kpi-icon" aria-hidden="true">
                    <Tablet size={18} />
                  </span>
                  <span className="adm-kpi-label">Tablet Visitors</span>
                  <strong className="adm-kpi-value">
                    {loading ? '—' : stats.tabletCount.toLocaleString('en-IN')}
                  </strong>
                  <span className="adm-kpi-hint">Submissions on tablet</span>
                </div>

                <div className="adm-kpi-card">
                  <span className="adm-kpi-icon" aria-hidden="true">
                    <Repeat size={18} />
                  </span>
                  <span className="adm-kpi-label">Repeat Submissions</span>
                  <strong className="adm-kpi-value">
                    {loading ? '—' : stats.repeatDeviceSubmissions.toLocaleString('en-IN')}
                  </strong>
                  <span className="adm-kpi-hint">
                    From {stats.repeatDeviceCount} returning profile(s)
                  </span>
                </div>

                <div className="adm-kpi-card">
                  <span className="adm-kpi-icon" aria-hidden="true">
                    <CopyCheck size={18} />
                  </span>
                  <span className="adm-kpi-label">Matching Names (Multi-Profile)</span>
                  <strong className="adm-kpi-value">
                    {loading ? '—' : stats.multiDeviceNamesCount.toLocaleString('en-IN')}
                  </strong>
                  <span className="adm-kpi-hint">Same name across 2+ profiles</span>
                </div>
              </section>

              <section className="adm-card adm-chart-card">
                {loading ? (
                  <div className="adm-state-box">Loading activity chart...</div>
                ) : (
                  <VisitorActivityChart data={stats.dailySeries} activeEnv={activeEnv} />
                )}
              </section>

              {!loading && (
                <VisitorInsightsCharts stats={stats} onSelectDevice={openDeviceProfile} />
              )}
            </>
          )}

          {/* VISITORS TABLE (shown on Overview & Visitors tabs) */}
          {(activeTab === 'overview' || activeTab === 'visitors') && (
            <section className="adm-card adm-table-card" aria-label="Visitor records">
              <div className="adm-table-toolbar">
                <div>
                  <h2 className="adm-card-title">
                    {activeTab === 'overview' ? 'Recent Visitors' : 'All Visitors'}
                  </h2>
                  <p className="adm-card-sub">
                    Showing {paginatedRecords.length} of {filteredRecords.length} matching records · Click a name or repeat badge for history
                  </p>
                </div>

                <div className="adm-controls">
                  <div className="adm-search-wrap">
                    <Search size={15} aria-hidden="true" />
                    <input
                      type="search"
                      placeholder="Search name, city, browser..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      aria-label="Search visitors"
                    />
                  </div>

                  <button
                    type="button"
                    className="adm-btn-secondary"
                    onClick={() => setSortOrder((o) => (o === 'newest' ? 'oldest' : 'newest'))}
                  >
                    <ArrowUpDown size={14} aria-hidden="true" />
                    <span>{sortOrder === 'newest' ? 'Newest First' : 'Oldest First'}</span>
                  </button>
                </div>
              </div>

              {/* Filter Bar */}
              <div className="adm-filter-bar" aria-label="Visitor filters">
                <span className="adm-filter-label">
                  <Filter size={13} aria-hidden="true" /> Filters
                </span>

                <select
                  className="adm-select"
                  value={deviceFilter}
                  onChange={(e) => setDeviceFilter(e.target.value)}
                  aria-label="Filter by device type"
                >
                  <option value="all">All Devices</option>
                  <option value="Mobile">Mobile</option>
                  <option value="Desktop">Desktop</option>
                  <option value="Tablet">Tablet</option>
                  <option value="Unknown">Unknown</option>
                </select>

                <select
                  className="adm-select"
                  value={countryFilter}
                  onChange={(e) => setCountryFilter(e.target.value)}
                  aria-label="Filter by country"
                >
                  <option value="all">All Countries</option>
                  {countryOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  className="adm-select"
                  value={cityFilter}
                  onChange={(e) => setCityFilter(e.target.value)}
                  aria-label="Filter by city"
                >
                  <option value="all">All Cities</option>
                  {cityOptions.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  className="adm-select"
                  value={repeatFilter}
                  onChange={(e) => setRepeatFilter(e.target.value)}
                  aria-label="Filter by repeat submissions"
                >
                  <option value="all">All Submissions</option>
                  <option value="repeat">Repeat Profiles Only</option>
                  <option value="single">Single Submission Only</option>
                </select>

                <div className="adm-date-range">
                  <input
                    type="date"
                    className="adm-date-input"
                    value={dateFrom}
                    onChange={(e) => setDateFrom(e.target.value)}
                    aria-label="Filter from date (IST)"
                  />
                  <span className="adm-date-sep">to</span>
                  <input
                    type="date"
                    className="adm-date-input"
                    value={dateTo}
                    onChange={(e) => setDateTo(e.target.value)}
                    aria-label="Filter to date (IST)"
                  />
                </div>

                {hasActiveFilters && (
                  <button type="button" className="adm-link-btn" onClick={resetFilters}>
                    Clear filters
                  </button>
                )}
              </div>

              {loading ? (
                <div className="adm-state-box">Loading visitor records from Supabase...</div>
              ) : paginatedRecords.length === 0 ? (
                <div className="adm-state-box">
                  {hasActiveFilters
                    ? 'No visitor records matched the selected filters.'
                    : 'No visitor records found yet.'}
                </div>
              ) : (
                <>
                  <div className="adm-table-scroll">
                    <table className="adm-table adm-table-wide">
                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Visitor Name</th>
                          <th>Device ID</th>
                          <th>Device Type</th>
                          <th>Browser</th>
                          <th>Operating System</th>
                          <th>City (IP-based approx.)</th>
                          <th>State (IP-based approx.)</th>
                          <th>Country (IP-based approx.)</th>
                          <th>Submission Date</th>
                          <th>Submission Time (IST)</th>
                        </tr>
                      </thead>
                      <tbody>
                        {paginatedRecords.map((row) => {
                          const profileCount = row.device_id
                            ? deviceCountMap.get(row.device_id) || 1
                            : 0;
                          const countLabel =
                            profileCount === 1
                              ? '1 submission'
                              : `${profileCount} submissions`;
                          const isCopied = copiedDeviceId === row.device_id;
                          return (
                            <tr key={row.id}>
                              <td className="adm-col-id">{row.id}</td>
                              <td className="adm-col-name">
                                <button
                                  type="button"
                                  className="adm-cell-link"
                                  onClick={() => openNameProfile(row.name)}
                                >
                                  {row.name}
                                </button>
                              </td>
                              <td className="adm-col-device">
                                {row.device_id ? (
                                  <div className="adm-device-cell">
                                    <div className="adm-device-id-row">
                                      <button
                                        type="button"
                                        className="adm-cell-link adm-mono"
                                        onClick={() => openDeviceProfile(row.device_id)}
                                        title={`View browser profile (${row.device_id})`}
                                      >
                                        {shortDeviceId(row.device_id)}
                                      </button>
                                      <button
                                        type="button"
                                        className={`adm-copy-btn ${isCopied ? 'is-copied' : ''}`}
                                        onClick={() => handleCopyDeviceId(row.device_id)}
                                        title={isCopied ? 'Copied!' : 'Copy full Device ID'}
                                        aria-label={
                                          isCopied
                                            ? 'Device ID copied'
                                            : `Copy full Device ID ${row.device_id}`
                                        }
                                      >
                                        {isCopied ? <Check size={13} /> : <Copy size={13} />}
                                      </button>
                                    </div>
                                    <button
                                      type="button"
                                      className={`adm-sub-count-btn ${profileCount > 1 ? 'is-repeat' : ''}`}
                                      onClick={() => openDeviceProfile(row.device_id)}
                                      title="Open device submission history"
                                    >
                                      {countLabel}
                                    </button>
                                  </div>
                                ) : (
                                  <span className="adm-muted">Unknown</span>
                                )}
                              </td>
                              <td>
                                <span
                                  className={`adm-pill is-${(row.device_type || 'unknown').toLowerCase()}`}
                                >
                                  {row.device_type || 'Unknown'}
                                </span>
                              </td>
                              <td>{row.browser || 'Unknown'}</td>
                              <td>{row.operating_system || 'Unknown'}</td>
                              <td>{row.city || 'Unknown'}</td>
                              <td>{row.region || 'Unknown'}</td>
                              <td>{row.country || 'Unknown'}</td>
                              <td className="adm-nowrap">{formatISTDate(row.created_at)}</td>
                              <td className="adm-col-time adm-nowrap">
                                {formatISTTime(row.created_at)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  <div className="adm-pagination">
                    <span className="adm-page-info">
                      Page {safePage} of {totalPages}
                    </span>
                    <div className="adm-page-btns">
                      <button
                        type="button"
                        className="adm-btn-secondary adm-page-btn"
                        disabled={safePage <= 1}
                        onClick={() => setPage((p) => Math.max(1, p - 1))}
                        aria-label="Previous page"
                      >
                        <ChevronLeft size={16} />
                        <span>Prev</span>
                      </button>
                      <button
                        type="button"
                        className="adm-btn-secondary adm-page-btn"
                        disabled={safePage >= totalPages}
                        onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                        aria-label="Next page"
                      >
                        <span>Next</span>
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>
          )}

          {/* BROWSER PROFILES TAB */}
          {activeTab === 'devices' && (
            <section className="adm-card" aria-label="Browser profiles">
              <div className="adm-table-toolbar">
                <div>
                  <h2 className="adm-card-title">Browser Profiles &amp; Repeat Submissions</h2>
                  <p className="adm-card-sub">
                    Based on persistent random <code>localStorage</code> UUIDs — represents browser profiles, not guaranteed physical devices.
                  </p>
                </div>
              </div>

              {loading ? (
                <div className="adm-state-box">Loading browser profiles...</div>
              ) : stats.deviceProfiles.length === 0 ? (
                <div className="adm-state-box">
                  No browser profile IDs recorded yet. Legacy rows before this upgrade do not have profile IDs.
                </div>
              ) : (
                <div className="adm-table-scroll">
                  <table className="adm-table adm-table-wide">
                    <thead>
                      <tr>
                        <th>Browser Profile ID</th>
                        <th>Device Type</th>
                        <th>Browser / OS</th>
                        <th>Submissions</th>
                        <th>Different Names</th>
                        <th>First Seen (IST)</th>
                        <th>Latest Seen (IST)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {stats.deviceProfiles.map((dev) => (
                        <tr key={dev.deviceId}>
                          <td>
                            <button
                              type="button"
                              className="adm-cell-link adm-mono"
                              onClick={() => openDeviceProfile(dev.deviceId)}
                              title={dev.deviceId}
                            >
                              {shortDeviceId(dev.deviceId)}
                            </button>
                          </td>
                          <td>
                            <span className={`adm-pill is-${dev.deviceType.toLowerCase()}`}>
                              {dev.deviceType}
                            </span>
                          </td>
                          <td>
                            {dev.browser} · {dev.operatingSystem}
                          </td>
                          <td>
                            <strong className={dev.isRepeat ? 'adm-gold' : ''}>
                              {dev.totalSubmissions}
                            </strong>
                            {dev.isRepeat && <span className="adm-mini-badge is-static">Repeat</span>}
                          </td>
                          <td>{dev.uniqueNames.join(', ')}</td>
                          <td className="adm-nowrap">{formatISTDate(dev.firstSubmittedAt)}</td>
                          <td className="adm-col-time adm-nowrap">
                            {formatISTDate(dev.latestSubmittedAt)} · {formatISTTime(dev.latestSubmittedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* MATCHING NAMES TAB */}
          {activeTab === 'names' && (
            <section className="adm-card" aria-label="Matching names across browser profiles">
              <div className="adm-table-toolbar">
                <div>
                  <h2 className="adm-card-title">Matching Names Across Multiple Browser Profiles</h2>
                  <p className="adm-card-sub">
                    Case-insensitive, whitespace-normalized name matching. <strong>Identical names do not prove submissions are from the same person.</strong>
                  </p>
                </div>
              </div>

              {loading ? (
                <div className="adm-state-box">Analyzing matching names...</div>
              ) : multiDeviceNames.length === 0 ? (
                <div className="adm-state-box">
                  No matching names have been submitted from multiple browser profiles yet.
                </div>
              ) : (
                <div className="adm-table-scroll">
                  <table className="adm-table adm-table-wide">
                    <thead>
                      <tr>
                        <th>Matching Name</th>
                        <th>Total Submissions</th>
                        <th>Unique Profiles</th>
                        <th>Device Types</th>
                        <th>Locations (IP-based approximate)</th>
                        <th>Latest Submission (IST)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {multiDeviceNames.map((entry) => (
                        <tr key={entry.normalizedKey}>
                          <td className="adm-col-name">
                            <button
                              type="button"
                              className="adm-cell-link"
                              onClick={() => openNameProfile(entry.displayName)}
                            >
                              {entry.displayName}
                            </button>
                          </td>
                          <td>{entry.totalSubmissions}</td>
                          <td>
                            <strong className="adm-gold">{entry.uniqueDeviceCount}</strong>
                          </td>
                          <td>{entry.deviceTypes.join(', ')}</td>
                          <td>{entry.locations.join(' · ')}</td>
                          <td className="adm-col-time adm-nowrap">
                            {formatISTDate(entry.latestSubmittedAt)} · {formatISTTime(entry.latestSubmittedAt)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          )}

          {/* FLOATING WISHES MODERATION TAB (follows global sidebar environment) */}
          {activeTab === 'wishes' && (
            <AdminWishesTab
              activeEnv={activeEnv}
              refreshSignal={wishesRefreshTick}
              onRegisterExport={setWishesExportFn}
            />
          )}

          {/* Privacy Disclosure Footer */}
          <footer className="adm-privacy-footer">
            <ShieldCheck size={15} aria-hidden="true" />
            <span>
              <strong>Privacy &amp; Accuracy Note:</strong> Location is approximate via a third-party IP
              lookup service (<code>ipwho.is</code>) performed server-side inside the Edge Function. Raw IP
              addresses are never stored or logged, no GPS permission is requested, and device IDs are
              random browser-profile UUIDs (not physical hardware fingerprints). All visitor metadata is
              restricted to authorized administrators via Supabase RLS.
            </span>
          </footer>
        </main>
      </div>

      <DetailDrawer
        mode={drawerMode}
        deviceProfile={selectedDeviceProfile}
        nameProfile={selectedNameProfile}
        onClose={closeDrawer}
        onSelectDevice={openDeviceProfile}
        onSelectName={openNameProfile}
      />
    </div>
  );
}
