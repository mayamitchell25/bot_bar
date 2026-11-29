# bot_bar

An always-on bar for desktop AI apps. When you click away from the Grok Bot window, it doesn't vanish: the window shrinks toward the screen edge and its agents (the sidebar icons) fly into a slim glass bar that stays docked beside whatever you're working on. Agents surface notifications there (a blue dot when one needs your approval, a green check when work is ready). You can approve from a hover card without opening the app, drag the bar to any edge, and click an agent to grow the app back out of it, straight into that chat. Every transition is spring-driven and continuous, with no hard cuts.

![Demo GIF placeholder](docs/demo.gif)

> _GIF placeholder: record the scripted demo (press **D**) and save it as `docs/demo.gif`._

## Run it locally

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

- **`index.html`** is the live, interactive version. Click outside the Grok Bot window to send it behind the browser and bring in the panel. Drag the panel to any edge, hover an avatar for its latest line, and click an avatar to bring the app back on that chat.
- **`demo.html`** is the original scripted film of the same scene. Add `#t=8.3` to the URL to freeze on one moment.

Both pages share the same CSS, bot shapes and curves (`--travel` = `cubic-bezier(0.45, 0, 0.1, 1)`, `--arrive` = `cubic-bezier(0.25, 0.8, 0.25, 1)`). The live page times every interaction with the demo's own offsets and durations, measured from when you act.

## Check it

```bash
node scripts/live-check.mjs http://localhost:5173/ recordings
```

This drives the live page with real mouse input in headless Chrome (needs Google Chrome). It samples every animated element on every frame, fails on any single-frame cut, and saves a still of each state to `recordings/`.
