'use strict';

function defaultSave(){
  return {
    v: 2,
    best: 0,
    bestAny: 0,            // best score in any mode, drives skin unlocks
    dailyBest: {},         // dateKey -> best score that day
    dailiesDone: {},       // dateKey -> true once DAILY_TARGET reached
    dailiesCompleted: 0,
    lb: [],                // top endless runs [{s, d}]
    runs: 0,
    totalOrbs: 0,
    closeCalls: 0,
    playTime: 0,           // seconds, lifetime
    skin: 'vapor',
    muted: false,
    seen: { vapor: true }  // skin unlock toasts already shown
  };
}

const SAVE = (() => {
  let data = defaultSave();
  try {
    const raw = localStorage.getItem(CFG.SAVE_KEY);
    if(raw){
      data = Object.assign(defaultSave(), JSON.parse(raw));
    } else {
      // Migrate the v1 single-value save.
      const legacy = parseInt(localStorage.getItem('echo_best') || '0', 10);
      if(legacy > 0) data.best = legacy;
    }
  } catch(e){ /* blocked storage: play without persistence */ }
  data.bestAny = Math.max(data.bestAny || 0, data.best || 0);
  return data;
})();

function persistSave(){
  try { localStorage.setItem(CFG.SAVE_KEY, JSON.stringify(SAVE)); } catch(e){}
}
