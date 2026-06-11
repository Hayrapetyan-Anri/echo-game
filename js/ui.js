'use strict';

// Immediate-mode canvas UI: screens rebuild their hit zones every frame,
// the pointer handler tests against the zones of the last rendered frame.
const UI = {
  buttons: [],

  begin(){
    this.buttons.length = 0;
  },

  zone(x, y, w, h, action, disabled){
    // Hover uses the raw pointer so touch hover and tap agree (the gameplay
    // aim in Input.mouse is offset upward on touch).
    const m = Input.ui;
    const hover = !disabled && m.x >= x && m.x <= x + w && m.y >= y && m.y <= y + h;
    this.buttons.push({ x, y, w, h, action, disabled });
    return hover;
  },

  button(o){
    const hover = this.zone(o.x, o.y, o.w, o.h, o.action, o.disabled);
    drawButton(o, hover);
    return hover;
  },

  click(x, y){
    for(const b of this.buttons){
      if(!b.disabled && x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h){
        AudioSys.click();
        b.action();
        return true;
      }
    }
    return false;
  },
};

function text(str, x, y, size, alpha, weight, color, align){
  ctx.font = `${weight || 200} ${size}px "Helvetica Neue", Helvetica, Arial, sans-serif`;
  ctx.textAlign = align || 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = color || `rgba(235,242,255,${alpha})`;
  ctx.fillText(str, x, y);
}

function drawButton(b, hover){
  const a = b.disabled ? 0.35 : 1;
  const accent = b.accent !== undefined ? b.accent : 195;
  // Hover lifts the visual only; the hit zone stays where it was registered.
  const x = hover ? b.x - 3 : b.x, y = hover ? b.y - 2 : b.y;
  const w = hover ? b.w + 6 : b.w, h = hover ? b.h + 4 : b.h;
  pathRound(ctx, x, y, w, h, 12);
  ctx.fillStyle = hover ? 'rgba(28,42,72,0.88)' : 'rgba(12,18,36,0.75)';
  ctx.fill();
  ctx.strokeStyle = `hsla(${accent},90%,65%,${(hover ? 0.95 : 0.45) * a})`;
  ctx.lineWidth = hover ? 2 : 1.2;
  ctx.stroke();
  if(b.sub){
    text(b.label, x + w / 2, y + h / 2 - 10, 18, 0.95 * a, 400);
    text(b.sub, x + w / 2, y + h / 2 + 15, 12, 0.55 * a, 300);
  } else {
    text(b.label, x + w / 2, y + h / 2, 18, 0.95 * a, 400);
  }
}

function renderMuteButton(){
  const label = SAVE.muted ? 'sound off (M)' : 'sound on (M)';
  const w = 110, h = 30, x = 18, y = vh - 44;
  const hover = UI.zone(x, y, w, h, () => { AudioSys.setMuted(!SAVE.muted); }, false);
  text(label, x + w / 2, y + h / 2, 12, hover ? 0.8 : 0.35, 300);
}

// A precise cursor for screens with buttons. During play the comet is the cursor.
function renderCursor(){
  const m = Input.mouse;
  ctx.strokeStyle = 'rgba(235,245,255,0.65)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(m.x, m.y, 7, 0, 7); ctx.stroke();
  ctx.fillStyle = 'rgba(235,245,255,0.9)';
  ctx.beginPath(); ctx.arc(m.x, m.y, 1.8, 0, 7); ctx.fill();
}

// Ambient wisps drifting behind the menu.
const WISPS = [
  { fx: 0.11, fy: 0.13, px: 0.0, py: 0.0, hue: 190, pts: [] },
  { fx: 0.18, fy: 0.08, px: 2.4, py: 1.7, hue: 330, pts: [] },
  { fx: 0.09, fy: 0.16, px: 4.8, py: 3.4, hue: 48,  pts: [] },
];
function renderWisps(){
  ctx.globalCompositeOperation = 'lighter';
  for(const w of WISPS){
    const x = vw * (0.5 + 0.38 * Math.sin(tNow * w.fx + w.px));
    const y = vh * (0.5 + 0.34 * Math.sin(tNow * w.fy + w.py));
    w.pts.push({ x, y });
    if(w.pts.length > 26) w.pts.shift();
    FX.drawTrail(w.pts, w.hue, 0.16, 4);
    FX.glowDot(x, y, 3, w.hue, 0.3);
  }
  ctx.globalCompositeOperation = 'source-over';
}

function unlockProgress(sk){
  const u = sk.unlock;
  if(u.type === 'best') return Math.min(SAVE.bestAny, u.n) + '/' + u.n;
  if(u.type === 'lights') return Math.min(SAVE.totalOrbs, u.n) + '/' + u.n;
  if(u.type === 'dailies') return Math.min(SAVE.dailiesCompleted, u.n) + '/' + u.n;
  return '';
}

// Skin card with a live orbiting comet preview. Returns hover state.
function drawSkinCard(sk, x, y, w, h){
  const unlocked = skinUnlocked(sk);
  const selected = SAVE.skin === sk.id;
  const hover = UI.zone(x, y, w, h, () => {
    if(skinUnlocked(sk)){
      SAVE.skin = sk.id;
      persistSave();
    }
  }, false);
  pathRound(ctx, x, y, w, h, 12);
  ctx.fillStyle = hover && unlocked ? 'rgba(26,38,66,0.85)' : 'rgba(10,16,32,0.7)';
  ctx.fill();
  const hu = skinHue(sk, tNow), sa = skinSat(sk);
  ctx.strokeStyle = selected
    ? `hsla(${hu},${sa}%,70%,0.95)`
    : unlocked ? `hsla(${hu},${sa}%,60%,${hover ? 0.7 : 0.3})` : 'rgba(140,150,180,0.2)';
  ctx.lineWidth = selected ? 2 : 1.2;
  ctx.stroke();

  const cxx = x + w / 2, cyy = y + h / 2 - 8;
  if(unlocked){
    const ang = tNow * 2.2 + sk.id.charCodeAt(0);
    const R = Math.min(15, h * 0.18);
    ctx.globalCompositeOperation = 'lighter';
    const pts = [];
    for(let k = 9; k >= 0; k--){
      const a2 = ang - k * 0.22;
      pts.push({ x: cxx + Math.cos(a2) * R, y: cyy + Math.sin(a2) * R * 0.8 });
    }
    FX.drawTrail(pts, hu, 0.55, 5, sa);
    FX.glowDot(cxx + Math.cos(ang) * R, cyy + Math.sin(ang) * R * 0.8, 4, hu, 1, sa);
    ctx.globalCompositeOperation = 'source-over';
  } else {
    // Padlock.
    ctx.fillStyle = 'rgba(140,150,180,0.3)';
    ctx.fillRect(cxx - 5, cyy - 3, 10, 8);
    ctx.strokeStyle = 'rgba(140,150,180,0.45)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(cxx, cyy - 3, 4, Math.PI, 0); ctx.stroke();
    const prog = unlockProgress(sk);
    if(prog) text(prog, cxx, cyy + 16, 10, 0.45, 300);
  }
  text(sk.name, cxx, y + h - 13, 10, unlocked ? 0.75 : 0.35, 400);
  return hover;
}

function renderMenu(){
  renderWisps();
  const cx = vw / 2;
  const compact = vh < 620;

  // Vertical flow layout so nothing overlaps at small window sizes.
  let y = clamp(vh * 0.13, 48, 140);
  const titleSize = Math.min(92, vw * 0.1, vh * 0.17);
  const tSk = currentSkin();
  ctx.save();
  ctx.shadowColor = `hsla(${skinHue(tSk, tNow)},90%,70%,0.8)`;
  ctx.shadowBlur = 38;
  text('E C H O', cx, y, titleSize, 0.95, 100);
  ctx.restore();
  y += titleSize * 0.5 + 26;
  text('outrun your past lives', cx, y, 18, 0.55, 300);
  y += compact ? 30 : 42;

  // Mode buttons.
  const stack = vw < 680;
  const bw = stack ? Math.min(320, vw - 80) : 280;
  const bh = compact ? 64 : 84;
  const gap = 26;
  const key = dateKeyUTC();
  const dBest = SAVE.dailyBest[key] || 0;
  const dSub = 'day #' + dailyNumber()
    + (dBest ? ' · best ' + dBest : ' · new today')
    + (SAVE.dailiesDone[key] ? ' ✓' : '');
  UI.button({
    x: stack ? cx - bw / 2 : cx - bw - gap / 2, y, w: bw, h: bh,
    label: 'ENDLESS', sub: 'best ' + SAVE.best, accent: 195,
    action(){ Game.startRun('endless'); }
  });
  UI.button({
    x: stack ? cx - bw / 2 : cx + gap / 2, y: stack ? y + bh + 14 : y, w: bw, h: bh,
    label: 'DAILY CHALLENGE', sub: dSub, accent: 48,
    action(){ Game.startRun('daily'); }
  });
  y += bh + (stack ? bh + 14 : 0);

  // Trails: live preview cards when there is room, compact dots otherwise.
  y += compact ? 28 : 44;
  text('TRAILS', cx, y, 13, 0.4, 400);
  y += compact ? 26 : 34;
  let hintTxt = '';
  const perRow = vw >= 720 ? 6 : 3;
  const cardW = 94, gapC = 12;
  const cardH = vh >= 700 ? 92 : 74;
  const rows = Math.ceil(SKINS.length / perRow);
  const need = rows * cardH + (rows - 1) * 10;
  const useCards = (vh - y) > need + 110;
  if(useCards){
    const rowW = perRow * cardW + (perRow - 1) * gapC;
    SKINS.forEach((sk, i) => {
      const row = Math.floor(i / perRow), col = i % perRow;
      const x = cx - rowW / 2 + col * (cardW + gapC);
      const cy = y + row * (cardH + 10);
      if(drawSkinCard(sk, x, cy, cardW, cardH)){
        hintTxt = skinUnlocked(sk) ? sk.name : sk.name + ': ' + sk.hint;
      }
    });
    y += need + 26;
  } else {
    const n = SKINS.length, gapS = 62, x0 = cx - (n - 1) * gapS / 2;
    SKINS.forEach((sk, i) => {
      const x = x0 + i * gapS;
      const unlocked = skinUnlocked(sk);
      const selected = SAVE.skin === sk.id;
      const hover = UI.zone(x - 22, y - 22, 44, 44, () => {
        if(skinUnlocked(sk)){
          SAVE.skin = sk.id;
          persistSave();
        }
      }, false);
      const h = skinHue(sk, tNow), s = skinSat(sk);
      if(unlocked){
        FX.glowDot(x, y, 7, h, hover || selected ? 1 : 0.7, s);
      } else {
        ctx.fillStyle = 'rgba(110,120,145,0.18)';
        ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fill();
        ctx.strokeStyle = 'rgba(150,160,190,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, 12, 0, 7); ctx.stroke();
      }
      if(selected && unlocked){
        ctx.strokeStyle = `hsla(${h},${s}%,75%,0.9)`;
        ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(x, y, 14, 0, 7); ctx.stroke();
      }
      if(hover) hintTxt = unlocked ? sk.name : sk.name + ': ' + sk.hint;
    });
    y += 32;
  }
  if(!hintTxt) hintTxt = currentSkin().name;
  text(hintTxt.toLowerCase(), cx, y, 13, 0.45, 300);

  // Bottom block only if it will not collide with the flow above.
  if(vh - 132 > y + 20){
    text('glide with your trackpad. collect the light.', cx, vh - 132, 14, 0.5, 300);
    text('every light spawns an echo of your exact path. never touch your past.', cx, vh - 108, 14, 0.5, 300);
    text(
      'lights ' + SAVE.totalOrbs + ' · runs ' + SAVE.runs +
      ' · close calls ' + SAVE.closeCalls + ' · time ' + fmtPlayTime(SAVE.playTime),
      cx, vh - 64, 12, 0.35, 300
    );
  }
  renderMuteButton();
}

function renderHud(){
  const pop = 1 + Game.scorePop * 0.2;
  text(String(Game.score), vw / 2, 64, 56 * pop, 0.9, 100);
  let sub;
  if(Game.mode === 'daily'){
    const done = Game.score >= CFG.DAILY_TARGET || SAVE.dailiesDone[Game.dailyKey];
    sub = 'daily #' + Game.dailyNum + (done ? ' · goal reached ✓' : ' · goal ' + CFG.DAILY_TARGET);
  } else {
    sub = 'endless · best ' + Math.max(SAVE.best, Game.score);
  }
  text(sub, vw / 2, 104, 13, 0.4, 300);

  // Pause control so touch players can pause deliberately.
  const ps = 34, px = vw - ps - 16, py = 16;
  const hov = UI.zone(px, py, ps, ps, () => Game.pause('manual'), false);
  ctx.fillStyle = `rgba(235,242,255,${hov ? 0.8 : 0.35})`;
  ctx.fillRect(px + 10, py + 9, 4, 16);
  ctx.fillRect(px + 20, py + 9, 4, 16);

  renderMuteButton();
}

function renderPaused(){
  ctx.fillStyle = 'rgba(2,3,10,0.55)';
  ctx.fillRect(0, 0, vw, vh);
  const cx = vw / 2;
  text('PAUSED', cx, vh * 0.36, 44, 0.9, 100);
  let why = '';
  if(Game.pauseReason === 'cursor') why = 'auto paused: the cursor left the window';
  else if(Game.pauseReason === 'hidden') why = 'auto paused: the tab was hidden';
  if(why) text(why, cx, vh * 0.36 + 44, 14, 0.45, 300);
  const by = vh * 0.36 + (why ? 76 : 56);
  const bw = 170, bh = 46;
  UI.button({ x: cx - bw - 8, y: by, w: bw, h: bh, label: 'RESUME', accent: 195,
    action(){ Game.resume(); } });
  UI.button({ x: cx + 8, y: by, w: bw, h: bh, label: 'MENU', accent: 220,
    action(){ Game.toMenu(); } });
  text('or click anywhere to resume', cx, by + bh + 28, 13, 0.35, 300);
  renderMuteButton();
}

function renderDying(){
  const a = Math.max(0, 0.5 - Game.dyingT * 2);
  if(a > 0){
    ctx.fillStyle = `rgba(255,235,245,${a})`;
    ctx.fillRect(0, 0, vw, vh);
  }
}

function renderDead(){
  ctx.fillStyle = 'rgba(2,3,10,0.55)';
  ctx.fillRect(0, 0, vw, vh);
  const cx = vw / 2;
  const compact = vh < 640;

  let y = vh * (compact ? 0.07 : 0.12);
  text(Game.mode === 'daily' ? 'DAILY #' + Game.dailyNum : 'ENDLESS', cx, y, 14, 0.45, 400);
  y += compact ? 30 : 40;
  text('SCORE', cx, y, 15, 0.5, 300);
  y += compact ? 46 : 64;
  text(String(Game.score), cx, y, compact ? 60 : 88, 0.95, 100);
  y += compact ? 48 : 64;

  let line, isRecord = false;
  if(Game.mode === 'endless'){
    isRecord = Game.newBest;
    line = isRecord ? 'new best' : 'best ' + SAVE.best;
  } else {
    const key = Game.dailyKey;
    isRecord = Game.newDailyBest;
    line = isRecord ? 'new daily best' : 'daily best ' + (SAVE.dailyBest[key] || 0);
    if(Game.dailyJustDone) line += ' · challenge complete';
    else if(!SAVE.dailiesDone[key]) line += ' · goal ' + CFG.DAILY_TARGET;
  }
  text(line, cx, y, 16, isRecord ? 0.9 : 0.5, 300,
    isRecord ? 'rgba(255,215,120,0.95)' : undefined);
  y += compact ? 34 : 48;

  const bw = 270, bh = compact ? 48 : 56;
  if(Game.mode === 'endless' && !Game.usedContinue){
    UI.button({
      x: cx - bw / 2, y, w: bw, h: bh,
      label: 'CONTINUE RUN', sub: 'one per run · keeps your score', accent: 48,
      action(){ Game.continueRun(); }
    });
    y += bh + (compact ? 12 : 16);
  }
  UI.button({
    x: cx - bw / 2, y, w: bw, h: bh,
    label: Game.mode === 'daily' ? 'RETRY DAILY' : 'RUN AGAIN', accent: 195,
    action(){ Game.startRun(Game.mode); }
  });
  y += bh + (compact ? 12 : 16);
  UI.button({
    x: cx - bw / 2, y, w: bw, h: compact ? 38 : 42,
    label: 'MENU', accent: 220,
    action(){ Game.toMenu(); }
  });

  if(vw > 980 && SAVE.lb.length){
    const lx = cx - 420;
    text('BEST RUNS', lx, vh * 0.4, 13, 0.4, 400);
    SAVE.lb.forEach((e, i) => {
      text((i + 1) + '.  ' + e.s + '  ·  ' + fmtDateKey(e.d), lx, vh * 0.4 + 34 + i * 28, 14, 0.55, 300);
    });
  }
  renderMuteButton();
}
