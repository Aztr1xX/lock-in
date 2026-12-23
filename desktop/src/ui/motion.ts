// Shared motion: tab changes slide a little in the direction of the tab you picked and crossfade,
// so the tabs feel like places side by side. Reduced motion turns slides into plain fades.
import { cubicOut } from "svelte/easing";

const reduced = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** dir: +1 when moving to a tab further right in the nav, -1 to the left. */
export function tabIn(_: Element, { dir = 1 }: { dir?: number } = {}) {
  const r = reduced();
  return {
    duration: r ? 120 : 280,
    easing: cubicOut,
    css: (t: number, u: number) => (r ? `opacity: ${t}` : `opacity: ${t}; transform: translateX(${u * 28 * dir}px)`),
  };
}

export function tabOut(_: Element, { dir = 1 }: { dir?: number } = {}) {
  const r = reduced();
  return {
    duration: r ? 120 : 220,
    easing: cubicOut,
    css: (t: number, u: number) => (r ? `opacity: ${t}` : `opacity: ${t}; transform: translateX(${-u * 20 * dir}px)`),
  };
}

/** Panels inside a tab rise in, one after another (pass the panel's place in the order). */
export function riseIn(_: Element, { i = 0 }: { i?: number } = {}) {
  const r = reduced();
  return {
    delay: r ? 0 : 60 + i * 50,
    duration: r ? 120 : 320,
    easing: cubicOut,
    css: (t: number, u: number) => (r ? `opacity: ${t}` : `opacity: ${t}; transform: translateY(${u * 12}px)`),
  };
}

/** Home and the round are drawn on the same garden, so one fades over the other and only what's different
 *  seems to change. The round is on top: it fades in and out, while Home holds still underneath. */
export function veil(_: Element) {
  return { duration: reduced() ? 120 : 450, easing: cubicOut, css: (t: number) => `opacity: ${t}` };
}
export function hold(_: Element) {
  return { duration: reduced() ? 120 : 450, css: () => "" };
}
/** A full screen between a round and its break gives way to what's under it. */
export function lift(_: Element) {
  return { duration: reduced() ? 120 : 260, easing: cubicOut, css: (t: number) => `opacity: ${t}` };
}
