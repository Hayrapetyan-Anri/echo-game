'use strict';

// Particles, floaters, toasts, screen shake and glow draw helpers.
const FX = {
  particles: [],
  floaters: [],
  toasts: [],
  shakeAmt: 0,

  stars: Array.from({ length: 150 }, () => ({
    x: Math.random(), y: Math.random(),
    r: Math.random() * 1.4 + 0.3,
    p: Math.random() * Math.PI * 2,
    s: Math.random() * 1.5 + 0.4
  })),
  nebulae: Array.from({ length: 3 }, (_, i) => ({
    x: 0.2 + 0.3 * i,
    y: 0.25 + (i * 0.27) % 0.5,
    dp: i * 2.1,
    hueOff: i * 40 - 40
  })),

  clear(){
    this.particles.length = 0;
    this.floaters.length = 0;
  },

  burst(x, y, hue, n, power, sat = 100){
    for(let i = 0; i < n; i++){
      const a = Math.random() * Math.PI * 2;
      const v = (0.25 + Math.random() * 0.75) * power;
      this.particles.push({
        x, y,
        vx: Math.cos(a) * v, vy: Math.sin(a) * v,
        life: 0.5 + Math.random() * 0.7,
        maxLife: 1.2,
        r: 1 + Math.random() * 2.5,
        hue: hue + (Math.random() * 30 - 15),
        sat
      });
    }
  },

  floater(txt, x, y, hue = 48){
    this.floaters.push({ txt, x, y, life: 1, hue });
  },

  toast(txt){
    this.toasts.push({ txt, life: 3.2 });
  },

  shake(v, max = 30){
    this.shakeAmt = Math.min(this.shakeAmt + v, max);
  },

  update(dt){
    for(let i = this.particles.length - 1; i >= 0; i--){
      const p = this.particles[i];
      p.life -= dt;
      if(p.life <= 0){ this.particles.splice(i, 1); continue; }
      p.x += p.vx * dt; p.y += p.vy * dt;
      const fr = Math.pow(0.5, dt * 3);
      p.vx *= fr; p.vy *= fr;
    }
    for(let i = this.floaters.length - 1; i >= 0; i--){
      const f = this.floaters[i];
      f.life -= dt * 1.2;
      f.y -= 45 * dt;
      if(f.life <= 0) this.floaters.splice(i, 1);
    }
    for(let i = this.toasts.length - 1; i >= 0; i--){
      this.toasts[i].life -= dt;
      if(this.toasts[i].life <= 0) this.toasts.splice(i, 1);
    }
    this.shakeAmt *= Math.exp(-6 * dt);
  },

  renderBackground(){
    const bg = ctx.createLinearGradient(0, 0, 0, vh);
    bg.addColorStop(0, '#070b18');
    bg.addColorStop(1, '#03040a');
    ctx.fillStyle = bg;
    ctx.fillRect(-60, -60, vw + 120, vh + 120);

    for(const s of this.stars){
      const a = 0.12 + 0.3 * Math.abs(Math.sin(tNow * s.s + s.p));
      ctx.fillStyle = `rgba(200,220,255,${a})`;
      ctx.beginPath(); ctx.arc(s.x * vw, s.y * vh, s.r, 0, 7); ctx.fill();
    }

    // Faint drifting nebulae, tinted by the equipped trail. Their gradients are
    // cached as sprites; creating fullscreen gradients per frame is expensive.
    ctx.globalCompositeOperation = 'lighter';
    const sk = currentSkin();
    const baseHue = skinHue(sk, tNow);
    const sat = Math.min(skinSat(sk), 70);
    for(const n of this.nebulae){
      const cx = (n.x + 0.06 * Math.sin(tNow * 0.05 + n.dp)) * vw;
      const cy = (n.y + 0.05 * Math.cos(tNow * 0.04 + n.dp)) * vh;
      const R = Math.min(vw, vh) * 0.45;
      const spr = this._nebSprite((baseHue + n.hueOff + 360) % 360, sat);
      ctx.drawImage(spr, cx - R, cy - R, R * 2, R * 2);
    }
    ctx.globalCompositeOperation = 'source-over';
  },

  _nebSprites: {},
  _nebSprite(hue, sat){
    const key = (Math.round(hue / 8) * 8) + '_' + sat;
    let c = this._nebSprites[key];
    if(!c){
      c = document.createElement('canvas');
      c.width = c.height = 256;
      const g2 = c.getContext('2d');
      const grad = g2.createRadialGradient(128, 128, 0, 128, 128, 128);
      grad.addColorStop(0, `hsla(${hue},${sat}%,55%,0.05)`);
      grad.addColorStop(1, 'hsla(0,0%,0%,0)');
      g2.fillStyle = grad;
      g2.fillRect(0, 0, 256, 256);
      this._nebSprites[key] = c;
    }
    return c;
  },

  _glowSprites: {},
  _glowSprite(hue, sat){
    const key = (Math.round(hue / 4) * 4) + '_' + sat;
    let c = this._glowSprites[key];
    if(!c){
      c = document.createElement('canvas');
      c.width = c.height = 128;
      const g2 = c.getContext('2d');
      const grad = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
      grad.addColorStop(0, `hsla(${hue},${sat}%,95%,0.9)`);
      grad.addColorStop(0.25, `hsla(${hue},${sat}%,65%,0.55)`);
      grad.addColorStop(1, `hsla(${hue},${sat}%,50%,0)`);
      g2.fillStyle = grad;
      g2.fillRect(0, 0, 128, 128);
      this._glowSprites[key] = c;
    }
    return c;
  },

  glowDot(x, y, r, hue, intensity, sat = 100){
    // Cached sprite instead of a per-call gradient: at high scores dozens of
    // glows draw every frame and gradient allocation dominates the frame.
    const spr = this._glowSprite(((hue % 360) + 360) % 360, sat);
    ctx.globalAlpha = clamp(intensity, 0, 1);
    ctx.drawImage(spr, x - r * 5, y - r * 5, r * 10, r * 10);
    ctx.globalAlpha = 1;
    ctx.fillStyle = `hsla(${hue},${sat}%,97%,${intensity})`;
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill();
  },

  drawTrail(trail, hue, baseAlpha, width, sat = 100){
    // Three alpha bands of one polyline each, instead of a stroke per segment.
    const n = trail.length;
    if(n < 2) return;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const BANDS = 3;
    for(let b = 0; b < BANDS; b++){
      const i0 = Math.max(1, Math.floor(n * b / BANDS));
      const i1 = Math.floor(n * (b + 1) / BANDS);
      if(i1 <= i0 - 1) continue;
      const f = (b + 1) / BANDS;
      ctx.strokeStyle = `hsla(${hue},${sat}%,65%,${f * baseAlpha * 0.8})`;
      ctx.lineWidth = f * width * 0.8;
      ctx.beginPath();
      ctx.moveTo(trail[i0 - 1].x, trail[i0 - 1].y);
      for(let i = i0; i < i1; i++) ctx.lineTo(trail[i].x, trail[i].y);
      ctx.stroke();
    }
  },

  renderParticles(){
    for(const p of this.particles){
      const a = Math.max(p.life / p.maxLife, 0);
      ctx.fillStyle = `hsla(${p.hue},${p.sat}%,70%,${a})`;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
    }
  },

  // Screen-space text effects, drawn after the world transform is reset.
  renderOverlay(){
    for(const f of this.floaters){
      const a = Math.max(f.life, 0);
      text(f.txt, f.x, f.y, 20, a * 0.9, 300, `hsla(${f.hue},90%,75%,${a})`);
    }
    this.toasts.forEach((tt, i) => {
      const aIn = clamp((3.2 - tt.life) * 4, 0, 1);
      const aOut = clamp(tt.life * 1.5, 0, 1);
      const a = Math.min(aIn, aOut);
      const w = 250, h = 38, x = vw - w - 22, y = 64 + i * 48;
      pathRound(ctx, x, y, w, h, 10);
      ctx.fillStyle = `rgba(12,20,40,${0.8 * a})`;
      ctx.fill();
      ctx.strokeStyle = `hsla(48,90%,65%,${0.6 * a})`;
      ctx.lineWidth = 1;
      ctx.stroke();
      text(tt.txt, x + w / 2, y + h / 2, 13, 0.9 * a, 300);
    });
  },
};
