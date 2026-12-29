// How the ten join him. The scroll only says how far the visitor is. Everything here runs on its own time, so all of it is seen, also when the visitor flings the
// page. Whoever is late hurries, and scrolling back plays all of it backwards.
//
// 1. One after the other turns to gold in his stone, and his light flies to Krishna. Nobody leaves the wall.
// 2. When the last one is joined, golden light runs over the whole wall, from ring to ring (`gold`).
//
// `way` is where one of them is: 0 stone, 1 gold, 1.5 his light strikes, 2 joined. `gone` goes to 1 when his stream lets go at the end
export type One = { way: number; speed: number; gone: number; goneSpeed: number; isQuiet: boolean };
export const STRIKES = 1.5, JOINED = 2;
export const GILDS = 0.908; // from this place of the scene on the wall turns golden
export const dueAt = (avatar: number) => 0.011 + avatar * 0.0885; // half a screen for everyone
export const leavesAt = (avatar: number) => 0.04 + (9 - avatar) * 0.08; // Matsya is the first to come and the last to go
const CALM = [1.3, 1.1], HURRIED = [7, 7], GOLD = [0.55, 2.2], LETS_GO = 1.05; // steps in a second: turning to gold, striking. GOLD: the light on the wall, calm and hurried
const INERTIA = 0.05, NEXT = 0.6; // seconds, and how far the one before him has to be

export const smooth = (from: number, to: number, x: number) => { const share = Math.min(1, Math.max(0, (x - from) / (to - from))); return share * share * (3 - 2 * share); };
const mix = (from: number, to: number, share: number) => from + (to - from) * share;

// What can be seen of him at this place of his way
export function poseOf({ way, gone }: One) {
  const stays = 1 - smooth(0.6, 1, gone);
  return {
    gold: smooth(0, 0.4, way) * stays, // first the stone itself turns to gold
    there: smooth(0.35, 0.8, way) * stays, // then the golden statue stands in its place
    near: 1 - smooth(0.8, STRIKES, way), // how much of the way to Krishna his light still has before it
    far: 1 - gone ** 2.2, // at the end it lets go of him slowly and is faster and faster until it is in Krishna
    swells: smooth(0.2, 1, way) * (1 - smooth(STRIKES, JOINED, way)), // while it is his turn his stream is thicker than all others
    wakes: smooth(0.5, 1, way) * (1 - smooth(0, 0.6, gone)), // his back glows before the light leaves it
  };
}

export function createTurns() {
  const ten: One[] = Array.from({ length: 10 }, () => ({ way: 0, speed: 0, gone: 0, goneSpeed: 0, isQuiet: false }));
  const state = { haste: 0, gold: 0, goldSpeed: 0 };
  const dueOf = (comes: number, avatar: number) => (comes < dueAt(avatar) ? 0 : JOINED);

  // The speed changes softly, so turning round halfway is never a jerk
  function go(value: number, speed: number, goal: number, most: number, seconds: number) {
    const wanted = Math.min(most, Math.max(-most, (goal - value) * 7)), next = speed + (wanted - speed) * (1 - Math.exp(-seconds / INERTIA)), to = value + next * seconds;
    const isOver = value !== goal && (goal - value) * (goal - to) <= 0; // never over his goal
    return isOver || (Math.abs(goal - to) < 0.004 && Math.abs(next) < 0.1) ? [goal, 0] : [to, next];
  }

  // The wall turns golden when all are joined, and it is stone again before the first of them lets go
  function goldGoal(comes: number) {
    if (comes < GILDS) return 0;
    return ten.every(({ way }) => way === JOINED) ? 1 : state.gold;
  }

  return {
    ten, state,
    isJoined: () => ten.every(({ way }) => way > JOINED - 0.03),
    isThere: () => ten.some(({ way, gone }) => way > 0 && gone < 1),
    // comes and gone: how far the scroll is through the scene in which they come, and through the one in which they go. isFar: the visitor is somewhere else already
    step(seconds: number, comes: number, gone: number, isFar: boolean) {
      const late = ten.filter(({ way }, avatar) => (comes >= dueAt(avatar) ? way < JOINED : way > 0)).length, isPast = comes === 0 || comes === 1;
      const haste = isFar || isPast ? 1 : Math.min(1, Math.max(0, (late - 2) / 3));
      state.haste += (haste - state.haste) * (1 - Math.exp(-seconds / (haste > state.haste ? 0.08 : 0.6)));
      [state.gold, state.goldSpeed] = go(state.gold, state.goldSpeed, goldGoal(comes), mix(GOLD[0], GOLD[1], state.haste), seconds);
      ten.forEach((one, avatar) => {
        const due = dueOf(comes, avatar), before = ten[avatar - 1], after = ten[avatar + 1];
        one.isQuiet = isFar;
        if (one.gone === 1 && gone <= leavesAt(avatar)) { one.way = due; one.speed = 0; if (due < JOINED) one.gone = one.goneSpeed = 0; } // nothing of him is seen, so he can be anywhere
        const goal = due === 0 && one.way === JOINED && state.gold > 0.3 ? JOINED : due; // nobody lets go while the wall is golden
        if (goal > one.way && one.way === 0 && before && before.way < NEXT) return;
        if (goal === 0 && one.way === JOINED && after && after.way > JOINED - NEXT) return;
        const part = Math.min(1, Math.floor(one.way));
        [one.way, one.speed] = go(one.way, one.speed, goal, mix(CALM[part], HURRIED[part], state.haste), seconds);
        if (one.way < 0 || one.way > JOINED) { one.way = Math.min(JOINED, Math.max(0, one.way)); one.speed = 0; }
        const goes = gone > leavesAt(avatar) && one.way === JOINED ? 1 : 0;
        if (one.gone !== goes && goes === 1 && after && after.gone < 0.13) return; // one after the other
        [one.gone, one.goneSpeed] = go(one.gone, one.goneSpeed, goes, LETS_GO, seconds);
        one.gone = Math.min(1, Math.max(0, one.gone));
      });
    },
    // Everybody at once at the place that belongs to this scroll: when the page opens in the middle, and for still pictures
    set(comes: number, gone: number) {
      Object.assign(state, { haste: 0, gold: smooth(GILDS, 1, comes), goldSpeed: 0 });
      ten.forEach((one, avatar) => {
        const way = Math.min(JOINED, Math.max(0, (comes - dueAt(avatar)) / 0.041));
        Object.assign(one, { way, speed: 0, gone: Math.min(1, Math.max(0, (gone - leavesAt(avatar)) / 0.2)), goneSpeed: 0, isQuiet: false });
      });
    },
  };
}
