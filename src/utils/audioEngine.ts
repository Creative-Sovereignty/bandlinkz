import type { Track } from '../types';

export class IndiePreviewEngine {
  private ctx: AudioContext | null = null;
  private timer: number | null = null;
  private progressTimer: number | null = null;
  private step = 0;
  private isPlaying = false;
  public readonly duration = 30;

  private ensureContext(): AudioContext | null {
    try {
      if (this.ctx && this.ctx.state === 'closed') {
        this.ctx = null;
      }
      if (!this.ctx) {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return null;
        this.ctx = new AudioCtx();
      }
      if (this.ctx.state === 'suspended') {
        void this.ctx.resume().catch(() => {
          // Browser autoplay policy may hold context until direct gesture
        });
      }
      return this.ctx;
    } catch {
      return null;
    }
  }

  public playTrack(
    track: Track,
    onTick: (elapsedSeconds: number) => void,
    onEnd: () => void,
    onAudioFallback?: (reason: string) => void,
  ): void {
    this.stop();
    const ctx = this.ensureContext();
    if (!ctx) {
      onAudioFallback?.('Audio playback is restricted by this browser — running visual preview timer.');
    }

    this.step = 0;
    this.isPlaying = true;

    const safeBpm = Number.isFinite(track.bpm) && track.bpm >= 50 && track.bpm <= 220 ? track.bpm : 112;
    const stepDurationMs = (60 / safeBpm / 2) * 1000;
    const startTime = performance.now();

    const triggerStep = () => {
      if (!this.isPlaying) return;
      const elapsedSec = (performance.now() - startTime) / 1000;
      if (elapsedSec >= this.duration) {
        this.stop();
        onTick(this.duration);
        onEnd();
        return;
      }
      if (ctx) {
        try {
          this.synthesizeStep(ctx, track, this.step);
        } catch {
          // Never crash preview timer if an audio node fails to schedule
        }
      }
      this.step += 1;
    };

    triggerStep();
    this.timer = window.setInterval(triggerStep, stepDurationMs);
    this.progressTimer = window.setInterval(() => {
      if (!this.isPlaying) return;
      const elapsedSec = Math.min((performance.now() - startTime) / 1000, this.duration);
      onTick(elapsedSec);
      if (elapsedSec >= this.duration) {
        this.stop();
        onEnd();
      }
    }, 100);
  }

  private synthesizeStep(ctx: AudioContext, track: Track, step: number): void {
    if (ctx.state === 'closed') return;
    const t = ctx.currentTime;
    const barStep = step % 8;
    const notes = track.notes.length > 0 ? track.notes : [110, 130.81, 146.83, 164.81];
    const chordIdx = Math.floor(step / 8) % notes.length;
    const rootFreq = notes[chordIdx] || 110;

    // 1. Kick drum
    if (barStep === 0 || barStep === 4 || (track.synthPreset === 'postpunk' && barStep === 3)) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(132, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
      gain.gain.setValueAtTime(0.38, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.19);
    }

    // 2. Snare burst
    if (barStep === 2 || barStep === 6) {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 0.11));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1850;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.15, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
      noise.connect(filter).connect(gain).connect(ctx.destination);
      noise.start(t);
    }

    // 3. Hi-hat texture
    if (step % 2 === 1 || track.synthPreset === 'postpunk') {
      const length = Math.max(1, Math.floor(ctx.sampleRate * 0.035));
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) {
        data[i] = Math.random() * 2 - 1;
      }
      const hat = ctx.createBufferSource();
      hat.buffer = buffer;
      const hp = ctx.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.value = 6400;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.05, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.035);
      hat.connect(hp).connect(gain).connect(ctx.destination);
      hat.start(t);
    }

    // 4. Driving analog bassline
    const bassOsc = ctx.createOscillator();
    const bassFilter = ctx.createBiquadFilter();
    const bassGain = ctx.createGain();
    bassOsc.type = 'sawtooth';
    bassOsc.frequency.setValueAtTime(rootFreq / 2, t);
    bassFilter.type = 'lowpass';
    bassFilter.frequency.setValueAtTime(420, t);
    bassGain.gain.setValueAtTime(0.14, t);
    bassGain.gain.exponentialRampToValueAtTime(0.008, t + 0.22);
    bassOsc.connect(bassFilter).connect(bassGain).connect(ctx.destination);
    bassOsc.start(t);
    bassOsc.stop(t + 0.23);

    // 5. Chorus-detuned shoegaze chord pad on downbeat
    if (barStep === 0) {
      const ratios = [1, 1.25, 1.5, 1.875];
      ratios.forEach((ratio, idx) => {
        const pad = ctx.createOscillator();
        const padDetuned = ctx.createOscillator();
        const filter = ctx.createBiquadFilter();
        const gain = ctx.createGain();

        pad.type = track.synthPreset === 'lofi' ? 'triangle' : 'sawtooth';
        padDetuned.type = 'triangle';
        pad.frequency.setValueAtTime(rootFreq * ratio, t);
        padDetuned.frequency.setValueAtTime(rootFreq * ratio * 1.006, t);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1350 - idx * 110, t);

        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.04, t + 0.14);
        gain.gain.exponentialRampToValueAtTime(0.002, t + 1.48);

        pad.connect(filter);
        padDetuned.connect(filter);
        filter.connect(gain).connect(ctx.destination);
        pad.start(t);
        padDetuned.start(t);
        pad.stop(t + 1.52);
        padDetuned.stop(t + 1.52);
      });
    }

    // 6. Shimmering indie guitar arpeggio
    if (barStep % 2 === 0) {
      const arpMults = [2, 2.5, 3, 2.5];
      const lead = ctx.createOscillator();
      const gain = ctx.createGain();
      lead.type = 'triangle';
      lead.frequency.setValueAtTime(rootFreq * arpMults[(barStep / 2) % 4], t);
      gain.gain.setValueAtTime(0.048, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
      lead.connect(gain).connect(ctx.destination);
      lead.start(t);
      lead.stop(t + 0.25);
    }
  }

  public stop(): void {
    this.isPlaying = false;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    if (this.progressTimer !== null) {
      window.clearInterval(this.progressTimer);
      this.progressTimer = null;
    }
  }
}

export const audioEngine = new IndiePreviewEngine();
