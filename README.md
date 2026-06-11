# ECHO

Outrun your past lives.

A one-input arcade game. Glide with your trackpad (or mouse, or finger), collect the golden light, and every light you take spawns an echo that replays your exact path forever. Your only enemy is who you were.

**Play it:** https://hayrapetyan-anri.github.io/echo-game/

## Features

- Endless mode with persistent best score and a top 5 runs board
- Daily challenge: one date-seeded orb layout for the whole world, goal score 15
- Six unlockable trail skins (score milestones, lifetime lights, daily completions)
- Close-call bonus: shave past an echo for an extra point
- One continue per endless run (the rewarded-ad hook for portal builds)
- Synth audio built on WebAudio, no assets, the whole game is a few small files

## Controls

Cursor only. M toggles sound, Esc pauses. The run auto-pauses if the cursor leaves the window.

## Structure

- js/config.js: every gameplay tunable
- js/util.js: math, seeded PRNG, date helpers
- js/storage.js: localStorage save with v1 migration
- js/audio.js: WebAudio synth (notes, drone, no files)
- js/skins.js: trail skins and unlock rules
- js/fx.js: particles, floaters, toasts, shake, glow helpers
- js/entities.js: player comet and echo ghosts
- js/ui.js: immediate-mode canvas UI and screens
- js/game.js: state machine and the core loop
- js/main.js: boot, input, resize, frame loop

Note on the daily challenge: orb positions are seeded per UTC day and identical for everyone as a normalized pattern; different window sizes scale that pattern, so scores are comparable but not perfectly identical conditions.
