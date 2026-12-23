/** A lane runs what it's given one at a time, in the order it was asked for. Turning something on and
 *  then off again always ends up off, however slow the "on" was. */
export function lane() {
  let last: Promise<unknown> = Promise.resolve();
  return <T>(job: () => Promise<T>): Promise<T> => {
    const mine = last.then(job);
    last = mine.catch(() => {});
    return mine;
  };
}
