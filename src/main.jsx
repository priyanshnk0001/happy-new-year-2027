import { StrictMode, Suspense, lazy, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/variables.css';
import './styles/global.css';
import './styles/responsive.css';
import './styles/cinematic.css';
import './styles/fireworks-night.css';
import App from './App';

const AdminApp = lazy(() => import('./components/admin/AdminApp'));

function isAdminHash() {
  return window.location.hash.startsWith('#/admin');
}

function RootRouter() {
  const [adminMode, setAdminMode] = useState(isAdminHash);

  useEffect(() => {
    const onHashChange = () => setAdminMode(isAdminHash());
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  if (adminMode) {
    return (
      <Suspense fallback={<div style={{ minHeight: '100dvh', background: '#050610' }} />}>
        <AdminApp />
      </Suspense>
    );
  }

  return <App />;
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <RootRouter />
  </StrictMode>
);
