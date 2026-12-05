// The notice (공문): what a first visitor reads before registering. docs/onboarding.md.
// It says three things: the building is shared, where it stands now, and what to do next.
// client.js owns the state; this only draws it (and the goal line of each room).

import { ORDER, labFor, roomCode } from "./labs.js";
import { t } from "./i18n.js";

/** One line per room: what to get done, never how. Keyed by room id (labs.js ORDER). */
const GOALS = {
  0: t("앞사람의 쪽지를 보고 단말기에 기호를 넣어 문을 여십시오."), // the practice room (lab0.js)
  1: t("도장 3개를 찍고 퇴근 레버를 당기십시오."),
  11: t("두 번 승인을 받아 문을 열고 퇴근 레버를 당기십시오."),
  2: t("압력판으로 게이트를 열고 퇴근 레버까지 올라가십시오."),
  12: t("크레인으로 게이트를 열고 퇴근 레버를 당기십시오."),
  3: t("벽의 기호를 단말기에 넣고 퇴근 레버를 당기십시오."),
  13: t("나뉜 단서를 모아 단말기에 넣고 퇴근 레버를 당기십시오."),
  4: t("두 버튼을 함께 눌러 엘리베이터를 부르고 퇴근 레버를 당기십시오."),
  14: t("두 발판으로 무거운 문을 지나 퇴근 레버를 당기십시오."),
  5: t("서명하고 위상을 바꿔 길을 만든 뒤 퇴근 레버를 당기십시오."),
  15: t("위상을 바꿔 상자를 압력판에 떨어뜨리고 퇴근 레버를 당기십시오."),
  6: t("무너지는 발판을 건너 문 D를 지나 퇴근 레버를 당기십시오."),
  16: t("매분 바뀌는 발판을 건너 퇴근 레버를 당기십시오."),
  9: t("오래된 쪽지를 읽고 밖으로 나가십시오."),
};
export const goalOf = (room) => GOALS[room] ?? GOALS[ORDER[0]];

/** The number of the newest shift in the building: shift numbers are never reused. */
export function totalShifts(S) {
  return Math.max(S.shift?.logId ?? 0, S.log[0]?.id ?? 0);
}

function ago(ms) {
  const min = Math.floor(ms / 60000);
  if (min < 1) return t("방금");
  if (min < 60) return t("{n}분 전", { n: min });
  if (min < 1440) return t("{n}시간 전", { n: Math.floor(min / 60) });
  return t("{n}일 전", { n: Math.floor(min / 1440) });
}

/**
 * Fills the open notice from the state.
 * ctx: { S, now, rooms, equip(character), reason(code), nick(name), face(look) }
 */
export function renderNotice({ S, now, rooms, equip, reason, nick, face }) {
  const $ = (id) => document.getElementById(id);
  const solo = !!S.offline;
  const ready = S.online || solo;
  const total = totalShifts(S);
  $("noticeNo").textContent = ready && !solo ? t("문서번호 제{run}-{n}호", { run: S.day, n: total + 1 }) : "";
  $("noticeShared").hidden = solo;
  $("noticeSolo").hidden = !solo;
  $("noticeNow").hidden = solo;
  $("noticeYou").textContent = !ready || solo || S.closed ? "" : t("지금 출근하면 당신이 {n}번째 근무자입니다.", { n: total + 1 });
  $("noticeGoal").textContent = S.closed ? t("건물이 폐쇄되었습니다. 기록만 열람할 수 있습니다") : ready ? goalOf(S.labId) : "…";

  const wait = t("확인 중…");
  $("noticeTotal").textContent = ready ? t("{n}번", { n: total }) : wait;
  $("noticeRoom").textContent = ready
    ? t("LAB {code} {lab} · {total}개 중 {n}번째", { code: roomCode(S.labId), lab: labFor(S.labId).name, n: rooms.indexOf(S.labId) + 1, total: rooms.length })
    : wait;
  $("noticeLive").textContent = !ready ? wait
    : t("{n}명 접속", { n: S.viewers }) + " · " + (S.shift ? t("{nick} 근무 중", { nick: nick(S.shift.nick) }) : t("근무자 없음"));
  const rows = S.log.slice(0, 3).map((e) => {
    const li = document.createElement("li");
    const who = document.createElement("span"), end = document.createElement("small");
    who.textContent = `#${e.id} ${nick(e.nick)} · ${equip(e.character)}`;
    who.prepend(face(e.look ?? ""));
    end.textContent = (e.rejected ? t("인수 거부됨") : reason(e.reason)) + " · " + ago(Math.max(0, now - (e.endedAt ?? now)));
    li.append(who, end);
    return li;
  });
  if (!rows.length) {
    const li = document.createElement("li");
    li.textContent = ready ? t("아직 기록이 없습니다") : wait;
    rows.push(li);
  }
  $("noticeLog").replaceChildren(...rows);
}
