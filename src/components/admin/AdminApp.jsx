import { useCallback, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import AdminLogin from './AdminLogin';
import AdminDashboard from './AdminDashboard';
import '../../styles/admin.css';

function setHash(target) {
  if (window.location.hash !== target) {
    window.location.hash = target;
  }
}

export default function AdminApp() {
  const [checking, setChecking] = useState(true);
  const [adminUser, setAdminUser] = useState(null);
  const [authError, setAuthError] = useState('');

  const verifyAdminSession = useCallback(async (sessionUser) => {
    if (!sessionUser || !supabase) {
      setAdminUser(null);
      setHash('#/admin/login');
      setChecking(false);
      return;
    }

    try {
      const { data: adminRow, error } = await supabase
        .from('admin_users')
        .select('user_id, email')
        .eq('user_id', sessionUser.id)
        .maybeSingle();

      if (error || !adminRow) {
        await supabase.auth.signOut();
        setAdminUser(null);
        setAuthError('Access denied. This account is not listed as an authorized administrator.');
        setHash('#/admin/login');
      } else {
        setAuthError('');
        setAdminUser({ id: sessionUser.id, email: adminRow.email || sessionUser.email });
        setHash('#/admin/dashboard');
      }
    } catch {
      setAdminUser(null);
      setAuthError('Unable to verify administrator privileges.');
      setHash('#/admin/login');
    } finally {
      setChecking(false);
    }
  }, []);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) {
      setAuthError('Supabase environment variables are missing.');
      setChecking(false);
      return undefined;
    }

    supabase.auth.getSession().then(({ data }) => {
      verifyAdminSession(data?.session?.user ?? null);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!session?.user) {
        setAdminUser(null);
        setHash('#/admin/login');
      }
    });

    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, [verifyAdminSession]);

  const handleAuthorized = useCallback((user, adminRow) => {
    setAuthError('');
    setAdminUser({ id: user.id, email: adminRow?.email || user.email });
    setHash('#/admin/dashboard');
  }, []);

  const handleLogout = useCallback(async () => {
    if (supabase) {
      await supabase.auth.signOut();
    }
    setAdminUser(null);
    setHash('#/admin/login');
  }, []);

  if (checking) {
    return (
      <div className="adm-login-page">
        <div className="adm-state-box">Verifying administrator session...</div>
      </div>
    );
  }

  if (!adminUser) {
    return <AdminLogin onAuthorized={handleAuthorized} initialError={authError} />;
  }

  return <AdminDashboard adminEmail={adminUser.email} onLogout={handleLogout} />;
}
