/**
 * Who you are and what you wear, picked from pictures: three faces and four outfits. The dressing room's
 * papers show one row or the other; the new-franchise steps can lay in both.
 */
import { useEffect, useRef } from "react";
import { FACES, OUTFITS, coachFile, colorsOf, type Colors, type Look } from "../../scenes/you.js";
import { WAIST_UP, portrait } from "./portraits.js";

/** Where the dressing room's pictures lie. They are not in the repository (assets/scenes/). */
export const YOU_FILES = `${import.meta.env.BASE_URL}scenes/you/`;

/** You in a look, head to waist. Empty until it is painted, and where its file is missing. */
function Portrait({ look, colors }: { look: Look; colors: Colors | undefined }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const first = colors?.first;
  const second = colors?.second;
  useEffect(() => {
    let live = true;
    const draw = (painted: HTMLCanvasElement): void => {
      if (!live) return;
      const c = canvas.current!.getContext("2d")!;
      c.clearRect(0, 0, WAIST_UP[2], WAIST_UP[3]);
      c.drawImage(painted, 0, 0);
    };
    void portrait(YOU_FILES, look, colors).then(draw, (why: unknown) => console.warn("No picture of this look.", why));
    return () => { live = false; };
  }, [look.face, look.outfit, first, second]);
  return <canvas ref={canvas} width={WAIST_UP[2]} height={WAIST_UP[3]} data-picture={coachFile(look)} aria-hidden="true" />;
}

interface Picking {
  value: Look;
  onChange: (look: Look) => void;
  colors: Colors | undefined;
}

export function Outfits({ value, onChange, colors }: Picking) {
  return (
    <div className="picks outfits" role="group" aria-label="What you wear">
      {OUTFITS.map((o) => (
        <button key={o.id} type="button" data-pick={o.id} aria-pressed={value.outfit === o.id} onClick={() => onChange({ ...value, outfit: o.id })}>
          <Portrait look={{ ...value, outfit: o.id }} colors={colors} />
          <span>{o.name}</span>
        </button>
      ))}
    </div>
  );
}

export function Faces({ value, onChange, colors }: Picking) {
  return (
    <div className="picks faces" role="group" aria-label="Who you are">
      {FACES.map((f) => (
        <button key={f.id} type="button" data-pick={f.id} aria-pressed={value.face === f.id} onClick={() => onChange({ ...value, face: f.id })}>
          <Portrait look={{ ...value, face: f.id }} colors={colors} />
          <span>{f.name}</span>
        </button>
      ))}
    </div>
  );
}

/** Both rows, for choosing a look before there is a franchise. `color` and `second` are your team's. */
export function LookPicker({ value, onChange, color, second }: {
  value: Look;
  onChange: (look: Look) => void;
  color: string | undefined;
  second?: string | undefined;
}) {
  const colors = color === undefined ? undefined : colorsOf({ colors: { primary: color, secondary: second ?? "" } });
  return (
    <div className="look-picker">
      <h3>Who you are</h3>
      <Faces value={value} onChange={onChange} colors={colors} />
      <h3>What you wear</h3>
      <Outfits value={value} onChange={onChange} colors={colors} />
    </div>
  );
}
