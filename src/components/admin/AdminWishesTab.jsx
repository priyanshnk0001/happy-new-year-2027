import { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, XCircle, Trash2, RefreshCw, AlertCircle, Sparkles } from 'lucide-react';
import { supabase } from '../../lib/supabase';
import { formatISTDate, formatISTTime } from '../../utils/adminUtils';

export default function AdminWishesTab() {
  const [wishes, setWishes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [statusFilter, setStatusFilter] = useState('pending'); // 'all' | 'pending' | 'approved' | 'rejected'
  const [error, setError] = useState('');
  const [busyId, setBusyId] = useState(null);

  const fetchWishes = useCallback(async (manual = false) => {
    if (!supabase) return;
    if (manual) setRefreshing(true);
    try {
      const { data, error: fetchErr } = await supabase
        .from('public_wishes')
        .select('id, name, is_anonymous, message, status, created_at, reviewed_at')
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

  const counts = useMemo(() => {
    const out = { all: wishes.length, pending: 0, approved: 0, rejected: 0 };
    for (const w of wishes) {
      if (w.status === 'pending') out.pending += 1;
      else if (w.status === 'approved') out.approved += 1;
      else if (w.status === 'rejected') out.rejected += 1;
    }
    return out;
  }, [wishes]);

  const filtered = useMemo(
    () => (statusFilter === 'all' ? wishes : wishes.filter((w) => w.status === statusFilter)),
    [wishes, statusFilter]
  );

  const updateStatus = async (id, nextStatus) => {
    if (!supabase || busyId) return;
    setBusyId(id);
    setError('');
    try {
      const { error: updErr } = await supabase
        .from('public_wishes')
        .update({ status: nextStatus, reviewed_at: new Date().toISOString() })
        .eq('id', id);
      if (updErr) {
        setError(updErr.message || 'Failed to update wish status.');
      } else {
        setWishes((prev) =>
          prev.map((w) => (w.id === id ? { ...w, status: nextStatus, reviewed_at: new Date().toISOString() } : w))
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
      const { error: delErr } = await supabase.from('public_wishes').delete().eq('id', id);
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
          <h2 className="adm-card-title">
            <Sparkles size={16} aria-hidden="true" style={{ marginRight: 6, color: '#e8c77b', verticalAlign: '-2px' }} />
            Floating Wishes Moderation
          </h2>
          <p className="adm-card-sub">
            Approve wishes to release them live into the public sky lanterns.
          </p>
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
      ) : filtered.length === 0 ? (
        <div className="adm-state-box">No {statusFilter === 'all' ? '' : statusFilter} wishes found.</div>
      ) : (
        <div className="adm-wish-list">
          {filtered.map((wish) => {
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
      )}
    </section>
  );
}
