// Words for a screen reader only: things you'd otherwise have to see, like the clock stopping because
// you're away. One quiet live region in Shell reads them out. It has to be on the page before its words
// change, which is why messages that come and go say themselves here rather than being regions of their own.
export const said = $state({ text: "" });

let gone = 0;
let last = ""; // kept outside the state, so an effect that says something doesn't run again because of it
export function say(text: string) {
  // the same words twice in a row still have to count as a change
  if (!text) return;
  said.text = last = last === text ? `${text}\u00a0` : text;
  // it has been read by then: nobody should come across old news at the end of the page
  clearTimeout(gone);
  gone = setTimeout(() => (said.text = last = ""), 10_000) as unknown as number;
}

/** Svelte action for a message that comes and goes: reads it out when it appears and when it changes. */
export function spoken(_: Element, text: string) {
  say(text);
  return { update: say };
}
