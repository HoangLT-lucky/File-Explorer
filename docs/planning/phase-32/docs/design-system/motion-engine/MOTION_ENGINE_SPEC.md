# Refined Motion Engine
## Goal
Motion must communicate relationships, focus, state and navigation. The earlier basic hover/fade demo is not the quality benchmark. Aim for cohesive native-feeling desktop interactions, not ornamental animation. Maintain original app identity and read/write safety.

## Architecture contract
Use the existing toolkit/compositor after audit. Expose a central policy, reusable transition driver, semantic presets and a testable clock. Separate business state from rendered state. Use the lowest-cost supported mechanism (toolkit-native transitions or compositor-friendly opacity/transform). If the frontend is webview-based, consider existing CSS/WAAPI/layout mechanisms; if native, map these concepts to toolkit APIs. Do not introduce React or a physics library solely for animation. Keep one render ownership per property/component and cancel on disposal or navigation.

Proposed conceptual interfaces (adapt names to current architecture):
- MotionPolicy: resolve OS and app accessibility settings, capability and visible/active state, preset and fallback.
- MotionDriver: start/retarget/cancel transition keyed by stable object identity, record current rendered value and velocity if applicable.
- LayoutTransition: before/after layout snapshot, stable identity mapping, transform inversion where supported, clipped bounds, settlement and focus.
- OverlayTransition: anchor geometry, placement/collision handling, focus restoration, dismiss and reverse.
- GestureTransition: pointer capture where appropriate, direct mapping, bounded optional settling.
- VisualState: separate model value from interpolated view value, exact model data immediately accessible.
- TestClock: manually advance deterministic transition time and assert intermediate/final frames.
Never defer backend state, permission checks or action confirmation until animation ends. No fake success. Safety protections remain backend enforced.

## Motion principles
1. Object continuity: preserve semantic identity across panel resize, selection and view changes. Avoid animation between unrelated content or stale volume/process identities.
2. Natural easing: use a quicker entry and slower settle; no overshoot for dialogs, dense data or critical controls. Use a critically/near-critically damped spring only where it improves tangible motion (toggle, indicator, settle).
3. Layout: measure real initial and final geometry with stable IDs; if possible use FLIP-like transform for visible elements without reflow per frame. Preserve text sharpness; prefer clip/reveal or crossfade if scaling content distorts labels. Do not FLIP all virtualized rows. Coordinate adjacent content and focus; if layout width really must animate, benchmark and degrade to simpler motion.
4. Shared elements: optional thumbnail-to-preview transition only when identity, geometry and image readiness match; otherwise fade placeholder to final content. Never change selection implicitly.
5. Overlays: start at logical anchor, choose correct origin at placement edge, collision-aware, short opacity plus translation or minimal scale. Focus and hit testing must follow actual interactive state; restore on dismiss. Modal uses a subtle scrim, no exaggerated scale or long blur.
6. Interruptions: on new target, retarget from current presentation without jump; for spring preserve velocity when valid. Reversed transitions never wait for previous animation. Complete immediately if policy changes to reduced motion; release pending animation handles. One owner for a property.
7. Gestures: dragging, resizing, zooming and scrub cursors follow input instantly; easing only after release, with bounded settle if appropriate. Never delay pointer tracking.
8. Live data: no smoothing of actual measured values; optional visual chart geometry interpolation only, compatible identity/units, bounded by next sample; expose true values and gaps. No animated process table sorting, background shimmer or indefinite decorative loops.
9. Glass: stable material; opacity of overlay may animate, but do not continuously animate blur radius or material across data. Use supported native material adapter only after platform verification; maintain solid fallback.
10. Accessibility: system reduced motion and transparency override cosmetic preferences. Disable spatial motion, spring, stagger, shimmer and count-up in reduced motion. Allow immediate state or short fade (up to existing 80ms cap) only where useful. Keyboard navigation and focus remain active. No information depends on motion.

## Presets
Existing tokens.json remains authoritative until approved/profiled migration. motion-presets.json maps interaction classes to existing durations or explicitly labels proposed spring descriptors. Spring parameters are normalized natural frequency (rad/s), damping ratio and max visual settlement time; translate to toolkit semantics only after validation. Never treat mismatched units as equivalent. Clamp overshoot on physical boundaries and progress, snap to exact final pose at settlement. Candidate values are not measured. Avoid independent easing/duration definitions in each screen.

## Rollout
First build in-app Motion Lab with representative real components (not a separate generic web demo). Compare old, refined and reduced-motion modes on same fixtures. Test under actual renderer, OS, scale and large data. Get visual sign-off before replacing shared behavior. Migrate shell, controls, overlays, Explorer/Gallery, storage, monitor/activity, and settings in stages. Existing content and operations must remain intact. Feature gate per pattern where useful, retain simple fallback and record measured regressions. No broad animation dependency without compatibility, license and performance review.
