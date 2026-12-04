import { useState } from "react";
import { ArrowUpRight, FlipHorizontal2 } from "lucide-react";
import { projectAssets } from "../content";

type Layout = "desktop" | "phone";
const source = projectAssets.cirs;
const layouts = {
  desktop: { name: "Desktop", url: source.previewUrl!, width: 1440, height: 1000 },
  phone: { name: "Phone", url: source.mobilePreviewUrl!, width: 390, height: 844 },
} as const;

export default function CirsLayoutPrint() {
  const [layout, setLayout] = useState<Layout>(() => window.matchMedia("(max-width: 767px)").matches ? "phone" : "desktop");
  const [hasTurned, setHasTurned] = useState(false);
  const [failed, setFailed] = useState<Partial<Record<Layout, boolean>>>({});
  const alternate = layout === "desktop" ? "phone" : "desktop";

  return (
    <figure className="cirs-layout-print">
      <div className="layout-print-stage">
        <div className="layout-print-sheet" data-side={layout}>
          {(["desktop", "phone"] as const).map(side => {
            const capture = layouts[side];
            return (
              <div className={`layout-print-face layout-print-${side}`} key={side} aria-hidden={side !== layout}>
                {(side === layout || hasTurned) && (failed[side] ?
                  <p className="layout-print-error">{capture.name} capture unavailable.</p> :
                  <img src={capture.url} alt={`CIRS homepage on ${capture.name.toLowerCase()}, showing the campus and school navigation.`}
                    width={capture.width} height={capture.height} decoding="async" onError={() => setFailed(previous => ({ ...previous, [side]: true }))} />)}
              </div>
            );
          })}
        </div>
      </div>
      <figcaption>
        <a href="https://cirschool.org" target="_blank" rel="noopener noreferrer">cirschool.org <ArrowUpRight size={15} aria-hidden="true" /></a>
        <button type="button" onClick={() => { setHasTurned(true); setLayout(alternate); }}>
          <FlipHorizontal2 size={16} aria-hidden="true" /> Show {layouts[alternate].name.toLowerCase()} layout
        </button>
        <span className="visually-hidden" role="status">{layouts[layout].name} homepage capture</span>
      </figcaption>
    </figure>
  );
}
