# bot_bar

An always-on bar for desktop AI apps. When you click away from the Grok Bot window, it doesn't vanish: the window shrinks toward the screen edge, and its agents (the sidebar icons) fly into a slim glass bar that stays docked beside whatever you're working on. Agents surface notifications there (a blue dot when one needs your approval, a green check when work is ready), you can approve from a hover card without opening the app, drag the bar to any edge, and click an agent to grow the app back out of it, straight into that chat. Every transition is spring-driven and continuous: no hard cuts.

![Demo GIF placeholder](docs/demo.gif)

> _GIF placeholder: record the scripted demo (press **D**) and save it as `docs/demo.gif`._

## Run it locally

```bash
npm install
npm run dev
```

Then open the URL Vite prints (usually http://localhost:5173).

- Click anywhere outside the window to "click away" and collapse into the bar.
- Click an icon in the bar to open that agent.

Built with Vite, React, TypeScript and [Motion](https://motion.dev).
