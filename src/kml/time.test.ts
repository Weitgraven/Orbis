import { describe, expect, it } from 'vitest';
import type { Feature } from './model';
import { inTime, moment, timeRange } from './time';

const node = (time?: Feature['time'], children: Feature[] = []) => ({ time, children }) as Feature;
const at = (text: string) => moment(text)!;

describe('KML times', () => {
  it('reads every form KML allows', () => {
    expect(at('2001')).toBe(Date.UTC(2001, 0, 1));
    expect(at('2001-03')).toBe(Date.UTC(2001, 2, 1));
    expect(at('2001-03-04')).toBe(Date.UTC(2001, 2, 4));
    expect(at('2001-03-04T05:06:07Z')).toBe(Date.UTC(2001, 2, 4, 5, 6, 7));
    expect(at('2001-03-04T05:06:07+02:00')).toBe(Date.UTC(2001, 2, 4, 3, 6, 7));
    expect(moment('yesterday')).toBeUndefined();
  });

  it('finds the whole period of a tree', () => {
    const tree = node(undefined, [node({ when: '2005' }), node({ begin: '2001', end: '2003' }), node()]);
    expect(timeRange([tree])).toEqual([at('2001'), at('2005')]);
    expect(timeRange([node()])).toBeUndefined();
  });

  it('shows a moment from then on, and a span while it lasts', () => {
    expect(inTime({ when: '2005' }, at('2004'))).toBe(false);
    expect(inTime({ when: '2005' }, at('2006'))).toBe(true);
    expect(inTime({ begin: '2001', end: '2003' }, at('2002'))).toBe(true);
    expect(inTime({ begin: '2001', end: '2003' }, at('2004'))).toBe(false);
    expect(inTime({ end: '2003' }, at('1990'))).toBe(true);
  });

  it('shows what has no time, and everything when no moment is chosen', () => {
    expect(inTime(undefined, at('2000'))).toBe(true);
    expect(inTime({ when: '2005' }, undefined)).toBe(true);
    expect(inTime({ when: 'soon' }, at('2000'))).toBe(true);
  });
});
