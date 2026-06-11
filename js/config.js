'use strict';

// Central tunables. Everything gameplay-feel lives here.
const CFG = {
  GRACE: 1.5,            // seconds a fresh echo cannot kill
  HIT_DIST: 15,          // px, player vs echo death distance
  COLLECT_DIST: 26,      // px, generous orb pickup
  CLOSE_DIST: 36,        // px, close-call bonus trigger
  CLOSE_RESET: 56,       // px, leave this radius to arm another close call
  PLAYER_TRAIL: 22,
  GHOST_TRAIL: 16,
  SEGMENT_CAP: 2400,     // ~40s of recorded path at 60fps
  GHOST_SPEED_GAIN: 0.02,
  GHOST_SPEED_MAX: 0.8,
  CONTINUE_INVULN: 2.5,  // seconds of shield after continuing a run
  RESUME_INVULN: 1.0,    // seconds of shield after unpausing
  DYING_TIME: 0.9,       // seconds of death freeze before the results screen
  DAILY_TARGET: 15,      // score that marks a daily challenge complete
  DAILY_EPOCH_UTC: Date.UTC(2026, 5, 1),
  ORB_HUE: 48,
  SAVE_KEY: 'echo_save_v2',
};
