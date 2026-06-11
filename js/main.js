'use strict';

const canvas = document.getElementById('c');
const ctx = canvas.getContext('2d');
let dpr = Math.min(window.devicePixelRatio || 1, 2);
let vw = innerWidth, vh = innerHeight;
let tNow = 0;

const Input = {
  mouse: { x: innerWidth / 2, y: innerHeight / 2 }, // gameplay aim (touch offset)
  ui: { x: innerWidth / 2, y: innerHeight / 2 },    // raw pointer, drives UI hover
};

function resize(){
  // Re-read dpr: the window may move between monitors with different density.
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  vw = innerWidth; vh = innerHeight;
  canvas.width = vw * dpr;
  canvas.height = vh * dpr;
  canvas.style.width = vw + 'px';
  canvas.style.height = vh + 'px';
  // Keep the live orb reachable when the window shrinks mid-run.
  if(Game.orb){
    Game.orb.x = clamp(Game.orb.x, 70, Math.max(70, vw - 70));
    Game.orb.y = clamp(Game.orb.y, 70, Math.max(70, vh - 70));
  }
}
addEventListener('resize', resize);
resize();

addEventListener('pointermove', e => {
  Input.ui.x = e.clientX;
  Input.ui.y = e.clientY;
  Input.mouse.x = e.clientX;
  // On touch the finger hides the comet; aim above it, but only during play
  // so menu taps still point at what the finger touches.
  const off = (e.pointerType === 'touch' && Game.state === 'playing') ? 70 : 0;
  Input.mouse.y = e.clientY - off;
});

addEventListener('pointerdown', e => {
  AudioSys.ensure();
  Input.ui.x = e.clientX;
  Input.ui.y = e.clientY;
  if(Game.state === 'dead' && performance.now() - Game.deathAt < 500) return;
  if(UI.click(e.clientX, e.clientY)) return;
  if(Game.state === 'paused') Game.resume();
});

addEventListener('keydown', e => {
  if(e.key === 'm' || e.key === 'M') AudioSys.setMuted(!SAVE.muted);
  if(e.key === 'Escape'){
    if(Game.state === 'playing') Game.pause('manual');
    else if(Game.state === 'paused' || Game.state === 'dead') Game.toMenu();
  }
});

// Losing sight of the cursor must never kill a run.
document.addEventListener('visibilitychange', () => {
  if(document.hidden) Game.pause('hidden');
});
document.documentElement.addEventListener('mouseleave', () => Game.pause('cursor'));

let last = performance.now();
function frame(ts){
  const dt = Math.min((ts - last) / 1000, 0.05);
  last = ts;
  tNow = ts / 1000;
  Game.update(dt);
  Game.render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
