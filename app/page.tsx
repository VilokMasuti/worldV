import { TempleFilm } from "@/components/TempleFilm";

export default function Home() {
  return (
    <main>
      <h1 className="sr-only">Vilok, engineer who loves craft</h1>
      <a href="#after" className="fixed top-4 left-4 z-10 -translate-y-24 rounded-full bg-black px-5 py-3 text-[#d9b98a] focus:translate-y-0">
        Skip the film
      </a>
      <TempleFilm />
      {/* The white wall of the morning goes on here. The next part of the site begins on it. */}
      <div id="after" tabIndex={-1} className="h-svh outline-none bg-[#f8f6f1]" />
    </main>
  );
}
