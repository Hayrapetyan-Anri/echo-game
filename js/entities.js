'use strict';

const Player = {
  x: 0, y: 0,
  trail: [],

  reset(x, y){
    this.x = x; this.y = y;
    this.trail.length = 0;
  },

  update(dt){
    const k = 1 - Math.exp(-12 * dt); // framerate-independent smoothing
    this.x += (Input.mouse.x - this.x) * k;
    this.y += (Input.mouse.y - this.y) * k;
    this.trail.push({ x: this.x, y: this.y });
    if(this.trail.length > CFG.PLAYER_TRAIL) this.trail.shift();
  },

  render(){
    const sk = currentSkin();
    const h = skinHue(sk, tNow), s = skinSat(sk);
    let inten = 1;
    if(Game.invuln > 0) inten = 0.45 + 0.55 * Math.abs(Math.sin(tNow * 18));
    FX.drawTrail(this.trail, h, 0.5, 8, s);
    FX.glowDot(this.x, this.y, 7, h, inten, s);
    if(Game.invuln > 0){
      ctx.strokeStyle = `hsla(${h},${s}%,80%,${0.25 + 0.2 * Math.sin(tNow * 10)})`;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(this.x, this.y, 22, 0, 7); ctx.stroke();
    }
  },
};

// An echo replays a recorded segment of the player's path, ping-pong, forever.
class Ghost {
  constructor(path, speed){
    this.path = path;
    this.idx = 0;
    this.dir = 1;
    this.speed = speed;
    this.age = 0;
    this.hue = 320 + Math.random() * 30;
    this.trail = [];
    this.closeIn = false;   // inside the close-call band right now
    this.closeUsed = false; // close call already granted; re-arms on each collect
    this.x = path[0].x;
    this.y = path[0].y;
    this.px = this.x;       // previous frame position, for swept collision
    this.py = this.y;
  }

  update(dt){
    this.age += dt;
    this.px = this.x;
    this.py = this.y;
    const n = this.path.length;
    if(n > 1){
      this.idx += this.dir * this.speed * dt * 60;
      if(this.idx >= n - 1){ this.idx = n - 1; this.dir = -1; }
      if(this.idx <= 0){ this.idx = 0; this.dir = 1; }
      const i0 = Math.floor(this.idx);
      const i1 = Math.min(i0 + 1, n - 1);
      const f = this.idx - i0;
      this.x = this.path[i0].x + (this.path[i1].x - this.path[i0].x) * f;
      this.y = this.path[i0].y + (this.path[i1].y - this.path[i0].y) * f;
    }
    this.trail.push({ x: this.x, y: this.y });
    if(this.trail.length > CFG.GHOST_TRAIL) this.trail.shift();
  }

  render(){
    let alpha = 1;
    if(this.age < CFG.GRACE) alpha = Math.sin(this.age * 22) > 0 ? 0.45 : 0.12;
    FX.drawTrail(this.trail, this.hue, 0.4 * alpha, 6);
    FX.glowDot(this.x, this.y, 6.5, this.hue, alpha);
  }
}
