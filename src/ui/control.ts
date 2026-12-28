import { createContext, use } from "react";
import type { Overrides } from "../timeline/takeover";

/**
 * How a part of the picture gives values of the person to the player, for
 * example after a click on an object. A scene writes through this channel. It
 * does not read the player state.
 */
export interface ControlChannel {
  /**
   * The person sets some values in one action. A value is ignored if the
   * scene does not offer its control at this moment.
   */
  set(values: Overrides): void;
  /** Gives control of these values back to the steps. False: the person had none of them. */
  giveBack(keys: readonly string[]): boolean;
  /** True if the person can use the control with this name at this moment. */
  offers(key: string): boolean;
}

export const ControlContext = createContext<ControlChannel | null>(null);

export function useControl(): ControlChannel {
  const channel = use(ControlContext);
  if (channel === null) {
    throw new Error("This part works only inside a scene player.");
  }
  return channel;
}
