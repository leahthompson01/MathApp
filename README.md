# MathApp

Operation Battles is a React math quiz game. Practice arithmetic or calculus solo, or host and join quizzes with friends in either topic.

## Run locally

Use Node.js 22.12+ (or 24 LTS).

```sh
npm ci
npm run dev
```

Solo calculus runs in the browser. Arithmetic and multiplayer use [FlaskMathAPI](https://github.com/leahthompson01/FlaskMathAPI), at `http://localhost:8000` by default. If it can't be reached, solo arithmetic generates questions locally and multiplayer is unavailable. Older backends without `/quiz/calculus` can still host calculus: the host generates the questions and shares them through the normal lobby flow. Set `VITE_API_URL` in `.env.local` or in the build environment to configure the API; use `VITE_API_URL=/` when Flask serves the frontend and API on the same origin. For separate origins, allow the frontend's origin in the backend's CORS configuration and use HTTPS for the API when the frontend is served over HTTPS.

## Build and verify

```sh
npm run test:coverage
npx playwright install chromium
npm run test:e2e
npm audit
npm run build
npm run preview
```

Publish the generated `dist/` using a static host that serves `index.html` for SPA routes. For a host that serves the app under `/MathApp/`, build with `npm run build -- --base /MathApp/`.
