'use strict';

const SKINS = [
  { id: 'vapor',   name: 'VAPOR',   hue: 190,          unlock: { type: 'start' },           hint: 'default' },
  { id: 'ember',   name: 'EMBER',   hue: 16,           unlock: { type: 'best', n: 10 },     hint: 'reach score 10' },
  { id: 'aurora',  name: 'AURORA',  hue: 130,          unlock: { type: 'best', n: 25 },     hint: 'reach score 25' },
  { id: 'nebula',  name: 'NEBULA',  hue: 268,          unlock: { type: 'best', n: 40 },     hint: 'reach score 40' },
  { id: 'starlit', name: 'STARLIT', hue: 55, sat: 18,  unlock: { type: 'lights', n: 300 },  hint: 'collect 300 lights in total' },
  { id: 'prism',   name: 'PRISM',   prism: true,       unlock: { type: 'dailies', n: 3 },   hint: 'finish 3 daily challenges' },
];

function skinUnlocked(sk){
  const u = sk.unlock;
  if(u.type === 'start') return true;
  if(u.type === 'best') return SAVE.bestAny >= u.n; // any mode counts
  if(u.type === 'lights') return SAVE.totalOrbs >= u.n;
  if(u.type === 'dailies') return SAVE.dailiesCompleted >= u.n;
  return false;
}

function currentSkin(){
  return SKINS.find(s => s.id === SAVE.skin) || SKINS[0];
}

function skinHue(sk, t){
  return sk.prism ? (t * 60) % 360 : sk.hue;
}

function skinSat(sk){
  return sk.sat !== undefined ? sk.sat : 100;
}

function checkUnlocks(){
  for(const sk of SKINS){
    if(!SAVE.seen[sk.id] && skinUnlocked(sk)){
      SAVE.seen[sk.id] = true;
      FX.toast(sk.name + ' trail unlocked');
      AudioSys.unlock();
    }
  }
  persistSave();
}
