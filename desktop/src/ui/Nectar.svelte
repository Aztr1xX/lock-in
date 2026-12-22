<script lang="ts">
  // The Nectar drop that goes in front of an amount.
  let { size = 13 }: { size?: number } = $props();
</script>

<svg viewBox="0 0 16 20" width={size} height={size * 1.25} aria-hidden="true" style="flex: none"><path d="M8 1 C12 7 15 10 15 13.4 A7 6.2 0 0 1 1 13.4 C1 10 4 7 8 1 Z" fill="#F2C14B" stroke="#2B2118" stroke-width="1.5" /></svg>
