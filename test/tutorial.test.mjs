// The practice round (public/tutorial.js) on a fake clock with a stand-in client:
// bot -> you (door shut) -> bot blocked -> you again (door open) -> bot pulls the lever -> done.
// Also: the practice terminal never paints the wall over (lab0.js), and the bots' tapes are sound.
import assert from "node:assert/strict";

// ---- fake clock ----
let now = 1_000_000;
const timers = new Map();
let nextId = 1;
globalThis.setTimeout = (fn, ms = 0) => { const id = nextId++; timers.set(id, { at: now + ms, fn }); return id; };
globalThis.setInterval = (fn, ms = 0) => { const id = nextId++; timers.set(id, { at: now + ms, fn, every: Math.max(1, ms) }); return id; };
globalThis.clearTimeout = globalThis.clearInterval = (id) => timers.delete(id);
Date.now = () => now;
globalThis.performance = { now: () => now };
function advance(ms) {
  const end = now + ms;
  for (;;) {
    let id = null, best = Infinity;
    for (const [k, t] of timers) if (t.at <= end && t.at < best) { best = t.at; id = k; }
    if (id === null) break;
    const t = timers.get(id);
    now = t.at;
    if (t.every) t.at += t.every; else timers.delete(id);
    t.fn();
  }
  now = end;
}

const Room = await import("../public/lab0.js");
const { runTutorial, tallTape, lightTape } = await import("../public/tutorial.js");

// ---- the bots' tapes ----
{
  const w = Room.fresh();
  const a = lightTape(structuredClone(w));
  assert.ok(a.marks.read < a.marks.note, "the light reads the wall before it writes");
  const open = tallTape({ ...w, door: true }, Room.TERMINAL.x - 26);
  assert.ok(open.marks.reads < open.marks.lever, "the walking aid reads the note, then pulls the lever");
  const last = open.frames.at(-1);
  assert.ok(Math.abs(last[1] - Room.LEVER.x) < 12 && Math.abs(last[2] - Room.LEVER.y) < 12, "it ends at the lever");
  const shut = tallTape({ ...w, door: false }, undefined);
  assert.equal(shut.marks.lever, undefined);
  assert.ok(shut.marks.blocked > 0, "with the door shut it stops at the door");
  assert.ok(shut.frames.every((f) => f[1] < 23 * Room.T), "and never passes it");
}

// ---- the practice terminal is forgiving ----
{
  const s = Room.local.newState();
  const right = Room.answer(s);
  const wrong = right.map((g) => (g + 1) % 6);
  const gen = s.gen;
  for (let i = 0; i < 6; i++) { Room.local.enter(s, wrong); Room.local.shiftEnded(s); }
  assert.equal(s.gen, gen, "wrong entries never repaint the practice wall");
  assert.equal(Room.local.enter(s, right), "open");
}

// ---- the round ----
const said = [];
const S = { notes: [], log: [], world: null, role: "viewer", day: 1, handover: false, myLogId: 0, play: null, nick: "tester" };
const L = { tutorial: true, labId: 0, state: Room.local.newState(), noteId: 0, logId: 0, queue: [], shift: null };
let celebrated = 0, finished = 0;
const roles = [];
function setWorld(w) { const prev = S.world ?? w; S.world = w; S.tutorial?.world(prev, w); }
const api = {
  S, L,
  sync: (role) => { S.role = role; roles.push(role); },
  handle: (msg) => {
    if (msg.t === "note.add") S.notes.push(msg.note);
    else if (msg.t === "log.add") S.log.unshift(msg.entry);
    else if (msg.t === "world") setWorld(msg.world);
  },
  playTape: (tape) => { S.play = { start: performance.now(), tape }; },
  say: (text) => said.push(text),
  celebrate: () => celebrated++,
  toggleDrawer: () => {},
  openDetail: () => {}, closeDetail: () => {},
  nick: () => S.nick,
  done: () => finished++,
};
S.world = Room.local.publicWorld(Room.fresh(), L.state);
runTutorial(api);
const tut = S.tutorial;
assert.equal(tut.phase, "watch");
assert.equal(L.shift.nick.includes("A"), true, "the first colleague is on shift");

// the player queues up; the second colleague lines up behind
advance(3000);
tut.join();
advance(1500);
assert.deepEqual(L.queue, ["tester", L.queue[1]]);
assert.equal(L.queue.length, 2);
advance(90_000);
assert.equal(tut.phase, "offered", "the first colleague clocked out after writing its note");
assert.equal(S.role, "offered");
assert.equal(S.notes.length, 1);
assert.equal(S.world.seen, true);

/** One player shift the way client.js runs it: start, maybe type the code, clock out, draw a note. */
function shift(type) {
  const id = ++L.logId;
  S.myLogId = id;
  L.shift = { logId: id, nick: S.nick, character: "key" };
  S.role = "worker";
  tut.started();
  advance(4000);
  if (type) {
    const r = Room.local.enter(L.state, type);
    setWorld(Room.local.publicWorld(S.world, L.state));
    advance(2000);
    if (r !== "open") return r;
  }
  Room.local.shiftEnded(L.state);
  L.shift = null;
  S.role = "viewer"; S.handover = true;
  tut.ended();
  S.notes.push({ id: ++L.noteId, logId: id, x: 200, y: 320, strokes: [] });
  advance(2000);
  S.handover = false;
  return "out";
}

// 1st try: two wrong guesses lock the terminal; the player clocks out with the door shut
const right = Room.answer(L.state);
const wrong = right.map((g) => (g + 1) % 6);
shift(wrong);
Room.local.enter(L.state, wrong);
setWorld(Room.local.publicWorld(S.world, L.state));
assert.equal(S.world.locked, true);
advance(2000);
assert.ok(said.at(-1).includes("잠겼"), "the overseer explains the lock");
Room.local.shiftEnded(L.state);
L.shift = null; S.role = "viewer"; S.handover = true;
tut.ended();
advance(1000);
S.handover = false;
advance(60_000);
assert.equal(celebrated, 0, "a shut door is never celebrated");
assert.equal(S.world.lever, false);
assert.equal(tut.phase, "retry", "the round goes back to the player");
assert.equal(tut.wantsJoin, true);
assert.equal(S.log[0].reason, "clockout");

// 2nd try: the note still works
tut.join();
assert.equal(tut.phase, "offered");
assert.equal(shift(right), "out");
assert.equal(S.world.door, true);
advance(1500);
assert.equal(tut.phase, "next");
advance(60_000);
assert.equal(celebrated, 1);
assert.equal(S.world.lever, true);
assert.equal(finished, 1);
assert.equal(tut.phase, "done");
assert.equal(S.log[0].reason, "cleared");
const ids = S.log.map((e) => e.id);
assert.equal(new Set(ids).size, ids.length, "every shift has its own number");

console.log("tutorial: ok");
