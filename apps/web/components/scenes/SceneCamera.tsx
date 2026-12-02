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
 * Wraps a full-screen scene in two HTML layers the camera can move. Zooming HTML layers is
 * composited by the GPU; zooming groups inside the SVG repaints the whole drawing every frame.
 *
 * The zoom origin is computed in CSS (see .camera-layer in globals.css) from the container size
 * and the same "slice" maths the SVG uses, so it lands on the anchor from the first frame, with
 * no measuring in JavaScript.
 *   .camera-enter  plays the arrival into this screen
 *   .camera-exit   plays the dive out of it (driven by DiveStage or a keyframe)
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
      <div className="camera-layer camera-enter" style={vars}>
        <div className="camera-layer camera-exit" style={vars}>
          {children}
        </div>
      </div>
    </div>
  );
}
