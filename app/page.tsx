import { TempleFilm } from "@/components/TempleFilm";

export default function Home() {
  return (
    <main>
      <h1 className="sr-only">Vilok, engineer who loves craft</h1>
      <TempleFilm />
      {/* The white wall with his face goes on here. The next part of the site begins on it. */}
      <div id="after" tabIndex={-1} className="h-svh outline-none bg-[#f8f6f1]" />
    </main>
  );
}
