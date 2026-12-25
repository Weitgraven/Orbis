import { describe, expect, it } from 'vitest';
import { classifyHref, linkUrl } from './href';

describe('classifyHref', () => {
  const local = { dir: '' };
  it.each([
    ['https://example.com/a.png', { type: 'remote', url: 'https://example.com/a.png', host: 'example.com' }],
    ['data:image/png;base64,AA==', { type: 'data' }],
    ['file:///C:/secret.txt', { type: 'refused' }],
    ['C:\\secret.png', { type: 'refused' }],
    ['\\\\server\\share\\a.png', { type: 'refused' }],
    ['/etc/passwd', { type: 'refused' }],
    ['../up.png', { type: 'refused' }],
    ['./files/a%20b.png', { type: 'inside', path: 'files/a b.png' }],
    ['', { type: 'refused' }],
  ])('%s', (href, expected) => expect(classifyHref(href, local)).toEqual(expected));
  it('resolves against the folder or address of the document that names it', () => {
    expect(classifyHref('../icons/a.png', { dir: 'sub/' })).toEqual({ type: 'inside', path: 'icons/a.png' });
    expect(classifyHref('a.kml', { dir: '', url: 'https://example.com/x/y.kml' })).toMatchObject({ type: 'remote', url: 'https://example.com/x/a.kml' });
  });
  it('never fetches from Google', () => {
    expect(classifyHref('http://maps.google.com/mapfiles/kml/pal2/icon1.png', local)).toEqual({ type: 'refused' });
  });
});

describe('linkUrl', () => {
  const link = { href: '', refreshMode: 'onChange', refreshInterval: 4, viewRefreshMode: 'never', viewRefreshTime: 4 };
  const box = { west: 4, south: 51, east: 6, north: 53 };
  it('leaves a fixed link alone', () => expect(linkUrl('https://a.example/x.kml', link, box)).toBe('https://a.example/x.kml'));
  it('adds the view box for view based links', () => {
    expect(linkUrl('https://a.example/x.kml?k=1', { ...link, viewRefreshMode: 'onStop' }, box)).toBe('https://a.example/x.kml?k=1&BBOX=4,51,6,53');
    expect(linkUrl('https://a.example/x.kml', { ...link, viewRefreshMode: 'onStop', viewFormat: 'n=[bboxNorth]' }, box)).toBe('https://a.example/x.kml?n=53');
  });
});
