import { useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  Layers,
  List,
  Play,
} from "lucide-react";
import {
  accuflowStages,
  creativeMedia,
  projectAssets,
  projects,
  siteContent,
  type Project,
} from "../content";
import "./case-study.css";
import "./case-evidence.css";
import { hasApprovedNativePlayback } from "../media-readiness";
import Signature from "./Signature";
import CirsLayoutPrint from "./CirsLayoutPrint";
import BatchDispatchStudy from "./BatchDispatchStudy";
import CirsAdmissionsTour from "./CirsAdmissionsTour";
import CaseFilmCollection from "./CaseFilmCollection";
import CaseLaunchFilm from "./CaseLaunchFilm";
import CommunityLanguageStudy from "./CommunityLanguageStudy";
import InterfaceAtlas from "./InterfaceAtlas";

type Props = {
  project: Project;
  motionEnabled?: boolean;
  restoreSavedPosition?: boolean;
  onBack: () => void;
  onContact: () => void;
  onProject?: (id: Project["id"]) => void;
  onStudio?: (filmId?: string) => void;
};
const stateLabel: Record<string, string> = {
  cirs: "Live website",
  airkart: "Concept exploration",
  accuflow: "Product & interaction prototype",
  creative: "Creative collection",
  community: "Volunteer work · since 2023",
};

type CaseEvidencePreferences = {
  communityLanguage: "en" | "ta";
  accuflowView: "home" | "product" | "workflow" | "guide";
};
const evidenceStorageKey = "ap-case-evidence-v1";
let evidenceMemory: CaseEvidencePreferences = { communityLanguage: "en", accuflowView: "home" };
const isAccuflowView = (value: unknown): value is CaseEvidencePreferences["accuflowView"] =>
  typeof value === "string" && ["home", "product", "workflow", "guide"].includes(value);

function readEvidencePreferences() {
  try {
    const value: unknown = JSON.parse(sessionStorage.getItem(evidenceStorageKey) ?? "null");
    if (value && typeof value === "object") {
      const saved = value as Record<string, unknown>;
      if (saved.communityLanguage === "en" || saved.communityLanguage === "ta")
        evidenceMemory.communityLanguage = saved.communityLanguage;
      if (isAccuflowView(saved.accuflowView)) evidenceMemory.accuflowView = saved.accuflowView;
    }
  } catch { /* Optional storage cannot prevent inspecting the actual work. */ }
  return { ...evidenceMemory };
}

function rememberEvidencePreferences(selection: Partial<CaseEvidencePreferences>) {
  evidenceMemory = { ...evidenceMemory, ...selection };
  try { sessionStorage.setItem(evidenceStorageKey, JSON.stringify(evidenceMemory)); }
  catch { /* Keep this document's selections when storage is unavailable. */ }
  return { ...evidenceMemory };
}

export default function CaseStudyPage({
  project,
  motionEnabled = false,
  restoreSavedPosition = false,
  onBack,
  onContact,
  onProject,
  onStudio,
}: Props) {
  const [cut, setCut] = useState<"quick" | "director">("director");
  const [active, setActive] = useState("");
  const [mediaFailed, setMediaFailed] = useState(false);
  const [evidencePreferences, setEvidencePreferences] = useState(readEvidencePreferences);
  const pageRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef<HTMLProgressElement>(null);
  const progressLabelRef = useRef<HTMLSpanElement>(null);
  const isAccuFlow = project.id === "accuflow";
  const sequence = projects.filter((item) =>
    ["cirs", "community", "accuflow"].includes(item.id),
  );
  const nextProject =
    sequence[
      (sequence.findIndex((item) => item.id === project.id) + 1) %
        sequence.length
    ];
  const assets = projectAssets[project.id];
  const hasAdmissions = project.id === "cirs" && !!assets.admissionsUrl;
  const launchFilm = project.id === "cirs"
    ? creativeMedia.find((film) => film.id === "cirs-website-launch" && hasApprovedNativePlayback(film))
    : undefined;
  const evidenceChapter = project.id === "community"
    ? { id: "languages", label: "English & Tamil website views" }
    : isAccuFlow
      ? { id: "interfaces", label: "Inside the website prototype" }
      : launchFilm
        ? { id: "launch", label: "The website launch film" }
        : null;
  const companion = project.id === "cirs" ? {
    image: "/media/film-thumbnails/cirs-website-launch-poster-320.webp", width: 320, height: 180, label: "Website launch film · 0:38",
  } : project.id === "community" ? {
    image: "/media/vallalar-language-ta-mobile.webp", width: 390, height: 620, label: "English and Tamil editions",
  } : isAccuFlow ? {
    image: "/media/atlas-accuflow-product-mobile.webp", width: 390, height: 844, label: "Explore the four interface views",
  } : null;
  const hasContact =
    !!siteContent.contact.email || siteContent.contact.socials.length > 0;
  const chapterTitles =
    project.id === "cirs"
      ? {
          context: "Helping families find the next step",
          role: "Web development & creative work",
          process: "From application access to enquiries",
          outcome: "A live school website",
        }
      : project.id === "community"
        ? {
            context: "Digital support for community service",
            role: "A voluntary role, since 2023",
            process: "One commitment, several channels",
            outcome: "Ongoing work, public preview",
          }
        : {
            context: "The idea",
            role: "My contribution",
            process: "The work",
            outcome: "Where it stands",
          };
  const detailed = isAccuFlow
    ? accuflowStages
    : [
        {
          id: "challenge",
          title: chapterTitles.context,
          body: project.story.challenge,
        },
        { id: "role", title: chapterTitles.role, body: project.story.role },
        {
          id: "process",
          title: chapterTitles.process,
          body: project.story.process,
        },
        {
          id: "outcome",
          title: chapterTitles.outcome,
          body: project.story.outcome,
        },
        { id: "lessons", title: "What I learned", body: project.story.lessons },
      ];
  const hasLongerCut = detailed.some((section) => section.body.trim() &&
    !["challenge", "role", "outcome"].includes(section.id));
  const sections = (
    cut === "director"
      ? detailed
      : [
          {
            id: "mission",
            title: chapterTitles.context,
            body: project.story.challenge,
          },
          { id: "role", title: chapterTitles.role, body: project.story.role },
          {
            id: "outcome",
            title: chapterTitles.outcome,
            body: project.story.outcome,
          },
        ]
  ).filter((section) => section.body.trim());
  const anchor = (id: string) => `case-${project.id}-${id}`;

  // Initialize the case before App's layout-phase history restoration. A
  // later passive reset would overwrite a saved nonzero reload position.
  useLayoutEffect(() => {
    setMediaFailed(false);
    const previous = document.title;
    document.title = `${project.title} — Ananda Priyan`;
    // A validated native Studio return belongs to App's saved-position/focus
    // restoration. Fresh and reloaded chapter links still align below.
    if (restoreSavedPosition) return () => { document.title = previous; };
    const page = pageRef.current;
    const initialHash = window.location.hash;
    let chapter: HTMLElement | null = null;
    try {
      const id = decodeURIComponent(initialHash.slice(1));
      const target = document.getElementById(id);
      if (id.startsWith(`case-${project.id}-`) && page?.contains(target) &&
        target?.hasAttribute("data-reader-chapter")) chapter = target;
    } catch { /* An invalid fragment keeps the ordinary case entry. */ }
    if (!page || !chapter) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return () => { document.title = previous; };
    }

    // A document's native fragment jump precedes React's case layout. Finish
    // that initial chapter once its writing/media and the AP opening settle.
    // Later native chapter links and history retain their existing ownership.
    let pending = true;
    let ready = false;
    let frame = 0;
    let timeout = 0;
    const imageCleanups: (() => void)[] = [];
    const stop = () => {
      pending = false;
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      for (const type of ["wheel", "pointerdown", "touchstart", "keydown"])
        window.removeEventListener(type, interaction, true);
      window.removeEventListener("hashchange", stop);
      window.removeEventListener("popstate", stop);
      window.removeEventListener("ap:openingchange", align);
      imageCleanups.forEach((complete) => complete());
    };
    const interaction = (event: Event) => { if (event.isTrusted) stop(); };
    const align = () => {
      if (!pending || !ready || document.documentElement.dataset.opening === "active") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        if (!pending || window.location.hash !== initialHash || !chapter.isConnected ||
          document.documentElement.dataset.opening === "active") return;
        chapter.scrollIntoView({ block: "start", behavior: "instant" });
        chapter.focus({ preventScroll: true });
        stop();
      });
    };
    for (const type of ["wheel", "pointerdown", "touchstart", "keydown"])
      window.addEventListener(type, interaction, { passive: true, capture: true });
    window.addEventListener("hashchange", stop);
    window.addEventListener("popstate", stop);
    window.addEventListener("ap:openingchange", align);
    const images = [...page.querySelectorAll("img")].filter((image) =>
      image.loading !== "lazy" && Boolean(image.compareDocumentPosition(chapter) & Node.DOCUMENT_POSITION_FOLLOWING));
    const imageReady = images.map((image) => {
      if (image.complete) return image.decode().catch(() => undefined);
      return new Promise<void>((resolve) => {
        const complete = () => {
          image.removeEventListener("load", complete);
          image.removeEventListener("error", complete);
          resolve();
        };
        imageCleanups.push(complete);
        image.addEventListener("load", complete, { once: true });
        image.addEventListener("error", complete, { once: true });
      });
    });
    const bounded = new Promise<void>((resolve) => { timeout = window.setTimeout(resolve, 1800); });
    void Promise.race([Promise.allSettled([document.fonts.ready, ...imageReady]), bounded]).then(() => {
      if (!pending) return;
      clearTimeout(timeout);
      ready = true;
      align();
    });
    return () => {
      stop();
      document.title = previous;
    };
  }, [project.id, project.title, restoreSavedPosition]);

  useEffect(() => {
    const page = pageRef.current;
    if (!page) return;

    // One measured reading line drives the existing index, the glass edges and
    // the native progress element. Scroll only schedules work; nothing ticks at rest.
    const chapters = Array.from(
      page.querySelectorAll<HTMLElement>("[data-reader-chapter]"),
    );
    const media = Array.from(
      page.querySelectorAll<HTMLElement>("[data-reader-media]"),
    );
    const depthPreference = window.matchMedia(
      "(min-width: 1000px) and (hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
    );
    const device = navigator as Navigator & {
      deviceMemory?: number;
      connection?: { saveData?: boolean };
    };
    const constrained =
      device.connection?.saveData ||
      (device.deviceMemory !== undefined && device.deviceMemory <= 4) ||
      (device.hardwareConcurrency > 0 && device.hardwareConcurrency <= 4);
    let depthEnabled = motionEnabled && depthPreference.matches && !constrained;
    let geometry: { element: HTMLElement; top: number; height: number }[] = [];
    let mediaGeometry: typeof geometry = [];
    let frame = 0;
    let needsMeasure = true;
    let disposed = false;
    let previousActive = "";
    let previousPercent = -1;
    const clamp = (value: number) => Math.min(1, Math.max(0, value));
    const measure = (elements: HTMLElement[]) =>
      elements.map((element) => {
        const rect = element.getBoundingClientRect();
        return { element, top: rect.top + window.scrollY, height: rect.height };
      });

    const update = () => {
      frame = 0;
      if (disposed) return;
      if (needsMeasure) {
        geometry = measure(chapters);
        mediaGeometry = measure(media);
        needsMeasure = false;
      }
      const viewport = window.innerHeight;
      const readingLine = window.scrollY + Math.max(120, viewport * 0.32);
      const first = geometry[0];
      const last = geometry.at(-1);
      if (first && last) {
        const progress = clamp(
          (readingLine - first.top) / (last.top + last.height - first.top),
        );
        page.style.setProperty("--story-progress", String(progress));
        const percent = Math.round(progress * 100);
        if (percent !== previousPercent) {
          if (progressRef.current) progressRef.current.value = percent;
          if (progressLabelRef.current)
            progressLabelRef.current.textContent = `${String(percent).padStart(2, "0")}%`;
          previousPercent = percent;
        }
        let current = "";
        geometry.forEach(({ element, top, height }) => {
          const progress = clamp((readingLine - top) / height);
          element.style.setProperty("--chapter-progress", String(progress));
          if (readingLine >= top - 1) current = element.id;
        });
        if (current !== previousActive) {
          chapters.forEach((chapter) => {
            chapter.toggleAttribute("data-reading", chapter.id === current);
          });
          setActive(current);
          previousActive = current;
        }
      }
      if (depthEnabled) {
        mediaGeometry.forEach(({ element, top, height }) => {
          const arrival = clamp(
            (window.scrollY + viewport * 0.87 - top) /
              Math.min(height * 0.5, viewport * 0.65),
          );
          element.style.setProperty("--media-arrival", String(arrival));
        });
      }
    };
    const schedule = () => {
      if (!frame && !disposed) frame = window.requestAnimationFrame(update);
    };
    const remeasure = () => {
      needsMeasure = true;
      schedule();
    };
    const setDepthPreference = () => {
      depthEnabled = motionEnabled && depthPreference.matches && !constrained;
      page.toggleAttribute("data-reader-depth", depthEnabled);
      remeasure();
    };
    const resizeObserver = new ResizeObserver(remeasure);
    const story = page.querySelector(".case-story-column");
    if (story) resizeObserver.observe(story);
    media.forEach((surface) => resizeObserver.observe(surface));
    page.addEventListener("load", remeasure, true);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", remeasure, { passive: true });
    depthPreference.addEventListener("change", setDepthPreference);
    document.fonts.ready.then(() => {
      if (!disposed) remeasure();
    });
    setDepthPreference();

    return () => {
      disposed = true;
      window.cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      page.removeEventListener("load", remeasure, true);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", remeasure);
      depthPreference.removeEventListener("change", setDepthPreference);
      page.removeAttribute("data-reader-depth");
      page.style.removeProperty("--story-progress");
      chapters.forEach((chapter) => {
        chapter.removeAttribute("data-reading");
        chapter.style.removeProperty("--chapter-progress");
      });
      media.forEach((surface) => surface.style.removeProperty("--media-arrival"));
    };
  }, [project.id, cut, hasAdmissions, mediaFailed, motionEnabled]);

  return (
    <div
      ref={pageRef}
      className={`case-page gallery-case${isAccuFlow ? " case-accuflow" : ""}`}
      data-project={project.id}
      data-reader-motion={motionEnabled ? "on" : "off"}
    >
      <a className="case-skip" href="#case-body">
        Skip to case study
      </a>
      <header className="case-topbar">
        <span className="case-topbar-progress" aria-hidden="true" />
        <button className="case-back" onClick={onBack}>
          <ArrowLeft size={15} />
          <span>Back to portfolio</span>
        </button>
        <a
          className="case-wordmark"
          href="#case-top"
          aria-label="Back to case-study beginning"
        >
          <Signature />
        </a>
        <span className="case-topbar-caption">
          Ananda Priyan <span>/ Selected work</span>
        </span>
      </header>
      <main id="case-top">
        <div className={`case-cover case-cover-${project.id}`}>
          <section className="case-hero" aria-labelledby="case-project-title">
            <div className="gallery-case-masthead" data-gallery-enter="type">
              <p className="case-cover-status">{stateLabel[project.id]}</p>
              <h1 id="case-project-title">{project.title}</h1>
            </div>
            <div className="gallery-case-deck">
              <p className="case-cover-summary">{project.description}</p>
              <div className="case-cover-links">
                <a className="case-read-link" href="#case-body">Read the case study <ArrowDown size={15} aria-hidden="true" /></a>
                {project.link && <div className="case-passport-strip">
                  <a href={project.link} target="_blank" rel="noopener noreferrer">
                    {isAccuFlow ? "Open prototype" : project.id === "community" ? "Open review preview" : "Visit school website"}
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </div>}
              </div>
            </div>
          </section>
          <section className="case-media" aria-label="Project media">
            <div className="gallery-main-plate" data-gallery-enter="plate">
              {project.id === "creative" ? (
                <CaseFilmCollection onStudio={onStudio} />
              ) : project.id === "cirs" ? (
                <CirsLayoutPrint />
              ) : project.id === "airkart" ? (
                <BatchDispatchStudy rate={4} batch={2} motionEnabled={motionEnabled} />
              ) : assets?.previewUrl && !mediaFailed ? (
                <figure>
                  <picture data-reader-media>
                    {assets.mobilePreviewUrl && (
                      <source
                        media="(max-width: 767px)"
                        srcSet={assets.mobilePreviewUrl}
                        width={390}
                        height={isAccuFlow ? 844 : 620}
                      />
                    )}
                    <img
                      src={assets.previewUrl}
                      width={1440}
                      height={isAccuFlow ? 1000 : 500}
                      alt={project.id === "community"
                        ? "Vallalar website review preview, About page"
                        : "AccuFlow website prototype, opening guide interface"}
                      fetchPriority="high"
                      onError={() => setMediaFailed(true)}
                    />
                  </picture>
                  <figcaption>{assets.previewCaption ?? project.title}</figcaption>
                </figure>
              ) : (
                <p className="case-source-missing" role="status">The project capture could not load. The case study continues below.</p>
              )}
            </div>
            {companion && evidenceChapter && (
              <a className="gallery-companion" href={`#${anchor(evidenceChapter.id)}`}>
                <img src={companion.image} alt="" width={companion.width} height={companion.height} decoding="async" />
                <span>{companion.label}<ArrowDown size={18} aria-hidden="true" /></span>
              </a>
            )}
          </section>
        </div>
        <div id="case-body" className="case-body" tabIndex={-1}>
          <aside className="case-sidebar">
            <span className="case-micro">
              <List size={12} /> In this story
            </span>
            <div className="case-reading-progress">
              <span>
                Story progress <span ref={progressLabelRef}>00%</span>
              </span>
              <progress
                ref={progressRef}
                value={0}
                max={100}
                aria-label="Case study reading progress"
              />
            </div>
            <nav aria-label="Case study chapters">
              {sections.map((section, i) => (
                <a
                  key={section.id}
                  href={`#${anchor(section.id)}`}
                  className={active === anchor(section.id) ? "active" : ""}
                  aria-current={
                    active === anchor(section.id) ? "location" : undefined
                  }
                >
                  <span>{String(i + 1).padStart(2, "0")}</span>
                  {section.title}
                </a>
              ))}
              {hasAdmissions && (
                <a
                  href="#case-cirs-admissions"
                  className={active === "case-cirs-admissions" ? "active" : ""}
                  aria-current={
                    active === "case-cirs-admissions" ? "location" : undefined
                  }
                >
                  <span aria-hidden="true">
                    <ArrowRight size={12} />
                  </span>
                  The Admissions page
                </a>
              )}
              {evidenceChapter && (
                <a
                  href={`#${anchor(evidenceChapter.id)}`}
                  className={active === anchor(evidenceChapter.id) ? "active" : ""}
                  aria-current={active === anchor(evidenceChapter.id) ? "location" : undefined}
                >
                  <span aria-hidden="true"><ArrowRight size={12} /></span>
                  {evidenceChapter.label}
                </a>
              )}
            </nav>
          </aside>
          <div className="case-story-column">
            {hasLongerCut && <div className="case-cut-controls">
              <div>
                <span className="case-micro">Reading length</span>
              </div>
              <div
                className="case-cut-toggle"
                role="group"
                aria-label="Case study reading mode"
              >
                <button
                  aria-pressed={cut === "quick"}
                  onClick={() => {
                    setCut("quick");
                    setActive("");
                  }}
                >
                  <Play size={12} />
                  Quick cut
                </button>
                <button
                  aria-pressed={cut === "director"}
                  onClick={() => {
                    setCut("director");
                    setActive("");
                  }}
                >
                  <Layers size={12} />
                  Director’s cut
                </button>
              </div>
            </div>}
            <div className="case-stages">
              {sections.map((section, i) => (
                <section
                  id={anchor(section.id)}
                  key={`${cut}-${section.id}`}
                  className="case-stage"
                  data-reader-chapter
                  aria-labelledby={`${anchor(section.id)}-title`}
                  tabIndex={-1}
                >
                  <span className="case-stage-number">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <h2 id={`${anchor(section.id)}-title`}>{section.title}</h2>
                    <p>{section.body}</p>
                  </div>
                </section>
              ))}
            </div>
            {hasAdmissions && (
              <section
                id="case-cirs-admissions"
                className="case-admissions"
                data-reader-chapter
                aria-labelledby="case-admissions-title"
                tabIndex={-1}
              >
                <span className="case-micro">The Admissions page</span>
                <h2 id="case-admissions-title">The route into Admissions.</h2>
                <p>
                  The Admissions Guide groups three practical questions:
                  entry-class availability, access to the application portal,
                  and dates or assessment arrangements. The page directs current
                  enquiries to the Admissions Office, while keeping the
                  registered portal and the process guide close to the
                  introduction.
                </p>
                <figure>
                  <div className="case-image-surface" data-reader-media>
                    <CirsAdmissionsTour
                      src={assets.admissionsUrl!}
                      motionEnabled={motionEnabled}
                    />
                  </div>
                  <figcaption>
                    Screenshot captured from the public Admissions page at
                    cirschool.org.
                  </figcaption>
                </figure>
                <a
                  href="https://cirschool.org/admissions.html"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Visit the Admissions Guide <ArrowRight size={16} />
                </a>
              </section>
            )}
            {evidenceChapter && (
              <section
                id={anchor(evidenceChapter.id)}
                className={`case-project-evidence case-project-evidence-${project.id}`}
                data-reader-chapter
                aria-labelledby={`${anchor(evidenceChapter.id)}-title`}
                tabIndex={-1}
              >
                <span className="case-micro">
                  {project.id === "community" ? "A bilingual website preview" : isAccuFlow ? "Four routes through the prototype" : "From the website to its launch"}
                </span>
                <h2 id={`${anchor(evidenceChapter.id)}-title`}>
                  {project.id === "community" ? "The website, in two languages." : isAccuFlow ? "From product introduction to guide." : "The website launch, on film."}
                </h2>
                <p>
                  {project.id === "community"
                    ? "The matching English and Tamil About-page routes come from the public website review preview. Switch between their captured openings below."
                    : isAccuFlow
                      ? "Follow the actual Homepage, Product, How it works and Guide captures. Each view shows a different part of the website prototype, with its original interface and a link to the source route."
                      : "Campus life, the Words become worlds page and Admissions appear in this supplied 38-second website launch film. Watch it here, or continue to the Studio collection."}
                </p>
                {project.id === "community" ? (
                  <CommunityLanguageStudy
                    initialLanguage={evidencePreferences.communityLanguage}
                    onLanguageChange={(language) => setEvidencePreferences(rememberEvidencePreferences({ communityLanguage: language }))}
                  />
                ) : isAccuFlow ? (
                  <InterfaceAtlas
                    project="accuflow"
                    initialView={evidencePreferences.accuflowView}
                    onViewChange={(view) => {
                      if (isAccuflowView(view)) setEvidencePreferences(rememberEvidencePreferences({ accuflowView: view }));
                    }}
                  />
                ) : launchFilm && hasApprovedNativePlayback(launchFilm) && (
                  <div className="case-launch-artifact">
                    <CaseLaunchFilm
                      film={launchFilm}
                      posterSrc="/media/cirs-launch-case-0005.webp"
                    />
                    <a
                      href="/studio#cirs-website-launch"
                      onClick={(event) => {
                        if (!onStudio || event.defaultPrevented || event.button !== 0 ||
                          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
                        event.preventDefault();
                        onStudio("cirs-website-launch");
                      }}
                    >
                      Open the launch film in Studio · 0:38 <ArrowRight size={16} aria-hidden="true" />
                    </a>
                  </div>
                )}
              </section>
            )}
            {project.link && (
              <a
                className="case-live-link"
                href={project.link}
                target="_blank"
                rel="noopener noreferrer"
              >
                <div>
                  <strong>{isAccuFlow ? "Open the AccuFlow prototype" :
                    project.id === "community" ? "View the Vallalar website preview" : "Visit the school website"}</strong>
                </div>
                <span>
                  {new URL(project.link).hostname}
                  <ArrowRight size={24} />
                </span>
              </a>
            )}
          </div>
        </div>
        <a
          className="case-next-story"
          href={`/projects/${nextProject.id}`}
          onClick={(event) => {
            if (
              !onProject ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            )
              return;
            event.preventDefault();
            onProject(nextProject.id);
          }}
        >
          <div>
            <span className="section-label">Next project</span>
            <h2>{nextProject.title}</h2>
            <p>{nextProject.subtitle}</p>
            <span className="case-next-action">
              Read case study <ArrowRight size={18} aria-hidden="true" />
            </span>
          </div>
          {projectAssets[nextProject.id].previewUrl && (
            <div className="case-next-preview">
              <img
                src={projectAssets[nextProject.id].previewUrl!}
                alt={`${nextProject.title} — actual website interface`}
                loading="lazy"
              />
            </div>
          )}
        </a>
        <section className="case-closing">
          {hasContact ? (
            <>
              <span className="case-micro">
                Get in touch
              </span>
              <button onClick={onContact}>
                Contact Ananda <ArrowRight size={18} />
              </button>
            </>
          ) : (
            <button onClick={onBack}>
              Return to portfolio <ArrowRight size={18} />
            </button>
          )}
        </section>
      </main>
      <footer className="case-footer">
        <button onClick={onBack}>
          <ArrowLeft size={14} />
          Return to portfolio
        </button>
        <span>
          <small>Built with AI assistance for Ananda Priyan.</small>
        </span>
        <a href="#case-top" aria-label="Back to top of case study">
          <ArrowRight size={16} />
        </a>
      </footer>
    </div>
  );
}
