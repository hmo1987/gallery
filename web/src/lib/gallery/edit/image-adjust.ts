import type { AssetImageAdjustResponseDto } from '@immich/sdk';

export type ImageAdjust = AssetImageAdjustResponseDto;

export const TONES_FILTER_ID = 'gallery-adjust-tones';

/** How much full warmth multiplies red by, and takes from blue. */
const WARMTH = 0.2;

export const NEUTRAL_IMAGE_ADJUST: Readonly<ImageAdjust> = Object.freeze({
  exposure: 0,
  contrast: 0,
  saturation: 0,
  invert: false,
  warmth: 0,
  highlights: 0,
  shadows: 0,
});

const KEYS = Object.keys(NEUTRAL_IMAGE_ADJUST) as Array<keyof ImageAdjust>;

export const isSameImageAdjust = (a: ImageAdjust, b: ImageAdjust) => KEYS.every((key) => a[key] === b[key]);

export const isNeutralImageAdjust = (adjust: ImageAdjust) => isSameImageAdjust(adjust, NEUTRAL_IMAGE_ADJUST);

const clamp = (value: number) => Math.min(Math.max(value, 0), 1);

/**
Everything but the saturation, as the 256 tones of a channel for an SVG `feFunc` table. The highlights and shadows curve
leaves black and white where they are, and no combination of the two puts tones out of order.
*/
export const toneTable = (adjust: ImageAdjust, channel: 'red' | 'green' | 'blue'): string => {
  const { exposure, contrast, invert, warmth, highlights, shadows } = adjust;
  const direction = { red: 1, green: 0, blue: -1 }[channel];
  return Array.from({ length: 256 }, (_, code) => {
    let value = code / 255;
    value = invert ? 1 - value : value;
    value = clamp(value * (1 + (direction * WARMTH * warmth) / 100));
    value = clamp(value * (1 + exposure / 100));
    value = clamp((value - 0.5) * (1 + contrast / 100) + 0.5);
    value += (shadows / 100) * value * (1 - value) ** 2 + (highlights / 100) * value ** 2 * (1 - value);
    return value.toFixed(5);
  }).join(' ');
};

/**
The CSS filter the editor previews an adjustment with. The server renders the saved thumbnails with the same
functions in the same order, clamping between them as browsers do (`Adjust` in
native/crates/native_core/src/gallery.rs), so the preview is the saved result. Keep the two in step.

CSS has no function for warmth, highlights or shadows. With one of those, everything after the saturation is a single
SVG filter, which AdjustFilter.svelte puts on the page: browsers round to 8 bits after an SVG filter, so a chain of them
drifts from the saved picture.

Invert runs before the others so that, on a scanned film negative, they act on the positive the user sees: a
negative exposure darkens it.
*/
export const imageAdjustFilter = (adjust: ImageAdjust): string => {
  const { exposure, contrast, saturation, invert, warmth, highlights, shadows } = adjust;
  const saturate = saturation === 0 ? '' : `saturate(${1 + saturation / 100})`;
  const tones =
    warmth === 0 && highlights === 0 && shadows === 0
      ? [
          invert ? 'invert(1)' : '',
          exposure === 0 ? '' : `brightness(${1 + exposure / 100})`,
          contrast === 0 ? '' : `contrast(${1 + contrast / 100})`,
        ]
      : [`url(#${TONES_FILTER_ID})`];
  return [saturate, ...tones].filter(Boolean).join(' ');
};
