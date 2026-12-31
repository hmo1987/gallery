<script lang="ts">
  import { imageAdjustManager } from '#lib/gallery/edit/image-adjust-manager.svelte.ts';
  import { TONES_FILTER_ID, toneTable } from '#lib/gallery/edit/image-adjust.ts';
</script>

<!-- The part of `imageAdjustFilter` that CSS has no functions for. Without sRGB, browsers calculate in linear light. Not
`display: none`, which switches the filter off in some browsers. -->
<svg class="absolute size-0" aria-hidden="true">
  <filter id={TONES_FILTER_ID} color-interpolation-filters="sRGB" x="0" y="0" width="100%" height="100%">
    <feComponentTransfer>
      <feFuncR type="table" tableValues={toneTable(imageAdjustManager.current, 'red')} />
      <feFuncG type="table" tableValues={toneTable(imageAdjustManager.current, 'green')} />
      <feFuncB type="table" tableValues={toneTable(imageAdjustManager.current, 'blue')} />
    </feComponentTransfer>
  </filter>
</svg>
