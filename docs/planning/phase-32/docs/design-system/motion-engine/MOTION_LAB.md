# In-app Motion Lab: required quality reference
Use existing component library and renderer. Use a single connected workspace with fake fixture data: real toolbar, tabs, resizable sidebar, inspector, context menu, dialog, file list, photo preview, storage treemap, monitor chart, operation queue. Include baseline/refined/reduced motion toggles, replay and slow-motion debug only for developer evaluation; no debug controls in release product. Demonstrate:
- overview/activity tab switch and rapid reversal, current selection stable;
- open/close sidebar and inspector while resizing window; no clipping or jumping;
- anchored menu near every window edge, escape/outside dismissal, keyboard restoration;
- modal entry/dismiss while interrupted; focus trap and no interaction behind it;
- selected thumbnail to preview, slow decode fallback, zoom at pointer;
- drag file and cancel drop; exact pointer-to-ghost position;
- drive switch, treemap drill-down and immediate selection while scan updates;
- process list sorted during updates while row focused; no jumping identity;
- live CPU/RAM chart and operation progress with genuine fixture samples, missing samples/partial operation;
- toggle reduced motion and transparency mid-transition; exact final state.
Each demo must identify purpose, behavior, expected duration, supported fallback, and pass/fail criteria. Visual sign-off should address smoothness, polish, responsiveness, consistency, focus and readability in both themes. Avoid isolated toy effects as final acceptance.
