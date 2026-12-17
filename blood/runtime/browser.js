import { commonEffects } from './shared.js';

export function createBrowserRuntime({ document = globalThis.document, ...options } = {}) {
  function element(id) {
    const match = document.getElementById(id);
    if (!match) throw new Error(`no DOM element with id '${id}'`);
    return match;
  }
  return {
    ...commonEffects(options),
    Dom: {
      text: (id) => element(id).textContent ?? '',
      setText(id, value) {
        element(id).textContent = value;
      },
      value(id) {
        const value = element(id).value;
        if (typeof value !== 'string') throw new Error(`DOM element '${id}' has no string value`);
        return value;
      },
      onClick(id, listener) {
        element(id).addEventListener('click', () => listener());
      },
    },
  };
}
