import type { Vec2 } from './model';

/** CSS for a ScreenOverlay. KML measures from the bottom left corner. */
export function screenOverlayStyle(screen: { overlayXY: Vec2; screenXY: Vec2; size: Vec2 }) {
  const { overlayXY, screenXY, size } = screen;
  const offset = (value: number, unit: string) => (unit === 'fraction' ? `${value * 100}%` : `${value}px`);
  const fromEdge = (value: number, unit: string) => (unit === 'insetPixels' ? `calc(100% - ${value}px)` : offset(value, unit));
  const length = (value: number, unit: string) => (value > 0 ? offset(value, unit) : 'auto');
  // Shift the image so its own anchor point lands there.
  const shift = (value: number, unit: string) => (unit === 'fraction' ? `${value * 100}%` : `${value}px`);
  return {
    left: fromEdge(screenXY.x, screenXY.xunits),
    bottom: fromEdge(screenXY.y, screenXY.yunits),
    width: length(size.x, size.xunits),
    height: length(size.y, size.yunits),
    transform: `translate(-${shift(overlayXY.x, overlayXY.xunits)}, ${shift(overlayXY.y, overlayXY.yunits)})`,
  };
}
