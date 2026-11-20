"use client";

// Web Audio API Synthesizer for alerts, chimes, and ambient noise
class AudioSynthesizer {
  private ctx: AudioContext | null = null;
  private noiseNode: AudioNode | null = null;
  private noiseGainNode: GainNode | null = null;
  private isNoisePlaying: boolean = false;
  private currentNoiseType: "brown" | "rain" | "pink" | "binaural" | null = null;

  private getContext(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // Play gentle bell chime for study / break transitions and milestones
  public playChime(type: "phase-switch" | "complete" | "milestone" | "alert" = "phase-switch") {
    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const now = ctx.currentTime;

      if (type === "milestone") {
        // Grand celebratory arpeggio (C5 -> E5 -> G5 -> C6 -> E6)
        [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, idx) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = "sine";
          osc.frequency.setValueAtTime(freq, now + idx * 0.1);

          gain.gain.setValueAtTime(0, now + idx * 0.1);
          gain.gain.linearRampToValueAtTime(0.22, now + idx * 0.1 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.1 + 2.5);

          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + idx * 0.1);
          osc.stop(now + idx * 0.1 + 2.6);
        });
        return;
      }

      if (type === "complete") {
        // Harmonious major chord
        [523.25, 659.25, 783.99, 1046.5].forEach((freq, idx) => {
          const chordOsc = ctx.createOscillator();
          const chordGain = ctx.createGain();
          chordOsc.type = "sine";
          chordOsc.frequency.setValueAtTime(freq, now + idx * 0.08);

          chordGain.gain.setValueAtTime(0, now + idx * 0.08);
          chordGain.gain.linearRampToValueAtTime(0.2, now + idx * 0.08 + 0.02);
          chordGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.08 + 1.8);

          chordOsc.connect(chordGain);
          chordGain.connect(ctx.destination);
          chordOsc.start(now + idx * 0.08);
          chordOsc.stop(now + idx * 0.08 + 2);
        });
        return;
      }

      if (type === "phase-switch") {
        // Two-tone soothing bell
        [440, 659.25].forEach((freq, idx) => {
          const switchOsc = ctx.createOscillator();
          const switchGain = ctx.createGain();
          switchOsc.type = "triangle";
          switchOsc.frequency.setValueAtTime(freq, now + idx * 0.15);

          switchGain.gain.setValueAtTime(0, now + idx * 0.15);
          switchGain.gain.linearRampToValueAtTime(0.25, now + idx * 0.15 + 0.02);
          switchGain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.15 + 1.2);

          switchOsc.connect(switchGain);
          switchGain.connect(ctx.destination);
          switchOsc.start(now + idx * 0.15);
          switchOsc.stop(now + idx * 0.15 + 1.3);
        });
        return;
      }

      // Default alert
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(587.33, now);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.65);
    } catch (e) {
      console.warn("Audio synthesis not allowed before user interaction", e);
    }
  }

  // Multi-Mode Ambient Noise Generator (Brown Noise, Rain, Pink Noise, Binaural 40Hz)
  public startAmbientNoise(
    type: "brown" | "rain" | "pink" | "binaural" = "brown",
    volume: number = 0.4
  ) {
    this.stopAmbientNoise();
    try {
      const ctx = this.getContext();
      if (!ctx) return;

      const gainNode = ctx.createGain();
      gainNode.gain.setValueAtTime(Math.max(0, Math.min(volume, 1)) * 0.35, ctx.currentTime);
      gainNode.connect(ctx.destination);
      this.noiseGainNode = gainNode;

      if (type === "binaural") {
        // 40Hz Gamma wave generator (Carrier: 200Hz left, 240Hz right)
        const merger = ctx.createChannelMerger(2);
        const oscL = ctx.createOscillator();
        const oscR = ctx.createOscillator();

        oscL.type = "sine";
        oscL.frequency.setValueAtTime(200, ctx.currentTime);
        oscR.type = "sine";
        oscR.frequency.setValueAtTime(240, ctx.currentTime);

        const gainL = ctx.createGain();
        const gainR = ctx.createGain();
        gainL.gain.setValueAtTime(0.5, ctx.currentTime);
        gainR.gain.setValueAtTime(0.5, ctx.currentTime);

        oscL.connect(gainL);
        oscR.connect(gainR);
        gainL.connect(merger, 0, 0);
        gainR.connect(merger, 0, 1);
        merger.connect(gainNode);

        oscL.start();
        oscR.start();
        this.noiseNode = merger;
        this.isNoisePlaying = true;
        this.currentNoiseType = "binaural";
        return;
      }

      // Buffer-based noise generators (Brown, Rain, Pink)
      const bufferSize = ctx.sampleRate * 2;
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);

      if (type === "brown") {
        // Deep warm brown noise (Brownian / 1/f^2)
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + 0.02 * white) / 1.02;
          lastOut = data[i];
          data[i] *= 3.5;
        }
      } else if (type === "rain") {
        // Soft soothing rain acoustics
        let lastOut = 0.0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          data[i] = (lastOut + 0.03 * white) / 1.03;
          lastOut = data[i];
          data[i] *= 2.8;
        }
      } else {
        // Pink noise (1/f)
        let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
        for (let i = 0; i < bufferSize; i++) {
          const white = Math.random() * 2 - 1;
          b0 = 0.99886 * b0 + white * 0.0555179;
          b1 = 0.99332 * b1 + white * 0.0750759;
          b2 = 0.96900 * b2 + white * 0.1538520;
          b3 = 0.86650 * b3 + white * 0.3104856;
          b4 = 0.55000 * b4 + white * 0.5329522;
          b5 = -0.7616 * b5 - white * 0.0168980;
          data[i] = b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362;
          data[i] *= 0.11;
          b6 = white * 0.115926;
        }
      }

      const noiseSource = ctx.createBufferSource();
      noiseSource.buffer = buffer;
      noiseSource.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.setValueAtTime(type === "brown" ? 650 : type === "rain" ? 1100 : 1800, ctx.currentTime);

      noiseSource.connect(filter);
      filter.connect(gainNode);
      noiseSource.start();

      this.noiseNode = noiseSource;
      this.isNoisePlaying = true;
      this.currentNoiseType = type;
    } catch (e) {
      console.warn("Could not start ambient noise", e);
    }
  }

  public setNoiseVolume(volume: number) {
    if (this.noiseGainNode && this.ctx) {
      const targetGain = Math.max(0, Math.min(volume, 1)) * 0.35;
      this.noiseGainNode.gain.setValueAtTime(targetGain, this.ctx.currentTime);
    }
  }

  public stopAmbientNoise() {
    if (!this.isNoisePlaying || !this.noiseNode) return;
    try {
      if ("stop" in this.noiseNode && typeof (this.noiseNode as AudioScheduledSourceNode).stop === "function") {
        (this.noiseNode as AudioScheduledSourceNode).stop();
      }
      this.noiseNode.disconnect();
    } catch {}
    this.noiseNode = null;
    this.noiseGainNode = null;
    this.isNoisePlaying = false;
    this.currentNoiseType = null;
  }

  public isNoiseActive(): boolean {
    return this.isNoisePlaying;
  }

  public getActiveNoiseType(): string | null {
    return this.currentNoiseType;
  }

  // Backwards compatibility aliases
  public startAmbientRain(volume: number = 0.3) {
    this.startAmbientNoise("rain", volume);
  }

  public stopAmbientRain() {
    this.stopAmbientNoise();
  }

  public isRainActive(): boolean {
    return this.isNoisePlaying;
  }
}

export const soundSynthesizer = new AudioSynthesizer();
export default soundSynthesizer;
