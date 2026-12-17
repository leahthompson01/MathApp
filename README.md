# MathApp
This is the repo for my 100 hours project which is a Math App.

## Blood compiler and runtime

`blood/` contains an **unofficial, JavaScript-targeted subset** inspired by the typed effects described at [blood-lang.org](https://blood-lang.org/) and in [anomalyco/blood](https://github.com/anomalyco/blood). The official compiler and reference were not available when this subset was written. This is not the native/Wasm compiler; it does not implement ownership, refinement types, or `fails`, and source compatibility is not guaranteed.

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

- A source file contains named functions with typed parameters and an optional return type (defaults to `Unit`). Static types include `Int` (safe integers), `String`, `Bool`, `Unit`, `JsonValue`, and opaque runtime handles `Request`, `Response`, `Server`, and `Socket`.
- Statements include immutable `let`, mutable `var`, assignment, `return`, `if`/`else`, and `while`. Bindings infer their type unless annotated. Expressions support function calls, integer arithmetic, string concatenation, scalar equality, integer comparisons, and Boolean operators. Division truncates toward zero; overflow and division or remainder by zero fail at runtime.
- Declare capabilities in `needs { Effect, ... }`. The checker rejects undeclared effects used directly, through another function, or through a named callback passed to a runtime operation.

### Runtime effects

| Effect | Operations | Host |
| --- | --- | --- |
| `Console` | `log(String)` | Node and browser |
| `Clock` | `now() -> Int` (Unix milliseconds) | Node and browser |
| `Random` | `int(Int, Int) -> Int` (inclusive, not cryptographic) | Node and browser |
| `Json` | Parse, serialize, construct, and inspect `JsonValue` objects and arrays | Node and browser |
| `State` | `get(String) -> JsonValue`, `set(String, JsonValue)`, `remove(String)` (in memory per runtime instance) | Node and browser |
| `Text` | `fromInt(Int)`, `startsWith(String, String)`, `stripPrefix(String, String)`, `trim(String)` | Node and browser |
| `Http` | `listen(port, handler) -> Server`; `port(Server)`; `method(Request)`, `path(Request)`, `body(Request)`; `response(status, contentType, body) -> Response` | Node |
| `WebSocket` | `attach(server, path, onOpen, onMessage, onClose)`; `send(Socket, String)`; `id(Socket) -> String`; `sendTo(String, String)`; `close(Socket)` | Node |
| `Dom` | `text(id)`, `setText(id, text)`, `value(id)`, `onClick(id, handler)` | Browser |
| `BrowserSocket` | `connect(path, onOpen, onMessage, onClose)`; `send(text) -> Bool` | Browser |

The Node runtime binds to loopback by default. HTTP takes a named `(Request) -> Response` handler and supports UTF-8 request bodies up to 1 MiB. WebSocket attaches one text endpoint to an HTTP server; open and close callbacks take a `Socket`, and message callbacks take a `Socket` and a `String`. The browser DOM effect also supports form submits, visibility, disabled and pressed controls, and appending text elements without parsing it as HTML. BrowserSocket uses one same-origin connection (WS for HTTP, WSS for HTTPS); its message callback takes a `String` and its open/close callbacks take no arguments. Use `createBrowserRuntime()` from `blood/runtime/browser.js` to initialize a compiled browser module with `createProgram(createBrowserRuntime()).main()`.

### Blood quiz app

```sh
npm start
# or: PORT=3000 npm start
```

Open http://localhost:8080 (or the configured port). This starts the Blood client and Blood multiplayer server on the same port and listens on all interfaces. The startup script compiles `blood/quiz/client.blood` and `blood/quiz/server.blood`; the browser uses a static HTML shell and the original `src/App.css`. No Flask server or React build is needed.

Enter a username, choose an operation to create a lobby, and share the displayed lobby code. Other players can enter that code and join from the home or quiz choice screen. Each player can start the same 10-question quiz when ready. Results appear when all remaining players submit.

### Blood quiz API

```sh
node blood/bloodc.js run blood/quiz/server.blood
curl http://127.0.0.1:8000/quiz/addition
```

- `GET /` returns health information. `GET /quiz/<operation>` returns 10 standalone questions with answer keys for `addition`, `subtraction`, `multiplication`, or `division`. `GET /users/<roomId>` returns the room roster as `{username, quizSubmitted}` objects.
- Connect to `ws://127.0.0.1:8000/ws` and send JSON text messages with a `type`. Send `create_room` with `username` and `operation`, or `join_room` with `username` and the creator's `roomId`. The `room_created` or `room_joined` reply includes the shared quiz with no answer keys, and joining broadcasts `player_joined`. Each question has a `question` prompt, an `operand` symbol, and four numeric `answerChoices`.
- Send `submit_answers` with `roomId` and `answers`, an array of 10 integers in question order. The server grades the first valid submission per player and replies with `answers_submitted`. Once all remaining players have submitted, it broadcasts `results` with `rankings` (entries contain `rank`, `username`, `score`, and `total`). Equal scores share a rank. Invalid messages, duplicate submissions, and attempts to join a completed round receive an `error`.
- A `leave_room` message with `roomId` or a disconnect removes that socket from the room and broadcasts `player_left` to the remaining players. Empty rooms are deleted. Rooms are in memory and hold one round each.

The standalone command still returns the API health message at `/`; the production app serves the quiz page there instead. The legacy React source is retained; `npm run build` still builds it.

Run `npm run test:blood` for all Blood tests, `npm run test:coverage` for unit coverage, and `npm run test:e2e` for CLI and HTTP/WebSocket integration tests.
