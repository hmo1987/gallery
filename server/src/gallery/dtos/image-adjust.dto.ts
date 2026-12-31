import { createZodDto } from '@immich/nestjs-standard-schema/zod';
import z from 'zod';

// -100..100 with 0 as "unchanged", the slider range of the web editor's Adjust panel. Exposure, contrast and saturation
// map onto the CSS filter function of the same name (see src/gallery/utils/image-adjust.ts), which is what the editor
// previews with. CSS has none for the other three.
const amount = (description: string) => z.number().meta({ format: 'double' }).min(-100).max(100).describe(description);

const AssetImageAdjustSchema = z
  .object({
    exposure: amount('Exposure, -100 to 100 (CSS brightness, 0 = unchanged)').default(0),
    contrast: amount('Contrast, -100 to 100 (CSS contrast, 0 = unchanged)').default(0),
    saturation: amount('Saturation, -100 to 100 (CSS saturate, 0 = unchanged)').default(0),
    invert: z.boolean().default(false).describe('Invert the colours, for scanned film negatives'),
    // No default: an app from before these existed leaves them out, and its save must not wipe them.
    warmth: amount('Warmth, -100 to 100 (0 = unchanged). Left out, it keeps its value').optional(),
    highlights: amount('Highlights, -100 to 100 (0 = unchanged). Left out, it keeps its value').optional(),
    shadows: amount('Shadows, -100 to 100 (0 = unchanged). Left out, it keeps its value').optional(),
  })
  .meta({ id: 'AssetImageAdjustDto' });

const AssetImageAdjustResponseSchema = z
  .object({
    exposure: amount('Exposure, -100 to 100 (CSS brightness, 0 = unchanged)'),
    contrast: amount('Contrast, -100 to 100 (CSS contrast, 0 = unchanged)'),
    saturation: amount('Saturation, -100 to 100 (CSS saturate, 0 = unchanged)'),
    invert: z.boolean().describe('Invert the colours, for scanned film negatives'),
    warmth: amount('Warmth, -100 to 100 (0 = unchanged)'),
    highlights: amount('Highlights, -100 to 100 (0 = unchanged)'),
    shadows: amount('Shadows, -100 to 100 (0 = unchanged)'),
  })
  .meta({ id: 'AssetImageAdjustResponseDto' });

export class AssetImageAdjustDto extends createZodDto(AssetImageAdjustSchema) {}
export class AssetImageAdjustResponseDto extends createZodDto(AssetImageAdjustResponseSchema) {}

export type ImageAdjust = z.infer<typeof AssetImageAdjustResponseSchema>;

export const NEUTRAL_IMAGE_ADJUST: ImageAdjust = Object.freeze({
  exposure: 0,
  contrast: 0,
  saturation: 0,
  invert: false,
  warmth: 0,
  highlights: 0,
  shadows: 0,
});

const KEYS = Object.keys(NEUTRAL_IMAGE_ADJUST) as Array<keyof ImageAdjust>;

export const isNeutralImageAdjust = (adjust: ImageAdjust) =>
  KEYS.every((key) => adjust[key] === NEUTRAL_IMAGE_ADJUST[key]);
