// Whose turn it is. The scroll only says which of the ten is due. How he comes out of his stone, strikes and goes home runs on its own time, so everyone is
// seen, also when the visitor flings the page. Whoever is late hurries, and scrolling back plays all of it backwards.
//
// `way` is where one of them is: 0 stone, 1 large beside Krishna, 1.5 his light strikes, 2 the light has run back, 3 at home in gold. `gone` goes to 1 when his stream lets go at the end
export type One = { way: number; speed: number; gone: number; goneSpeed: number; isQuiet: boolean };
export const STRIKES = 1.5, HOME = 3;
const SCREENS = [1.5, 1.4, 1.25, 1, 1, 1, 1, 1, 1, 1], ALL = SCREENS.reduce((sum, one) => sum + one, 0); // the first three get more of the scroll
export const dueAt = (avatar: number) => 0.01 + (0.985 * SCREENS.slice(0, avatar).reduce((sum, one) => sum + one, 0)) / ALL;
export const leavesAt = (avatar: number) => 0.04 + (9 - avatar) * 0.08; // Matsya is the first to come and the last to go
const CALM = [1.0, 1.5, 1.05], HURRIED = [4.8, 6.6, 3.8], QUIET = 5, LETS_GO = 1.05; // steps of the way in a second: coming out, striking, going home
const INERTIA = 0.05, NEXT = 1.1, AFTER_NEXT = 2.45; // seconds, and how far the one before and the one before him have to be, so that two large ones never stand in one place

export const smooth = (from: number, to: number, x: number) => { const share = Math.min(1, Math.max(0, (x - from) / (to - from))); return share * share * (3 - 2 * share); };

// What can be seen of him at this place of his way
export function poseOf({ way, gone, isQuiet }: One) {
  const stays = 1 - smooth(0, 0.8, gone);
  if (isQuiet) return { large: 0, gold: smooth(0, HOME, way) * stays, out: smooth(0.5, 2, way) * stays, near: 1 - smooth(1, HOME, way), far: 1 - gone ** 2.2, wakes: 0 };
  return {
    large: way < 2 ? smooth(0.22, 1.08, way) : 1 - smooth(2, HOME, way),
    gold: smooth(0, 0.22, way) * stays, // first the stone itself turns to gold
    out: smooth(0.12, 0.30, way) * stays, // then he leaves it, and his niche is empty and dark
    near: 1 - smooth(0.85, STRIKES, way), // how much of the way to Krishna his light still has before it
    far: 1 - gone ** 2.2, // at the end it lets go of him slowly and is faster and faster until it is in Krishna
    wakes: smooth(0.5, 1, way) * (1 - smooth(1.9, 2.8, way)), // his back glows before the light leaves it
  };
}

export function createTurns() {
  const ten: One[] = Array.from({ length: 10 }, () => ({ way: 0, speed: 0, gone: 0, goneSpeed: 0, isQuiet: false }));
  const state = { haste: 0 };
  const dueOf = (comes: number, avatar: number) => (comes < dueAt(avatar) ? 0 : comes < dueAt(avatar + 1) ? 2 : HOME);

  // The speed changes softly, so turning round halfway is never a jerk
  function go(value: number, speed: number, goal: number, most: number, seconds: number) {
    const wanted = Math.min(most, Math.max(-most, (goal - value) * 7)), next = speed + (wanted - speed) * (1 - Math.exp(-seconds / INERTIA)), to = value + next * seconds;
    return Math.abs(goal - to) < 0.004 && Math.abs(next) < 0.1 ? [goal, 0] : [to, next];
  }

  return {
    ten, state,
    isHome: () => ten.every(({ way }) => way > HOME - 0.03),
    isThere: () => ten.some(({ way, gone }) => way > 0 && gone < 1),
    // comes and gone: how far the scroll is through the scene in which they come, and through the one in which they go. isFar: the visitor is somewhere else already
    step(seconds: number, comes: number, gone: number, isFar: boolean) {
      const goals = ten.map((_, avatar) => dueOf(comes, avatar)), late = ten.reduce((sum, { way, isQuiet }, avatar) => sum + (isQuiet ? 0 : Math.abs(goals[avatar] - way)), 0);
      const haste = isFar ? 1 : Math.min(1, Math.max(0, (late - 3.2) / 4));
      state.haste += (haste - state.haste) * (1 - Math.exp(-seconds / (haste > state.haste ? 0.08 : 0.6)));
      ten.forEach((one, avatar) => {
        const goal = goals[avatar], before = ten[avatar - 1], after = ten[avatar + 1];
        if (one.gone === 1 && gone <= leavesAt(avatar)) { one.way = goal === HOME ? HOME : 0; one.speed = 0; if (goal < HOME) one.gone = one.goneSpeed = 0; } // nothing of him is seen, so he can be anywhere
        const isResting = one.way === 0 || one.way === HOME;
        if (one.way !== goal && isResting) {
          const isForwards = goal > one.way, second = ten[avatar + (isForwards ? -2 : 2)];
          if (!isFar && isForwards && ((before && before.way < NEXT) || (second && second.way < AFTER_NEXT))) return;
          if (!isFar && !isForwards && ((after && after.way > HOME - NEXT) || (second && second.way > HOME - AFTER_NEXT))) return;
          one.isQuiet = isFar;
        }
        const pace = one.isQuiet ? QUIET : CALM[Math.min(2, Math.floor(one.way))] + (HURRIED[Math.min(2, Math.floor(one.way))] - CALM[Math.min(2, Math.floor(one.way))]) * state.haste;
        [one.way, one.speed] = go(one.way, one.speed, goal, pace, seconds);
        if (one.way < 0 || one.way > HOME) { one.way = Math.min(HOME, Math.max(0, one.way)); one.speed = 0; }
        const goes = gone > leavesAt(avatar) && one.way === HOME ? 1 : 0;
        if (one.gone !== goes && goes === 1 && after && after.gone < 0.13) return; // one after the other
        [one.gone, one.goneSpeed] = go(one.gone, one.goneSpeed, goes, LETS_GO, seconds);
        one.gone = Math.min(1, Math.max(0, one.gone));
      });
    },
    // Everybody at once at the place that belongs to this scroll: when the page opens in the middle, and for still pictures
    set(comes: number, gone: number) {
      state.haste = 0;
      ten.forEach((one, avatar) => {
        const long = dueAt(avatar + 1) - dueAt(avatar), share = (comes - dueAt(avatar)) / long;
        Object.assign(one, { way: Math.max(0, share < 1 ? Math.min(2, share * 2.6) : Math.min(HOME, 2 + (share - 1) * 2)), speed: 0, gone: Math.min(1, Math.max(0, (gone - leavesAt(avatar)) / 0.2)), goneSpeed: 0, isQuiet: false });
        if (avatar === 9 && comes >= 0.995) one.way = HOME;
      });
    },
  };
}
