// PROCEDURAL WEB AUDIO ENGINE FOR 3115 (ZERO EXTERNAL FILES)
(function (global) {
  'use strict';

  class Audio3115 {
    constructor() {
      this.ctx = null;
      this.muted = false;
      this.raveOn = false;
      this.raveTrack = 'beat_base';
      this.raveTimer = null;
      this.mp3Audio = null;
      this.step = 0;
    }

    ensure() {
      if (this.muted) return null;
      if (!this.ctx) {
        const AC = global.AudioContext || global.webkitAudioContext;
        if (!AC) return null;
        this.ctx = new AC();
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    }

    tone(freq, dur = 0.08, type = 'sine', vol = 0.08, slideTo = null) {
      const ctx = this.ensure();
      if (!ctx) return;
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), now + dur);
      }
      gain.gain.setValueAtTime(vol, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.01);
    }

    click() {
      this.tone(420, 0.04, 'triangle', 0.05, 220);
    }

    place() {
      this.tone(310, 0.06, 'sine', 0.07, 520);
    }

    rotate() {
      this.tone(520, 0.05, 'triangle', 0.05, 680);
    }

    remove() {
      this.tone(240, 0.07, 'sine', 0.05, 130);
    }

    nod() {
      // Britven deep bass nod
      this.tone(110, 0.16, 'sine', 0.14, 72);
    }

    deny() {
      this.tone(180, 0.12, 'sawtooth', 0.06, 120);
    }

    paradox() {
      // 0/0 Ramm calculator glitch burst
      this.tone(880, 0.15, 'sawtooth', 0.09, 110);
      setTimeout(() => this.tone(620, 0.18, 'square', 0.07, 65), 60);
    }

    push() {
      this.tone(140, 0.12, 'triangle', 0.11, 55);
    }

    smoke() {
      const ctx = this.ensure();
      if (!ctx) return;
      const dur = 0.22;
      const bufferSize = Math.floor(ctx.sampleRate * dur);
      const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < bufferSize; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / bufferSize);
      }
      const noise = ctx.createBufferSource();
      noise.buffer = buffer;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 900;
      const gain = ctx.createGain();
      gain.gain.value = 0.09;
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      noise.start();
    }

    win() {
      const notes = [261.63, 329.63, 392.0, 523.25];
      notes.forEach((n, idx) => {
        setTimeout(() => this.tone(n, 0.18, 'triangle', 0.08), idx * 75);
      });
    }

    fail() {
      this.tone(220, 0.18, 'sawtooth', 0.08, 95);
      setTimeout(() => this.tone(155, 0.22, 'sawtooth', 0.08, 70), 120);
    }

    toggleMute() {
      this.muted = !this.muted;
      if (this.muted && this.raveOn) this.stopRave();
      return this.muted;
    }

    setRaveTrack(trackId) {
      const next = trackId || 'beat_base';
      if (this.raveTrack === next) return;
      this.raveTrack = next;
      if (this.raveOn) {
        this.stopRave();
        this.toggleRave();
      }
    }

    toggleRave() {
      if (this.raveOn) {
        this.stopRave();
        return false;
      }
      this.muted = false;
      this.raveOn = true;

      const mp3Map = {
        track_podval: 'game/' + encodeURIComponent('Подвал Пыщ Тыщ.mp3'),
        track_parade: 'game/' + encodeURIComponent('ПЫЩ-Парад.mp3')
      };

      if (mp3Map[this.raveTrack]) {
        if (!this.mp3Audio) {
          this.mp3Audio = new Audio();
          this.mp3Audio.loop = true;
          this.mp3Audio.volume = 0.6;
        }
        const srcUrl = mp3Map[this.raveTrack];
        if (!this.mp3Audio.src.endsWith(srcUrl)) {
          this.mp3Audio.src = srcUrl;
        }
        this.mp3Audio.play().catch(() => {});
        return true;
      }

      this.ensure();
      this.step = 0;
      const tracks = {
        beat_base: { tempo: 210, notes: [55, 0, 55, 65.4, 55, 0, 73.4, 61.7], wave: 'sawtooth', kick: 95 },
        beat_acid: { tempo: 175, notes: [110, 146.8, 110, 164.8, 130.8, 110, 196, 146.8], wave: 'square', kick: 115 },
        beat_bigmuk: { tempo: 240, notes: [41.2, 41.2, 0, 49, 41.2, 55, 41.2, 36.7], wave: 'sawtooth', kick: 70 },
        beat_atlantis: { tempo: 195, notes: [130.8, 164.8, 196, 246.9, 196, 164.8, 146.8, 196], wave: 'triangle', kick: 82 }
      };
      const tr = tracks[this.raveTrack] || tracks.beat_base;
      this.raveTimer = setInterval(() => {
        if (!this.raveOn || this.muted) return;
        const f = tr.notes[this.step % tr.notes.length];
        if (f > 0) {
          this.tone(f, 0.16, tr.wave, 0.04, f * 0.74);
        }
        if (this.step % 2 === 0) {
          this.tone(tr.kick, 0.08, 'sine', 0.095, 36);
        }
        this.step++;
      }, tr.tempo);
      return true;
    }

    stopRave() {
      this.raveOn = false;
      if (this.raveTimer) {
        clearInterval(this.raveTimer);
        this.raveTimer = null;
      }
      if (this.mp3Audio) {
        this.mp3Audio.pause();
      }
    }
  }

  global.Audio3115 = new Audio3115();
})(window);
