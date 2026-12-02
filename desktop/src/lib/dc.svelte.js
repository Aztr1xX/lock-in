// A tiny stand-in for the design canvas runtime, so mockup logic classes run inside Svelte.
// A class gets props and state, calls setState, and renderVals() returns what the markup shows.
import { onMount, untrack } from "svelte";

export class DCLogic {
  constructor(props) {
    this.props = props || {};
    this.state = {};
  }
  setState(patch, cb) {
    const next = typeof patch === "function" ? patch(this.state, this.props) : patch;
    this.state = Object.assign({}, this.state, next);
    this.__bump && this.__bump();
    if (cb) cb();
  }
  forceUpdate() {
    this.__bump && this.__bump();
  }
}

export function dcMount(Cls, DEFAULTS, getProps) {
  let tick = $state(0);
  let queued = false;
  const inst = new Cls({ ...DEFAULTS, ...getProps() });
  inst.__bump = () => {
    if (queued || inst.__dead) return;
    queued = true;
    queueMicrotask(() => {
      queued = false;
      if (!inst.__dead) tick++;
    });
  };
  let first = true;
  $effect(() => {
    const p = { ...DEFAULTS, ...getProps() };
    untrack(() => {
      if (first) {
        first = false;
        return;
      }
      const old = inst.props;
      inst.props = p;
      if (inst.componentDidUpdate) inst.componentDidUpdate(old, inst.state);
      inst.__bump();
    });
  });
  onMount(() => {
    if (inst.componentDidMount) inst.componentDidMount();
    return () => {
      inst.__dead = true;
      if (inst.componentWillUnmount) inst.componentWillUnmount();
      for (const k of Object.keys(inst)) {
        // mockups keep their timers on the instance
        if (/(^t$|T$|timer|Timer|tick)/.test(k) && typeof inst[k] === "number") {
          clearInterval(inst[k]);
          clearTimeout(inst[k]);
        }
      }
    };
  });
  return {
    inst,
    vals() {
      tick;
      inst.props = { ...DEFAULTS, ...getProps() };
      return untrack(() => inst.renderVals());
    },
  };
}
