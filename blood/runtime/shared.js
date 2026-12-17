export function commonEffects({ console: logger = globalThis.console, random = Math.random, now = Date.now }) {
  return {
    Console: { log: (message) => { logger.log(message); } },
    Clock: { now: () => now() },
    Random: {
      int(min, max) {
        const width = max - min + 1;
        if (min > max || !Number.isSafeInteger(width)) throw new RangeError('invalid Random.int range');
        return min + Math.floor(random() * width);
      },
    },
  };
}
