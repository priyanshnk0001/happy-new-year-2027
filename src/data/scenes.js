// Single source of truth for the 8 automatic cinematic scenes (~39s total journey)

export const SCENES = [
  { id: 'arrival', label: 'Arrival', durationMs: 2800 },
  { id: 'reveal', label: 'For You', durationMs: 3800 },
  { id: 'year', label: '2027', durationMs: 5200 },
  { id: 'wish', label: 'Wish', durationMs: 6200 },
  { id: 'envelope', label: 'Surprise', durationMs: 6600 }, // 2.9s float + auto-open + reveal hold
  { id: 'constellation', label: 'Possibilities', durationMs: 6400 },
  { id: 'celebration', label: 'Celebration', durationMs: 5800 },
  { id: 'finale', label: 'Finale', durationMs: 0 }, // Holds on final interactive moment
];

export const TOTAL_AUTO_DURATION_MS = SCENES.reduce((sum, s) => sum + s.durationMs, 0);
