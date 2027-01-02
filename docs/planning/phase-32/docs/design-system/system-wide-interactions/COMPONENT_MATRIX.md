# System-wide component motion matrix

Proposed standards; every row requires implementation and review. Tokens refer to tokens.json.

| ID | Component | Scope | Motion | Duration token | Rule |
|---|---|---|---|---|---|
| INT-001 | App window | Shell | Short opacity entrance, platform window motion | standard | Do not animate first paint; honor OS window behavior |
| INT-002 | Sidebar | Shell | Width and selection indicator | panel | Preserve keyboard focus and scroll; interruptible |
| INT-003 | Sidebar group | Shell | Expand/collapse height or reveal | fast | Do not animate virtualized offscreen rows |
| INT-004 | Toolbar | Shell | Reveal/fade and compact layout | fast | Pinned and auto-hide modes; never hide focused controls |
| INT-005 | Breadcrumb | Shell | Selection underline and label crossfade | micro | Preserve path navigation and focus |
| INT-006 | Tabs | Shell | Indicator movement and content crossfade | standard | Keep panel state; no direction if ambiguous |
| INT-007 | Split pane | Shell | Direct pointer tracking; optional settle | fast | No delayed drag response |
| INT-008 | Inspector | Shell | Slide/fade panel | panel | Keep selected item and focus behavior |
| INT-009 | Status bar | Shell | Small status crossfade | micro | Errors persist until resolved or dismissed |
| INT-010 | Button | Controls | Hover tint; pressed feedback | press | Disabled and busy states; no layout shift |
| INT-011 | Icon button | Controls | Hover tint; press feedback | press | Accessible name and optional tooltip |
| INT-012 | Toggle button | Controls | Selection tint and icon change | micro | Selected state not color alone |
| INT-013 | Switch | Controls | Thumb movement | fast | Respect reduced motion; observable state |
| INT-014 | Checkbox | Controls | Checkmark reveal | micro | Checked/indeterminate/disabled |
| INT-015 | Radio | Controls | Selection dot | micro | Keyboard arrows and focus |
| INT-016 | Input | Controls | Focus ring and border state | micro | Never animate typed text or caret |
| INT-017 | Text area | Controls | Focus ring; optional height change | fast | Preserve caret and scroll |
| INT-018 | Select / combobox | Controls | Anchored popover fade | fast | Arrow navigation, escape, typed search |
| INT-019 | Slider | Controls | Immediate thumb tracking | instant | Keyboard increments; numeric value visible |
| INT-020 | Stepper | Controls | Value update tint | micro | No delayed value commitment |
| INT-021 | Segmented control | Controls | Selection indicator slide | fast | Keep semantic selected state |
| INT-022 | Date picker | Controls | Popover reveal and month swap | fast | Accessible calendar and focus |
| INT-023 | Color picker | Controls | Popover reveal | fast | Support manual color value and keyboard |
| INT-024 | Filter chips | Controls | Tint; optional add/remove crossfade | micro | No shifting unrelated controls unnecessarily |
| INT-025 | Sort control | Controls | Icon rotation or crossfade | micro | Expose sorting direction accessibly |
| INT-026 | Scroll area | Controls | Native movement and scrollbar feedback | instant | No custom scroll hijacking |
| INT-027 | Tooltip | Overlays | Opacity fade after hover intent | micro | Accessible description; no obscuring required info |
| INT-028 | Context menu | Overlays | Anchored fade and small offset | fast | Keyboard/escape; restore focus; avoid collision |
| INT-029 | Dropdown menu | Overlays | Anchored fade and small offset | fast | Same primitives as context menu |
| INT-030 | Submenu | Overlays | Opacity reveal | micro | Pointer grace and keyboard navigation |
| INT-031 | Popover | Overlays | Anchored opacity/offset | fast | Close on escape/outside when appropriate |
| INT-032 | Command palette | Overlays | Short fade/scale or offset | dialog | Focus input; preserve typed query |
| INT-033 | Dialog | Overlays | Scrim plus surface fade/offset | dialog | Trap focus and restore; cancel safe default |
| INT-034 | Confirmation dialog | Overlays | Standard dialog transition | dialog | Do not preselect destructive action |
| INT-035 | Error dialog | Overlays | Standard dialog transition | dialog | Do not shake or auto-dismiss critical error |
| INT-036 | Toast | Feedback | Small slide/fade | fast | Screen reader announcement; persistent critical failures |
| INT-037 | Notification stack | Feedback | Reflow and dismiss | reflow | Avoid moving focused item |
| INT-038 | Progress bar | Feedback | Smooth bounded interpolation | micro | Actual backend progress; never fake completion |
| INT-039 | Spinner | Feedback | Loop only while actual indeterminate work | standard | Static alternative under reduced motion |
| INT-040 | Skeleton | Feedback | Shared low-cost optional shimmer | standard | Only when genuine loading; stable dimensions |
| INT-041 | Empty state | Feedback | Optional fade | fast | No decorative looping; useful action |
| INT-042 | Inline validation | Feedback | Border and text reveal | micro | Error text and accessible association |
| INT-043 | File list | Explorer | Selection tint; incremental updates | micro | Virtualized rows, no staggered entrance on folders |
| INT-044 | Folder navigation | Explorer | Brief content crossfade if appropriate | fast | Preserve loading responsiveness, avoid stale paths |
| INT-045 | Tree view | Explorer | Chevron rotation and optional reveal | fast | Tree keyboard semantics and virtualization |
| INT-046 | Grid view | Explorer | Crossfade list/grid; visible item reflow | reflow | Selection retained, use stable item IDs |
| INT-047 | File preview | Explorer | Placeholder-to-preview crossfade | fast | Cancel stale decode and preserve aspect |
| INT-048 | Drag and drop | Explorer | Immediate drag ghost and target tint | instant | Backend validates drop, errors show explicitly |
| INT-049 | Rename | Explorer | Inline edit state transition | micro | No selection jump, commit/cancel clear |
| INT-050 | Multiselect | Explorer | Selection background and count | micro | Keyboard range selection |
| INT-051 | Copy/move queue | Explorer | Status transition and real progress | micro | Cancellation, conflicts and rollback status |
| INT-052 | Delete/trash | Explorer | Remove row after confirmed successful action | fast | Never animate success before backend confirmation |
| INT-053 | Search results | Explorer | Incremental result insertion without stagger | micro | Cancel stale searches, preserve selection |
| INT-054 | Thumbnail gallery | Photography | Image fade and stable placeholders | fast | Virtualization and no layout shifts |
| INT-055 | Photo zoom | Photography | Direct transform to gesture | instant | Maintain anchor and accessible keyboard zoom |
| INT-056 | Photo compare | Photography | Direct divider tracking / optional crossfade | fast | No accidental edits |
| INT-057 | Rating | Photography | Small star/check feedback | micro | Persist after confirmed write |
| INT-058 | Color label | Photography | Tint or icon state change | micro | Text/shape fallback for color meaning |
| INT-059 | EXIF inspector | Photography | Crossfade metadata values | micro | No animation on every field update |
| INT-060 | Storage summary | Storage | Optional bounded value transitions | chart_max | Exact values always available |
| INT-061 | Treemap | Storage | Optional visible node geometry interpolation | reflow | Labels remain readable; direct drill-down fallback |
| INT-062 | Drive selector | Storage | Popover and content replacement | fast | Cancel stale scans |
| INT-063 | Disk scan | Storage | Real progress or indeterminate state | micro | Do not obscure actionable controls |
| INT-064 | Large files / folders | Storage | Stable sorted updates | micro | Do not animate thousands of rows |
| INT-065 | Cleanup preview | Storage | Expand candidate details | fast | Show reasoning, size, exclusions, protected targets |
| INT-066 | Cleanup confirmation | Storage | Standard dialog | dialog | Revalidate targets and keep cancel prominent |
| INT-067 | CPU/RAM/disk/network charts | Monitor | Update plot from actual samples | chart_max | No count-up from zero; no animated layout churn |
| INT-068 | Process list | Monitor | Stable live updates | instant | Avoid reordering while pointer/focus active where feasible |
| INT-069 | Process details | Monitor | Inspector reveal | panel | Revalidate process identity for actions |
| INT-070 | Quit / force quit | Monitor | Dialog and backend status | dialog | Graceful first; protected targets blocked |
| INT-071 | Settings navigation | Settings | Selection and short crossfade | fast | Persist preferences, restore focus |
| INT-072 | Permissions | Settings | Status update tint/icon | micro | Show actual OS result; no fake grant |
| INT-073 | Shortcut editor | Settings | Focus state and conflict warning | micro | Do not intercept global shortcuts unexpectedly |
| INT-074 | Appearance preview | Settings | Bounded theme crossfade | fast | Use atomic token swap and honor system accessibility |
| INT-075 | Archive extraction | Operations | Queue progress and state updates | micro | Validate paths; display errors and cancellation |
| INT-076 | Background jobs | Operations | Real status and progress | micro | Suspend decorative effects when app inactive |
