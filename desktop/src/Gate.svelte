<script lang="ts">
  // Test builds only: a password, once per PC.
  import Shell from "./Shell.svelte";
  import { isUnlocked, tryPassword } from "./lib/gate";

  let unlocked = $state(isUnlocked());
  let pw = $state("");
  let busy = $state(false);
  let wrong = $state(false);
  let box = $state<HTMLInputElement>();

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    busy = true;
    wrong = false;
    unlocked = await tryPassword(pw);
    wrong = !unlocked;
    busy = false;
    if (!unlocked) { pw = ""; box?.focus(); }
  }
</script>

{#if unlocked}
  <Shell />
{:else}
  <main class="gate">
    <form onsubmit={submit}>
      <p class="eyebrow">Study Shrub</p>
      <h1>This build is private</h1>
      <label for="pw">Password</label>
      <input id="pw" type="password" inputmode="numeric" autocomplete="current-password" bind:value={pw} bind:this={box} readonly={busy} aria-invalid={wrong} />
      {#if wrong}<p class="err" role="alert">That's not it. Try again.</p>{/if}
      <button type="submit" disabled={busy || !pw}>{busy ? "Checking..." : "Unlock"}</button>
    </form>
  </main>
{/if}

<style>
  .gate { position: fixed; inset: 0; display: grid; place-items: center; padding: 24px; background: #1e1a14; }
  form { width: min(22rem, 100%); display: flex; flex-direction: column; gap: 10px; }
  .eyebrow { margin: 0; font-size: var(--fs-small); letter-spacing: 0.14em; text-transform: uppercase; color: var(--ink-soft); }
  h1 { margin: 0 0 12px; font: 500 var(--fs-display)/1.05 Fraunces, Georgia, serif; }
  label { font-size: var(--fs-body); color: var(--ink-soft); }
  input { height: 44px; padding: 0 14px; border-radius: 12px; border: 1px solid rgba(241, 231, 210, 0.3); background: rgba(241, 231, 210, 0.06); color: #f1e7d2; font: var(--fs-lead) Figtree, sans-serif; }
  input:focus-visible, button:focus-visible { outline: 3px solid #e3b341; outline-offset: 2px; }
  .err { margin: 0; color: #f0a08a; font-size: var(--fs-body); }
  button { height: 44px; border-radius: 999px; border: 0; background: #f1e7d2; color: #1e1a14; font: 600 var(--fs-body) Figtree, sans-serif; cursor: pointer; }
  button:disabled { opacity: 0.5; cursor: default; }
</style>
