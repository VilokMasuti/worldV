// What makes a picture look alive: weight.

// Something with a mass that hangs on a spring. It follows its goal, goes a little too far, and rests.
// Unlike an ease it can get a new goal at any moment, without a jump.
export function createSpring(
  { mass, stiffness, damping }: { mass: number; stiffness: number; damping: number },
  value = 0,
) {
  let speed = 0;
  return {
    get value() {
      return value;
    },
    move(goal: number, seconds: number) {
      // Small steps, so it is the same on slow and fast screens
      const steps = Math.max(1, Math.ceil(seconds * 120));
      for (let i = 0; i < steps; i++) {
        speed += (((goal - value) * stiffness - speed * damping) / mass) * (seconds / steps);
        value += speed * (seconds / steps);
      }
      return value;
    },
  };
}

// A weight on a spring: it goes a little too far and swings back until it rests. `bounce` is how far, from 0
// to 1.
export function springEase(bounce: number) {
  const damping = 1 - bounce;
  const speed = 7 / damping;
  const swing = speed * Math.sqrt(1 - damping * damping);
  const at = (t: number) =>
    1 -
    Math.exp(-damping * speed * t) *
      (Math.cos(swing * t) + ((damping * speed) / swing) * Math.sin(swing * t));
  return (t: number) => at(t) / at(1);
}
