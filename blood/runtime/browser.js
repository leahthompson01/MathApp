import { commonEffects } from './shared.js';

export function createBrowserRuntime({
  document = globalThis.document,
  location = globalThis.location,
  WebSocket = globalThis.WebSocket,
  ...options
} = {}) {
  let socket;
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
      setValue(id, value) {
        element(id).value = value;
      },
      onClick(id, listener) {
        element(id).addEventListener('click', () => listener());
      },
      onSubmit(id, listener) {
        element(id).addEventListener('submit', (event) => {
          event.preventDefault();
          listener();
        });
      },
      setHidden(id, hidden) {
        element(id).hidden = hidden;
      },
      setDisabled(id, disabled) {
        element(id).disabled = disabled;
      },
      setPressed(id, pressed) {
        element(id).setAttribute('aria-pressed', String(pressed));
      },
      appendText(id, tag, value) {
        const child = document.createElement(tag);
        child.textContent = value;
        element(id).append(child);
      },
    },
    BrowserSocket: {
      connect(path, onOpen, onMessage, onClose) {
        if (socket) return;
        const url = new URL(path, location.href);
        if (url.origin !== location.origin) throw new Error('WebSocket endpoint must be same-origin');
        url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
        socket = new WebSocket(url);
        socket.addEventListener('open', () => onOpen());
        socket.addEventListener('message', ({ data }) => {
          if (typeof data === 'string') onMessage(data);
        });
        socket.addEventListener('close', () => {
          socket = undefined;
          onClose();
        });
      },
      send(text) {
        if (socket?.readyState !== WebSocket.OPEN) return false;
        socket.send(text);
        return true;
      },
    },
  };
}
