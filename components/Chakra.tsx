import { useEffect, useRef } from "react";

const ONE_TURN = 12000; // milliseconds
const START_AND_STOP = 1400; // a wheel has weight, so it needs a moment to get going and to come to rest
const TEETH = 20, SPOKES = 8;
const around = (count: number) => Array.from({ length: count }, (_, i) => (360 / count) * i);

// The Sudarshana chakra behind Krishna's head, small enough for a button: a ring with teeth of fire, and spokes from the hub
export function Chakra({ isTurning }: { isTurning: boolean }) {
  const wheelRef = useRef<SVGSVGElement>(null);
  const turnRef = useRef<Animation>(undefined);

  useEffect(() => {
    const turn = wheelRef.current!.animate({ rotate: ["0deg", "360deg"] }, { duration: ONE_TURN, iterations: Infinity });
    turn.playbackRate = 0;
    turnRef.current = turn;
    return () => turn.cancel();
  }, []);

  // CSS can only switch a turning wheel on and off with a jump. Here its speed goes from where it is now to full or to nothing
  useEffect(() => {
    const turn = turnRef.current!, before = turn.playbackRate, began = performance.now();
    const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches, goal = isTurning && !isCalm ? 1 : 0;
    let frame = requestAnimationFrame(function change(now) {
      const share = Math.min(1, Math.max(0, (now - began) / START_AND_STOP));
      turn.playbackRate = before + (goal - before) * share;
      if (share < 1) frame = requestAnimationFrame(change);
    });
    return () => cancelAnimationFrame(frame);
  }, [isTurning]);

  return (
    <svg ref={wheelRef} viewBox="-24 -24 48 48" fill="currentColor" aria-hidden="true">
      {around(TEETH).map((angle) => <path key={angle} transform={`rotate(${angle})`} d="M-2.3-15.8C-2-19 .6-21.4 4.2-21.8 2.5-19.9 2.1-17.9 2.3-15.8Z" />)}
      {around(SPOKES).map((angle) => <path key={angle} transform={`rotate(${angle})`} d="M0-3.4 1-8.4 0-12.4-1-8.4Z" />)}
      <g fill="none" stroke="currentColor">
        <circle r="15.6" strokeWidth="1.5" />
        <circle r="12.3" strokeWidth="0.9" />
        <circle r="3" strokeWidth="1.3" />
      </g>
    </svg>
  );
}
