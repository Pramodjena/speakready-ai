# SpeakReady AI — Frontend-only assessment simulator

This version uses the existing React + Vite client and the supplied 21 practice sets / 105 original prompts. It does not use MongoDB, a backend API, authentication, an OpenAI key, or any server-side persistence.

## Features
- 21 practice sets / 105 prompts across the existing MNC-style communication categories.
- Browser speech synthesis for reading examiner prompts aloud.
- Browser speech recognition where supported; typed answers are always available.
- Local heuristic feedback for response length, vocabulary variety, structure, prompt relevance, and filler-word signals.
- Progress dashboard with attempts, average score, best score, and completed sets.
- All attempt and progress data stays in React state in the current page session. It is cleared when the page is refreshed or closed.

## Run locally

Requirements: Node.js 20+ and npm.

```bash
cd client
npm install
npm run dev
```

Open the local URL printed by Vite (usually http://localhost:5173).

To create a production build:

```bash
cd client
npm run build
```

The generated static site is in `client/dist` and can be deployed to a static hosting provider.

## Important scope and limitations

This is a **simulated AI assessment**, not a connected LLM agent. Evaluation runs locally in the browser using transparent text heuristics; it does not understand answers with human-level semantics and cannot reliably assess pronunciation, accent, or vocal confidence. Browser speech recognition availability and accuracy depend on browser/device and microphone permission. No assessment information is sent to a server. Reloading the page clears session progress by design.

The practice material is original MNC-style content and is not affiliated with or endorsed by TCS, Deloitte, Cognizant, Wipro, or any employer.
