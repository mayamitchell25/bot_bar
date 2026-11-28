import { useEffect, useState } from "react";

export function useViewport() {
  const [vp, setVp] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  useEffect(() => {
    const on = () => setVp({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener("resize", on);
    return () => window.removeEventListener("resize", on);
  }, []);
  return vp;
}

export const MENUBAR_H = 30;

export function windowRect(w: number, h: number) {
  const width = Math.min(1180, w - 160);
  const height = Math.min(740, h - MENUBAR_H - 90);
  return {
    width,
    height,
    left: (w - width) / 2,
    top: MENUBAR_H + (h - MENUBAR_H - height) / 2,
  };
}
