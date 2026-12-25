import { Hit, Lines, Tag } from "../../stage/overlay";
import { useControl } from "../../ui/control";
import type { Label, Line, Model } from "./math";
import { tones } from "./symbols";

const lineItems = (lines: readonly Line[]) =>
  lines.map((line) => ({ ...line, className: `tone-${tones[line.tone]}` }));

function Texts({ labels }: { readonly labels: readonly Label[] }) {
  return labels.map((label) => (
    <Tag
      key={label.key}
      at={label.at}
      anchor={label.anchor}
      strength={label.strength}
      className={`tag-${label.style} tone-${tones[label.tone]}${label.strong ? " tag-strong" : ""}`}
    >
      {label.text}
    </Tag>
  ));
}

/** Draws the page part of the model: the lines, the text, and the areas for a click. */
export function Overlay({ model }: { readonly model: Model }) {
  const control = useControl();
  return (
    <>
      <Lines
        lines={lineItems(model.lines)}
        dots={model.dots.map((dot) => ({ ...dot, className: `tone-${tones[dot.tone]}` }))}
      />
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
            {...(area.thin ? { className: "hit-line" } : {})}
            onPress={() => control.set(area.set)}
          />
        ))}
      <Texts labels={model.labels} />
      <Lines plates={model.moving.plates} lines={lineItems(model.moving.lines)} />
      <Texts labels={model.moving.labels} />
    </>
  );
}
