import { LayoutGroup, MotionConfig } from "motion/react";
import { useState } from "react";
import type { BotId } from "./data/bots";
import type { Badges } from "./lib/types";
import { Desktop } from "./components/Desktop";
import { AppWindow } from "./components/AppWindow";

export default function App() {
  const [selected, setSelected] = useState<BotId>("shopping");
  const [badges] = useState<Badges>({});
  return (
    <MotionConfig reducedMotion="user">
      <LayoutGroup>
        <Desktop appFocused onClickAway={() => {}} />
        <AppWindow selected={selected} onSelect={setSelected} badges={badges} conciergeConfirmed={false} origin={null} />
      </LayoutGroup>
    </MotionConfig>
  );
}
