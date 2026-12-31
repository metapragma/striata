/**
 * The two views of a flat drawing. A flat scene needs no drawing code of its
 * own: its `overlay.tsx` uses `DrawingPage`, and if the drawing has boxes, its
 * `view.tsx` uses `DrawingBoxes`. The scene has the stage option `camera: "flat"`.
 */
import { cssColor, quietForm, useTokens } from "../design/tokens";
import type { Drawing, Label, Line, Surface } from "../math/drawing";
import { useControl } from "../ui/control";
import { Boxes } from "./Boxes";
import { useStage } from "./context";
import { Hit, Lines, Tag } from "./overlay";
import { colorOf, type Tones, Words } from "./Words";

interface DrawingProps<Tone extends string> {
  readonly drawing: Drawing<Tone>;
  /** The form of the picture for a phone, for a scene with the stage option `tall`. */
  readonly tall?: Drawing<Tone>;
  /** The token of each tone. The formulas of the scene use the same table. */
  readonly tones: Tones<Tone>;
}

/** The one form of the picture that this window shows. */
function useShownForm<Tone extends string>({ drawing, tall }: DrawingProps<Tone>): Drawing<Tone> {
  const stage = useStage();
  if (stage.tall !== (tall !== undefined)) {
    throw new Error(
      stage.tall
        ? "The scene has the stage option `tall`, but it gives no second drawing as `tall`."
        : "The scene gives a second drawing as `tall`, but it does not have the stage option `tall`.",
    );
  }
  return stage.form === "tall" && tall !== undefined ? tall : drawing;
}

/** The filled boxes of a flat drawing. */
export function DrawingBoxes<Tone extends string>(props: DrawingProps<Tone>) {
  const { color } = useTokens();
  const { boxes } = useShownForm(props);
  const { tones } = props;
  return (
    <Boxes
      items={boxes.map(({ at: [x, y], size: [width, height], tone }) => ({
        // In a drawing, y goes down. On the stage, y goes up.
        center: [x, -y, 0],
        size: [width, height, 0.001],
        color: color[tones[tone]],
      }))}
    />
  );
}

/** The page part of a flat drawing: the surfaces, the lines, the text, and the areas for a click. */
export function DrawingPage<Tone extends string>(props: DrawingProps<Tone>) {
  const control = useControl();
  const drawing = useShownForm(props);
  const { tones } = props;
  const colored = <Item extends Line<Tone> | Drawing<Tone>["dots"][number]>(item: Item) => ({
    ...item,
    color: colorOf(item.tone, tones),
  });
  const soft = (surface: Surface<Tone>) => ({
    ...surface,
    color: cssColor(tones[surface.tone]),
    quiet: cssColor(quietForm(tones[surface.tone])),
  });
  const texts = (labels: readonly Label<Tone>[]) =>
    labels.map((label) => (
      <Tag key={label.key} label={label} className={label.strong ? "tag-strong" : ""}>
        <Words label={label} tones={tones} />
      </Tag>
    ));

  return (
    <>
      <Lines
        surfaces={drawing.surfaces.map(soft)}
        lines={drawing.lines.map(colored)}
        dots={drawing.dots.map(colored)}
      />
      {drawing.areas
        // An area that can set nothing at this moment is not there: no pointer mark, no stop for the Tab key.
        .filter((area) => Object.keys(area.set).every((key) => control.offers(key)))
        .map((area) => (
          <Hit
            key={area.key}
            corners={area.corners}
            label={area.label}
            pressed={area.pressed}
            tabStop={area.tabStop}
            onPress={() => {
              const goesBack = area.pressed === true || area.startsAgain === true;
              if (!(goesBack && control.giveBack(Object.keys(area.set)))) {
                control.set(area.set);
              }
            }}
          />
        ))}
      {texts(drawing.labels)}
      {drawing.moving !== undefined && (
        <div className="moving">
          <Lines
            plates={drawing.moving.plates}
            surfaces={drawing.moving.surfaces.map(soft)}
            lines={drawing.moving.lines.map(colored)}
            dots={(drawing.moving.dots ?? []).map(colored)}
          />
          {texts(drawing.moving.labels)}
        </div>
      )}
    </>
  );
}
