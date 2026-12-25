import { Hit, Lines, Tag } from "../../stage/overlay";
import { useControl } from "../../ui/control";
import type { Model } from "./math";
import { tones } from "./symbols";

/** Draws the page part of the model: the lines, the text, and the areas for a click. */
export function Overlay({ model }: { readonly model: Model }) {
  const control = useControl();
  return (
    <>
      <Lines
        lines={model.lines.map((line) => ({ ...line, className: `tone-${tones[line.tone]}` }))}
        dots={model.dots.map((dot) => ({ ...dot, className: `tone-${tones[dot.tone]}` }))}
      />
      {model.areas
        // An area that can set nothing at this moment is not there: no pointer mark, no stop for the Tab key.
        .filter((area) => Object.keys(area.set).every((key) => control.offers(key)))
        .map((area) => (
          <Hit
            key={area.key}
            corners={area.corners}
            label={area.label}
            pressed={area.pressed}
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
    </>
  );
}
