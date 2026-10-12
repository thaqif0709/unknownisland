// The villagers' chess thinking, on a thread of its own (chess.js asks): a level-3 move on a busy
// board can take a second or two, and the island's own thread must never stop for it.
const { parentPort } = require('worker_threads');
const Chess = require('../shared/chess');

parentPort.on('message', ({ id, pos, depth }) => {
  let m = null;
  try { m = Chess.ai(pos, depth); } catch (e) { m = null; }
  parentPort.postMessage({ id, m });
});
