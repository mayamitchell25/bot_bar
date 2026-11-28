import { motion, type Transition } from "motion/react";
import type { ReactNode } from "react";
import type { Bot, Shape } from "../data/bots";

const EYE = "rgba(20, 20, 38, 0.86)";

function Eyes({ cx, cy, h = 5.4 }: { cx: number; cy: number; h?: number }) {
  const w = 2.5;
  return (
    <g fill={EYE}>
      <rect x={cx - 3.4 - w / 2} y={cy - h / 2} width={w} height={h} rx={w / 2} />
      <rect x={cx + 3.4 - w / 2} y={cy - h / 2} width={w} height={h} rx={w / 2} />
    </g>
  );
}

const PETALS = Array.from({ length: 5 }, (_, k) => {
  const a = ((-90 + 72 * k) * Math.PI) / 180;
  return { cx: 16 + Math.cos(a) * 7.6, cy: 16.5 + Math.sin(a) * 7.6 };
});

export function BotGlyph({ shape, color }: { shape: Shape; color: string }) {
  let body: ReactNode;
  let eyes: ReactNode;
  switch (shape) {
    case "circle":
      body = <circle cx={16} cy={16} r={14} />;
      eyes = <Eyes cx={16} cy={16} />;
      break;
    case "squircle":
      body = <rect x={3} y={4} width={26} height={24} rx={9} transform="rotate(-6 16 16)" />;
      eyes = <Eyes cx={16} cy={16} />;
      break;
    case "heart":
      body = (
        <path d="M16 28 C6.5 21.5 2.5 16 2.5 10.6 C2.5 6.5 5.6 3.6 9.4 3.6 C12.3 3.6 14.6 5.4 16 8 C17.4 5.4 19.7 3.6 22.6 3.6 C26.4 3.6 29.5 6.5 29.5 10.6 C29.5 16 25.5 21.5 16 28 Z" />
      );
      eyes = <Eyes cx={16} cy={13.6} />;
      break;
    case "flower":
      body = (
        <g>
          <circle cx={16} cy={16.5} r={9.5} />
          {PETALS.map((p, i) => (
            <circle key={i} cx={p.cx} cy={p.cy} r={6.4} />
          ))}
        </g>
      );
      eyes = <Eyes cx={16} cy={17} />;
      break;
    case "pill":
      body = <rect x={2} y={8.5} width={28} height={15} rx={7.5} transform="rotate(-10 16 16)" />;
      eyes = <Eyes cx={16} cy={16} h={4.6} />;
      break;
    case "triangle":
      body = (
        <path d="M16 3.5 C17.3 3.5 18.1 4.2 18.8 5.4 L29.2 24.3 C30.3 26.3 29.2 28.5 26.9 28.5 L5.1 28.5 C2.8 28.5 1.7 26.3 2.8 24.3 L13.2 5.4 C13.9 4.2 14.7 3.5 16 3.5 Z" />
      );
      eyes = <Eyes cx={16.5} cy={19.5} h={4.8} />;
      break;
  }
  return (
    <svg viewBox="0 0 32 32" width="100%" height="100%" aria-hidden>
      <g fill={color}>{body}</g>
      {eyes}
    </svg>
  );
}

interface BotIconProps {
  bot: Bot;
  size: number;
  /** Shared element id: the sidebar icon and the bar icon are the same element. */
  layoutId?: string;
  layoutTransition?: Transition;
  /** Probe id prefix ("side" / "bar") for the frame self-check. */
  probe?: string;
  children?: ReactNode;
}

export function BotIcon({ bot, size, layoutId, layoutTransition, probe, children }: BotIconProps) {
  return (
    <motion.div
      className="bot-icon"
      layoutId={layoutId}
      layoutCrossfade={false}
      transition={layoutTransition ? { layout: layoutTransition } : undefined}
      style={{ width: size, height: size }}
      data-probe={probe ? `${probe}:${bot.id}` : undefined}
      data-probe-group={probe ? `icon:${bot.id}` : undefined}
    >
      <BotGlyph shape={bot.shape} color={bot.color} />
      {children}
    </motion.div>
  );
}
