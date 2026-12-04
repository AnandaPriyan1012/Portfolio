import { useCallback, useRef, useState, type KeyboardEvent, type MouseEvent } from "react";
import { ArrowUpRight, Orbit, Play } from "lucide-react";
import { projectAssets } from "../content";
import FeatureArt from "./feature-artwork";
import FeatureImageEffects from "./FeatureImageEffects";
import FeatureSculpture from "./FeatureSculpture";
import "./project-opening.css";

const features = [
  {
    id: "vantara", title: "Vantara", category: "Film", caption: "Masquerade trailer · 2:46",
    action: "View film", href: "/studio#vantara", thumbnail: "/media/film-thumbnails/vantara-masquerade-poster-320.webp",
  },
  {
    id: "cirs", title: "CIRS", category: "School website", caption: "The official school website",
    action: "Explore website", href: "/projects/cirs", thumbnail: projectAssets.cirs.mobilePreviewUrl!,
  },
  {
    id: "community", title: "Vallalar", category: "Volunteer work", caption: "Volunteer web and media work · Since 2023",
    action: "Explore project", href: "/projects/community", thumbnail: "/media/vallalar-language-ta-mobile.webp",
  },
] as const;

type Feature = (typeof features)[number];
type Props = {
  initialOrigin?: string | null;
  onNavigate: (path: Feature["href"], origin: string) => void;
};

export default function ProjectOpening({ initialOrigin, onNavigate }: Props) {
  const [selected, select] = useState(() => Math.max(0, features.findIndex(feature => initialOrigin === "feature-" + feature.id)));
  const [particleView, setParticleView] = useState(false);
  const [particlesAvailable, setParticlesAvailable] = useState(true);
  const disableParticles = useCallback(() => {
    setParticlesAvailable(false);
    setParticleView(false);
  }, []);
  const stageRef = useRef<HTMLDivElement>(null);
  const feature = features[selected];
  const token = "feature-" + feature.id;

  function open(event: MouseEvent<HTMLAnchorElement>) {
    if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    onNavigate(feature.href, token);
  }

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next;
    switch (event.key) {
      case "ArrowRight": next = (index + 1) % features.length; break;
      case "ArrowLeft": next = (index + features.length - 1) % features.length; break;
      case "Home": next = 0; break;
      case "End": next = features.length - 1; break;
      default: return;
    }
    event.preventDefault();
    select(next);
    event.currentTarget.parentElement?.querySelectorAll("button")[next]?.focus();
  }

  return (
    <section className="feature-opening" data-feature-hero="" data-feature={feature.id} aria-labelledby="feature-title">
      <div className="feature-stage" id="feature-stage" ref={stageRef}>
        <div key={feature.id} className="feature-art" data-scroll-art="">
          <FeatureArt featureId={feature.id} />
          <FeatureImageEffects feature={feature.id} stageRef={stageRef} active={!particleView} />
        </div>
        <FeatureSculpture feature={feature.id} particleView={particleView}
          stageRef={stageRef} onUnavailable={disableParticles} />
        <div className="feature-billing">
          <p className="feature-caption">{feature.caption}</p>
          <h1 id="feature-title">{feature.title}</h1>
          <div className="feature-actions">
            <a className="feature-link" data-feature-link="" data-home-origin={token} href={feature.href} onClick={open}>
              <span className="feature-link-icon" aria-hidden="true">
                {feature.id === "vantara" ? <Play size={17} fill="currentColor" /> : <ArrowUpRight size={22} />}
              </span>
              {feature.action}
            </a>
            {particlesAvailable && <button type="button" className="feature-mode" data-particle-toggle=""
              aria-pressed={particleView} onClick={() => setParticleView(value => !value)}>
              <Orbit size={18} aria-hidden="true" /> Particle view
            </button>}
          </div>
        </div>
      </div>
      <div className="feature-picker" role="group" aria-label="Featured projects">
        {features.map((item, index) => (
          <button key={item.id} type="button" aria-pressed={selected === index} aria-label={item.title}
            aria-controls="feature-stage" onKeyDown={event => move(event, index)} onClick={() => select(index)}>
            <img className="feature-thumbnail" src={item.thumbnail} alt="" width={76} height={48} />
            <span className="feature-pick-text"><strong>{item.title}</strong><span>{item.category}</span></span>
          </button>
        ))}
      </div>
    </section>
  );
}
