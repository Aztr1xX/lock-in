// When the scenery holds still. Something moving beside you is a distraction while you study, and drawing it
// costs battery. So everything that moves by itself stops a minute into a round, and whenever the app isn't the
// window you're working in. It carries on in the break, and when you come back.
//
// Two ways to stop, so nobody freezes with their eyes half shut: the world (clouds, grass, stars) is paused
// where it is, in World.svelte; everything else, like Shrubert and your gardener, finishes the movement it's
// in and then rests. Things that play once, like the end of a round, are never touched.
import { run } from "../round/run.svelte";

/** How far into a round things still move, in seconds: long enough to settle in. */
export const SETTLE_SECS = 60;

class Still {
  /** The app is the window you're working in. */
  front = $state(true);
  on = $derived.by(() => {
    if (run.phase === "focus") return !this.front || (run.keptFrom > 0 || run.focusedSecs >= SETTLE_SECS);
    // the end of a round plays in full, also on a second screen
    if (run.phase === "after") return false;
    return !this.front;
  });
  /** Watches the window; returns how to stop. */
  watch() {
    const set = () => (this.front = document.hasFocus());
    const gone = () => (this.front = false);
    const back = () => (this.front = true);
    set();
    window.addEventListener("blur", gone);
    window.addEventListener("focus", back);
    return () => { window.removeEventListener("blur", gone); window.removeEventListener("focus", back); };
  }
}
export const still = new Still();

/** Svelte action: while `on`, whatever moves in here for ever comes to rest at the end of its own movement. */
export function rest(node: HTMLElement, on: boolean) {
  const resting = new Set<Animation>();
  const settle = () => {
    for (const a of node.getAnimations({ subtree: true })) {
      const e = a.effect as KeyframeEffect | null, t = e?.getTiming();
      if (!e || t?.iterations !== Infinity || e.target?.closest(".world")) continue;
      const done = e.getComputedTiming().currentIteration ?? 0;
      // one that goes there and back ends where it began after an even number of turns
      const more = t.direction?.startsWith("alternate") ? 2 - (done % 2) : 1;
      e.updateTiming({ iterations: done + more });
      resting.add(a);
    }
  };
  const go = () => {
    for (const a of resting) {
      a.effect?.updateTiming({ iterations: Infinity });
      if (a.playState === "finished" && (a.effect as KeyframeEffect | null)?.target?.isConnected) a.play();
    }
    resting.clear();
  };
  // something drawn while it's still (a new light, Shrubert after a nudge) comes to rest as well
  const started = () => { if (on) settle(); };
  node.addEventListener("animationstart", started);
  if (on) settle();
  return {
    update(next: boolean) { if (next === on) return; on = next; if (on) settle(); else go(); },
    destroy() { node.removeEventListener("animationstart", started); },
  };
}
