import { useState, type MouseEvent } from "react";
import { ArrowRight } from "lucide-react";
import { creativeMedia } from "../content";
import "./home-work-proof.css";

type ProofProject = "cirs" | "community" | "accuflow";
type HomeWorkProofProps = {
  onProject: (id: ProofProject, origin: string) => void;
  onNavigate: (path: string) => void;
};

const filmFrames = [
  { id: "vantara", src: "/media/film-moments/vantara-0076.webp", time: "01:16", alt: "A face painted blue and white beneath a canopy of branches in the Vantara trailer." },
  { id: "ted-ed-2026", src: "/media/film-moments/ted-ed-2026-0014.webp", time: "00:14", alt: "A speaker wearing a headset microphone on a red stage in TED-Ed auditions." },
  { id: "cirs-website-launch", src: "/media/film-moments/cirs-website-launch-0005.webp", time: "00:05", alt: "Students running across campus beneath the title The CIRS Experience in the launch film." },
].flatMap((frame) => {
  const film = creativeMedia.find((item) => item.id === frame.id);
  if (!film?.nativePlaybackApproved || !film.videoUrl) return [];
  return [{ ...frame, title: film.title, type: film.type, duration: film.caption.match(/\b\d+:\d{2}\b/)?.[0] }];
});

function ordinaryClick(event: MouseEvent<HTMLAnchorElement>) {
  return !event.defaultPrevented && event.button === 0 &&
    !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

type SourceImageProps = {
  src: string;
  mobile?: { src: string; width: number; height: number };
  alt: string;
  width: number;
  height: number;
  label: string;
};

function SourceImage({ src, mobile, alt, width, height, label }: SourceImageProps) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    return <span className="home-proof-unavailable" role="status">{label} image unavailable. The linked project remains available.</span>;
  }
  return (
    <picture className="home-proof-source">
      {mobile && <source media="(max-width: 640px)" srcSet={mobile.src} width={mobile.width} height={mobile.height} />}
      <img src={src} alt={alt} width={width} height={height} loading="lazy" decoding="async" onError={() => setFailed(true)} />
    </picture>
  );
}

export default function HomeWorkProof({ onProject, onNavigate }: HomeWorkProofProps) {
  function projectLink(event: MouseEvent<HTMLAnchorElement>, id: ProofProject) {
    if (!ordinaryClick(event)) return;
    event.preventDefault();
    onProject(id, `home-proof-${id}`);
  }

  function pageLink(event: MouseEvent<HTMLAnchorElement>, path: string) {
    if (!ordinaryClick(event)) return;
    event.preventDefault();
    onNavigate(path);
  }

  return (
    <section className="home-work-proof" aria-labelledby="home-work-proof-title">
      <header className="home-proof-intro">
        <h2 id="home-work-proof-title" data-gallery-enter="type">Selected work</h2>
        <a className="home-proof-link" href="/work" onClick={(event) => pageLink(event, "/work")}>Work index <ArrowRight size={17} aria-hidden="true" /></a>
      </header>

      <article className="home-proof-project home-proof-cirs" data-home-proof-project="cirs" aria-labelledby="home-proof-cirs-title">
        <div className="home-proof-project-heading" data-gallery-enter="type">
          <p className="home-proof-type">School website</p>
          <h3 id="home-proof-cirs-title">CIRS Admissions</h3>
        </div>
        <figure className="home-proof-artifact" data-gallery-enter="plate">
          <div className="home-proof-cirs-stage">
            <div className="home-proof-cirs-wide">
              <SourceImage src="/media/atlas-cirs-admissions-desktop.webp" width={1440} height={1000} label="CIRS Admissions" alt="The school’s Admissions Guide places the registered portal login beside a link to the application process." />
            </div>
            <div className="home-proof-cirs-phone">
              <SourceImage src="/media/atlas-cirs-admissions-mobile.webp" width={390} height={1000} label="CIRS phone layout" alt="Phone layout of the same Admissions Guide, with the portal login above the application process." />
            </div>
          </div>
          <figcaption>Admissions Guide <span>cirschool.org</span></figcaption>
        </figure>
        <div className="home-proof-account" data-gallery-enter="type">
          <p className="home-proof-lede">I wanted families to see the campus I knew.</p>
          <p>I proposed a refresh of our school website and worked alongside the school team on page design and development. The live Admissions Guide brings the portal login, application steps and Admissions Office contact into one place.</p>
          <a className="home-proof-link" href="/projects/cirs" data-home-origin="home-proof-cirs" onClick={(event) => projectLink(event, "cirs")}>Read the CIRS case study <ArrowRight size={17} aria-hidden="true" /></a>
        </div>
      </article>

      <article className="home-proof-project home-proof-community" data-home-proof-project="community" aria-labelledby="home-proof-community-title">
        <div className="home-proof-community-inner">
          <div className="home-proof-project-heading" data-gallery-enter="type">
            <p className="home-proof-type">Volunteer work since 2023</p>
            <h3 id="home-proof-community-title">Vallalar Sathya Dharmasalai</h3>
          </div>
          <div className="home-proof-account" data-gallery-enter="type">
            <p>I started by preparing and distributing meals. The organisers wanted to reach people beyond the Dharmasalai, so I took on its website and social media. I volunteer as Social Media &amp; Technology Head.</p>
            <a className="home-proof-link" href="/projects/community" data-home-origin="home-proof-community" onClick={(event) => projectLink(event, "community")}>Read about the volunteer work <ArrowRight size={17} aria-hidden="true" /></a>
          </div>
          <div className="home-proof-language-spread" data-gallery-enter="plate" role="group" aria-label="About pages from the public website review preview">
            <figure>
              <SourceImage src="/media/vallalar-language-en-desktop.webp" width={1440} height={500} mobile={{ src: "/media/vallalar-language-en-mobile.webp", width: 390, height: 420 }} label="Vallalar English About page" alt="The English About page opens with an introduction to Vallalar Sathya Dharmasalai in Kalpakkam." />
              <figcaption>About the Dharmasalai <span>English preview</span></figcaption>
            </figure>
            <figure>
              <SourceImage src="/media/vallalar-language-ta-desktop.webp" width={1440} height={400} mobile={{ src: "/media/vallalar-language-ta-mobile.webp", width: 390, height: 360 }} label="Vallalar Tamil About page" alt="The corresponding Tamil About-page opening from the same Vallalar website review preview." />
              <figcaption><span lang="ta">தருமசாலை பற்றி</span> <span>Tamil preview</span></figcaption>
            </figure>
          </div>
        </div>
      </article>

      <article className="home-proof-project home-proof-accuflow" data-home-proof-project="accuflow" aria-labelledby="home-proof-accuflow-title">
        <div className="home-proof-flow-inner">
          <div className="home-proof-project-heading" data-gallery-enter="type">
            <p className="home-proof-type">Interface prototype</p>
            <h3 id="home-proof-accuflow-title">AccuFlow</h3>
          </div>
          <div className="home-proof-account" data-gallery-enter="type">
            <p>The six-page prototype introduces a pressure-point product kit. On the Try It page, visitors can enter a question into a conversational guide.</p>
            <a className="home-proof-link" href="/projects/accuflow" data-home-origin="home-proof-accuflow" onClick={(event) => projectLink(event, "accuflow")}>Explore the prototype <ArrowRight size={17} aria-hidden="true" /></a>
          </div>
          <div className="home-proof-flow-spread" data-gallery-enter="plate">
            <figure>
              <SourceImage src="/media/atlas-accuflow-product-desktop.webp" width={1440} height={1000} label="AccuFlow product page" alt="The prototype’s Product page opens with its One kit. Three months. headline." />
              <figcaption>Product page</figcaption>
            </figure>
            <figure>
              <SourceImage src="/media/atlas-accuflow-guide-desktop.webp" width={1440} height={1000} label="AccuFlow guide" alt="The initial guide interface before any message has been submitted, including its prototype notice." />
              <figcaption>Try It <span>Initial guide interface</span></figcaption>
            </figure>
          </div>
        </div>
      </article>

      {filmFrames.length > 0 && <section className="home-proof-films" aria-labelledby="home-proof-films-title">
        <div className="home-proof-film-inner">
          <header>
            <h3 id="home-proof-films-title" data-gallery-enter="type">Film stills</h3>
            <a className="home-proof-link" href="/studio" onClick={(event) => pageLink(event, "/studio")}>All films in Studio <ArrowRight size={17} aria-hidden="true" /></a>
          </header>
          <div className="home-proof-film-strip" data-gallery-enter="plate">
            {filmFrames.map((film) =>
              <a className="home-proof-film" href={`/studio#${film.id}`} data-home-origin={`home-proof-film-${film.id}`} key={film.id} onClick={(event) => pageLink(event, `/studio#${film.id}`)}>
                <span className="home-proof-film-frame"><SourceImage src={film.src} width={480} height={270} label={film.title} alt={film.alt} /></span>
                <span className="home-proof-film-copy">
                  <span className="home-proof-film-name">{film.title}<ArrowRight size={17} aria-hidden="true" /></span>
                  <span className="home-proof-film-meta">{film.type}{film.duration && ` · ${film.duration}`} <span>Frame {film.time}</span></span>
                </span>
              </a>
            )}
          </div>
        </div>
      </section>}
    </section>
  );
}
