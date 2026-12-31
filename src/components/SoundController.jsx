import { Volume2, VolumeX } from 'lucide-react';

export default function SoundController({ soundEnabled, onToggle }) {
  return (
    <button
      type="button"
      className="btn-ghost-icon"
      onClick={onToggle}
      aria-pressed={soundEnabled}
      aria-label={soundEnabled ? 'Mute ambient celebration sound' : 'Enable ambient celebration sound'}
      title={soundEnabled ? 'Mute sound' : 'Enable sound'}
    >
      {soundEnabled ? <Volume2 size={17} aria-hidden="true" /> : <VolumeX size={17} aria-hidden="true" />}
      <span className="chrome-label">{soundEnabled ? 'Sound On' : 'Sound Off'}</span>
    </button>
  );
}
