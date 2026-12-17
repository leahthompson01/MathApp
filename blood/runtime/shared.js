const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);

export function commonEffects({ console: logger = globalThis.console, random = Math.random, now = Date.now }) {
  const state = new Map();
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
    Json: {
      parse(text) {
        try { return JSON.parse(text); }
        catch { return null; }
      },
      stringify: (value) => JSON.stringify(value),
      object: () => Object.create(null),
      array: () => [],
      fromString: (value) => value,
      fromInt: (value) => value,
      fromBool: (value) => value,
      isNull: (value) => value === null,
      isInt: Number.isSafeInteger,
      string: (value) => typeof value === 'string' ? value : '',
      int: (value) => Number.isSafeInteger(value) ? value : 0,
      get: (value, key) => isObject(value) && Object.hasOwn(value, key) ? value[key] : null,
      set(value, key, field) {
        if (!isObject(value)) throw new TypeError('Json.set expects an object');
        Object.defineProperty(value, key, { value: field, enumerable: true, configurable: true, writable: true });
      },
      at: (value, index) => Array.isArray(value) && index >= 0 && index < value.length ? value[index] : null,
      push(value, item) {
        if (!Array.isArray(value)) throw new TypeError('Json.push expects an array');
        value.push(item);
      },
      length: (value) => Array.isArray(value) ? value.length : -1,
    },
    State: {
      get: (key) => state.get(key) ?? null,
      set(key, value) { state.set(key, value); },
      remove(key) { state.delete(key); },
    },
    Text: {
      fromInt: (value) => String(value),
      startsWith: (value, prefix) => value.startsWith(prefix),
      stripPrefix: (value, prefix) => value.startsWith(prefix) ? value.slice(prefix.length) : value,
      trim: (value) => value.trim(),
    },
  };
}
