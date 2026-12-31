import { useEffect, useState, type CSSProperties } from 'react';
import { createRowMask } from '../geo/nlMask';
import { strings } from '../strings';
import { Icon } from './icons';
import { movable } from './movable';
import { PanelHead } from './PanelHead';
import { releasesAt, takenAt, years, type Spot } from '../time/fetch';
import { stepFor, type Release, type Year } from '../time/history';

const inNl = createRowMask();
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const KML_STEPS = 1000;

/**
 * One date for the imagery: PDOK's photo of that year in the Netherlands, the Wayback release of
 * that date elsewhere. The steps on offer are those for the middle of the screen.
 */
export function TimeSlider(props: {
  spot?: Spot;
  /** Tiles are still coming in. */
  busy: boolean;
  hasEsriKey: boolean;
  time?: string;
  onTime: (time?: string) => void;
  /** The period that open files cover, and the moment chosen in it. */
  range?: [number, number];
  moment?: number;
  onMoment: (moment?: number) => void;
  onLabel: (label: string) => void;
  onError: (message: string) => void;
  onClose: () => void;
}) {
  const { spot, time, range } = props;
  const dutch = !!spot && inNl(spot.lon, spot.lat);
  const [photoYears, setPhotoYears] = useState<Year[]>([]);
  const [local, setLocal] = useState<{ spot: Spot; releases: Release[] }>();
  const [taken, setTaken] = useState<{ key: string; date?: string }>();
  const { hasEsriKey, onError, onLabel } = props;

  useEffect(() => {
    years().then(setPhotoYears, (error: unknown) => onError(`${strings.historyFailed} PDOK: ${String(error)}`));
  }, []);

  useEffect(() => {
    if (!spot || dutch || !hasEsriKey) return;
    let current = true;
    releasesAt(spot).then(
      (releases) => current && setLocal({ spot, releases }),
      (error: unknown) => current && onError(`${strings.historyFailed} Wayback: ${String(error)}`),
    );
    return () => {
      current = false;
    };
  }, [spot?.lon, spot?.lat, spot?.zoom, dutch, hasEsriKey]);

  const loading = !dutch && hasEsriKey && local?.spot !== spot;
  const steps: (Year | Release)[] = dutch ? photoYears : hasEsriKey && local ? local.releases : [];
  const chosen = time ? stepFor(steps, time) : undefined;
  const index = chosen ? steps.indexOf(chosen) : steps.length;
  const release = chosen && 'id' in chosen ? chosen : undefined;
  const key = release && spot ? `${release.id} ${spot.lon} ${spot.lat}` : '';

  useEffect(() => {
    if (!release || !spot) return;
    let current = true;
    takenAt(release, spot).then(
      (date) => current && setTaken({ key, date }),
      () => current && setTaken({ key }),
    );
    return () => {
      current = false;
    };
  }, [key]);

  let label = strings.imageryNow;
  if (chosen && 'layer' in chosen) label = `${strings.aerialPhotos} ${chosen.label}`;
  else if (release) label = `${strings.released} ${release.date}${taken?.key === key && taken.date ? ` · ${strings.taken} ${taken.date}` : ''}`;

  // Only a chosen date is worth showing in the status bar.
  const shown = chosen ? label : '';
  useEffect(() => onLabel(shown), [shown]);
  useEffect(() => () => onLabel(''), []);

  const go = (i: number) => props.onTime(i >= steps.length ? undefined : steps[Math.max(0, i)]!.date);
  const moment = range && (props.moment ?? range[1]);

  return (
    <section className="timeline" aria-label={strings.timeSlider} {...movable('time')}>
      <PanelHead title={chosen ? ('layer' in chosen ? chosen.label : chosen.date) : strings.now} onClose={props.onClose} />
      {!dutch && !hasEsriKey ? (
        <p>{strings.historyNeedsKey}</p>
      ) : (
        <>
          <p aria-live="polite">{loading ? strings.lookingForDates : props.busy ? `${label} · ${strings.loadingMap}` : label}</p>
          <div className="scrub">
            <button aria-label={strings.earlier} disabled={index <= 0} onClick={() => go(index - 1)}>
              <Icon name="earlier" />
            </button>
            <input type="range" aria-label={strings.imageryDate} style={{ '--steps': Math.max(1, steps.length) } as CSSProperties} min={0} max={steps.length} value={index} disabled={!steps.length} onChange={(e) => go(Number(e.target.value))} />
            <button aria-label={strings.later} disabled={index >= steps.length} onClick={() => go(index + 1)}>
              <Icon name="later" />
            </button>
          </div>
          {steps[0] && (
            <p className="ends">
              <span>{'label' in steps[0] ? steps[0].label : steps[0].date.slice(0, 4)}</span>
              <span>{strings.now}</span>
            </p>
          )}
        </>
      )}
      {range && range[1] > range[0] && (
        <>
          <p>
            {strings.placesUpTo} {day(moment!)}
          </p>
          <div className="scrub">
            <input
              type="range"
              aria-label={strings.placesUpTo}
              min={0}
              max={KML_STEPS}
              value={Math.round(((moment! - range[0]) / (range[1] - range[0])) * KML_STEPS)}
              onChange={(e) => {
                const step = Number(e.target.value);
                // At the far end nothing is filtered out.
                props.onMoment(step >= KML_STEPS ? undefined : range[0] + ((range[1] - range[0]) * step) / KML_STEPS);
              }}
            />
          </div>
        </>
      )}
    </section>
  );
}
