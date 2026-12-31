import { useState } from 'react';
import { Lock, Mail, ArrowRight, AlertCircle, ShieldCheck } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';

export default function AdminLogin({ onAuthorized, initialError = '' }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(initialError);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    if (!isSupabaseConfigured || !supabase) {
      setError('Supabase is not configured. Check environment variables.');
      return;
    }

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError('Please enter both your admin email and password.');
      return;
    }

    setLoading(true);
    setError('');

    try {
      const { data, error: signInErr } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });

      if (signInErr || !data?.user) {
        setError(signInErr?.message || 'Invalid credentials.');
        setLoading(false);
        return;
      }

      // Verify explicit membership in public.admin_users via RLS
      const { data: adminRow, error: adminErr } = await supabase
        .from('admin_users')
        .select('user_id, email')
        .eq('user_id', data.user.id)
        .maybeSingle();

      if (adminErr || !adminRow) {
        await supabase.auth.signOut();
        setError('Access denied. This account is not authorized as an administrator.');
        setLoading(false);
        return;
      }

      onAuthorized(data.user, adminRow);
    } catch {
      setError('Unable to sign in right now. Please try again.');
      setLoading(false);
    }
  };

  return (
    <div className="adm-login-page">
      <div className="adm-login-aura" aria-hidden="true" />

      <div className="adm-login-card">
        <div className="adm-brand-row">
          <span className="adm-brand-icon" aria-hidden="true">
            <ShieldCheck size={20} />
          </span>
          <div>
            <span className="adm-brand-kicker">New Year 2027</span>
            <h1 className="adm-login-title">Private Admin Portal</h1>
          </div>
        </div>

        <p className="adm-login-subtitle">
          Authorized administrators only. Visitor records are protected by Supabase Row Level Security.
        </p>

        {error && (
          <div className="adm-alert" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <form className="adm-login-form" onSubmit={handleSubmit} noValidate>
          <div className="adm-field">
            <label htmlFor="admin-email">Email Address</label>
            <div className="adm-input-wrap">
              <Mail size={16} aria-hidden="true" />
              <input
                id="admin-email"
                type="email"
                autoComplete="username"
                placeholder="admin@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={loading}
                required
              />
            </div>
          </div>

          <div className="adm-field">
            <label htmlFor="admin-password">Password</label>
            <div className="adm-input-wrap">
              <Lock size={16} aria-hidden="true" />
              <input
                id="admin-password"
                type="password"
                autoComplete="current-password"
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={loading}
                required
              />
            </div>
          </div>

          <button type="submit" className="adm-btn-primary" disabled={loading}>
            <span>{loading ? 'Verifying...' : 'Sign In Securely'}</span>
            <ArrowRight size={16} aria-hidden="true" />
          </button>
        </form>

        <a href="#/" className="adm-back-link">
          ← Return to public celebration
        </a>
      </div>
    </div>
  );
}
