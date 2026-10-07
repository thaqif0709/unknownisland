// Unknown Island client: rendering (three.js, soft and cute), input,
// login screens, and talking to the server. The server decides what actually
// happens; this file predicts your own movement and draws everything.
(() => {
  'use strict';
  const WG = window.WorldGen;
  const { heightAt, fbm, clamp, SPRING, SPAWN, ISL, mulberry32, isNight, phaseName } = WG;
  let RULES = WG.RULES;

  // Places where a new part of the game plugs itself in, instead of editing the shared
  // message switch, the frame loop or the panel list (docs/roadmap/CONTRACTS.md section 3).
  //   UI.net.on('fish-bite', m => ...)   runs after the core has handled each message of that type
  //   UI.onFrame(dt => ...)              runs every frame, before drawing
  //   UI.panels.register('inventory', { el, onOpen })   Esc, closing and "a panel is open" include it
  // (call panels.register from a file numbered after 240-input.js, or from inside a function)
  //   UI.mapLayers.push({ draw(g, at, dotScale, full) })   markers on the map (290-map.js); from any part
  //   UI.things.flint = { make(rng, o) -> { g, parts? }, state(o, s)?, label(o), solid? }   a region's own objects (100-plants-and-rocks.js)
  //   UI.itemIcons.flint = (g, fill, INK) => ...   draws an item's 64x64 icon (240-input.js)
  //   UI.heldModels.rod = (g, add) => ...   builds an item's model in the hand (120-castaways.js)
  //   UI.bugLooks.wind_moth = { make(g, add), move(b, e, gy) -> [x, y, z]? }   how a bug looks and moves (170-bugs.js)
  const UI = window.UI = {
    acts: [],       // extra things E can do, each () => true if it did something (230-actions.js asks first; 399-settlement.js)
    blockers: [],   // extra solid things to walk round, like rocks: { x, z, r, type, state } (398-dormant-bosses.js)
    net: {
      handlers: new Map(),
      on(type, fn) { if (!this.handlers.has(type)) this.handlers.set(type, []); this.handlers.get(type).push(fn); },
      // each part's handler on its own: one that throws is reported and the rest still run
      emit(m) { for (const fn of this.handlers.get(m.t) || []) { try { fn(m); } catch (e) { console.error(`[${m.t}]`, e); } } },
    },
    frameFns: [],
    onFrame(fn) { this.frameFns.push(fn); },
    mapLayers: [],
    things: {},
    bugLooks: {},
    itemIcons: {},
    ride: null,       // a raft or zip line carrying you: { step(dt, ix, iz) -> moving } (394-rafts.js)
    heldModels: {},   // UI.heldModels.rod = (g, add) => ...   an item's model in the hand (120-castaways.js)
  };

