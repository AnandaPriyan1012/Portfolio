import { creativeMedia } from "../content";

export type FeaturedProjectId = "vantara" | "cirs" | "community";
const trailer = creativeMedia.find(film => film.id === "vantara")!;

export default function FeatureArt({ featureId }: { featureId: FeaturedProjectId }) {
  if (featureId === "vantara") return (
    <img className="feature-film-still" src={trailer.posterUrl ?? undefined}
      srcSet={[trailer.thumbnailSrcSet, trailer.posterUrl && trailer.posterUrl + " 1920w"].filter(Boolean).join(", ")}
      sizes="(max-width: 1024px) max(100vw, 78svh), 100vw"
      width={1920} height={1080} fetchPriority="high"
      alt="A blue-painted face framed by leaves in the Masquerade trailer." />
  );

  if (featureId === "community") return (
    <div className="feature-proofs feature-bilingual">
      <div className="feature-leaves">
        <figure>
          <img src="/media/vallalar-language-en-mobile.webp" width={390} height={420} alt="Vallalar’s English About page." />
          <figcaption>English</figcaption>
        </figure>
        <figure lang="ta">
          <img src="/media/vallalar-language-ta-mobile.webp" width={390} height={360} alt="‘About the Dharmasalai’ in Tamil." lang="en" />
          <figcaption>தமிழ்</figcaption>
        </figure>
      </div>
    </div>
  );

  return (
    <div className="feature-proofs feature-school">
      <img className="feature-proof-wide" src="/media/atlas-cirs-home-desktop.webp"
        width={1440} height={1000} alt="CIRS homepage showing the school beneath the mountains." />
      <img className="feature-proof-phone" src="/media/atlas-cirs-admissions-mobile.webp"
        width={390} height={1000} alt="Admissions Guide from the mobile CIRS website." />
    </div>
  );
}
