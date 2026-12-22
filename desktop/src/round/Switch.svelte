<script lang="ts">
  // A small labelled on/off switch, on glass or on a card.
  let { on, label, glass = false, onclick }: { on: boolean; label: string; glass?: boolean; onclick: () => void } = $props();
</script>

<button type="button" class="sw rv-btn" class:glass role="switch" aria-checked={on} {onclick}><i class:on aria-hidden="true"></i>{label}</button>

<style>
  .sw { gap: 8px; padding: 0 12px 0 7px; }
  i { position: relative; width: 30px; height: 18px; border-radius: 999px; background: #8f846e; transition: background-color var(--t-quick); }
  i::after { content: ""; position: absolute; top: 2px; left: 2px; width: 14px; height: 14px; border-radius: 50%; background: var(--cream); transition: transform 160ms ease-out; }
  i.on { background: #6e8e48; }
  i.on::after { transform: translateX(12px); }
  @media (prefers-reduced-motion: reduce) { i, i::after { transition: none; } }
</style>
