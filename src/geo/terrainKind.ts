import { classifyRect } from './nlMask';
import type { Rect } from './tiles';

/** The first level at which PDOK's terrain tiles hold heights; below it they are all zero. */
export const PDOK_DATA_LEVEL = 14;

/** Which elevation source a terrain tile is built from. */
export const terrainKind = (rect: Rect, level: number) =>
  level < PDOK_DATA_LEVEL ? 'outside' : classifyRect(rect.west, rect.south, rect.east, rect.north);
