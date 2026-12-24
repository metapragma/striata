import { Hit, Tag, Turn } from "../../stage/overlay";
import { useControl } from "../../ui/control";
import { DEGREES_FOR_FULL_DRAG, type Model, PITCH_RANGE, YAW_RANGE } from "./math";
import { tones } from "./symbols";

/** Draws the page part of the model: the text in the picture, and the areas for a click. */
export function Overlay({ model }: { readonly model: Model }) {
  const control = useControl();
  const canTurn = control.offers("yaw") && control.offers("pitch");
  return (
    <Turn
      yaw={model.turn.yaw}
      pitch={model.turn.pitch}
      fullDrag={DEGREES_FOR_FULL_DRAG}
      yawRange={YAW_RANGE}
      pitchRange={PITCH_RANGE}
      onTurn={canTurn ? (yaw, pitch) => control.set({ yaw, pitch }) : undefined}
    >
      {model.areas
        // An area that can set nothing at this moment is not there: no pointer mark, no stop for the Tab key.
        .filter((area) => Object.keys(area.set).every((key) => control.offers(key)))
        .map((area) => (
          <Hit
            key={area.key}
            corners={area.corners}
            raised={area.raised}
            label={area.label}
            pressed={area.pressed}
            tabStop={area.tabStop}
            onPress={() => control.set(area.set)}
          />
        ))}
      {model.labels.map((label) => (
        <Tag
          key={label.key}
          at={label.at}
          anchor={label.anchor}
          strength={label.strength}
          className={`tag-${label.style} tone-${tones[label.tone]}${label.strong ? " tag-strong" : ""}`}
        >
          {label.text}
        </Tag>
      ))}
    </Turn>
  );
}
