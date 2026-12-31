import { useState } from 'react';
import { formatLatLon, parseCoordinates } from '../geo/coords';
import type { Place } from '../search/results';
import { searchPlaces } from '../search/search';
import { strings } from '../strings';

/** A stop of a route by address or coordinates instead of a click on the globe. */
export function RouteStop({ nominatimUrl, onPick }: { nominatimUrl: string; onPick: (place: Place) => void }) {
  const [query, setQuery] = useState('');
  const [places, setPlaces] = useState<Place[]>([]);
  const [message, setMessage] = useState('');

  const pick = (place: Place) => {
    setQuery('');
    setPlaces([]);
    setMessage('');
    onPick(place);
  };

  async function submit() {
    const text = query.trim();
    if (!text || message === strings.searching) return;
    setPlaces([]);
    const point = parseCoordinates(text);
    if (point) return pick({ ...point, name: formatLatLon(point.lat, point.lon), range: 1500 });
    setMessage(strings.searching);
    const found = await searchPlaces(text, nominatimUrl);
    const all = [...found.netherlands, ...found.world];
    setPlaces(all);
    setMessage(found.failed.length ? `${strings.searchFailed} ${found.failed.join('; ')}` : all.length ? '' : strings.noResults);
  }

  return (
    <form
      className="stop"
      onSubmit={(event) => {
        event.preventDefault();
        void submit();
      }}
    >
      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder={strings.addStop} aria-label={strings.addStop} />
      {message && <p className="help">{message}</p>}
      {places.map((place, i) => (
        <button type="button" key={i} className="result" title={place.name} onClick={() => pick(place)}>
          <span>{place.name}</span>
        </button>
      ))}
    </form>
  );
}
