import { expect, it } from 'vitest';
import { parseLocatieserver, parseNominatim } from './results';

it('reads PDOK Locatieserver results', () => {
  const body = { response: { docs: [{ weergavenaam: 'Domplein, Utrecht', type: 'weg', centroide_ll: 'POINT(5.12 52.09)' }, { weergavenaam: 'no point' }] } };
  expect(parseLocatieserver(body)).toEqual([{ name: 'Domplein, Utrecht', lat: 52.09, lon: 5.12, range: 800 }]);
});

it('reads Nominatim results and uses the bounding box for the view distance', () => {
  const body = [{ display_name: 'Paris, France', lat: '48.85', lon: '2.35', boundingbox: ['48.8', '48.9', '2.2', '2.5'] }];
  const [paris] = parseNominatim(body);
  expect(paris).toMatchObject({ name: 'Paris, France', lat: 48.85, lon: 2.35 });
  expect(paris!.range).toBeGreaterThan(15_000);
  expect(paris!.range).toBeLessThan(60_000);
});

it('ignores unexpected bodies', () => {
  expect(parseNominatim({ error: 'x' })).toEqual([]);
  expect(parseLocatieserver(null)).toEqual([]);
});

it('drops Nominatim hits with the same name', () => {
  const hit = { display_name: 'Domplein, Utrecht', lat: '52.09', lon: '5.12' };
  expect(parseNominatim([hit, { ...hit, lat: '52.0901' }])).toHaveLength(1);
});
