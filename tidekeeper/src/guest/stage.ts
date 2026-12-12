import { createContext, useContext, useEffect } from "react";
import { shotKey, type ReefShot } from "../reef3d/shot.ts";

/** What a guest screen can ask of the reef behind it. */
export interface StageApi {
  setShot: (shot: ReefShot) => void;
  /** a short caption over the reef */
  say: (title: string, line?: string, plus?: number) => void;
}

export const StageContext = createContext<StageApi>({ setShot: () => {}, say: () => {} });

export const useStage = () => useContext(StageContext);

/** Frame this shot while the screen is up. */
export function useShot(shot: ReefShot) {
  const { setShot } = useStage();
  const key = shotKey(shot);
  useEffect(() => {
    setShot(shot);
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
}

export const tagLabel = (tag: number) => `No. ${String(tag).padStart(4, "0")}`;
