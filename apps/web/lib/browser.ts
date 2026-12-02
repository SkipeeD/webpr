import { useSyncExternalStore } from "react";

const never = () => () => {};

/** False while server rendering and hydrating, true from then on. */
export function useInBrowser() {
  return useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
}
