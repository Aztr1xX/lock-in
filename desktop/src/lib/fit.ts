/** Svelte action: sets an SVG's viewBox to fit whatever is drawn inside it, with a little room. */
export function fit(node: SVGSVGElement, pad = 0.08) {
  const go = () => {
    try {
      const b = node.getBBox();
      if (!b.width || !b.height) return;
      const s = Math.max(b.width, b.height) * (1 + pad * 2);
      node.setAttribute("viewBox", `${b.x + b.width / 2 - s / 2} ${b.y + b.height / 2 - s / 2} ${s} ${s}`);
    } catch { /* not drawn yet */ }
  };
  queueMicrotask(go);
  const mo = new MutationObserver(() => queueMicrotask(go));
  mo.observe(node, { childList: true, subtree: true });
  return { destroy: () => mo.disconnect() };
}
