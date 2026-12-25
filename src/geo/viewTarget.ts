/** Used when the ground height is unknown: about sea level in the Netherlands. */
const FALLBACK = 45;

/** The height a flight should aim at. Aiming too low puts the camera inside a mountain. */
export async function viewTargetHeight(terrainOn: boolean, groundHeight: () => Promise<number>): Promise<number> {
  if (!terrainOn) return 0;
  return groundHeight().catch(() => FALLBACK);
}
