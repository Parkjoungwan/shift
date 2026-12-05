// The interactive tutorial (docs/tutorial.md): one practice round in LAB 00, worked by three
// people in the building's own queue, bot -> you -> bot.
//
//   1. A practice colleague (the light) is already on shift. You queue up behind it; a second
//      colleague (the walking aid) queues up behind you.
//   2. The first colleague reads the glyph wall, leaves its note at the terminal and clocks out.
//   3. Your turn: the card. Type the glyphs from its note; the door opens. The lever is out of
//      your reach, so you clock out and draw a note for the next worker.
//   4. The second colleague walks past your note, climbs the ledges and pulls the lever.
//      If you clocked out with the door shut, it stops at the door and clocks out; you queue up
//      again and take another turn (the relay goes on, as in the building).
//
// Everything runs in the browser on the offline rules (lab0.js), with the real screens: the
// CCTV, the queue drawer, the equipment offer, the terminal, the note pad. The colleagues are
// tapes, made here by running the real physics (step) through waypoints, like the overseer's
// practice tape in lab 1 (src/lab1.ts). Nothing reaches the server.
// Pure logic plus calls into the client (api); the client owns the screens.

import * as Room from "./lab0.js";
import { t } from "./i18n.js";

const DT = 1 / 60;
const T = Room.T;
const FLOOR = 20 * T;
export const SHIFT_MS = 45_000; // the player's practice shift
const NOTE_AT = { x: Room.TERMINAL.x - 26, y: FLOOR }; // where the first colleague sticks its note

/**
 * Runs the real step() through legs and records a tape (one frame per tenth of a second).
 * A leg is [x, feetY, oneWay] to walk and jump to, or { wait: seconds, mark?: name }.
 * Returns { frames, marks: { name: tenths }, ms }.
 */
export function simulate(world, character, legs) {
  const p = Room.newPlayer();
  const frames = [], marks = {};
  let time = 0, held = false, lastTenth = -1;
  const record = () => {
    const tenth = Math.round(time * 10);
    if (tenth !== lastTenth) { frames.push([tenth, Math.round(p.x), Math.round(p.y), p.face < 0 ? -1 : 1]); lastTenth = tenth; }
  };
  const tick = (input) => { Room.step(world, p, input, character, DT); time += DT; record(); };
  record();
  for (const leg of legs) {
    if (!Array.isArray(leg)) {
      if (leg.mark) marks[leg.mark] = Math.round(time * 10);
      const end = time + (leg.wait ?? 0);
      while (time < end) tick({});
      continue;
    }
    const [tx, ty, oneWay] = leg;
    const give = time + 15;
    while (time < give) {
      const dx = tx - p.x, up = ty < p.y - 4;
      const input = { left: dx < -2, right: dx > 2, jumpPressed: false, jumpHeld: held };
      if (up && p.ground) {
        if (Math.abs(dx) < 20 && !oneWay) { input.left = dx >= 0; input.right = dx < 0; } // right under a ledge: step out first
        else if (Math.abs(dx) < 90) { input.jumpPressed = true; held = true; input.jumpHeld = true; }
      }
      if (held && p.vy > 0) held = false;
      tick(input);
      if (p.ground && Math.abs(p.y - ty) < 1 && Math.abs(dx) < 4) break;
    }
  }
  return { frames, marks, ms: Math.round(time * 1000) };
}

const SHAFT = [[5 * T + 8, 17 * T, 1], [8 * T + 8, 14 * T, 1], [5 * T + 8, 11 * T, 1], [8 * T + 8, 8 * T, 1], [7 * T + 8, 5 * T, 1], [10 * T + 8, 4 * T]];
const LEDGES = [[29 * T + 8, 16 * T], [34 * T + 8, 12 * T], [Room.LEVER.x, Room.LEVER.y]];

/** The first colleague (light): looks around, climbs the shaft, reads, comes down to the terminal, writes, then waits there. */
export function lightTape(world) {
  const pace = [];
  for (let i = 0; i < 12; i++) pace.push([NOTE_AT.x - 18, FLOOR], { wait: 1.2 }, [NOTE_AT.x + 6, FLOOR], { wait: 1.6 });
  return simulate(world, "light", [
    { wait: 1.5 }, [3 * T + 8, FLOOR], { wait: 1.2 }, ...SHAFT, { wait: 0.4, mark: "read" }, { wait: 2.6 },
    [13 * T + 8, FLOOR], [NOTE_AT.x, FLOOR], { wait: 2.5, mark: "note" }, ...pace,
  ]);
}

/**
 * The second colleague (walking aid): stops at the player's note (if any), then the ledges and the
 * lever; with the door shut it stops at the door instead (mark "blocked").
 */
export function tallTape(world, noteX) {
  const read = noteX == null ? [] : [[Math.max(3 * T, Math.min(noteX, 22 * T)), FLOOR], { wait: 2.8, mark: "reads" }];
  const rest = world.door
    ? [[24 * T + 8, FLOOR], ...LEDGES, { wait: 0.2, mark: "lever" }, { wait: 1.5 }]
    : [[22 * T + 4, FLOOR], { wait: 1.2, mark: "blocked" }, { wait: 2.4 }];
  return simulate(world, "tall", [{ wait: 1 }, ...read, ...rest]);
}

/** The light's note: the four glyphs of the wall in a row, as a player would draw them (note pad units, 96 x 64). */
export function glyphNote(glyphs) {
  const strokes = [];
  const ring = (cx, cy, r) => { const p = []; for (let i = 0; i <= 14; i++) { const a = (i / 14) * Math.PI * 2; p.push(Math.round(cx + Math.cos(a) * r), Math.round(cy + Math.sin(a) * r)); } return p; };
  glyphs.forEach((g, i) => {
    const cx = 14 + i * 23, cy = 32, r = 8;
    const line = (...p) => strokes.push({ c: 0, p: p.map(Math.round) });
    switch (g) {
      case 0: strokes.push({ c: 0, p: ring(cx, cy, r * 0.85) }); break;
      case 1: line(cx, cy - r, cx + r, cy + r * 0.8, cx - r, cy + r * 0.8, cx, cy - r); break;
      case 2: line(cx - r * 0.8, cy - r * 0.8, cx + r * 0.8, cy - r * 0.8, cx + r * 0.8, cy + r * 0.8, cx - r * 0.8, cy + r * 0.8, cx - r * 0.8, cy - r * 0.8); break;
      case 3: line(cx - r * 0.8, cy - r * 0.8, cx + r * 0.8, cy + r * 0.8); line(cx + r * 0.8, cy - r * 0.8, cx - r * 0.8, cy + r * 0.8); break;
      case 4: line(cx, cy - r, cx + r, cy, cx, cy + r, cx - r, cy, cx, cy - r); break;
      case 5: line(cx, cy - r, cx, cy + r); line(cx - r, cy, cx + r, cy); break;
    }
  });
  strokes.push({ c: 2, p: [4, 54, 92, 54] }); // underlined: "this is the code"
  return strokes;
}

/**
 * Runs the practice round. api (client.js):
 *   S, L                     client state and the offline stand-in
 *   sync(role, extra)        sends a sync for L.shift / L.queue as the server would
 *   handle(msg)              feeds a server message to the client
 *   playTape(tape), say(text), celebrate(), toggleDrawer(open), openDetail(note), closeDetail()
 *   nick()                   the player's name (or a stand-in)
 *   done()                   the round is over: show the closing screen
 */
export function runTutorial(api) {
  const { S, L } = api;
  const A = { logId: 1, nick: t("연습 동료 A 🤖"), character: "light", look: "" };
  const B = { logId: 3, nick: t("연습 동료 B 🤖"), character: "tall", look: "" };
  const shiftOf = (bot, ms) => ({ logId: bot.logId, nick: bot.nick, character: bot.character, look: "", startedAt: Date.now(), capAt: Date.now() + ms });
  const tut = { phase: "watch", wantsJoin: true };
  S.tutorial = tut;

  // ---- 1. the first colleague is on shift; the player queues up ----
  const w0 = Room.fresh();
  const tapeA = lightTape(structuredClone(w0));
  const glyphs = Room.answer(L.state);
  const startedA = Date.now();
  const tA = { logId: A.logId, nick: A.nick, look: "", character: "light", lab: 0, startedAt: startedA, ms: tapeA.ms, frames: tapeA.frames, worlds: [[0, w0], [tapeA.marks.read, { ...w0, seen: true }]], live: true };
  L.shift = shiftOf(A, tapeA.ms);
  L.queue = [];
  api.sync("viewer");
  api.playTape(tA);
  setTimeout(() => api.say(t("연습실입니다. 지금은 연습 동료 A가 근무 중입니다. 왼쪽 아래 「출근 대기」를 눌러 줄을 서십시오.")), 900);

  /** queue.join from the player (client.js localServer sends it here). */
  tut.join = () => {
    if (tut.phase === "retry") { // another turn after a shut door: nobody ahead in line
      tut.phase = "offered"; tut.wantsJoin = false;
      L.queue = [];
      api.sync("offered", { deadline: Date.now() + 3600e3 });
      return api.say(t("다시 당신 차례입니다. 출입 카드를 고르십시오. 앞사람의 쪽지는 아직 단말기 옆에 있습니다."));
    }
    if (tut.phase !== "watch") return;
    tut.phase = "queued"; tut.wantsJoin = false; tut.joinedAt = Date.now();
    L.queue = [api.nick()];
    api.sync("queued", { pos: 1 });
    api.toggleDrawer(true);
    setTimeout(() => {
      L.queue = [api.nick(), B.nick];
      api.sync("queued", { pos: 1 });
      api.say(t("줄을 섰습니다. 당신 뒤에 연습 동료 B도 줄을 섰습니다. 대기열은 모두가 같이 봅니다."));
    }, 1200);
  };

  // the first colleague clocks out once it has written its note and the player is in line
  // (at least 2.5 s after the player queued, so the second colleague is seen joining first)
  const waitA = setInterval(() => {
    if (tut.phase !== "queued" || Date.now() - tut.joinedAt < 2500) return;
    if (S.play) { // still on tape: not before its note is written
      const tenths = (performance.now() - S.play.start) / 100;
      if (tenths < tapeA.marks.note) return;
    }
    clearInterval(waitA);
    finishA();
  }, 200);
  function finishA() {
    const x = NOTE_AT.x;
    api.handle({ t: "note.add", note: { id: ++L.noteId, logId: A.logId, nick: A.nick, character: "light", x, y: FLOOR, strokes: glyphNote(glyphs), blurred: false, help: 0, funny: 0 } });
    api.handle({ t: "log.add", entry: { id: A.logId, day: S.day, nick: A.nick, look: "", character: "light", startedAt: startedA, endedAt: Date.now(), reason: "clockout", progress: 1, rejected: false } });
    L.state.seen = true;
    api.handle({ t: "world", world: Room.local.publicWorld({ ...S.world, seen: true }, L.state) });
    S.play = null;
    L.shift = null;
    L.queue = [B.nick];
    L.logId = A.logId; // the player's shift is next: 2
    tut.phase = "offered";
    api.sync("offered", { deadline: Date.now() + 3600e3 });
    api.toggleDrawer(false);
    api.say(t("연습 동료 A가 퇴근했습니다. 단말기 옆에 쪽지를 남겼습니다. 당신 차례입니다. 장비를 고르십시오."));
  }

  // ---- 2. the player's shift (client.js runs it as usual; these are the overseer's cues) ----
  tut.started = () => {
    tut.phase = "work";
    setTimeout(() => {
      if (tut.phase === "work") api.say(t("단말기 옆 쪽지를 보십시오. 앞 근무자가 벽에서 읽은 기호입니다. 단말기 앞에서 E를 누르고 같은 기호를 넣으십시오."));
    }, 3500);
  };
  tut.world = (prev, next) => {
    if (tut.phase === "work" && !prev.door && next.door) {
      tut.phase = "opened";
      setTimeout(() => api.say(t("앞사람의 쪽지로 문을 열었습니다. 레버는 높아서 출입 카드로는 닿지 않습니다. 「퇴근」을 누르고 다음 근무자에게 쪽지를 남기십시오.")), 1800);
    } else if (tut.phase === "work" && !prev.locked && next.locked) {
      setTimeout(() => api.say(t("단말기가 이번 근무 동안 잠겼습니다. 「퇴근」하면 다음 근무자에게 넘어갑니다.")), 1800);
    }
  };
  tut.ended = () => {
    tut.phase = "handover";
    setTimeout(() => api.say(t("다음 근무자는 연습 동료 B, 보행 보조 장치입니다. 높은 곳에 오를 수 있습니다. 할 일을 그림으로 남겨 주십시오.")), 400);
    const waitNote = setInterval(() => {
      if (S.handover || S.role !== "viewer") return;
      clearInterval(waitNote);
      setTimeout(startB, 900);
    }, 300);
  };

  // ---- 3. the second colleague takes over from the player ----
  function startB() {
    tut.phase = "next";
    const mine = [...S.notes].reverse().find((n) => n.logId === S.myLogId);
    const world = structuredClone(S.world);
    const tape = tallTape(structuredClone({ ...world, lab: 0 }), mine?.x);
    const bot = { ...B, logId: ++L.logId };
    if (!world.door) return blockedB(bot, world, tape, mine);
    const lever = { ...world, lever: true };
    const tB = { logId: bot.logId, nick: B.nick, look: "", character: "tall", lab: 0, startedAt: Date.now(), ms: tape.ms, frames: tape.frames, worlds: [[0, world], [tape.marks.lever, lever]], live: true };
    L.shift = shiftOf(bot, tape.ms + 2000);
    L.queue = [];
    api.sync("viewer");
    api.playTape(tB);
    api.say(t("연습 동료 B가 출근했습니다. 당신이 남긴 쪽지를 보고 있습니다."));
    if (mine && tape.marks.reads !== undefined) {
      setTimeout(() => api.openDetail(mine), tape.marks.reads * 100);
      setTimeout(() => api.closeDetail(), (tape.marks.reads + 26) * 100);
    }
    setTimeout(() => {
      api.handle({ t: "world", world: Room.local.publicWorld(lever, L.state) });
      api.celebrate();
      api.handle({ t: "log.add", entry: { id: bot.logId, day: S.day, nick: B.nick, look: "", character: "tall", startedAt: tB.startedAt, endedAt: Date.now(), reason: "cleared", progress: 4, rejected: false } });
      api.say(t("연습 동료 B가 레버를 당겼습니다. 당신의 쪽지를 이어받아 방을 끝냈습니다."));
    }, tape.marks.lever * 100);
    setTimeout(() => {
      L.shift = null;
      S.play = null;
      api.sync("viewer");
      tut.phase = "done";
      api.done();
    }, tape.marks.lever * 100 + 4200);
  }

  /** The door is still shut: the second colleague reads the note, stops at the door and clocks out. */
  function blockedB(bot, world, tape, mine) {
    const tB = { logId: bot.logId, nick: B.nick, look: "", character: "tall", lab: 0, startedAt: Date.now(), ms: tape.ms, frames: tape.frames, worlds: [[0, world]], live: true };
    L.shift = shiftOf(bot, tape.ms + 1000);
    L.queue = [];
    api.sync("viewer");
    api.playTape(tB);
    api.say(t("연습 동료 B가 출근했습니다. 당신이 남긴 쪽지를 보고 있습니다."));
    if (mine && tape.marks.reads !== undefined) {
      setTimeout(() => api.openDetail(mine), tape.marks.reads * 100);
      setTimeout(() => api.closeDetail(), (tape.marks.reads + 26) * 100);
    }
    setTimeout(() => api.say(t("문이 닫혀 있어 연습 동료 B는 더 갈 수 없습니다. 출입 카드가 필요합니다.")), tape.marks.blocked * 100);
    setTimeout(() => {
      api.handle({ t: "log.add", entry: { id: bot.logId, day: S.day, nick: B.nick, look: "", character: "tall", startedAt: tB.startedAt, endedAt: Date.now(), reason: "clockout", progress: 0, rejected: false } });
      L.shift = null;
      S.play = null;
      api.sync("viewer");
      tut.phase = "retry"; tut.wantsJoin = true;
      api.say(t("실제 건물에서도 이렇게 다음 사람이 이어서 다시 합니다. 「출근 대기」를 눌러 한 번 더 해 보십시오."));
    }, tape.ms + 300);
  }
}
