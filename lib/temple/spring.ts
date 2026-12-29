// A real spring: a mass hangs on it, `stiffness` pulls it to its goal and `damping` slows it down. It is counted in small equal
// steps, so it moves the same on a phone with 30 pictures in a second and on a screen with 144.
export type Spring = { value: number; speed: number };
// `water` holds back what is fast and leaves what is slow alone, like a hand that pulls something through water
export type Feel = { mass: number; stiffness: number; damping: number; water?: number };

// 1 arrives without swinging over its goal, less than 1 swings
export const dampingRatio = ({ mass, stiffness, damping }: Feel) => damping / (2 * Math.sqrt(stiffness * mass));

const STEP = 1 / 240;
export function pull(spring: Spring, goal: number, seconds: number, { mass, stiffness, damping, water = 0 }: Feel) {
  for (let left = seconds; left > 1e-9; left -= STEP) {
    const step = Math.min(STEP, left);
    spring.speed += ((stiffness * (goal - spring.value) - (damping + water * Math.abs(spring.speed)) * spring.speed) / mass) * step;
    spring.value += spring.speed * step;
  }
}
