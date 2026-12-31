import { describe, expect, it } from "vitest";
import { createPlayerStore, type PlayerStore } from "./store";

/** The state without the actions. */
function read(store: PlayerStore) {
  const { t, duration, playing, overrides } = store.getState();
  return { t, duration, playing, overrides };
}

describe("createPlayerStore", () => {
  it("starts stopped, at the given time, with the given overrides", () => {
    const store = createPlayerStore(20, 4, { angle: 1 }, ["guess"]);
    expect(read(store)).toEqual({ t: 4, duration: 20, playing: false, overrides: { angle: 1 } });
    expect(read(createPlayerStore(20))).toEqual({
      t: 0,
      duration: 20,
      playing: false,
      overrides: {},
    });
  });

  describe("release", () => {
    it("keeps the sticky values and removes the others", () => {
      const store = createPlayerStore(20, 4, { angle: 1, guess: 6, look: 2, reveal: 0.5 }, [
        "guess",
        "look",
      ]);
      store.getState().release();
      expect(read(store).overrides).toEqual({ guess: 6, look: 2 });
    });

    it("keeps a sticky value that the person sets later", () => {
      const store = createPlayerStore(20, 4, {}, ["guess"]);
      store.getState().takeControls({ angle: 1, guess: 6 });
      store.getState().release();
      expect(read(store).overrides).toEqual({ guess: 6 });
    });

    it("keeps a sticky value that is 0", () => {
      const store = createPlayerStore(20, 4, { angle: 0, guess: 0, mode: 0 }, ["guess", "mode"]);
      store.getState().release();
      expect(read(store).overrides).toEqual({ guess: 0, mode: 0 });
    });

    it("keeps each sticky value, at any place in the list of names", () => {
      const store = createPlayerStore(20, 4, { angle: 1, guess: 6, look: 2, mode: 1 }, [
        "mode",
        "guess",
        "look",
      ]);
      store.getState().release();
      expect(read(store).overrides).toEqual({ guess: 6, look: 2, mode: 1 });
      // A second release changes nothing.
      store.getState().release();
      expect(read(store).overrides).toEqual({ guess: 6, look: 2, mode: 1 });
    });

    it("removes all values when the store has no sticky names", () => {
      const store = createPlayerStore(20, 4, { angle: 1, guess: 6 });
      store.getState().release();
      expect(read(store).overrides).toEqual({});
    });

    it("does not change the time and does not start or stop playback", () => {
      const store = createPlayerStore(20, 4, { angle: 1, guess: 6 }, ["guess"]);
      store.getState().release();
      expect(read(store)).toEqual({ t: 4, duration: 20, playing: false, overrides: { guess: 6 } });

      const playing = createPlayerStore(20, 4, { angle: 1, guess: 6 }, ["guess"]);
      playing.getState().play();
      playing.getState().release();
      expect(read(playing)).toEqual({ t: 4, duration: 20, playing: true, overrides: { guess: 6 } });
    });
  });

  describe("keepOnly", () => {
    it("removes the values that are not in the list, sticky values too", () => {
      const store = createPlayerStore(20, 4, { angle: 1, guess: 6, look: 2 }, ["guess", "look"]);
      store.getState().keepOnly(["angle", "look"]);
      expect(read(store).overrides).toEqual({ angle: 1, look: 2 });
      store.getState().keepOnly([]);
      expect(read(store).overrides).toEqual({});
    });

    it("keeps everything when the list names every value", () => {
      const store = createPlayerStore(20, 4, { angle: 1, guess: 6 }, ["guess"]);
      store.getState().keepOnly(["guess", "angle", "reveal"]);
      expect(read(store).overrides).toEqual({ angle: 1, guess: 6 });
    });

    it("keeps a listed value that is 0", () => {
      const store = createPlayerStore(20, 4, { angle: 0, guess: 0, look: 2 }, ["guess"]);
      store.getState().keepOnly(["angle", "look"]);
      expect(read(store).overrides).toEqual({ angle: 0, look: 2 });
    });

    it("keeps only a value with the exact name", () => {
      // Each name here is a part of another name.
      const store = createPlayerStore(20, 4, { pick: 1, pickP: 2, pickPF: 3 }, ["pick"]);
      store.getState().keepOnly(["pickP"]);
      expect(read(store).overrides).toEqual({ pickP: 2 });

      const sticky = createPlayerStore(20, 4, { pick: 1, pickP: 2, pickPF: 3 }, ["pickP"]);
      sticky.getState().release();
      expect(read(sticky).overrides).toEqual({ pickP: 2 });
    });

    it("does not stop playback", () => {
      const store = createPlayerStore(20, 4, { angle: 1, guess: 6 }, ["guess"]);
      store.getState().play();
      store.getState().keepOnly(["angle"]);
      expect(read(store)).toEqual({ t: 4, duration: 20, playing: true, overrides: { angle: 1 } });
    });

    it("does not start playback", () => {
      const store = createPlayerStore(20, 4, { angle: 1, guess: 6 }, ["guess"]);
      store.getState().keepOnly(["angle"]);
      expect(read(store)).toEqual({ t: 4, duration: 20, playing: false, overrides: { angle: 1 } });
    });
  });

  describe("takeControl and takeControls", () => {
    it("takeControl sets one value and stops playback", () => {
      const store = createPlayerStore(20, 4, { angle: 1 });
      store.getState().play();
      store.getState().takeControl("reveal", 0.5);
      expect(read(store)).toEqual({
        t: 4,
        duration: 20,
        playing: false,
        overrides: { angle: 1, reveal: 0.5 },
      });
      store.getState().takeControl("angle", 3);
      expect(read(store).overrides).toEqual({ angle: 3, reveal: 0.5 });
    });

    it("takeControl ignores a value that is not finite, and playback goes on", () => {
      const store = createPlayerStore(20, 4, { angle: 1 });
      store.getState().play();
      store.getState().takeControl("angle", Number.NaN);
      store.getState().takeControl("reveal", Infinity);
      store.getState().takeControl("guess", -Infinity);
      expect(read(store)).toEqual({ t: 4, duration: 20, playing: true, overrides: { angle: 1 } });
    });

    it("takeControls sets some values in one action and stops playback", () => {
      const store = createPlayerStore(20, 4, { angle: 1 });
      store.getState().play();
      store.getState().takeControls({ angle: 2, pickP: 3, pickF: 0 });
      expect(read(store)).toEqual({
        t: 4,
        duration: 20,
        playing: false,
        overrides: { angle: 2, pickP: 3, pickF: 0 },
      });
    });

    it("takeControls takes the finite values and ignores the others", () => {
      const store = createPlayerStore(20, 4, { angle: 1 });
      store.getState().play();
      store.getState().takeControls({ angle: Number.NaN, pickP: 3, pickF: Infinity });
      expect(read(store)).toEqual({
        t: 4,
        duration: 20,
        playing: false,
        overrides: { angle: 1, pickP: 3 },
      });
    });

    it("takeControls changes nothing when no value is finite", () => {
      const store = createPlayerStore(20, 4, { angle: 1 });
      store.getState().play();
      store.getState().takeControls({ angle: Number.NaN, pickF: -Infinity });
      store.getState().takeControls({});
      expect(read(store)).toEqual({ t: 4, duration: 20, playing: true, overrides: { angle: 1 } });
    });
  });

  describe("goOn", () => {
    it("goes to the time and plays, and the overrides stay", () => {
      const store = createPlayerStore(20, 4, { look: 1 }, ["guess"]);
      store.getState().goOn(9);
      expect(read(store)).toEqual({ t: 9, duration: 20, playing: true, overrides: { look: 1 } });
    });

    it("takes the answer of the person and does not stop playback", () => {
      const store = createPlayerStore(20, 4, { look: 1, guess: 2 }, ["guess"]);
      store.getState().goOn(9, { guess: 6, marks: 3 });
      expect(read(store)).toEqual({
        t: 9,
        duration: 20,
        playing: true,
        overrides: { look: 1, guess: 6, marks: 3 },
      });
    });

    it("ignores an answer that is not finite", () => {
      const store = createPlayerStore(20, 4, { look: 1 });
      store.getState().goOn(9, { guess: Number.NaN, marks: Infinity });
      expect(read(store)).toEqual({ t: 9, duration: 20, playing: true, overrides: { look: 1 } });
    });

    it("does not play at the end of the timeline", () => {
      const store = createPlayerStore(20, 4);
      store.getState().play();
      store.getState().goOn(20);
      expect(read(store)).toMatchObject({ t: 20, playing: false });

      const past = createPlayerStore(20, 4);
      past.getState().goOn(31);
      expect(read(past)).toMatchObject({ t: 20, playing: false });
    });

    it("limits the time to the timeline, and NaN counts as 0", () => {
      const before = createPlayerStore(20, 4);
      before.getState().goOn(-3);
      expect(read(before)).toMatchObject({ t: 0, playing: true });

      const notANumber = createPlayerStore(20, 4);
      notANumber.getState().goOn(Number.NaN);
      expect(read(notANumber)).toMatchObject({ t: 0, playing: true });
    });

    it("takes the answer 0", () => {
      const store = createPlayerStore(20, 4, { guess: 2 }, ["guess"]);
      store.getState().goOn(9, { guess: 0 });
      expect(read(store)).toEqual({ t: 9, duration: 20, playing: true, overrides: { guess: 0 } });
    });
  });

  it("goTo shows the first motion of a step, and then the film stands", () => {
    const store = createPlayerStore(20, 1);
    store.getState().goTo({ start: 3, still: 5 });
    expect(read(store)).toMatchObject({ t: 3, playing: true });
    store.getState().advance(9);
    expect(read(store)).toMatchObject({ t: 5, playing: false });
  });

  // These actions are not new. The comments in `src/timeline/playback.ts` say what they do.
  describe("play, pause, toggle, seek and advance", () => {
    it("play starts playback and pause stops it, and the time stays", () => {
      const store = createPlayerStore(20, 4, { angle: 1 });
      store.getState().play();
      expect(read(store)).toEqual({ t: 4, duration: 20, playing: true, overrides: { angle: 1 } });
      store.getState().pause();
      expect(read(store)).toEqual({ t: 4, duration: 20, playing: false, overrides: { angle: 1 } });
      // A second pause changes nothing.
      store.getState().pause();
      expect(read(store)).toEqual({ t: 4, duration: 20, playing: false, overrides: { angle: 1 } });
    });

    it("toggle starts playback when it is stopped, and stops it when it runs", () => {
      const store = createPlayerStore(20, 4);
      store.getState().toggle();
      expect(read(store)).toMatchObject({ t: 4, playing: true });
      store.getState().toggle();
      expect(read(store)).toMatchObject({ t: 4, playing: false });
      store.getState().toggle();
      expect(read(store)).toMatchObject({ t: 4, playing: true });
    });

    it("play and toggle start again from 0 at the end of the timeline", () => {
      const played = createPlayerStore(20, 20);
      played.getState().play();
      expect(read(played)).toMatchObject({ t: 0, playing: true });

      const toggled = createPlayerStore(20, 20);
      toggled.getState().toggle();
      expect(read(toggled)).toMatchObject({ t: 0, playing: true });
    });

    it("seek goes to a time in the timeline and does not start or stop playback", () => {
      const store = createPlayerStore(20, 4, { angle: 1 });
      store.getState().seek(9);
      expect(read(store)).toEqual({ t: 9, duration: 20, playing: false, overrides: { angle: 1 } });
      store.getState().seek(31);
      expect(read(store)).toMatchObject({ t: 20, playing: false });
      store.getState().seek(-3);
      expect(read(store)).toMatchObject({ t: 0, playing: false });

      store.getState().play();
      store.getState().seek(2);
      expect(read(store)).toEqual({ t: 2, duration: 20, playing: true, overrides: { angle: 1 } });
    });

    it("advance moves the time only while playing, and playback stops at the end", () => {
      const store = createPlayerStore(20, 4);
      store.getState().advance(3);
      expect(read(store)).toMatchObject({ t: 4, playing: false });

      store.getState().play();
      store.getState().advance(3);
      expect(read(store)).toMatchObject({ t: 7, playing: true });
      store.getState().advance(50);
      expect(read(store)).toMatchObject({ t: 20, playing: false });
    });
  });
});
