import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { ArrowLeft, ArrowRight, Play } from "lucide-react";
import type { creativeMedia } from "../content";
import { isApprovedDriveEmbed } from "./DriveFilmPlayer";
import { hasApprovedNativePlayback } from "../media-readiness";
import FilmReelObject from "./FilmReelObject";
import { findFilmMoment } from "../film-moments";

type Film = (typeof creativeMedia)[number];

const posterDescriptions: Record<string, string> = {
  "cck-trailer": "Hands over an open notebook on a desk in the CCK trailer.",
  "farewell-video": "A montage of classroom and social photographs in the Farewell video.",
  vantara: "A blue-painted face with closed eyes among palm leaves in the Vantara trailer.",
  "ted-ed-2026": "A speaker in a blue shirt on a red-lit stage during the TED-Ed auditions.",
  "cirs-website-launch": "The CIRS website’s Crossroads page with a gold feather beside its title.",
};

function isReady(film: Film) {
  return Boolean(
    hasApprovedNativePlayback(film) ||
    isApprovedDriveEmbed(film.embedUrl),
  );
}

function linkedFilmId(films: Film[]) {
  try {
    const id = decodeURIComponent(window.location.hash.slice(1));
    return films.find((film) => film.id === id && isReady(film))?.id ?? null;
  } catch {
    return null;
  }
}

export default function ScreeningRoom({
  films,
  onPlay,
  motionEnabled = false,
  asPage = false,
  onContact,
  onSelectFilm,
  onRelatedProject,
}: {
  films: Film[];
  onPlay: (id: string, startAt?: number) => void;
  motionEnabled?: boolean;
  asPage?: boolean;
  onContact?: () => void;
  onSelectFilm?: (id: string) => void;
  onRelatedProject?: (anchor: HTMLAnchorElement) => void;
}) {
  const choiceGroup = useId();
  const Heading = asPage ? "h1" : "h2";
  const programmeRef = useRef<HTMLDivElement>(null);
  const projectionRef = useRef<HTMLDivElement>(null);
  const selectedContextRef = useRef<HTMLDivElement>(null);
  const [selectedId, setSelectedId] = useState(() =>
    (asPage && linkedFilmId(films)) || films.find(hasApprovedNativePlayback)?.id || films.find(isReady)?.id || "",
  );
  const linkedFocus = useRef(asPage ? linkedFilmId(films) : null);
  const [linkedArrival, setLinkedArrival] = useState(0);
  const [scrollProgramme, setScrollProgramme] = useState(false);
  const readyFilms = films.filter(isReady);
  const selected = readyFilms.find((film) => film.id === selectedId) ?? readyFilms[0];
  const displayedPoster = useRef(selected?.id);

  function exposePoster(image: HTMLImageElement, filmId: string) {
    // A fresh route already has an entrance. Develop only a newly loaded
    // selection, so the photograph is never held waiting for the effect.
    const previous = displayedPoster.current;
    displayedPoster.current = filmId;
    if (previous === filmId || document.hidden ||
        document.documentElement.dataset.galleryMotion !== "ready" ||
        document.documentElement.dataset.opening === "active" ||
        !image.animate || !window.CSS || !("registerProperty" in CSS) ||
        !CSS.supports("mask-image", "radial-gradient(black, transparent)")) return;
    image.dataset.developing = "true";
    const exposure = image.animate(
      [{ "--cinema-dot-radius": "1.6px" }, { "--cinema-dot-radius": "6.3px" }],
      { duration: 780, easing: "cubic-bezier(.24,.6,.29,1)" },
    );
    exposure.id = "programme-halftone";
    exposure.onfinish = exposure.oncancel = () => { delete image.dataset.developing; };
  }

  useEffect(() => {
    if (!asPage) return;
    const selectLinkedFilm = () => {
      const id = linkedFilmId(films);
      if (!id) return;
      linkedFocus.current = id;
      setSelectedId(id);
      setLinkedArrival((arrival) => arrival + 1);
    };
    window.addEventListener("hashchange", selectLinkedFilm);
    window.addEventListener("ap:pathnamechange", selectLinkedFilm);
    return () => {
      window.removeEventListener("hashchange", selectLinkedFilm);
      window.removeEventListener("ap:pathnamechange", selectLinkedFilm);
    };
  }, [asPage, films]);

  useLayoutEffect(() => {
    if (!linkedFocus.current || linkedFocus.current !== selected?.id) return;
    // Give the linked film a native reading/focus destination. The programme's
    // existing focus guard then keeps scroll staging from replacing it on arrival.
    projectionRef.current?.querySelector<HTMLElement>(".screening-title-card h3")
      ?.focus({ preventScroll: true });
    linkedFocus.current = null;
  }, [selected?.id, linkedArrival]);

  const selectedPoster = selected && isReady(selected) ? selected.posterUrl : null;

  function selectFilm(film: Film) {
    if (!isReady(film)) return;
    setSelectedId(film.id);
    if (asPage) onSelectFilm?.(film.id);
  }

  function advanceFilm(direction: number) {
    const position = readyFilms.findIndex(film => film.id === selected?.id);
    selectFilm(readyFilms[(position + direction + readyFilms.length) % readyFilms.length]);
  }

  useEffect(() => {
    if (!motionEnabled) {
      setScrollProgramme(false);
      return;
    }
    const desktop = matchMedia(
      "(min-width: 1100px) and (pointer: fine) and (hover: hover)",
    );
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    const device = navigator as Navigator & {
      connection?: EventTarget & { saveData?: boolean };
      deviceMemory?: number;
    };
    const sync = () => {
      const lowPower = Boolean(
        device.connection?.saveData ||
          (device.hardwareConcurrency > 0 && device.hardwareConcurrency <= 2) ||
          (device.deviceMemory && device.deviceMemory <= 2),
      );
      setScrollProgramme(desktop.matches && !reducedMotion.matches && !lowPower);
    };
    sync();
    desktop.addEventListener("change", sync);
    reducedMotion.addEventListener("change", sync);
    device.connection?.addEventListener?.("change", sync);
    return () => {
      desktop.removeEventListener("change", sync);
      reducedMotion.removeEventListener("change", sync);
      device.connection?.removeEventListener?.("change", sync);
    };
  }, [motionEnabled]);

  useEffect(() => {
    const programme = programmeRef.current;
    if (!scrollProgramme || !programme) return;
    const rows = Array.from(
      programme.querySelectorAll<HTMLElement>("[data-film-id]"),
    );
    let observer: IntersectionObserver | null = null;
    let resizeFrame = 0;
    let focusFrame = 0;

    const selectAtMidpoint = () => {
      // Keep the inert programme unchanged during playback so its Watch
      // opener remains mounted for the dialog's focus restoration.
      // Focused programme controls also take precedence over scrolling.
      if (
        document.documentElement.dataset.opening === "active" ||
        document.querySelector("dialog[open]") ||
        programme.contains(document.activeElement) ||
        projectionRef.current?.contains(document.activeElement) ||
        selectedContextRef.current?.contains(document.activeElement)
      ) return;
      const midpoint = innerHeight / 2;
      const row = rows.find((item) => {
        if (item.dataset.ready !== "true") return false;
        const bounds = item.getBoundingClientRect();
        return bounds.top <= midpoint && bounds.bottom >= midpoint;
      });
      if (row?.dataset.filmId) setSelectedId(row.dataset.filmId);
    };
    const observe = () => {
      observer?.disconnect();
      // Pixel margins keep a two-pixel band at the viewport midpoint. Percent
      // root margins would instead resolve against the viewport's width.
      const inset = Math.max(0, innerHeight / 2 - 1);
      observer = new IntersectionObserver(selectAtMidpoint, {
        rootMargin: `-${inset}px 0px -${inset}px 0px`,
        threshold: 0,
      });
      rows.forEach((row) => observer!.observe(row));
      selectAtMidpoint();
    };
    const resize = () => {
      cancelAnimationFrame(resizeFrame);
      resizeFrame = requestAnimationFrame(observe);
    };
    const focusOut = () => {
      cancelAnimationFrame(focusFrame);
      focusFrame = requestAnimationFrame(selectAtMidpoint);
    };
    observe();
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("ap:openingchange", focusOut);
    programme.addEventListener("focusout", focusOut);
    projectionRef.current?.addEventListener("focusout", focusOut);
    selectedContextRef.current?.addEventListener("focusout", focusOut);
    const projection = projectionRef.current;
    const selectedContext = selectedContextRef.current;
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(resizeFrame);
      cancelAnimationFrame(focusFrame);
      window.removeEventListener("resize", resize);
      window.removeEventListener("ap:openingchange", focusOut);
      programme.removeEventListener("focusout", focusOut);
      projection?.removeEventListener("focusout", focusOut);
      selectedContext?.removeEventListener("focusout", focusOut);
    };
  }, [films, scrollProgramme]);

  return (
    <section
      id="studio"
      className="studio-section screening-room film-programme gallery-cinema"
      data-scroll-programme={scrollProgramme}
      data-page={asPage ? "studio" : undefined}
      aria-labelledby={`${choiceGroup}-heading`}
    >
      <div className="page-width">
        <header className="section-heading screening-heading" data-gallery-enter="type">
          <Heading id={`${choiceGroup}-heading`}>Films</Heading>
          <p className="screening-intro">The Masquerade trailer, school films and the launch of the CIRS website.</p>
        </header>

        <div className="screening-layout">
          <div className="screening-projection" ref={projectionRef} id={selected?.id} data-gallery-enter="plate">
            <div
              className="screening-screen"
              data-has-still={Boolean(selectedPoster)}
              aria-live="polite"
              aria-atomic="true"
            >
              {selected && selectedPoster && (
                <picture className="screening-still-window" key={`still-${selected.id}`}>
                  {selected.thumbnailSrcSet && <source
                    media="(max-width: 640px) and (max-resolution: 2dppx)"
                    srcSet={selected.thumbnailSrcSet}
                    sizes="92vw"
                  />}
                  <img
                    className="screening-still"
                    onLoad={event => exposePoster(event.currentTarget, selected.id)}
                    src={selectedPoster}
                    alt={posterDescriptions[selected.id] ?? `Still from ${selected.title}`}
                    width={640}
                    height={360}
                    loading="eager"
                    decoding="async"
                  />
                </picture>
              )}
              {selected && (
                <div className="screening-title-card">
                  <p>{selected.caption.replace(/\.$/, "")}</p>
                  <h3 tabIndex={-1}>{selected.title}</h3>
                  {isReady(selected) && (
                    <button
                      className="screening-play"
                      data-cursor="play"
                      onClick={() => onPlay(selected.id)}
                      aria-label={`Play selected film: ${selected.title}`}
                    >
                      <span className="screening-play-symbol" aria-hidden="true"><Play size={17} fill="currentColor" /></span>
                      Watch film
                    </button>
                  )}
                  {readyFilms.length > 1 && (
                    <div className="screening-transport" role="group" aria-label="Change featured film">
                      <button type="button" aria-label="Previous film in programme" onClick={() => advanceFilm(-1)}>
                        <ArrowLeft size={17} aria-hidden="true" />
                      </button>
                      <span>{readyFilms.indexOf(selected) + 1} / {readyFilms.length}</span>
                      <button type="button" aria-label="Next film in programme" onClick={() => advanceFilm(1)}>
                        <ArrowRight size={17} aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              )}
              {!selected && (
                <div className="screening-empty" role="status">
                  <h3>No films available yet.</h3>
                  <p>The collection titles remain listed below.</p>
                </div>
              )}
            </div>
          </div>

          <div
            className="studio-collection-index screening-programme"
            ref={programmeRef}
          >
            <div className="screening-programme-header" data-gallery-enter="type">
              <h2>Programme</h2>
              <span>{readyFilms.length} films to watch</span>
            </div>
            <fieldset>
              <legend className="screening-sr-only">Select a title</legend>
              <ol>
                {films.map((film) => (
                  <li
                    key={film.id}
                    data-film-id={film.id}
                    data-ready={isReady(film)}
                    data-selected={film.id === selected?.id}
                  >
                    <label>
                      <input
                        className="screening-choice"
                        type="radio"
                        name={choiceGroup}
                        checked={film.id === selected?.id}
                        disabled={!isReady(film)}
                        onChange={() => selectFilm(film)}
                        aria-label={film.title}
                      />
                      <span className="screening-row">
                        {film.posterUrl && <img
                          className="programme-thumbnail"
                          src={film.posterUrl}
                          srcSet={film.thumbnailSrcSet}
                          sizes="72px"
                          alt=""
                          width={72}
                          height={42}
                          loading="lazy"
                          decoding="async"
                        />}
                        <span className="screening-row-copy">
                          <span>{film.title}</span>
                          {film.alternateTitle && <small>{film.alternateTitle}</small>}
                          <small>{isReady(film) ? film.type : "Film unavailable"}</small>
                        </span>
                        <span
                          className="screening-selection"
                          aria-hidden="true"
                        />
                      </span>
                    </label>
                    {isReady(film) && (
                      <button type="button" className="screening-programme-watch" data-cursor="play"
                        aria-label={`Watch ${film.title}`}
                        onClick={() => { selectFilm(film); onPlay(film.id); }}>
                        <Play size={12} aria-hidden="true" /> Watch
                      </button>
                    )}
                  </li>
                ))}
              </ol>
            </fieldset>
          </div>
        </div>

        <div className="screening-selected-context" ref={selectedContextRef}>
          {selected && hasApprovedNativePlayback(selected) && (
            <FilmReelObject key={selected.id} filmId={selected.id} onPlay={seconds => onPlay(selected.id, seconds)} />
          )}
          {selected?.id === "cirs-website-launch" && findFilmMoment(selected, 26) && (
              <div className="film-moments-related">
                <p>The film shows an Admissions Guide view at 00:26. The related case covers my website work with the school’s team.</p>
                <a href="/projects/cirs" onClick={(event) => {
                  if (event.defaultPrevented || event.button !== 0 || event.metaKey ||
                    event.ctrlKey || event.shiftKey || event.altKey) return;
                  selectFilm(selected);
                  if (!onRelatedProject) return;
                  event.preventDefault();
                  onRelatedProject(event.currentTarget);
                }}>
                  Read the CIRS website case study <ArrowRight size={15} aria-hidden="true" />
                </a>
              </div>
          )}
        </div>
        {asPage && (
          <footer className="screening-contact">
            <h2>About the films</h2>
            <a
              href="/about#contact"
              onClick={(event) => {
                if (!onContact || event.defaultPrevented || event.button !== 0 ||
                  event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                event.preventDefault();
                onContact();
              }}
            >
              Contact Ananda <ArrowRight size={16} aria-hidden="true" />
            </a>
          </footer>
        )}
      </div>
    </section>
  );
}
