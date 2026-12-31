import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  XCircle,
  Trash2,
  RefreshCw,
  AlertCircle,
  MessageSquare,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { formatISTDate, formatISTTime, getISTDateKey } from '../../utils/adminUtils';

const PAGE_SIZE = 12;

function escapeCsvCell(value) {
  let str = value == null ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replaceAll('"', '""')}"`;
}

export default function AdminWishesTab({ activeEnv, refreshSignal = 0, onRegisterExport }) {
  const [wishes, setWishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('pending'); // 'all' | 'pending' | 'approved' | 'rejected'
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);
  const fetchIdRef = useRef(0);

  // Strictly fetch wishes ONLY for the global activeEnv selected in the left sidebar.
  const fetchWishes = useCallback(
    async (manual = false) => {
      if (!supabase) return;
      const reqId = ++fetchIdRef.current;
      if (manual) setRefreshing(true);
      try {
        const { data, error: fetchErr } = await supabase
          .from('public_wishes')
          .select('id, name, is_anonymous, message, status, environment, moderation_reason, auto_moderated, created_at, reviewed_at')
          .eq('environment', activeEnv)
          .order('created_at', { ascending: false });

        // Ignore stale responses if environment changed mid-request
        if (reqId !== fetchIdRef.current) return;

        if (fetchErr) {
          setError(fetchErr.message || 'Unable to load floating wishes.');
        } else {
          setWishes(Array.isArray(data) ? data : []);
          setError('');
        }
      } catch {
        if (reqId !== fetchIdRef.current) return;
        setError('Network error while loading floating wishes.');
      } finally {
        if (reqId === fetchIdRef.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [activeEnv]
  );

  // Immediately clear stale wishes and show loading state when global environment changes
  useEffect(() => {
    setWishes([]);
    setLoading(true);
    setError('');
    setPage(1);
    fetchWishes(false);
  }, [activeEnv, fetchWishes]);

  useEffect(() => {
    if (refreshSignal > 0) {
      fetchWishes(true);
    }
  }, [refreshSignal, fetchWishes]);

  const counts = useMemo(() => {
    const out = { all: wishes.length, pending: 0, approved: 0, rejected: 0 };
    for (const w of wishes) {
      if (w.status === 'pending') out.pending += 1;
      else if (w.status === 'approved') out.approved += 1;
      else if (w.status === 'rejected') out.rejected += 1;
    }
    return out;
  }, [wishes]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return wishes.filter((w) => {
      if (statusFilter !== 'all' && w.status !== statusFilter) return false;
      if (q) {
        const author = w.is_anonymous || !w.name ? 'anonymous' : w.name.toLowerCase();
        const msg = (w.message || '').toLowerCase();
        if (!author.includes(q) && !msg.includes(q)) return false;
      }
      return true;
    });
  }, [wishes, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  useEffect(() => {
    setPage(1);
  }, [statusFilter, searchQuery]);

  // Register environment-scoped CSV export with the parent top-bar Export button
  useEffect(() => {
    if (!onRegisterExport) return undefined;
    const exportFn = () => {
      const header = ['ID', 'Environment', 'Author', 'Status', 'Message', 'Submitted Date (IST)', 'Submitted Time (IST)'];
      const rows = filtered.map((w) => [
        escapeCsvCell(w.id),
        escapeCsvCell(w.environment || activeEnv),
        escapeCsvCell(w.is_anonymous || !w.name ? 'Anonymous' : w.name),
        escapeCsvCell(w.status),
        escapeCsvCell(w.message),
        escapeCsvCell(formatISTDate(w.created_at)),
        escapeCsvCell(formatISTTime(w.created_at)),
      ]);
      const csv = [header.join(','), ...rows.map((r) => r.join(','))].join('\n');
      const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `floating-wishes-${activeEnv}-${getISTDateKey(new Date()) || 'export'}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
    };
    onRegisterExport(() => exportFn);
    return () => onRegisterExport(null);
  }, [filtered, activeEnv, onRegisterExport]);

  const updateStatus = async (id, nextStatus) => {
    if (!supabase || busyId) return;
    setBusyId(id);
    setError('');
    try {
      const reviewedAt = new Date().toISOString();
      const { error: updErr } = await supabase
        .from('public_wishes')
        .update({ status: nextStatus, reviewed_at: reviewedAt })
        .eq('id', id)
        .eq('environment', activeEnv);
      if (updErr) {
        setError(updErr.message || 'Failed to update wish status.');
      } else {
        setWishes((prev) =>
          prev.map((w) =>
            w.id === id ? { ...w, status: nextStatus, reviewed_at: reviewedAt } : w
          )
        );
      }
    } catch {
      setError('Network error while updating wish.');
    } finally {
      setBusyId(null);
    }
  };

  const deleteWish = async (id) => {
    if (!supabase || busyId) return;
    if (!window.confirm('Permanently delete this floating wish?')) return;
    setBusyId(id);
    setError('');
    try {
      const { error: delErr } = await supabase
        .from('public_wishes')
        .delete()
        .eq('id', id)
        .eq('environment', activeEnv);
      if (delErr) {
        setError(delErr.message || 'Failed to delete wish.');
      } else {
        setWishes((prev) => prev.filter((w) => w.id !== id));
      }
    } catch {
      setError('Network error while deleting wish.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="adm-card" aria-label="Floating wishes moderation">
      <div className="adm-table-toolbar">
        <div>
          <div className="adm-title-row">
            <h2 className="adm-card-title">
              <MessageSquare
                size={16}
                aria-hidden="true"
                style={{ marginRight: 6, color: '#e8c77b', verticalAlign: '-2px' }}
              />
              Your Wishes Moderation
            </h2>
            <span className={`adm-env-indicator is-${activeEnv}`}>
              {activeEnv === 'production' ? 'Production Wishes' : 'Testing Wishes (Localhost)'}
            </span>
          </div>
          <p className="adm-card-sub">
            Approve wishes to release them live into the {activeEnv} sky lanterns only.
          </p>
        </div>

        <div className="adm-controls">
          <div className="adm-search-wrap">
            <Search size={14} aria-hidden="true" />
            <input
              type="search"
              placeholder="Search wishes..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search wishes by message or author"
            />
          </div>

          <button
            type="button"
            className="adm-btn-secondary"
            onClick={() => fetchWishes(true)}
            disabled={refreshing}
          >
            <RefreshCw size={14} className={refreshing ? 'adm-spin' : ''} aria-hidden="true" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="adm-alert" role="alert">
          <AlertCircle size={15} aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      <div className="adm-wish-tabs" role="tablist" aria-label="Filter wishes by status">
        {['pending', 'approved', 'rejected', 'all'].map((st) => (
          <button
            key={st}
            type="button"
            role="tab"
            aria-selected={statusFilter === st}
            className={`adm-wish-tab ${statusFilter === st ? 'is-active' : ''}`}
            onClick={() => setStatusFilter(st)}
          >
            <span>{st.charAt(0).toUpperCase() + st.slice(1)}</span>
            <strong>{loading ? '—' : counts[st]}</strong>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="adm-state-box">Loading {activeEnv} floating wishes...</div>
      ) : paginated.length === 0 ? (
        <div className="adm-state-box">
          No {statusFilter === 'all' ? '' : `${statusFilter} `}{activeEnv} wishes found
          {searchQuery ? ` matching "${searchQuery}".` : '.'}
        </div>
      ) : (
        <>
          <div className="adm-wish-list">
            {paginated.map((wish) => {
              const author = wish.is_anonymous || !wish.name ? 'Anonymous' : wish.name;
              const isBusy = busyId === wish.id;
              return (
                <article key={wish.id} className="adm-wish-card">
                  <div className="adm-wish-card-head">
                    <div>
                      <strong className="adm-wish-author">{author}</strong>
                      <span className="adm-wish-meta">
                        {formatISTDate(wish.created_at)} · {formatISTTime(wish.created_at)}
                      </span>
                    </div>
                    <span className={`adm-wish-status is-${wish.status}`}>{wish.status}</span>
                  </div>

                  <p className="adm-wish-body">“{wish.message}”</p>

                  {wish.moderation_reason && (
                    <div className="adm-wish-flag" role="note">
                      <AlertCircle size={13} aria-hidden="true" />
                      <span>{wish.moderation_reason}</span>
                    </div>
                  )}

                  <div className="adm-wish-actions">
                    {wish.status !== 'approved' && (
                      <button
                        type="button"
                        className="adm-btn-secondary adm-wish-approve"
                        disabled={isBusy}
                        onClick={() => updateStatus(wish.id, 'approved')}
                      >
                        <Check size={14} aria-hidden="true" />
                        <span>Approve</span>
                      </button>
                    )}
                    {wish.status !== 'rejected' && (
                      <button
                        type="button"
                        className="adm-btn-secondary adm-wish-reject"
                        disabled={isBusy}
                        onClick={() => updateStatus(wish.id, 'rejected')}
                      >
                        <XCircle size={14} aria-hidden="true" />
                        <span>Reject</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="adm-btn-secondary adm-wish-delete"
                      disabled={isBusy}
                      onClick={() => deleteWish(wish.id)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>

          <div className="adm-pagination">
            <span className="adm-page-info">
              Page {safePage} of {totalPages} · {filtered.length} {activeEnv} wish(es)
            </span>
            <div className="adm-page-btns">
              <button
                type="button"
                className="adm-btn-secondary adm-page-btn"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft size={16} />
                <span>Prev</span>
              </button>
              <button
                type="button"
                className="adm-btn-secondary adm-page-btn"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                <span>Next</span>
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
