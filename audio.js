// ===== SAVAGE RUN — Audio System =====

const AudioManager = {
    ctx: null,
    masterGain: null,
    sounds: {},
    initialized: false,

    init() {
        try {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = 0.5;
            this.masterGain.connect(this.ctx.destination);
            this.initialized = true;
        } catch (e) {
            console.warn('Web Audio not supported');
        }
    },

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
    },

    // Generate heartbeat sound
    playHeartbeat(intensity) {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        // Double thump
        for (let i = 0; i < 2; i++) {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.setValueAtTime(60 + i * 10, now);
            osc.frequency.exponentialRampToValueAtTime(30, now + 0.15 + i * 0.12);
            gain.gain.setValueAtTime(0.3 * intensity, now + i * 0.12);
            gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3 + i * 0.12);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now + i * 0.12);
            osc.stop(now + 0.5);
        }
    },

    // Play breathing sound
    playBreathing(intensity) {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        // Filtered noise for breathing
        const bufferSize = ctx.sampleRate * 0.4;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * 0.3;
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 800;
        filter.Q.value = 2;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.15 * intensity, now + 0.1);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.35);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        source.start(now);
    },

    // Predator growl
    playGrowl(pan) {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();
        const panner = ctx.createStereoPanner();

        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(80, now);
        osc1.frequency.linearRampToValueAtTime(50, now + 0.5);
        osc2.type = 'square';
        osc2.frequency.setValueAtTime(45, now);
        osc2.frequency.linearRampToValueAtTime(30, now + 0.5);

        gain.gain.setValueAtTime(0.25, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.8);

        panner.pan.value = Utils.clamp(pan || 0, -1, 1);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 300;

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(panner);
        panner.connect(this.masterGain);

        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 0.9);
        osc2.stop(now + 0.9);
    },

    // Predator snapping jaws
    playSnapping(pan) {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const panner = ctx.createStereoPanner();

        osc.type = 'square';
        osc.frequency.setValueAtTime(800, now);
        osc.frequency.exponentialRampToValueAtTime(100, now + 0.1);

        gain.gain.setValueAtTime(0.3, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
        
        panner.pan.value = Utils.clamp(pan || 0, -1, 1);

        osc.connect(gain);
        gain.connect(panner);
        panner.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.15);
    },

    // Heavy predator panting
    playPanting(intensity) {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const bufferSize = ctx.sampleRate * 0.4;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * 0.4;
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.frequency.value = 600;
        filter.Q.value = 1;
        
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.2 * intensity, now + 0.05);
        gain.gain.linearRampToValueAtTime(0.001, now + 0.25);
        
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        source.start(now);
    },

    // Predator roar
    playRoar() {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        const gain = ctx.createGain();

        osc1.type = 'sawtooth';
        osc1.frequency.setValueAtTime(150, now);
        osc1.frequency.exponentialRampToValueAtTime(60, now + 1.2);
        
        osc2.type = 'square';
        osc2.frequency.setValueAtTime(100, now);
        osc2.frequency.exponentialRampToValueAtTime(40, now + 1.2);

        gain.gain.setValueAtTime(0.4, now);
        gain.gain.linearRampToValueAtTime(0.6, now + 0.2);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.5);

        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 1500;

        osc1.connect(filter);
        osc2.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        
        osc1.start(now);
        osc2.start(now);
        osc1.stop(now + 1.5);
        osc2.stop(now + 1.5);
    },

    // Impact / collision sound
    playImpact() {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(200, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 0.15);
        gain.gain.setValueAtTime(0.4, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.25);
    },

    // Power-up pickup sound
    playPowerup() {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        [400, 500, 700, 900].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.15, now + i * 0.07);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.15);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now + i * 0.07);
            osc.stop(now + i * 0.07 + 0.2);
        });
    },

    // Jump whoosh
    playJump() {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(600, now + 0.15);
        gain.gain.setValueAtTime(0.1, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 0.25);
    },

    // Slide sound
    playSlide() {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const bufferSize = ctx.sampleRate * 0.3;
        const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * 0.2;
        }
        const source = ctx.createBufferSource();
        source.buffer = buffer;
        const filter = ctx.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = 2000;
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.2, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
        source.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        source.start(now);
    },

    // Victory fanfare
    playVictory() {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        [523, 659, 784, 1047].forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0.2, now + i * 0.15);
            gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.15 + 0.4);
            osc.connect(gain);
            gain.connect(this.masterGain);
            osc.start(now + i * 0.15);
            osc.stop(now + i * 0.15 + 0.5);
        });
    },

    // Defeat sound
    playDefeat() {
        if (!this.initialized) return;
        const ctx = this.ctx;
        const now = ctx.currentTime;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(300, now);
        osc.frequency.exponentialRampToValueAtTime(50, now + 1.0);
        gain.gain.setValueAtTime(0.15, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.2);
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(800, now);
        filter.frequency.exponentialRampToValueAtTime(100, now + 1.0);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(this.masterGain);
        osc.start(now);
        osc.stop(now + 1.5);
    },

    // Ambient drone for environment
    startAmbient(mapType) {
        if (!this.initialized) return;
        this.stopAmbient();
        const ctx = this.ctx;
        const gain = ctx.createGain();
        gain.gain.value = 0.04;
        gain.connect(this.masterGain);

        const osc1 = ctx.createOscillator();
        const osc2 = ctx.createOscillator();
        osc1.type = 'sine';
        osc2.type = 'sine';

        if (mapType === 'jungle') {
            osc1.frequency.value = 80;
            osc2.frequency.value = 120;
        } else if (mapType === 'ruins') {
            osc1.frequency.value = 60;
            osc2.frequency.value = 90;
        } else {
            osc1.frequency.value = 50;
            osc2.frequency.value = 75;
        }

        osc1.connect(gain);
        osc2.connect(gain);
        osc1.start();
        osc2.start();
        this._ambientOscs = [osc1, osc2];
        this._ambientGain = gain;
    },

    stopAmbient() {
        if (this._ambientOscs) {
            this._ambientOscs.forEach(o => { try { o.stop(); } catch(e){} });
            this._ambientOscs = null;
        }
        if (this._ambientGain) {
            try { this._ambientGain.disconnect(); } catch(e){}
            this._ambientGain = null;
        }
    }
};
