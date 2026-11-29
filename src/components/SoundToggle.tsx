import { AnimatePresence, motion } from "motion/react";
import { useState } from "react";
import { setSoundEnabled } from "../lib/sound";

export function SoundToggle() {
  const [on, setOn] = useState(false);
  return (
    <button
      className="sound-toggle"
      aria-label={on ? "Mute sounds" : "Turn on sounds"}
      title={on ? "Sound on" : "Sound off"}
      onClick={(e) => {
        e.stopPropagation();
        setSoundEnabled(!on);
        setOn(!on);
      }}
    >
      <svg width="16" height="16" viewBox="0 0 16 16">
        <path d="M2.5 6h2.2L8 3.2v9.6L4.7 10H2.5z" fill="currentColor" />
        <AnimatePresence initial={false} mode="popLayout">
          {on ? (
            <motion.g key="on" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              <path d="M10.4 5.6a3.4 3.4 0 0 1 0 4.8M12.2 3.9a5.8 5.8 0 0 1 0 8.2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </motion.g>
          ) : (
            <motion.g key="off" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
              <path d="m10.5 6 3.5 4M14 6l-3.5 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </motion.g>
          )}
        </AnimatePresence>
      </svg>
    </button>
  );
}
