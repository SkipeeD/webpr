import { StarrySky } from "./StarrySky";

/** The night sky behind the eyepiece and the recap page, seen through a see-through shade. */
export function SkyBackdrop() {
  return (
    <>
      <StarrySky />
      <div className="absolute inset-0 bg-sky-0/55" aria-hidden="true" />
    </>
  );
}
