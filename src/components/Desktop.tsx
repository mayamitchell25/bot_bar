import { AnimatePresence, motion } from "motion/react";

/** The fake Mac desktop + browser. Clicking it is "clicking away to Chrome". */
export function Desktop({ appFocused, onClickAway }: { appFocused: boolean; onClickAway: () => void }) {
  const appName = appFocused ? "Grok Bot" : "Browser";
  return (
    <div className="desktop" onClick={onClickAway} data-desktop>
      <div className="menubar">
        <span className="menubar-app">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={appName}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6, transition: { duration: 0.12 } }}
              transition={{ type: "spring", visualDuration: 0.25, bounce: 0, delay: 0.06 }}
            >
              {appName}
            </motion.span>
          </AnimatePresence>
        </span>
        <span>File</span>
        <span>Edit</span>
        <span>View</span>
        <span>Window</span>
        <span className="menubar-clock">Mon Nov 9&nbsp;&nbsp;2:04 PM</span>
      </div>

      <div className="browser">
        <div className="browser-toolbar">
          <div className="lights muted">
            <i />
            <i />
            <i />
          </div>
          <div className="browser-nav">
            <svg width="16" height="16" viewBox="0 0 16 16"><path d="M10 3 5 8l5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <svg width="16" height="16" viewBox="0 0 16 16"><path d="m6 3 5 5-5 5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </div>
          <div className="url">
            <svg width="10" height="12" viewBox="0 0 10 12"><rect x="1" y="5" width="8" height="6.5" rx="1.5" fill="currentColor" /><path d="M3 5V3.5a2 2 0 0 1 4 0V5" fill="none" stroke="currentColor" strokeWidth="1.3" /></svg>
            docs.example.com/3d-print-lantern
          </div>
        </div>
        <div className="browser-body">
          <aside className="doc-nav">
            {[60, 44, 70, null, 56, 74, 40, 62].map((w, i) =>
              w === null ? (
                <div key={i} className="doc-nav-gap" />
              ) : (
                <div key={i} className={`doc-nav-row ${i === 4 ? "active" : ""}`}>
                  <i />
                  <b style={{ width: w * 1.6 }} />
                </div>
              ),
            )}
          </aside>
          <article className="doc">
            <div className="crumbs">Projects / 3D print</div>
            <h1>3D print lantern mockup</h1>
            <div className="byline">Edited by Benji 12 minutes ago</div>
            <p>
              A desk lamp inspired by traditional Japanese lanterns. The shade is a folded-paper form printed in
              translucent PLA, lit from inside by a warm 2700K LED.
            </p>
            <p>The goal: make hard plastic appear so delicate that it could be mistaken for washi paper.</p>
            <h2>Print notes</h2>
            <ul>
              <li>Shade printed in vase mode, 0.2 mm walls so the light glows through</li>
              <li>Base in matte black PLA with a threaded socket mount</li>
              <li>About 9 hours on a standard 220 mm bed</li>
            </ul>
            <div className="doc-figure" />
            <div className="doc-lines">
              <b style={{ width: "94%" }} />
              <b style={{ width: "80%" }} />
              <b style={{ width: "52%" }} />
            </div>
          </article>
        </div>
      </div>
    </div>
  );
}
