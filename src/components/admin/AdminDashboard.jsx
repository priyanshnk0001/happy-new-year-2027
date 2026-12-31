import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  LayoutDashboard,
  Users,
  RefreshCw,
  Download,
  LogOut,
  Search,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Calendar,
  Clock,
  Sparkles,
  Menu,
  X,
  AlertCircle,
  ExternalLink,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import {
  computeVisitorStats,
  exportVisitorsToCsv,
  formatISTDate,
  formatISTTime,
} from '../../utils/adminUtils';
import VisitorActivityChart from './VisitorActivityChart';

const PAGE_SIZE = 25;
const AUTO_REFRESH_MS = 30000;

export default function AdminDashboard({ adminEmail, onLogout }) {
  const [activeTab, setActiveTab] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [lastSyncedAt, setLastSyncedAt] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [sortOrder, setSortOrder] = useState('newest'); // 'newest' | 'oldest'
  const [page, setPage] = useState(1);

  const fetchVisitors = useCallback(async (isManual = false) => {
    if (!supabase) return;
    if (isManual) setRefreshing(true);

    try {
      const { data, error: fetchErr } = await supabase
        .from('new_year_visitors')
        .select('id, name, created_at')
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

  const stats = useMemo(() => computeVisitorStats(records), [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = q
      ? records.filter((r) => (r.name || '').toLowerCase().includes(q))
      : [...records];

    list.sort((a, b) => {
      const ta = new Date(a.created_at).getTime();
      const tb = new Date(b.created_at).getTime();
      return sortOrder === 'newest' ? tb - ta : ta - tb;
    });
    return list;
  }, [records, searchQuery, sortOrder]);

  const totalPages = Math.max(1, Math.ceil(filteredRecords.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);

  const paginatedRecords = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filteredRecords.slice(start, start + PAGE_SIZE);
  }, [filteredRecords, safePage]);

  useEffect(() => {
    setPage(1);
  }, [searchQuery, sortOrder]);

  const handleNav = (tab) => {
    setActiveTab(tab);
    setSidebarOpen(false);
  };

  const handleExport = () => {
    exportVisitorsToCsv(filteredRecords);
  };

  return (
    <div className="adm-shell">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <button
          type="button"
          className="adm-sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-label="Close navigation menu"
        />
      )}

      {/* Sidebar */}
      <aside className={`adm-sidebar ${sidebarOpen ? 'is-open' : ''}`} aria-label="Admin navigation">
        <div className="adm-sidebar-head">
          <div className="adm-sidebar-brand">
            <span className="adm-gold-dot" aria-hidden="true" />
            <div>
              <span className="adm-sidebar-title">2027 Admin</span>
              <span className="adm-sidebar-sub">Private Dashboard</span>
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

      {/* Main Content */}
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
              <h1 className="adm-page-title">
                {activeTab === 'overview' ? 'Dashboard Overview' : 'Visitor Management'}
              </h1>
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
              onClick={() => fetchVisitors(true)}
              disabled={refreshing}
            >
              <RefreshCw size={15} className={refreshing ? 'adm-spin' : ''} aria-hidden="true" />
              <span className="adm-hide-xs">Refresh</span>
            </button>
            <button
              type="button"
              className="adm-btn-primary adm-btn-sm"
              onClick={handleExport}
              disabled={filteredRecords.length === 0}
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

          {/* Overview KPI Cards */}
          {activeTab === 'overview' && (
            <>
              <section className="adm-kpi-grid" aria-label="Visitor statistics">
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
                    <Sparkles size={18} />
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

              <section className="adm-card adm-chart-card">
                {loading ? (
                  <div className="adm-state-box">Loading activity chart...</div>
                ) : (
                  <VisitorActivityChart data={stats.dailySeries} />
                )}
              </section>
            </>
          )}

          {/* Visitor Management Table */}
          <section className="adm-card adm-table-card" aria-label="Visitor records">
            <div className="adm-table-toolbar">
              <div>
                <h2 className="adm-card-title">
                  {activeTab === 'overview' ? 'Recent Visitors' : 'All Visitors'}
                </h2>
                <p className="adm-card-sub">
                  Showing {paginatedRecords.length} of {filteredRecords.length} matching records
                </p>
              </div>

              <div className="adm-controls">
                <div className="adm-search-wrap">
                  <Search size={15} aria-hidden="true" />
                  <input
                    type="search"
                    placeholder="Search visitor name..."
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    aria-label="Search visitors by name"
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

            {loading ? (
              <div className="adm-state-box">Loading visitor records from Supabase...</div>
            ) : paginatedRecords.length === 0 ? (
              <div className="adm-state-box">
                {searchQuery
                  ? `No visitors matched "${searchQuery}".`
                  : 'No visitor records found yet.'}
              </div>
            ) : (
              <>
                <div className="adm-table-scroll">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Visitor Name</th>
                        <th>Submission Date</th>
                        <th>Submission Time (IST)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {paginatedRecords.map((row) => (
                        <tr key={row.id}>
                          <td className="adm-col-id">{row.id}</td>
                          <td className="adm-col-name">{row.name}</td>
                          <td>{formatISTDate(row.created_at)}</td>
                          <td className="adm-col-time">{formatISTTime(row.created_at)}</td>
                        </tr>
                      ))}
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
        </main>
      </div>
    </div>
  );
}
