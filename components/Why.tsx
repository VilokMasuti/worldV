"use client";
// A readout for testing on a phone whose console we cannot open. It shows only when the address ends in ?why
import { useEffect, useState } from "react";

export function Why() {
  const [report, setReport] = useState("");
  useEffect(() => {
    if (!new URLSearchParams(location.search).has("why")) return;
    const errors: string[] = [], showError = console.error;
    console.error = (...parts) => { errors.push(parts.map(String).join(" ")); showError(...parts); };
    let lost = 0, pictures = 0, longest = 0, last = performance.now(), request = 0;
    const countLost = () => lost++;
    addEventListener("webglcontextlost", countLost, true);
    function countPicture(now: number) {
      pictures++;
      longest = Math.max(longest, now - last);
      last = now;
      request = requestAnimationFrame(countPicture);
    }
    request = requestAnimationFrame(countPicture);
    const timer = setInterval(() => {
      const { deviceMemory, connection } = navigator as { deviceMemory?: number; connection?: { saveData?: boolean; effectiveType?: string } };
      const video = performance.getEntriesByType("resource").map((one) => one.name.match(/recorded\/(\w+)\.json/)?.[1]).find(Boolean);
      const film = document.querySelector<HTMLCanvasElement>("canvas[role=img]");
      const shown = document.querySelector("section[data-part] picture") ? "STILL PICTURES" : film?.getAttribute("aria-hidden") !== "false" ? "loading" : video ? "video" : "drawn live";
      setReport([
        `showing: ${shown}${video ? ` (${video})` : ""}`,
        `drawn: ${film?.width}x${film?.height} pixels, ${((film?.width ?? 0) / innerWidth).toFixed(2)} for one CSS pixel${film?.dataset.wall ? `, wall ${film.dataset.wall}` : ""}`,
        `cost in ms: ${film?.dataset.costs ?? "not measured"}`,
        `smoothness: ${pictures} pictures a second, longest stop ${Math.round(longest)} ms`,
        `phone: ${screen.width}x${screen.height} x${devicePixelRatio.toFixed(2)}, memory ${deviceMemory ?? "?"}, ${navigator.userAgent.match(/Chrome\/\d+/)?.[0] ?? "not Chrome"}`,
        `less motion: ${matchMedia("(prefers-reduced-motion: reduce)").matches}, data saver: ${connection?.saveData ?? false}, line: ${connection?.effectiveType ?? "?"}`,
        `graphics lost: ${lost}`,
        ...(errors.length ? errors.slice(-3) : ["no errors"]),
      ].join("\n"));
      pictures = longest = 0;
    }, 1000);
    return () => {
      console.error = showError;
      removeEventListener("webglcontextlost", countLost, true);
      cancelAnimationFrame(request);
      clearInterval(timer);
    };
  }, []);
  return report && <pre className="pointer-events-none fixed top-0 left-0 z-50 m-0 max-w-full whitespace-pre-wrap bg-black/75 p-2 text-[11px] leading-tight text-white">{report}</pre>;
}
