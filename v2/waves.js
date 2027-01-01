// How high the sea is at one spot, at one moment.
// The drawn sea, the boat and the rings all ask this same question,
// so everything that floats agrees about where the water is.
//
// It is two sets of waves added together: one rolls along x, the other along z.
export const waveAlongX = (x, time) => Math.sin(x * 0.25 + time) * 0.3;
export const waveAlongZ = (z, time) => Math.cos(z * 0.33 + time * 1.3) * 0.25;

export function waveHeight(x, z, time) {
  return waveAlongX(x, time) + waveAlongZ(z, time);
}
