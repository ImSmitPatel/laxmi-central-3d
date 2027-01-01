/** Long building work is written as a generator that yields between small steps. This runs it a few milliseconds at a time, so the page stays responsive. */
const pause = () => new Promise<void>((done) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); done(); }; c.port2.postMessage(0); });
export async function inStages<T>(work: Generator<void, T>, slice = 8): Promise<T> {
  for (;;) {
    const stop = performance.now() + slice;
    do { const step = work.next(); if (step.done) return step.value; } while (performance.now() < stop);
    await pause();
  }
}
