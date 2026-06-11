'use strict';

const Game = {
  state: 'menu',          // menu | playing | paused | dying | dead
  mode: 'endless',        // endless | daily
  score: 0,
  ghosts: [],
  orb: null,
  orbArmed: false,        // must leave the orb radius once before collecting
  segment: [],            // recorded player path since the last collect
  usedContinue: false,
  invuln: 0,
  runTime: 0,
  dyingT: 0,
  scorePop: 0,
  rng: Math.random,
  newBest: false,
  newDailyBest: false,
  dailyJustDone: false,
  pauseReason: 'manual',
  runIsBest: false,
  runIsDailyBest: false,
  dailyKey: 0,            // captured at startRun so a run crossing midnight
  dailyNum: 0,            // UTC still credits the day it was started on
  deathAt: 0,
  _committed: false,      // this run already wrote runs/lb once (pre-continue death)
  _lbEntry: null,

  startRun(mode){
    this.mode = mode;
    this.state = 'playing';
    this.score = 0;
    this.ghosts = [];
    this.usedContinue = false;
    this.invuln = 0;
    this.runTime = 0;
    this.scorePop = 0;
    this.runIsBest = false;
    this.runIsDailyBest = false;
    this.dailyJustDone = false;
    this.newBest = false;
    this.newDailyBest = false;
    this._committed = false;
    this._lbEntry = null;
    this.dailyKey = dateKeyUTC();
    this.dailyNum = dailyNumber();
    // Daily mode draws all orb positions from a date-seeded sequence,
    // so the whole world races the same layout each day.
    this.rng = mode === 'daily' ? mulberry32(this.dailyKey) : Math.random;
    FX.clear();
    Player.reset(Input.mouse.x, Input.mouse.y);
    this.segment = [{ x: Player.x, y: Player.y }];
    this.spawnOrb();
    AudioSys.start();
    AudioSys.setDrone(0.03);
  },

  toMenu(){
    // Fold in time from an abandoned run; harmless after a death (runTime is 0).
    SAVE.playTime += this.runTime;
    this.runTime = 0;
    this.state = 'menu';
    this.ghosts = [];
    this.orb = null;
    FX.clear();
    AudioSys.setDrone(0.012);
    persistSave();
  },

  pause(reason){
    if(this.state === 'playing'){
      this.state = 'paused';
      this.pauseReason = reason || 'manual';
    }
  },

  resume(){
    if(this.state === 'paused'){
      this.state = 'playing';
      this.invuln = Math.max(this.invuln, CFG.RESUME_INVULN);
      // The cursor may have re-entered far from where it left; do not record
      // the jump or the next ghost would inherit a teleport line.
      const lastP = this.segment[this.segment.length - 1];
      if(lastP && Math.hypot(Player.x - lastP.x, Player.y - lastP.y) > 60){
        this.segment = [{ x: Player.x, y: Player.y }];
      }
    }
  },

  spawnOrb(){
    const m = 70;
    let x, y;
    if(this.mode === 'daily'){
      // Pure seeded sequence: exactly two draws per orb, no rejection,
      // so the sequence never diverges between players.
      x = m + this.rng() * (vw - 2 * m);
      y = m + this.rng() * (vh - 2 * m);
    } else {
      let pick = null;
      for(let i = 0; i < 60; i++){
        const px = m + Math.random() * (vw - 2 * m);
        const py = m + Math.random() * (vh - 2 * m);
        if(Math.hypot(px - Player.x, py - Player.y) < Math.min(vw, vh) * 0.3) continue;
        pick = { x: px, y: py };
        let dg = Infinity;
        for(const g of this.ghosts) dg = Math.min(dg, Math.hypot(px - g.x, py - g.y));
        if(dg > 110) break;
      }
      if(!pick) pick = { x: vw / 2, y: vh / 2 };
      x = pick.x; y = pick.y;
    }
    this.orb = { x, y, born: tNow };
    this.orbArmed = false;
  },

  // Monotone records are written the moment they are earned, so quitting to
  // the menu (or closing the tab) can never lose a best or a daily completion.
  commitProgress(){
    if(this.score > SAVE.bestAny) SAVE.bestAny = this.score;
    if(this.mode === 'endless'){
      if(this.score > SAVE.best){
        SAVE.best = this.score;
        this.runIsBest = true;
      }
    } else {
      const key = this.dailyKey;
      if(this.score > (SAVE.dailyBest[key] || 0)){
        SAVE.dailyBest[key] = this.score;
        this.runIsDailyBest = true;
      }
      if(this.score >= CFG.DAILY_TARGET && !SAVE.dailiesDone[key]){
        SAVE.dailiesDone[key] = true;
        SAVE.dailiesCompleted++;
        this.dailyJustDone = true;
        FX.toast('daily challenge complete');
      }
    }
  },

  collect(){
    this.score++;
    SAVE.totalOrbs++;
    this.scorePop = 1;
    AudioSys.collect(this.score);
    FX.burst(this.orb.x, this.orb.y, CFG.ORB_HUE, 26, 260);
    FX.floater('+1', this.orb.x, this.orb.y - 16);
    if(this.segment.length >= 8){
      const speed = 1 + Math.min((this.score - 1) * CFG.GHOST_SPEED_GAIN, CFG.GHOST_SPEED_MAX);
      this.ghosts.push(new Ghost(this.segment, speed));
      AudioSys.ghost();
    }
    // Each collect re-arms one close-call bonus per echo, so close calls
    // reward risky routing toward the orb instead of farming one ghost.
    for(const g of this.ghosts) g.closeUsed = false;
    this.segment = [{ x: Player.x, y: Player.y }];
    FX.shake(5, 14);
    this.spawnOrb();
    this.commitProgress();
    checkUnlocks();
  },

  closeCall(){
    this.score++;
    SAVE.closeCalls++;
    this.scorePop = Math.max(this.scorePop, 0.7);
    AudioSys.close();
    FX.floater('close +1', Player.x, Player.y - 26, 195);
    FX.burst(Player.x, Player.y, 195, 6, 130);
    this.commitProgress();
    checkUnlocks();
  },

  hit(){
    this.state = 'dying';
    this.dyingT = 0;
    AudioSys.death();
    const sk = currentSkin();
    FX.burst(Player.x, Player.y, skinHue(sk, tNow), 50, 420, skinSat(sk));
    FX.burst(Player.x, Player.y, 330, 30, 300);
    FX.shake(26, 30);
    AudioSys.setDrone(0.012);
  },

  finishDeath(){
    this.state = 'dead';
    this.deathAt = performance.now();
    // A continued run already committed runs/lb at its first death;
    // replace that commit instead of double counting.
    if(this._committed){
      SAVE.runs--;
      if(this._lbEntry){
        const i = SAVE.lb.indexOf(this._lbEntry);
        if(i >= 0) SAVE.lb.splice(i, 1);
        this._lbEntry = null;
      }
    }
    this._committed = true;
    SAVE.runs++;
    SAVE.playTime += this.runTime;
    this.runTime = 0;
    this.commitProgress();
    this.newBest = this.runIsBest;
    this.newDailyBest = this.runIsDailyBest;
    if(this.mode === 'endless' && this.score > 0){
      this._lbEntry = { s: this.score, d: dateKeyUTC() };
      SAVE.lb.push(this._lbEntry);
      SAVE.lb.sort((a, b) => b.s - a.s);
      SAVE.lb = SAVE.lb.slice(0, 5);
    }
    checkUnlocks();
    persistSave();
  },

  // One free second life per endless run. In a portal build this is where
  // the rewarded-ad gate goes (show ad, then call the body on reward).
  continueRun(){
    if(this.mode !== 'endless' || this.usedContinue || this.state !== 'dead') return;
    this.usedContinue = true;
    this.state = 'playing';
    this.invuln = CFG.CONTINUE_INVULN;
    for(const g of this.ghosts) g.age = 0; // everyone flickers harmless again
    this.segment = [{ x: Player.x, y: Player.y }];
    this.orbArmed = false; // the comet may sit on the orb; approach it fresh
    AudioSys.continueSnd();
    const sk = currentSkin();
    FX.burst(Player.x, Player.y, skinHue(sk, tNow), 40, 380, skinSat(sk));
    AudioSys.setDrone(0.03);
  },

  update(dt){
    Player.update(dt);
    FX.update(dt);
    if(this.state === 'playing'){
      this.runTime += dt;
      this.invuln = Math.max(0, this.invuln - dt);
      this.scorePop = Math.max(0, this.scorePop - dt * 3);
      this.segment.push({ x: Player.x, y: Player.y });
      if(this.segment.length > CFG.SEGMENT_CAP) this.segment.shift();
      if(this.orb){
        const od = Math.hypot(Player.x - this.orb.x, Player.y - this.orb.y);
        if(!this.orbArmed){
          if(od > CFG.COLLECT_DIST + 14) this.orbArmed = true;
        } else if(od < CFG.COLLECT_DIST){
          this.collect();
        }
      }
      for(const g of this.ghosts){
        g.update(dt);
        if(g.age <= CFG.GRACE || this.invuln > 0) continue;
        // Swept check: distance to the ghost's frame movement segment, so a
        // fast echo cannot tunnel through the player between two frames.
        const sweep = distToSegment(Player.x, Player.y, g.px, g.py, g.x, g.y);
        if(sweep < CFG.HIT_DIST){ this.hit(); break; }
        const d = Math.hypot(Player.x - g.x, Player.y - g.y);
        if(d < CFG.CLOSE_DIST){
          if(!g.closeIn){
            g.closeIn = true;
            if(!g.closeUsed){
              g.closeUsed = true;
              this.closeCall();
            }
          }
        } else if(d > CFG.CLOSE_RESET){
          g.closeIn = false;
        }
      }
    } else if(this.state === 'dying'){
      this.dyingT += dt;
      if(this.dyingT >= CFG.DYING_TIME) this.finishDeath();
    }
  },

  render(){
    const shx = (Math.random() * 2 - 1) * FX.shakeAmt;
    const shy = (Math.random() * 2 - 1) * FX.shakeAmt;
    ctx.setTransform(dpr, 0, 0, dpr, shx * dpr, shy * dpr);
    FX.renderBackground();
    ctx.globalCompositeOperation = 'lighter';

    const inRun = this.state !== 'menu';
    if(this.orb && inRun){
      const grow = clamp((tNow - this.orb.born) * 4, 0, 1);
      const pulse = 1 + 0.18 * Math.sin((tNow - this.orb.born) * 5);
      FX.glowDot(this.orb.x, this.orb.y, 9 * pulse * grow, CFG.ORB_HUE, 0.95 * grow);
    }
    if(inRun) for(const g of this.ghosts) g.render();
    if(this.state !== 'dying' && this.state !== 'dead') Player.render();
    FX.renderParticles();
    ctx.globalCompositeOperation = 'source-over';

    // UI is drawn without the shake transform so hit zones stay exact.
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    UI.begin();
    if(this.state === 'menu') renderMenu();
    else if(this.state === 'playing') renderHud();
    else if(this.state === 'paused') renderPaused();
    else if(this.state === 'dying') renderDying();
    else if(this.state === 'dead') renderDead();
    FX.renderOverlay();
    if(this.state === 'menu' || this.state === 'paused' || this.state === 'dead') renderCursor();
  },
};
