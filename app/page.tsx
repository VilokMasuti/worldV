import { TempleFilm } from "@/components/TempleFilm";
import { Why } from "@/components/Why";

export default function Home() {
  return (
    <main>
      <h1 className="sr-only">Vilok, engineer who loves craft</h1>
      <Why />
      <TempleFilm />
      {/* The next part of the site begins here. Until then "Skip the film" leads to its last picture. */}
      <div id="after" tabIndex={-1} className="outline-none" />
    </main>
  );
}
