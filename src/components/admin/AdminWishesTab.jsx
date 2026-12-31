import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  XCircle,
  Trash2,
  RefreshCw,
  AlertCircle,
  Sparkles,
  Search,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { formatISTDate, formatISTTime } from '../../utils/adminUtils';

const PAGE_SIZE = 12;

export default function AdminWishesTab() {
  const [wishes, setWishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeEnv, setActiveEnv] = useState('production'); // 'production' | 'testing'
  const [statusFilter, setStatusFilter] = useState('pending'); // 'all' | 'pending' | 'approved' | 'rejected'
  const [searchQuery, setSearchQuery] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const fetchWishes = useCallback(async (manual = false) => {
    if (!supabase) return;
    if (manual) setRefreshing(true);
    try {
      const { data, error: fetchErr } = await supabase
        .from('public_wishes')
        .select('id, name, is_anonymous, message, status, environment, created_at, reviewed_at')
        .order('created_at', { ascending: false });

      if (fetchErr) {
        setError(fetchErr.message || 'Unable to load floating wishes.');
      } else {
        setWishes(Array.isArray(data) ? data : []);
        setError('');
      }
    } catch {
      setError('Network error while loading floating wishes.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    fetchWishes(false);
  }, [fetchWishes]);

  const envCounts = useMemo(() => {
    let production = 0;
    let testing = 0;
    for (const w of wishes) {
      if ((w.environment || 'production') === 'testing') testing += 1;
      else production += 1;
    }
    return { production, testing };
  }, [wishes]);

  const envWishes = useMemo(
    () => wishes.filter((w) => (w.environment || 'production') === activeEnv),
    [wishes, activeEnv]
  );

  const counts = useMemo(() => {
    const out = { all: envWishes.length, pending: 0, approved: 0, rejected: 0 };
    for (const w of envWishes) {
      if (w.status === 'pending') out.pending += 1;
      else if (w.status === 'approved') out.approved += 1;
      else if (w.status === 'rejected') out.rejected += 1;
    }
    return out;
  }, [envWishes]);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return envWishes.filter((w) => {
      if (statusFilter !== 'all' && w.status !== statusFilter) return false;
      if (q) {
        const author = w.is_anonymous || !w.name ? 'anonymous' : w.name.toLowerCase();
        const msg = (w.message || '').toLowerCase();
        if (!author.includes(q) && !msg.includes(q)) return false;
      }
      return true;
    });
  }, [envWishes, statusFilter, searchQuery]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const paginated = useMemo(() => {
    const start = (safePage - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, safePage]);

  useEffect(() => {
    setPage(1);
  }, [activeEnv, statusFilter, searchQuery]);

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
            w.id === id && (w.environment || 'production') === activeEnv
              ? { ...w, status: nextStatus, reviewed_at: reviewedAt }
              : w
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
        setWishes((prev) =>
          prev.filter((w) => !(w.id === id && (w.environment || 'production') === activeEnv))
        );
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
              <Sparkles
                size={16}
                aria-hidden="true"
                style={{ marginRight: 6, color: '#e8c77b', verticalAlign: '-2px' }}
              />
              Floating Wishes Moderation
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
          <div className="adm-wish-env-switch" role="group" aria-label="Wishes environment">
            <button
              type="button"
              className={`adm-env-btn is-prod ${activeEnv === 'production' ? 'is-active' : ''}`}
              onClick={() => setActiveEnv('production')}
            >
              <span>Production ({envCounts.production})</span>
            </button>
            <button
              type="button"
              className={`adm-env-btn is-test ${activeEnv === 'testing' ? 'is-active' : ''}`}
              onClick={() => setActiveEnv('testing')}
            >
              <span>Testing ({envCounts.testing})</span>
            </button>
          </div>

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
            <strong>{counts[st]}</strong>
          </button>
        ))}
      </div>

      {loading ? (
        <div className="adm-state-box">Loading floating wishes...</div>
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
