/** The colors and the text of this scene, for the parts of its picture. */
import { type Blend, type Label, typeset } from "../../../math/drawing";

/** What a color means in this scene. */
export type Tone = "pilot" | "flight" | "answer" | "text" | "dark" | "muted" | "ground" | "empty";

/** One of the two tables. Each of them has its color. */
export type Side = "pilot" | "flight";

export type Text = Label<Tone>;

/** A narrow space between two surfaces that belong together. */
export const SLIT = 0.33;

export const text = typeset<Tone>;

export const blend = (from: Tone, to: Tone, k: number): Blend<Tone> => ({ from, to, k });
