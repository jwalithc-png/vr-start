/**
 * Procedural Web Audio API Sound Synthesizer & Speech Narration Manager
 * Synthesizes:
 * 1. Embryonic & Fetal Heartbeat (Authentic Doppler ultrasound Lub-Dub rhythm with variable BPM)
 * 2. Calcium Wave & Zinc Spark resonant chime
 * 3. Sperm motility fluidic swoosh
 * 4. Ambient maternal womb / fallopian tube acoustic drone
 * 5. Text-to-speech scientific narration
 */
export class AudioManager {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.isMuted = false;
    this.speechSynth = window.speechSynthesis || null;
    this.currentUtterance = null;
    this.isNarrationSpeaking = false;
    this.narrationDuckVolume = 0.20;

    // Heartbeat scheduler state
    this.heartbeatTimer = 0;
    this.bpm = 140;
    this.isHeartbeatActive = true;

    // Stranger Things Theme Soundtrack Audio Element
    this.soundtrack = new Audio('/audio/stranger_things_theme.mp3');
    this.soundtrack.loop = true;
    this.soundtrack.volume = 0.55;
    this.soundtrackTargetVolume = 0.55;
    this.soundtrackRequested = false;
    this.soundtrackFadeTimer = null;
  }

  init() {
    if (this.ctx) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioContext();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = 0.35;
      this.masterGain.connect(this.ctx.destination);
    } catch (e) {
      console.warn('Web Audio API not supported:', e);
    }
  }

  playTourSoundtrack() {
    if (!this.soundtrack) return false;
    this.soundtrackRequested = true;
    this.clearSoundtrackFade();
    if (this.isMuted) return false;

    this.soundtrack.muted = false;
    this.soundtrackTargetVolume = 0.55;
    this.soundtrack.volume = this.soundtrackTargetVolume;
    try {
      this.soundtrack.currentTime = 0;
    } catch (e) {
      // The media element may not have metadata yet; playback can still begin.
    }
    const playPromise = this.soundtrack.play();
    if (playPromise !== undefined) {
      playPromise.catch(err => {
        console.warn('Soundtrack autoplay blocked until user interaction:', err);
      });
    }
    return true;
  }

  stopTourSoundtrack() {
    if (!this.soundtrack) return;
    this.soundtrackRequested = false;
    this.clearSoundtrackFade();

    const startVolume = this.soundtrack.volume;
    if (this.soundtrack.paused || startVolume <= 0) {
      this.pauseAndResetSoundtrack();
      return;
    }

    const startedAt = performance.now();
    const fadeDurationMs = 550;
    this.soundtrackFadeTimer = setInterval(() => {
      const progress = Math.min(1, (performance.now() - startedAt) / fadeDurationMs);
      this.soundtrack.volume = Math.max(0, startVolume * (1 - progress));
      if (progress >= 1) {
        this.clearSoundtrackFade();
        this.pauseAndResetSoundtrack();
      }
    }, 50);
  }

  clearSoundtrackFade() {
    if (this.soundtrackFadeTimer !== null) {
      clearInterval(this.soundtrackFadeTimer);
      this.soundtrackFadeTimer = null;
    }
  }

  pauseAndResetSoundtrack() {
    if (!this.soundtrack) return;
    this.soundtrack.pause();
    try {
      this.soundtrack.currentTime = 0;
    } catch (e) {
      // Ignore resets before media metadata is available.
    }
    this.soundtrack.volume = this.soundtrackTargetVolume;
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  // Realistic Lub-Dub Doppler Heartbeat pulse
  playHeartbeatBeat(isDub = false) {
    if (!this.ctx || this.isMuted) return;
    this.resume();

    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sine';
    const freq = isDub ? 68 : 82; // Lub is slightly higher pitch than Dub
    osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(35, this.ctx.currentTime + 0.12);

    const amp = isDub ? 0.18 : 0.28;
    gain.gain.setValueAtTime(amp, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.14);

    osc.connect(gain);
    gain.connect(this.masterGain);

    osc.start();
    osc.stop(this.ctx.currentTime + 0.15);
  }

  // Calcium Wave & Zinc Spark Chime
  playCalciumSpark() {
    if (!this.ctx || this.isMuted) return;
    this.resume();

    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc1.type = 'triangle';
    osc2.type = 'sine';

    osc1.frequency.setValueAtTime(528, this.ctx.currentTime); // DNA repair frequency 528Hz
    osc1.frequency.exponentialRampToValueAtTime(1056, this.ctx.currentTime + 0.3);

    osc2.frequency.setValueAtTime(792, this.ctx.currentTime);
    osc2.frequency.exponentialRampToValueAtTime(1584, this.ctx.currentTime + 0.3);

    gain.gain.setValueAtTime(0.2, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.35);

    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(this.masterGain);

    osc1.start();
    osc2.start();
    osc1.stop(this.ctx.currentTime + 0.35);
    osc2.stop(this.ctx.currentTime + 0.35);
  }

  // Sperm Motility Flagellar Swoosh
  playSpermSwoosh() {
    if (!this.ctx || this.isMuted) return;
    this.resume();

    const bufferSize = this.ctx.sampleRate * 0.15;
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(400, this.ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(150, this.ctx.currentTime + 0.15);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.12, this.ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + 0.15);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    noise.start();
  }

  updateHeartbeat(delta, stageIndex, currentBpm = 75, isHeartModule = false) {
    if (!this.ctx || this.isMuted) return;
    this.bpm = currentBpm;

    // Heartbeat plays continuously across all stages for heart module, or on stages 4+ for reproduction
    if (isHeartModule || stageIndex >= 3) {
      this.heartbeatTimer += delta;
      const interval = 60.0 / this.bpm;

      if (this.heartbeatTimer >= interval) {
        this.heartbeatTimer = 0;
        this.playHeartbeatBeat(false); // Lub (S1)

        // Schedule Dub 0.14s later
        setTimeout(() => {
          this.playHeartbeatBeat(true); // Dub (S2)
        }, 140);
      }
    }
  }

  /**
   * Speak text via speechSynthesis.
   * @param {string} text
   * @param {Function} [onEnd] optional completion callback (fires on utterance
   *                           end/error so AI auto-presentation can advance)
   */
  speakNarration(text, onEnd = null) {
    const narration = String(text || '').replace(/\s+/g, ' ').trim();
    if (!narration || this.isMuted) return false;

    const synth = this.speechSynth || window.speechSynthesis || null;
    const Utterance = window.SpeechSynthesisUtterance || globalThis.SpeechSynthesisUtterance;
    if (!synth || !Utterance) {
      console.warn('[AudioManager] Browser speech synthesis is unavailable; narration was skipped.');
      return false;
    }

    try {
      // Clear stale handlers before cancel so an old utterance cannot restore
      // the music volume while the next stage is speaking.
      if (this.currentUtterance) {
        this.currentUtterance.onend = null;
        this.currentUtterance.onerror = null;
      }
      synth.cancel();
      synth.resume();

      const utterance = new Utterance(narration);
      utterance.lang = 'en-US';
      utterance.rate = 0.96;
      utterance.pitch = 1.02;
      utterance.volume = 1;

      let voices = [];
      try { voices = synth.getVoices() || []; } catch (e) { /* use the browser default voice */ }
      const englishVoices = voices.filter((voice) => typeof voice.lang === 'string' && /^en([_-]|$)/i.test(voice.lang));
      const voice = englishVoices.find((candidate) => candidate.localService)
        || englishVoices.find((candidate) => /google|natural|samantha/i.test(candidate.name || ''))
        || englishVoices[0];
      if (voice) {
        utterance.voice = voice;
        utterance.lang = voice.lang || utterance.lang;
      }

      this.currentUtterance = utterance;
      this.isNarrationSpeaking = false;
      const finish = () => {
        if (this.currentUtterance !== utterance) return;
        this.currentUtterance = null;
        this.isNarrationSpeaking = false;
        if (this.soundtrackRequested && !this.isMuted && this.soundtrack && !this.soundtrack.paused) {
          this.soundtrack.volume = this.soundtrackTargetVolume;
        }
        if (typeof onEnd === 'function') onEnd();
      };

      utterance.onstart = () => {
        if (this.currentUtterance !== utterance) return;
        this.isNarrationSpeaking = true;
        if (this.soundtrackRequested && !this.isMuted && this.soundtrack && !this.soundtrack.paused) {
          this.soundtrack.volume = Math.min(this.soundtrack.volume, this.narrationDuckVolume);
        }
      };
      utterance.onend = finish;
      utterance.onerror = (event) => {
        if (event && event.error && !['canceled', 'interrupted'].includes(event.error)) {
          console.warn(`[AudioManager] Narration playback error: ${event.error}`);
        }
        finish();
      };

      synth.speak(utterance);
      if (synth.paused) synth.resume();
      return true;
    } catch (error) {
      this.currentUtterance = null;
      this.isNarrationSpeaking = false;
      console.warn('[AudioManager] Could not start narration:', error);
      return false;
    }
  }

  stopNarration() {
    if (this.currentUtterance) {
      this.currentUtterance.onend = null;
      this.currentUtterance.onerror = null;
    }
    this.currentUtterance = null;
    this.isNarrationSpeaking = false;
    if (this.speechSynth) {
      this.speechSynth.cancel();
      this.speechSynth.resume();
    }
    if (this.soundtrackRequested && !this.isMuted && this.soundtrack && !this.soundtrack.paused) {
      this.soundtrack.volume = this.soundtrackTargetVolume;
    }
  }

  toggleMute() {
    this.isMuted = !this.isMuted;
    if (this.isMuted) {
      this.stopNarration();
      if (this.soundtrack) this.soundtrack.muted = true;
    } else {
      if (this.soundtrack) {
        this.soundtrack.muted = false;
        if (this.soundtrackRequested && this.soundtrack.paused) {
          const playPromise = this.soundtrack.play();
          if (playPromise !== undefined) {
            playPromise.catch(err => {
              console.warn('Soundtrack playback could not resume:', err);
            });
          }
        }
      }
    }
    return this.isMuted;
  }
}
