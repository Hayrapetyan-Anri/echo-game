'use strict';

// Tiny WebAudio synth. Created lazily on the first user gesture.
const AudioSys = {
  ctx: null,
  master: null,
  droneGain: null,

  ensure(){
    if(!this.ctx){
      const AC = window.AudioContext || window.webkitAudioContext;
      if(!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = SAVE.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
      this.startDrone();
    }
    if(this.ctx.state === 'suspended') this.ctx.resume();
  },

  // Ramps must be anchored at the current value first; otherwise WebAudio
  // interpolates from the last scheduled event, which may be minutes old.
  _ramp(param, target, dur){
    const t = this.ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setValueAtTime(param.value, t);
    param.linearRampToValueAtTime(target, t + dur);
  },

  setMuted(m){
    SAVE.muted = m;
    persistSave();
    if(this.ctx && this.master) this._ramp(this.master.gain, m ? 0 : 1, 0.08);
  },

  tone(freq, dur, type, vol, delay = 0, sweepTo = null){
    if(!this.ctx) return;
    const t0 = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if(sweepTo) o.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0008, t0 + dur);
    o.connect(g); g.connect(this.master);
    o.start(t0); o.stop(t0 + dur + 0.02);
  },

  // Very quiet ambient pad so the void does not feel dead.
  startDrone(){
    const c = this.ctx;
    this.droneGain = c.createGain();
    this.droneGain.gain.value = 0.012;
    this.droneGain.connect(this.master);
    [55, 82.41].forEach((f, i) => {
      const o = c.createOscillator();
      o.type = 'sine';
      o.frequency.value = f;
      o.detune.value = i ? 4 : -3;
      o.connect(this.droneGain);
      o.start();
    });
    const lfo = c.createOscillator(), lg = c.createGain();
    lfo.frequency.value = 0.07;
    lg.gain.value = 0.006;
    lfo.connect(lg);
    lg.connect(this.droneGain.gain);
    lfo.start();
  },

  setDrone(level){
    if(this.ctx && this.droneGain) this._ramp(this.droneGain.gain, level, 1.2);
  },

  collect(score){
    const SCALE = [523.25, 587.33, 659.25, 783.99, 880]; // C major pentatonic
    const mult = [1, 1.5, 2][Math.floor(score / 5) % 3];
    const f = SCALE[score % 5] * mult;
    this.tone(f, 0.18, 'sine', 0.2);
    this.tone(f * 2, 0.28, 'sine', 0.06, 0.05);
  },
  close(){
    this.tone(1318.5, 0.09, 'sine', 0.12);
    this.tone(1760, 0.12, 'sine', 0.05, 0.03);
  },
  death(){
    this.tone(440, 0.7, 'sawtooth', 0.2, 0, 55);
    this.tone(70, 0.8, 'sine', 0.28, 0, 28);
  },
  ghost(){
    this.tone(180, 0.3, 'triangle', 0.09, 0.1, 70);
  },
  unlock(){
    [659.25, 830.61, 987.77].forEach((f, i) => this.tone(f, 0.22, 'sine', 0.14, i * 0.09));
  },
  continueSnd(){
    this.tone(220, 0.5, 'sine', 0.18, 0, 880);
    this.tone(110, 0.4, 'triangle', 0.1);
  },
  click(){
    this.tone(740, 0.05, 'sine', 0.07);
  },
  start(){
    this.tone(523.25, 0.15, 'sine', 0.12);
    this.tone(659.25, 0.2, 'sine', 0.1, 0.07);
  },
};
