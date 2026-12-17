# MathApp
This is the repo for my 100 hours project which is a Math App.

## Blood compiler and runtime

`blood/` contains an **unofficial, JavaScript-targeted subset** inspired by the typed effects described at [blood-lang.org](https://blood-lang.org/) and in [anomalyco/blood](https://github.com/anomalyco/blood). The official compiler and reference were not available when this subset was written. This is not the native/Wasm compiler; it does not implement ownership, refinement types, or `fails`, and source compatibility is not guaranteed. The React app and its build are unchanged. App migration is separate.

Use Node.js 22+ and install dependencies with `npm ci`:

```sh
node blood/bloodc.js build blood/examples/echo.blood --out echo.mjs
node blood/bloodc.js run blood/examples/echo.blood
```

`build` writes an ES module (to stdout when `--out` is omitted). It exports `createProgram(runtime)`, which returns the compiled functions. `run` calls a zero-argument `main()` with the Node runtime. The example serves HTTP at `http://127.0.0.1:8080/echo` and text WebSocket connections at `ws://127.0.0.1:8080/echo`. Send a POST body or a WebSocket text message to try the echo; send `bye` to close a socket.

### Language subset

```text
fn pick(low: Int, high: Int) -> Int needs { Random } {
  return Random.int(low, high);
}
```

- A source file contains named functions with typed parameters and an optional return type (defaults to `Unit`). Static types include `Int` (safe integers), `String`, `Bool`, `Unit`, and opaque runtime handles `Request`, `Response`, `Server`, and `Socket`.
- Statements include immutable `let`, mutable `var`, assignment, `return`, `if`/`else`, and `while`. Bindings infer their type unless annotated. Expressions support function calls, integer arithmetic, string concatenation, scalar equality, integer comparisons, and Boolean operators. Division truncates toward zero; overflow and division or remainder by zero fail at runtime.
- Declare capabilities in `needs { Effect, ... }`. The checker rejects undeclared effects used directly, through another function, or through a named callback passed to a runtime operation.

### Runtime effects

| Effect | Operations | Host |
| --- | --- | --- |
| `Console` | `log(String)` | Node and browser |
| `Clock` | `now() -> Int` (Unix milliseconds) | Node and browser |
| `Random` | `int(Int, Int) -> Int` (inclusive, not cryptographic) | Node and browser |
| `Http` | `listen(port, handler) -> Server`; `port(Server)`; `method(Request)`, `path(Request)`, `body(Request)`; `response(status, contentType, body) -> Response` | Node |
| `WebSocket` | `attach(server, path, onOpen, onMessage, onClose)`; `send(Socket, String)`; `close(Socket)` | Node |
| `Dom` | `text(id)`, `setText(id, text)`, `value(id)`, `onClick(id, handler)` | Browser |

The Node runtime binds to loopback by default. HTTP takes a named `(Request) -> Response` handler and supports UTF-8 request bodies up to 1 MiB. WebSocket attaches one text endpoint to an HTTP server; open and close callbacks take a `Socket`, and message callbacks take a `Socket` and a `String`. The browser runtime uses element IDs, updates text without interpreting HTML, and accepts a named zero-argument click handler. Use `createBrowserRuntime()` from `blood/runtime/browser.js` to initialize a compiled browser module with `createProgram(createBrowserRuntime()).main()`.

Run `npm run test:blood` for all Blood tests, `npm run test:coverage` for unit coverage, and `npm run test:e2e` for CLI and HTTP/WebSocket integration tests. `npm run build` still builds the existing React app.
