import { createContext, useContext, useEffect } from "react";
import type { ReefShot } from "../reef3d/ReefView.tsx";

/** What a guest screen can ask of the reef behind it. */
export interface StageApi {
  setShot: (shot: ReefShot) => void;
  /** a short caption over the reef */
  say: (title: string, line?: string, plus?: number) => void;
}

export const StageContext = createContext<StageApi>({ setShot: () => {}, say: () => {} });

export const useStage = () => useContext(StageContext);

const keyOf = (s: ReefShot) =>
  s.kind === "shot" ? s.name : s.kind === "coral" ? `coral-${s.tag}` : s.kind === "follow" ? `follow-${s.step}` : s.kind === "planted" ? `planted-${s.spot}` : s.kind;

/** Frame this shot while the screen is up. */
export function useShot(shot: ReefShot) {
  const { setShot } = useStage();
  const key = keyOf(shot);
  useEffect(() => {
    setShot(shot);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

export const tagLabel = (tag: number) => `No. ${String(tag).padStart(4, "0")}`;
