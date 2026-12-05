// The practice room, LAB 00 (docs/tutorial.md): lab 3 "Glyphs" made gentle for a first visit.
// The same map, devices, equipment and rules, so the practice looks and plays exactly like the
// building, except: no traps, and the wall's two rows are one and the same (a newcomer copies one
// row; there is no older issue to tell apart). One correct entry opens the door.
// It runs only in the browser (the offline rules below), never on the server, and it is not in
// ORDER: a run never reaches it. public/tutorial.js plays the two practice colleagues around it.

import * as L3 from "./lab3.js";
import { t } from "./i18n.js";

export * from "./lab3.js";

export const id = 0;
export const name = t("연습실");
export const sign = { ...L3.sign, text: "LAB 00" };
export const traps = [];

export function fresh() {
  return { ...L3.fresh(), lab: 0 };
}

export function ensure(world) {
  return world && world.lab === 0 ? world : fresh();
}

/** The secret half: one row painted twice, so whichever row the terminal checks, a note of it matches. */
export function practiceSecret(rand = Math.random) {
  const state = L3.freshSecret(rand, 1);
  const row = L3.wallRow(state.code, state.row);
  state.code = [row.tag, ...row.glyphs, row.tag, ...row.glyphs];
  return state;
}

/** The offline rules: lab 3's, on a lab 0 world. */
export const local = {
  ...L3.local,
  newState: () => practiceSecret(),
  // practice is forgiving: a wrong entry can lock the terminal for the shift, but never paints the
  // wall over (the first colleague's note stays good for a second try)
  enter: (secret, input) => { secret.tries = Math.min(secret.tries ?? 0, L3.MAX_TRIES - 2); return L3.enterCode(secret, input); },
  publicWorld: (world, secret, now) => ({ ...L3.local.publicWorld({ ...fresh(), ...(world ?? {}), lab: 3 }, secret, now), lab: 0 }),
};
