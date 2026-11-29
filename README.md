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

| Try | What happens |
| --- | --- |
| Click outside the window | The app collapses into the bar (icons are shared layout elements) |
| Wait 3s / 6s | Concierge asks for approval (blue dot), Design is ready (green check) |
| Hover an icon | Dock-style magnify and a preview card that slides between icons |
| Approve / dismiss on the Concierge card | The check fills, the dot shrinks or fades, the card closes |
| Drag the bar | Follows the pointer 1:1, then springs to the nearest edge and morphs orientation |
| Click an icon | The app grows back out of that icon, opened on that bot |
| Press **D** | Hidden demo mode: auto-plays the whole story for recording |
| Speaker button (bottom-left) | Optional tick and chime sounds (muted by default) |

`prefers-reduced-motion` is respected: everything becomes a short fade.

## Self-check

`scripts/selfcheck.mjs` plays the demo in headless Chrome with a frame probe (`?probe`) that samples every animated element on each frame. It fails if any transition does most of its change in a single frame, or pops an element in or out. It also saves every rendered frame to `recordings/`.

```bash
npm run dev                                       # terminal 1
npm run selfcheck                                 # terminal 2 (needs Google Chrome; REDUCED=1 for reduced motion)
```

Built with Vite, React, TypeScript and [Motion](https://motion.dev).
