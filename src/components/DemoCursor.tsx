import { AnimatePresence, motion, type MotionValue } from "motion/react";

/** A visible fake cursor for the scripted demo, so a screen recording tells the story. */
export function DemoCursor({ x, y, visible, pressed, clickKey }: { x: MotionValue<number>; y: MotionValue<number>; visible: boolean; pressed: boolean; clickKey: number }) {
  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="demo-cursor"
          style={{ x, y }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.25 }}
        >
          {clickKey > 0 && (
            <motion.span
              key={clickKey}
              className="demo-ripple"
              initial={{ scale: 0.3, opacity: 0.55 }}
              animate={{ scale: 1.6, opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.2, 0.7, 0.3, 1] }}
            />
          )}
          <motion.svg
            width="22"
            height="26"
            viewBox="0 0 22 26"
            animate={{ scale: pressed ? 0.86 : 1 }}
            transition={{ type: "spring", visualDuration: 0.12, bounce: 0.2 }}
            style={{ originX: 0.1, originY: 0.05 }}
          >
            <path d="M2 1.5v19.2l4.8-4.6 3 6.9 3.3-1.4-2.9-6.8 6.8-.1z" fill="#111" stroke="#fff" strokeWidth="1.5" strokeLinejoin="round" />
          </motion.svg>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
