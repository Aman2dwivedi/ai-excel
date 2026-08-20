/**
 * Voice.js
 * Speech Recognition (Web Speech API) & Speech Synthesis (TTS Voice Replies)
 * with Web Audio API sound effects and visual feedback.
 */

class VoiceEngine {
  constructor(options = {}) {
    this.onTranscript = options.onTranscript || (() => {});
    this.onInterimTranscript = options.onInterimTranscript || (() => {});
    this.onStatusChange = options.onStatusChange || (() => {});
    this.onError = options.onError || (() => {});
    
    this.isListening = false;
    this.continuous = options.continuous || false;
    this.language = options.language || 'en-US';
    this.voiceFeedbackEnabled = true; // Speech synthesis replies
    this.soundEffectsEnabled = true;

    this.recognition = null;
    this.synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.audioCtx = null;

    this.initRecognition();
  }

  /**
   * Initializes Web Speech Recognition.
   */
  initRecognition() {
    if (typeof window === 'undefined') return;

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      console.warn('Web Speech API is not supported in this browser.');
      return;
    }

    this.recognition = new SpeechRecognition();
    this.recognition.continuous = this.continuous;
    this.recognition.interimResults = true;
    this.recognition.lang = this.language;
    this.recognition.maxAlternatives = 1;

    this.recognition.onstart = () => {
      this.isListening = true;
      this.playBeep(600, 0.08, 'sine');
      this.onStatusChange({ status: 'listening', message: 'Listening...' });
    };

    this.recognition.onresult = (event) => {
      let interimTranscript = '';
      let finalTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; ++i) {
        if (event.results[i].isFinal) {
          finalTranscript += event.results[i][0].transcript;
        } else {
          interimTranscript += event.results[i][0].transcript;
        }
      }

      if (interimTranscript.trim()) {
        this.onInterimTranscript(interimTranscript);
      }

      if (finalTranscript.trim()) {
        this.onTranscript(finalTranscript.trim());
      }
    };

    this.recognition.onerror = (event) => {
      console.error('Speech recognition error:', event.error);
      let errMsg = 'Speech recognition error';
      let spokenError = "There was a microphone error. Please check your permissions.";

      switch (event.error) {
        case 'not-allowed':
        case 'service-not-allowed':
          errMsg = 'Microphone access blocked. Please allow microphone permissions in browser settings.';
          spokenError = "Microphone access was denied. Please allow microphone access in your browser settings.";
          break;
        case 'no-speech':
          errMsg = 'No speech heard. Try speaking closer to the microphone.';
          spokenError = ""; // Don't annoy user if just timed out
          break;
        case 'audio-capture':
          errMsg = 'No microphone device found. Please connect a microphone.';
          spokenError = "No microphone was found on this device.";
          break;
        case 'network':
          errMsg = 'Speech network connection error. Check your internet connection.';
          spokenError = "Speech recognition network error. Please check your internet connection.";
          break;
      }

      this.playErrorSound();
      if (spokenError && this.voiceFeedbackEnabled) {
        this.speak(spokenError);
      }

      this.onError({ error: event.error, message: errMsg });
    };

    this.recognition.onend = () => {
      // If continuous mode is enabled and user hasn't explicitly stopped it, restart
      if (this.continuous && this.isListening) {
        try {
          this.recognition.start();
          return;
        } catch (e) {
          // ignore already started error
        }
      }
      this.isListening = false;
      this.onStatusChange({ status: 'idle', message: 'Tap microphone to speak' });
    };
  }

  /**
   * Starts listening to voice.
   */
  start() {
    if (!this.recognition) {
      this.initRecognition();
      if (!this.recognition) {
        const errorMsg = 'Speech recognition is not supported in this browser. Please use Chrome, Safari, or Edge.';
        this.onError({ error: 'unsupported', message: errorMsg });
        alert(errorMsg);
        return;
      }
    }

    if (this.isListening) return;

    this.initAudioContext();
    this.recognition.continuous = this.continuous;
    this.recognition.lang = this.language;

    try {
      this.recognition.start();
    } catch (e) {
      console.warn('Speech recognition start error:', e);
    }
  }

  /**
   * Stops listening.
   */
  stop() {
    if (!this.recognition || !this.isListening) return;
    this.isListening = false;
    this.playBeep(440, 0.08, 'sine');
    try {
      this.recognition.stop();
    } catch (e) {
      console.warn('Speech recognition stop error:', e);
    }
    this.onStatusChange({ status: 'idle', message: 'Microphone stopped' });
  }

  /**
   * Toggles listening on/off.
   */
  toggle() {
    if (this.isListening) {
      this.stop();
    } else {
      this.start();
    }
  }

  /**
   * Sets continuous (hands-free) or push-to-talk mode.
   */
  setContinuous(enabled) {
    this.continuous = enabled;
    if (this.recognition) {
      this.recognition.continuous = enabled;
    }
  }

  /**
   * Sets recognition language.
   */
  setLanguage(langCode) {
    this.language = langCode;
    if (this.recognition) {
      this.recognition.lang = langCode;
    }
  }

  /**
   * Speaks out a text reply using SpeechSynthesis (TTS Voice Assistant).
   * @param {string} text - Message to speak
   * @param {Function} onEnd - Callback when speech finishes
   */
  speak(text, onEnd = null) {
    if (!this.voiceFeedbackEnabled || !this.synth || !text) {
      if (onEnd) onEnd();
      return;
    }

    // Cancel any currently speaking utterance
    this.synth.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = this.language || 'en-US';
    utterance.rate = 1.05; // Slightly brisk and natural
    utterance.pitch = 1.0;

    // Pick a natural voice if available
    const voices = this.synth.getVoices();
    if (voices && voices.length > 0) {
      const preferred = voices.find(v => (v.lang.startsWith(this.language.slice(0, 2)) && (v.name.includes('Google') || v.name.includes('Natural') || v.name.includes('Samantha') || v.name.includes('Premium'))))
        || voices.find(v => v.lang.startsWith(this.language.slice(0, 2)));
      if (preferred) {
        utterance.voice = preferred;
      }
    }

    if (onEnd) {
      utterance.onend = onEnd;
      utterance.onerror = onEnd;
    }

    this.synth.speak(utterance);
  }

  /**
   * Cancels current voice speech playback.
   */
  stopSpeaking() {
    if (this.synth) {
      this.synth.cancel();
    }
  }

  /**
   * Initializes Web Audio Context for zero-latency audio chimes.
   */
  initAudioContext() {
    if (!this.audioCtx && typeof window !== 'undefined') {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        this.audioCtx = new AudioCtx();
      }
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  /**
   * Plays a success chime (soft harmonic 2-tone chime).
   */
  playSuccessSound() {
    if (!this.soundEffectsEnabled) return;
    this.initAudioContext();
    if (!this.audioCtx) return;

    const now = this.audioCtx.currentTime;
    // Tone 1
    const osc1 = this.audioCtx.createOscillator();
    const gain1 = this.audioCtx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(587.33, now); // D5
    gain1.gain.setValueAtTime(0.12, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc1.connect(gain1);
    gain1.connect(this.audioCtx.destination);
    osc1.start(now);
    osc1.stop(now + 0.15);

    // Tone 2
    const osc2 = this.audioCtx.createOscillator();
    const gain2 = this.audioCtx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(880, now + 0.1); // A5
    gain2.gain.setValueAtTime(0.15, now + 0.1);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    osc2.connect(gain2);
    gain2.connect(this.audioCtx.destination);
    osc2.start(now + 0.1);
    osc2.stop(now + 0.35);
  }

  /**
   * Plays an error alert chime (gentle low 2-tone warning).
   */
  playErrorSound() {
    if (!this.soundEffectsEnabled) return;
    this.initAudioContext();
    if (!this.audioCtx) return;

    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(320, now);
    osc.frequency.linearRampToValueAtTime(220, now + 0.22);
    gain.gain.setValueAtTime(0.15, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.25);
  }

  /**
   * Plays a simple beep tone.
   */
  playBeep(freq = 440, duration = 0.1, type = 'sine') {
    if (!this.soundEffectsEnabled) return;
    this.initAudioContext();
    if (!this.audioCtx) return;

    const now = this.audioCtx.currentTime;
    const osc = this.audioCtx.createOscillator();
    const gain = this.audioCtx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.audioCtx.destination);
    osc.start(now);
    osc.stop(now + duration);
  }
}

if (typeof window !== 'undefined') {
  window.VoiceEngine = VoiceEngine;
}
if (typeof module !== 'undefined' && module.exports) {
  module.exports = VoiceEngine;
}
