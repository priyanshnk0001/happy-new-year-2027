// Original procedural Web Audio New Year instrumental:
// Soft cinematic piano arpeggios, warm atmospheric string pads, and delicate sparkling bells.
// Silent by default, unlocked strictly on user interaction, zero copyrighted files.

// Hopeful, nostalgic cinematic progression: Cmaj9 -> Am9 -> Fmaj7 -> G6sus4
const CHORD_PROGRESSION = [
  { pad: [130.81, 164.81, 196.0, 246.94], piano: [261.63, 329.63, 392.0, 493.88, 587.33, 493.88, 392.0, 329.63], bell: 1046.5 },
  { pad: [110.0, 130.81, 164.81, 196.0], piano: [220.0, 261.63, 329.63, 392.0, 493.88, 392.0, 329.63, 261.63], bell: 987.77 },
  { pad: [87.31, 130.81, 164.81, 220.0], piano: [174.61, 261.63, 329.63, 440.0, 523.25, 440.0, 329.63, 261.63], bell: 1174.66 },
  { pad: [98.0, 146.83, 196.0, 246.94], piano: [196.0, 293.66, 329.63, 392.0, 493.88, 392.0, 329.63, 293.66], bell: 1318.51 },
];

const SOUND_PREF_KEY = 'hny2027_sound_pref';

function readSavedSoundPref() {
  try {
    const val = window.localStorage.getItem(SOUND_PREF_KEY);
    if (val === 'off') return false;
    return true; // Default to ON for first-time visitors with no saved preference
  } catch {
    return true;
  }
}

function writeSavedSoundPref(enabled) {
  try {
    window.localStorage.setItem(SOUND_PREF_KEY, enabled ? 'on' : 'off');
  } catch {
    // Ignore storage errors (private mode, restricted iframes)
  }
}

class CosmicAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.musicGain = null;
    this.enabled = false;
    this.seqTimer = null;
    this.chordIndex = 0;
    this.stepIndex = 0;
    this.activePadOscs = [];
    this.userMuted = typeof window !== 'undefined' ? !readSavedSoundPref() : false;
    this.onStateChange = null;
  }

  getPreferredEnabled() {
    return !this.userMuted;
  }

  setStateListener(fn) {
    this.onStateChange = typeof fn === 'function' ? fn : null;
  }

  notifyState() {
    this.onStateChange?.(this.isActuallyRunning());
  }

  ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.0;
      this.masterGain.connect(this.ctx.destination);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.55;
      this.musicGain.connect(this.masterGain);

      this.ctx.onstatechange = () => {
        this.notifyState();
      };
    }
    return this.ctx;
  }

  fadeInMaster() {
    const ctx = this.ctx;
    if (!ctx || !this.masterGain) return;
    this.masterGain.gain.cancelScheduledValues(ctx.currentTime);
    this.masterGain.gain.setValueAtTime(Math.max(this.masterGain.gain.value, 0.0001), ctx.currentTime);
    this.masterGain.gain.linearRampToValueAtTime(0.42, ctx.currentTime + 1.4);
  }

  isActuallyRunning() {
    return Boolean(this.enabled && this.ctx && this.ctx.state === 'running');
  }

  /**
   * Synchronous unlock specifically for real HTTPS origins (GitHub Pages) & iOS Safari.
   * Must be called directly inside a user gesture handler (click / touchend / pointerdown / keydown).
   */
  unlockFromGesture() {
    if (this.userMuted) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    try {
      // iOS Safari hardware-unlock: play a 1-sample silent buffer synchronously in the gesture
      const buffer = ctx.createBuffer(1, 1, 22050);
      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start(0);
    } catch {
      // Ignore if already unlocked
    }

    this.enabled = true;
    this.startInstrumentalLoop();
    this.fadeInMaster();

    if (ctx.state === 'suspended') {
      ctx.resume()
        .then(() => {
          this.fadeInMaster();
          this.notifyState();
        })
        .catch(() => {
          this.enabled = false;
          this.notifyState();
        });
    } else {
      this.notifyState();
    }
    return ctx.state === 'running';
  }

  /**
   * Attempts immediate autoplay on load or on the first user gesture.
   * Resolves to true ONLY when AudioContext is genuinely running (never a false ON state).
   */
  async tryAutoplay() {
    if (this.userMuted) return false;
    const ctx = this.ensureContext();
    if (!ctx) return false;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {
        this.enabled = false;
        this.notifyState();
        return false;
      }
    }

    if (ctx.state !== 'running') {
      this.enabled = false;
      this.notifyState();
      return false;
    }

    this.enabled = true;
    this.startInstrumentalLoop();
    this.fadeInMaster();
    this.notifyState();
    return true;
  }

  setEnabled(enabled, fromUserToggle = true) {
    this.enabled = Boolean(enabled);
    if (fromUserToggle) {
      this.userMuted = !this.enabled;
      writeSavedSoundPref(this.enabled);
    }
    if (this.enabled) {
      const ctx = this.ensureContext();
      if (!ctx) return false;
      if (ctx.state === 'suspended') {
        ctx.resume()
          .then(() => {
            this.startInstrumentalLoop();
            this.fadeInMaster();
            this.notifyState();
          })
          .catch(() => {
            this.enabled = false;
            this.notifyState();
          });
      } else {
        this.startInstrumentalLoop();
        this.fadeInMaster();
      }
    } else if (this.ctx && this.masterGain) {
      this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
      this.masterGain.gain.linearRampToValueAtTime(0.0, this.ctx.currentTime + 0.55);
    }
    this.notifyState();
    return this.enabled;
  }

  softResetForReplay() {
    if (!this.enabled || !this.ctx || !this.musicGain) return;
    const now = this.ctx.currentTime;
    this.musicGain.gain.cancelScheduledValues(now);
    this.musicGain.gain.linearRampToValueAtTime(0.28, now + 0.35);
    this.musicGain.gain.linearRampToValueAtTime(0.55, now + 1.6);
  }

  playPadChord(freqs, duration = 5.4) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const now = ctx.currentTime;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, now);
    filter.Q.value = 0.7;

    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.0001, now);
    padGain.gain.linearRampToValueAtTime(0.085, now + 1.45);
    padGain.gain.setValueAtTime(0.085, now + duration - 1.8);
    padGain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    filter.connect(padGain);
    padGain.connect(this.musicGain);

    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(f, now);
      osc.detune.setValueAtTime(idx % 2 === 0 ? -4 : 4, now);
      osc.connect(filter);
      osc.start(now);
      osc.stop(now + duration + 0.08);
    });
  }

  playPianoNote(freq, volume = 0.14) {
    const ctx = this.ctx;
    if (!ctx || !this.musicGain) return;
    const now = ctx.currentTime;

    const body = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const noteGain = ctx.createGain();
    const filter = ctx.createBiquadFilter();

    body.type = 'triangle';
    body.frequency.setValueAtTime(freq, now);
    overtone.type = 'sine';
    overtone.frequency.setValueAtTime(freq * 2, now);

    const overGain = ctx.createGain();
    overGain.gain.value = 0.22;

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2200, now);
    filter.frequency.exponentialRampToValueAtTime(620, now + 2.2);

    noteGain.gain.setValueAtTime(0.0001, now);
    noteGain.gain.linearRampToValueAtTime(volume, now + 0.025);
    noteGain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);

    body.connect(filter);
    overtone.connect(overGain);
    overGain.connect(filter);
    filter.connect(noteGain);
    noteGain.connect(this.musicGain);

    body.start(now);
    overtone.start(now);
    body.stop(now + 2.9);
    overtone.stop(now + 2.9);
  }

  startInstrumentalLoop() {
    if (this.seqTimer) return; // Never restart music if already playing across scenes

    const tick = () => {
      if (!this.ctx) return;
      const chord = CHORD_PROGRESSION[this.chordIndex % CHORD_PROGRESSION.length];

      if (this.stepIndex === 0) {
        this.playPadChord(chord.pad, 5.8);
      }

      if (this.enabled) {
        const pianoFreq = chord.piano[this.stepIndex % chord.piano.length];
        this.playPianoNote(pianoFreq, this.stepIndex === 0 ? 0.16 : 0.11);

        // Delicate sparkling bell accent once per bar
        if (this.stepIndex === 4) {
          this.playChime(chord.bell, 0.045);
        }
      }

      this.stepIndex += 1;
      if (this.stepIndex >= 8) {
        this.stepIndex = 0;
        this.chordIndex = (this.chordIndex + 1) % CHORD_PROGRESSION.length;
      }
    };

    tick();
    this.seqTimer = window.setInterval(tick, 680); // Peaceful ~88 BPM eighth-note drift
  }

  playChime(freq = 659.25, volume = 0.14) {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 1.5, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);

    osc.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);

    osc.start(now);
    osc2.start(now);
    osc.stop(now + 2.5);
    osc2.stop(now + 2.5);
  }

  playCelebrationChord() {
    if (!this.enabled) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playChime(n, 0.1), idx * 110);
    });
  }

  playFireworkPop() {
    if (!this.enabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const bufferSize = ctx.sampleRate * 0.42;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 2.3);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(480 + Math.random() * 620, now);
    filter.Q.value = 0.85;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.4);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.start(now);
    noise.stop(now + 0.42);
  }

  dispose() {
    try {
      if (this.seqTimer) {
        clearInterval(this.seqTimer);
        this.seqTimer = null;
      }
      if (this.ctx) {
        this.ctx.close();
        this.ctx = null;
      }
    } catch {
      // Ignore disposal errors
    }
  }
}

export const audioEngine = new CosmicAudioEngine();
