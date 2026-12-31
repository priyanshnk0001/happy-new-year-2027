export default function LoadingScreen() {
  return (
    <div className="loading-screen" role="status" aria-live="polite" aria-label="Loading celebration">
      <div className="loading-ring" aria-hidden="true" />
      <span className="loading-label">Preparing your 2027 wish</span>
    </div>
  );
}
