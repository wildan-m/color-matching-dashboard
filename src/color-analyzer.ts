import sharp from "sharp";
import type { RGB, HSL, Lab } from "./types";

export function rgbToHex(rgb: RGB): string {
  const toHex = (n: number) =>
    Math.round(n).toString(16).padStart(2, "0");
  return `#${toHex(rgb.r)}${toHex(rgb.g)}${toHex(rgb.b)}`;
}

export function hexToRgb(hex: string): RGB {
  const clean = hex.replace("#", "");
  return {
    r: parseInt(clean.substring(0, 2), 16),
    g: parseInt(clean.substring(2, 4), 16),
    b: parseInt(clean.substring(4, 6), 16),
  };
}

export function rgbToHsl(rgb: RGB): HSL {
  const r = rgb.r / 255;
  const g = rgb.g / 255;
  const b = rgb.b / 255;

  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;

  if (max === min) {
    return { h: 0, s: 0, l: Math.round(l * 100) };
  }

  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);

  let h: number;
  switch (max) {
    case r:
      h = ((g - b) / d + (g < b ? 6 : 0)) / 6;
      break;
    case g:
      h = ((b - r) / d + 2) / 6;
      break;
    default:
      h = ((r - g) / d + 4) / 6;
  }

  return {
    h: Math.round(h * 360),
    s: Math.round(s * 100),
    l: Math.round(l * 100),
  };
}

export function rgbToLab(rgb: RGB): Lab {
  let r = rgb.r / 255;
  let g = rgb.g / 255;
  let b = rgb.b / 255;

  r = r > 0.04045 ? Math.pow((r + 0.055) / 1.055, 2.4) : r / 12.92;
  g = g > 0.04045 ? Math.pow((g + 0.055) / 1.055, 2.4) : g / 12.92;
  b = b > 0.04045 ? Math.pow((b + 0.055) / 1.055, 2.4) : b / 12.92;

  let x = (r * 0.4124564 + g * 0.3575761 + b * 0.1804375) / 0.95047;
  let y = r * 0.2126729 + g * 0.7151522 + b * 0.072175;
  let z = (r * 0.0193339 + g * 0.119192 + b * 0.9503041) / 1.08883;

  const epsilon = 0.008856;
  const kappa = 903.3;

  x = x > epsilon ? Math.cbrt(x) : (kappa * x + 16) / 116;
  y = y > epsilon ? Math.cbrt(y) : (kappa * y + 16) / 116;
  z = z > epsilon ? Math.cbrt(z) : (kappa * z + 16) / 116;

  return {
    L: 116 * y - 16,
    a: 500 * (x - y),
    b: 200 * (y - z),
  };
}

export function deltaE(lab1: Lab, lab2: Lab): number {
  return Math.sqrt(
    Math.pow(lab1.L - lab2.L, 2) +
      Math.pow(lab1.a - lab2.a, 2) +
      Math.pow(lab1.b - lab2.b, 2)
  );
}

export function colorSimilarityScore(de: number): number {
  if (de <= 1) return 1;
  if (de >= 100) return 0;
  return Math.max(0, 1 - de / 100);
}

interface ColorBucket {
  r: number;
  g: number;
  b: number;
  count: number;
}

export async function extractDominantColors(
  imagePath: string,
  maxColors: number = 5
): Promise<RGB[]> {
  const { data, info } = await sharp(imagePath)
    .resize(100, 100, { fit: "cover" })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const bucketSize = 32;
  const buckets = new Map<string, ColorBucket>();

  for (let i = 0; i < data.length; i += info.channels) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    const br = Math.floor(r / bucketSize);
    const bg = Math.floor(g / bucketSize);
    const bb = Math.floor(b / bucketSize);
    const key = `${br}-${bg}-${bb}`;

    const existing = buckets.get(key);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.count++;
    } else {
      buckets.set(key, { r, g, b, count: 1 });
    }
  }

  const sorted = Array.from(buckets.values()).sort(
    (a, b) => b.count - a.count
  );

  return sorted.slice(0, maxColors).map((bucket) => ({
    r: Math.round(bucket.r / bucket.count),
    g: Math.round(bucket.g / bucket.count),
    b: Math.round(bucket.b / bucket.count),
  }));
}

export function scoreProductSimilarity(
  colorsA: RGB[],
  colorsB: RGB[]
): { score: number; bestDeltaE: number } {
  if (colorsA.length === 0 || colorsB.length === 0) {
    return { score: 0, bestDeltaE: 100 };
  }

  let totalScore = 0;
  let bestDe = Infinity;
  let comparisons = 0;

  for (const a of colorsA) {
    const labA = rgbToLab(a);
    for (const b of colorsB) {
      const labB = rgbToLab(b);
      const de = deltaE(labA, labB);
      totalScore += colorSimilarityScore(de);
      bestDe = Math.min(bestDe, de);
      comparisons++;
    }
  }

  return {
    score: comparisons > 0 ? totalScore / comparisons : 0,
    bestDeltaE: bestDe === Infinity ? 100 : bestDe,
  };
}
