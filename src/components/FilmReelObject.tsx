import { useId, useRef, useState, type CSSProperties, type PointerEvent } from 'react';
import { Play } from 'lucide-react';
import { creativeMedia } from '../content';
import { filmMoments, formatFilmTime, type FilmMoment } from '../film-moments';
import './film-reel-object.css';

type ViewerProps = { filmId: string; onPlay: (seconds: number) => void };
type Direction = -1 | 1;

function Wheel({ direction, onStep }: { direction: Direction; onStep: (direction: Direction) => void }) {
  const drag = useRef<{ x: number; pointerId: number } | null>(null);
  const skipClick = useRef(false);

  function grab(event: PointerEvent<HTMLButtonElement>) {
    if (event.button !== 0 || !event.isPrimary) return;
    drag.current = { x: event.clientX, pointerId: event.pointerId };
    skipClick.current = false;
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function dragWheel(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current;
    if (start?.pointerId !== event.pointerId) return;
    const delta = event.clientX - start.x;
    event.currentTarget.style.setProperty('--drag-angle', `${Math.max(-75, Math.min(75, delta))}deg`);
  }

  function release(event: PointerEvent<HTMLButtonElement>, cancelled = false) {
    const start = drag.current;
    if (start?.pointerId !== event.pointerId) return;
    drag.current = null;
    event.currentTarget.style.removeProperty('--drag-angle');
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    const delta = event.clientX - start.x;
    if (!cancelled && Math.abs(delta) >= 18) {
      skipClick.current = true;
      onStep(delta > 0 ? 1 : -1);
    }
  }

  return (
    <button type="button" className={`optical-wheel ${direction < 0 ? 'optical-feed' : 'optical-takeup'}`}
      aria-label={direction < 0 ? 'Previous film frame' : 'Next film frame'}
      onPointerDown={grab} onPointerMove={dragWheel} onPointerUp={event => release(event)}
      onPointerCancel={event => release(event, true)} onLostPointerCapture={() => { drag.current = null; }}
      onClick={event => {
        if (!skipClick.current || event.detail === 0) onStep(direction);
        skipClick.current = false;
      }}>
      <span className="optical-wheel-base" aria-hidden="true" />
      <span className="optical-wound-film" aria-hidden="true" />
      <span className="optical-spindle" aria-hidden="true">
        <span className="optical-wheel-plate optical-wheel-under" />
        <span className="optical-wheel-plate optical-wheel-face" />
        <span className="optical-hub"><i /></span>
      </span>
    </button>
  );
}

function FrameTable({ title, moments, onPlay }: { title: string; moments: FilmMoment[]; onPlay: ViewerProps['onPlay'] }) {
  const titleId = useId();
  const [position, setPosition] = useState(0);
  const count = moments.length;
  const index = ((position % count) + count) % count;
  const moment = moments[index];
  const time = formatFilmTime(moment.seconds);
  const vars = {
    '--reel-angle': `${position * 104}deg`,
    '--film-travel': `${position * -12}px`,
    '--frame-offset': `${index * -100}%`,
  } as CSSProperties;

  return (
    <section className="optical-viewer" aria-labelledby={titleId}>
      <div className="optical-heading">
        <h2 id={titleId}>Frame viewer</h2><p>Turn a reel or select a timecode.</p>
      </div>
      <div className="optical-stage" style={vars}>
        <div className="optical-shadow" aria-hidden="true" />
        <div className="optical-machine">
          <div className="optical-front-edge" aria-hidden="true" />
          <div className="optical-film-path" aria-hidden="true" />
          <Wheel direction={-1} onStep={direction => setPosition(value => value + direction)} />
          <div className="optical-film-gate" aria-hidden="true">
            <div className="optical-frame-window">
              <div className="optical-frames">
                {moments.map(frame => <img key={frame.seconds} src={frame.image} alt="" width="480" height="270" loading="lazy" decoding="async" />)}
              </div>
            </div>
          </div>
          <Wheel direction={1} onStep={direction => setPosition(value => value + direction)} />
          <span className="optical-roller optical-roller-left" aria-hidden="true" />
          <span className="optical-roller optical-roller-right" aria-hidden="true" />
          <div className="optical-scale" aria-hidden="true"><span>{time}</span></div>
          <i className="optical-screw optical-tl" aria-hidden="true" /><i className="optical-screw optical-tr" aria-hidden="true" />
          <i className="optical-screw optical-bl" aria-hidden="true" /><i className="optical-screw optical-br" aria-hidden="true" />
        </div>
      </div>
      <div className="optical-controls">
        <div className="optical-timecodes" role="group" aria-label={`Frame cues from ${title}`}>
          {moments.map((frame, frameIndex) => (
            <button key={frame.seconds} type="button" aria-label={`Show ${title} at ${formatFilmTime(frame.seconds)}`} aria-pressed={index === frameIndex}
              onClick={() => setPosition(position + frameIndex - index)}>{formatFilmTime(frame.seconds)}</button>
          ))}
        </div>
        <button className="optical-play" type="button" onClick={() => onPlay(moment.seconds)} aria-label={`Open ${title} at ${time}`}>
          <Play size={14} fill="currentColor" aria-hidden="true" /> Play from {time}
        </button>
      </div>
      <p className="optical-caption" aria-live="polite" aria-atomic="true"><span>{title} · {time}</span> {moment.alt}</p>
    </section>
  );
}

export default function FilmReelObject({ filmId, onPlay }: ViewerProps) {
  const film = creativeMedia.find(item => item.id === filmId);
  if (!film) return null;
  const moments = filmMoments(film);
  return moments.length ? <FrameTable key={film.id} title={film.title} moments={moments} onPlay={onPlay} /> : null;
}
