# Adjust tool: warmth, highlights and shadows

Status: draft for discussion. Part of "v2 (web)" in `2026-09-20-image-adjust-tool-design.md`, which lists a
highlights/shadows curve. Warmth is new.

## Problem

The editor has exposure, contrast and saturation. The most common repairs to a phone photo are a dark face against a
bright window, a white sky and a yellow indoor cast. None of the three sliders fixes one of these without spoiling
something else.

The first design noted that a highlights/shadows curve has no CSS filter equivalent, so v2 needs its own preview. This
document proposes one.

## The three sliders

Each runs from -100 to 100, with 0 as unchanged. All three change each colour channel on its own, so each is one lookup
table per channel, with values `v` from 0 to 1.

**Shadows and highlights**, with `s` and `h` from -1 to 1:

    v' = v + s * v * (1 - v)^2 + h * v^2 * (1 - v)

- Black stays black and white stays white.
- Tones never swap order and never leave the range, for every combination of the two. I checked this on a grid of
  441 combinations with 1,001 tones each.
- The largest change is 0.148 for one slider, and 0.25 for both at 100.

**Warmth**, with `w` from -1 to 1: red is multiplied by `1 + 0.2 * w` and blue by `1 - 0.2 * w`, then both are clamped.
The factor 0.2 is a starting point to tune by eye.

**Order:** saturation, invert, warmth, exposure, contrast, shadows and highlights. Invert stays before the tone
controls, so that on a film negative they act on the positive the user sees.

## Preview

An SVG filter with `feComponentTransfer` and `type="table"` applies a lookup table per channel. It must set
`color-interpolation-filters="sRGB"`, or browsers calculate in linear light. Browsers round to 8 bits after each SVG
filter, so everything after the saturation goes into one table per channel. A chain of filters drifted by up to 7.

Measured in Chromium against the Rust arithmetic, 162 slider combinations with 1,024 colours each: 99.8% of the values
are within one step and the largest difference is 3. The sliders that exist today stay within one step and keep their
CSS filters. **Safari has to be tried first.** If SVG filters on a large image are too slow or wrong there, a canvas preview is the
fallback.

## Server

- `Adjust` in `native/crates/native_core/src/gallery.rs`: three new fields. The single `tone` table becomes one table
  per channel when warmth is not 0.
- `asset_image_adjust`: three `double precision` columns, default 0, in a new `migrations-gallery` migration. `down()`
  drops them. An edited photo keeps the three baked in until it is rendered again.
- `AssetImageAdjustDto` and its response: three new fields.

## Mixed versions

This is the part that needs care.

| Pairing | What happens |
| --- | --- |
| Old app, new server | It does not send the new fields. **A missing field must mean "leave as it is", not 0**, or changing the exposure on an old phone would wipe the warmth. So the new request fields are optional without a default. |
| Old app sends all its values as neutral | The server must not remove the row while a stored new value is not neutral. |
| Old app deletes the adjustment | Everything is removed. That is what the user asked for. |
| Stock Immich | Sees nothing new. The switch-back script already drops the table. |

Old apps preview without the new values, so their editor shows a slightly different picture until they are updated.
Both native apps have their own copy of the arithmetic (`Adjust.kt` and its iOS counterpart). They should follow in one
PR of their own.

## Tests

- Native: known values for each slider, the order of steps, clamping, untouched alpha, and all neutral changing nothing.
- The curve: never reverses tones, over a grid of combinations.
- Browser against server: done in Chromium. Firefox and Safari are still to do.
- Each row of the table above, against a real database.
- Migration up and down, and the revert job with an adjusted photo.

## Not in this change

Sharpness, masks, automatic enhancement and presets.

## Open question

Would you rather have highlights and shadows alone first, and warmth in a second PR?
