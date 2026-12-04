import { useCallback, useState, type KeyboardEvent, type MouseEvent } from "react";
import { ArrowDown, ArrowUpRight, Pause, Rotate3d } from "lucide-react";
import CastForm from "./CastForm";
import "./project-opening.css";

const finishes = [
  { id: "palladium", name: "Palladium" },
  { id: "champagne", name: "Champagne" },
  { id: "graphite", name: "Graphite" },
] as const;

type Finish = (typeof finishes)[number]["id"];
type Props = { onFilms: (origin: HTMLAnchorElement) => void };

export default function ProjectOpening({ onFilms }: Props) {
  const [finish, setFinish] = useState<Finish>("palladium");
  const [turning, setTurning] = useState(false);
  const [canTurn, setCanTurn] = useState(false);
  const registerTurntable = useCallback((available: boolean) => {
    setCanTurn(available);
    if (!available) setTurning(false);
  }, []);
  const material = finishes.find(item => item.id === finish)!;

  function followFilm(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onFilms(event.currentTarget);
  }

  function chooseAdjacent(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    switch (event.key) {
      case "ArrowRight": next = (index + 1) % finishes.length; break;
      case "ArrowLeft": next = (index + finishes.length - 1) % finishes.length; break;
      case "Home": next = 0; break;
      case "End": next = finishes.length - 1; break;
      default: return;
    }
    event.preventDefault();
    setFinish(finishes[next].id);
    event.currentTarget.parentElement?.querySelectorAll("button")[next]?.focus();
  }

  return (
    <section className="cast-opening" aria-labelledby="cast-title" data-finish={finish}>
      <div className="cast-layout">
        <div className="cast-identity">
          <p className="cast-discipline" data-gallery-enter="type">Web development <span aria-hidden="true">/</span> Film editing</p>
          <h1 id="cast-title" className="cast-hero-title" data-gallery-enter="type">
            <span>Ananda</span>{" "}<em>Priyan</em>
          </h1>
        </div>

        <div className="cast-visual" aria-hidden="true">
          <CastForm finish={finish} turning={turning} onCanTurn={registerTurntable} />
        </div>

        <div className="cast-description">
          <p>I work on the CIRS school website, volunteer with Vallalar and edit student films.</p>
          <div className="cast-destinations">
            <a className="cast-work-link" href="#home-work-proof-title">Selected work <ArrowDown size={17} aria-hidden="true" /></a>
            <a className="cast-film-link" href="/studio" data-home-origin="gallery-films" onClick={followFilm}>
              Watch films <ArrowUpRight size={16} aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="cast-finishes">
          {canTurn && <button className="cast-turn" type="button" aria-label="Rotate sculpture" aria-pressed={turning}
            title={turning ? "Pause rotation" : "Rotate sculpture"} onClick={() => setTurning(value => !value)}>
            {turning ? <Pause size={18} aria-hidden="true" /> : <Rotate3d size={20} aria-hidden="true" />}
            <span>{turning ? "Pause" : "Rotate"}</span>
          </button>}
          <div className="cast-material-name">
            <span>Surface finish</span>
            <span aria-hidden="true">{material.name}</span>
          </div>
          <div className="cast-swatches" role="group" aria-label="Sculpture finish">
            {finishes.map((item, index) => (
              <button key={item.id} type="button" aria-label={item.name} title={item.name}
                aria-pressed={finish === item.id} data-swatch={item.id}
                onClick={() => setFinish(item.id)} onKeyDown={event => chooseAdjacent(event, index)}>
                <span aria-hidden="true" />
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
