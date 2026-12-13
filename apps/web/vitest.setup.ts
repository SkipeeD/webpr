// jsdom has no AnimationEvent or TransitionEvent. Without them React decides, when it loads, to
// listen for the old prefixed names (webkitAnimationEnd), so `fireEvent.animationEnd` never
// reaches onAnimationEnd. Real browsers have both; give jsdom stand-ins before React loads.
if (typeof window !== "undefined") {
  for (const name of ["AnimationEvent", "TransitionEvent"] as const) {
    if (!(name in window))
      Object.defineProperty(window, name, { value: class extends Event {} });
  }
}
