import type { CSSProperties, ReactNode } from "react";

type Props = {
  /** The point the camera zooms into, in viewBox units of the scene's SVG layers. */
  anchor: { x: number; y: number };
  /** Width and height of the scene's viewBox. */
  viewBox: [number, number];
  /** Matches the SVG preserveAspectRatio: "max" for xMidYMax, "mid" for xMidYMid (always slice). */
  alignY: "max" | "mid";
  className?: string;
  children: ReactNode;
};

/**
 * Wraps a full-screen scene in an HTML layer the camera can move, rather than zooming groups
 * inside the SVG.
 *
 * The zoom origin is computed in CSS (see .camera-layer in globals.css) from the container size
 * and the same "slice" maths the SVG uses, so it lands on the anchor from the first frame, with
 * no measuring in JavaScript.
 *   .camera-exit   plays the dive out of it
 */
export function SceneCamera({
  anchor,
  viewBox: [w, h],
  alignY,
  className = "",
  children,
}: Props) {
  const vars = {
    "--ax": anchor.x,
    "--ay": anchor.y,
    "--vbw": w,
    "--vbh": h,
    "--align-y": alignY === "max" ? 1 : 0.5,
  } as CSSProperties;

  return (
    <div className={`camera ${className}`}>
      <div className="camera-layer camera-exit" style={vars}>
        {children}
      </div>
    </div>
  );
}
