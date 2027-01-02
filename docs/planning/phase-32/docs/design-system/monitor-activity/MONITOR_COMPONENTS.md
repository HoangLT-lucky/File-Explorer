# Monitor and Activity component matrix

Shared motion tokens from system-wide-interactions/tokens.json apply.

| ID | Component | Visual data | Motion | Acceptance |
|---|---|---|---|---|
| MON-EL-01 | System status | CPU, RAM, disk, network, timestamp, availability | Small status fade; no decorative pulse (micro) | Show stale/unsupported data explicitly |
| MON-EL-02 | CPU summary | Total utilization, user/system/idle if available | Bounded chart interpolation; exact number immediate (chart_max) | Document normalization and denominator |
| MON-EL-03 | CPU per-core grid | Logical cores and utilization | Stable color and small bars (micro) | Distinguish logical cores; no inferred topology |
| MON-EL-04 | CPU history | Timestamped utilization samples | Stable scrolling plot, no repeated mount animation (chart_max) | Gaps shown; no invented samples |
| MON-EL-05 | CPU top consumers | Process/app CPU and sample interval | Stable sorting with selection (micro) | Use same normalization or disclose difference |
| MON-EL-06 | Memory summary | Used/available, physical total | Capacity bar and exact value (chart_max) | Use OS semantics and avoid overlap |
| MON-EL-07 | Memory pressure | Actual supported pressure state | Status tint with text label (micro) | Unavailable if no equivalent validated metric |
| MON-EL-08 | Memory breakdown | App/cache/compressed/wired where supported | Segment widths and legend (chart_max) | Nonoverlapping segments only; otherwise separate values |
| MON-EL-09 | Swap usage | Used swap and rates if available | Line or bar update (chart_max) | Clearly distinguish capacity from I/O rate |
| MON-EL-10 | Memory history | Timestamped usage and pressure | Bounded plot update (chart_max) | Missing samples are gaps |
| MON-EL-11 | GPU summary | Adapter, utilization, VRAM or shared memory when measurable | Stable chart and metric cards (chart_max) | Do not conflate shared memory and dedicated VRAM |
| MON-EL-12 | GPU per-engine view | Graphics/compute/video engines when supported | Stable bars and labels (micro) | Engine metrics may overlap; do not sum blindly |
| MON-EL-13 | GPU history | Actual measured samples | Bounded plot update (chart_max) | Unsupported metric never appears as zero |
| MON-EL-14 | Disk throughput | Read/write bytes per second | Directional line plot (chart_max) | Separate throughput from storage capacity |
| MON-EL-15 | Disk activity | Busy time, operations/s, latency if validated | Line/bar update (chart_max) | Show units and availability; no inferred latency |
| MON-EL-16 | Disk selector | Device or volume identity | Anchored menu and content crossfade (fast) | Distinguish device I/O from volume capacity |
| MON-EL-17 | Network summary | Upload/download rate and counters | Two-series plot and exact rates (chart_max) | Use actual interval and interface scope |
| MON-EL-18 | Network interface picker | Interface name and state | Shared dropdown (fast) | Handle interface disappearance |
| MON-EL-19 | Network history | Timestamped throughput samples | Stable dual plot (chart_max) | Counter resets and missing samples explicit |
| MON-EL-20 | Energy / battery | Battery state, charge, power when supported | Stable status/icon and value (micro) | Do not estimate unsupported power values |
| MON-EL-21 | Thermal / fan | Temperature, fan speed, thermal state if supported | Stable meter; threshold state text (micro) | No fabricated sensors or platform-equivalent labels |
| MON-EL-22 | Uptime and refresh | Uptime, sample age, refresh control | Text update and button feedback (micro) | Use monotonic duration; show last successful refresh |
| MON-EL-23 | Time range selector | Live, 1m, 5m, 15m where retained | Shared segmented control (fast) | No claim of history before collection |
| MON-EL-24 | Chart hover / keyboard cursor | Timestamp, values, units | Crosshair and tooltip (micro) | Nearest actual sample, no false interpolated value |
| MON-EL-25 | Chart legend | Series state and unit | Toggle tint and focus (micro) | Stable semantic colors; keyboard accessible |
| MON-EL-26 | Chart pause / resume | Frozen view, live status | Immediate visual acknowledgment (press) | Distinguish paused view from paused collection |
| MON-EL-27 | Metric unavailable | Reason and retry if applicable | Simple fade (fast) | Distinguish zero, unknown, denied and stale |
| MON-EL-28 | Process list | Name, PID, owner, CPU, memory, status | Virtualized stable rows; no animated resort (instant) | Identify by PID plus verified start identity |
| MON-EL-29 | Process filters | Search, user/system scope, resource filters | Shared inputs and filter chips (micro) | Protected processes still visible as read-only |
| MON-EL-30 | Process groups | Application grouping, service/system categorization | Expand/collapse hierarchy (fast) | Avoid double counting parent and children |
| MON-EL-31 | Process tree | Parent-child relationship if available | Chevron and virtualized expansion (fast) | Do not assume ownership from parent link |
| MON-EL-32 | Process selection | Selected process, row focus | Selection tint and outline (micro) | Keep same identity across sample refresh |
| MON-EL-33 | Process inspector | Name, PID, status, path, usage, start time, permissions | Shared inspector reveal (panel) | Mask unnecessary sensitive path/arguments in export |
| MON-EL-34 | Process timeline | Observed start/end/status events | Incremental insertion (standard) | Label sampled observations; no invented events |
| MON-EL-35 | Process context menu | Inspect, reveal if allowed, request quit | Anchored menu; accessible keyboard (fast) | Unavailable destructive actions show reason |
| MON-EL-36 | Protected indicator | Protected, unknown identity, insufficient authority | Lock icon and status text (micro) | Backend default-deny on ambiguity |
| MON-EL-37 | Graceful quit | Request application/process stop if supported | Confirmation and actual backend status (dialog) | Warn unsaved work; no forced escalation automatically |
| MON-EL-38 | Force quit | Separate explicit exceptional action | Standard destructive dialog (dialog) | Only eligible targets after identity revalidation; protected blocked |
| MON-EL-39 | Action result | Pending, succeeded, failed, disappeared, denied | Status reveal when verified (fast) | Distinguish signal request from confirmed exit |
| MON-EL-40 | Application list | Running app identity, icon, CPU/RAM aggregate | Stable sort and grouping (micro) | Dedup members and document aggregation |
| MON-EL-41 | Application details | Related processes, resource use and optional installed size link | Inspector reveal (panel) | App grouping is capability dependent; storage size from scan |
| MON-EL-42 | Application resource history | Captured app metrics | Bounded plot (chart_max) | History gaps and app relaunch identity handled |
| MON-EL-43 | App status / background activity | Foreground/background/unknown if supported | Status and icon (micro) | Never guess from CPU load |
| MON-EL-44 | Activity overview | Running, waiting, completed, failed file operations | Stable state badges and counts (micro) | Actual operation IDs and events |
| MON-EL-45 | Operation queue | Copy, move, rename, scan, extraction, cleanup jobs | Stable queue updates and selection (micro) | No fake percent or completion |
| MON-EL-46 | Operation progress | Bytes/items/phase/elapsed; ETA only if evidence | Bounded progress interpolation (micro) | Unknown totals indeterminate; correct actual counters |
| MON-EL-47 | Operation details | Scope, source/destination, conflicts, errors | Inspector reveal (panel) | Protect privacy and avoid leaking paths externally |
| MON-EL-48 | Operation actions | Pause/resume/cancel/retry if supported | Immediate feedback, then backend acknowledgement (press) | No automatic retry of destructive operations |
| MON-EL-49 | Operation history | Start/end time and verified outcome | Stable filter and pagination (fast) | Retention configurable; partial results explicit |
| MON-EL-50 | Activity event stream | Timestamped operation events, severity | Batched insertion; pause auto-scroll on interaction (micro) | No scroll hijack or duplicate events |
| MON-EL-51 | Log filters / export | Event types, dates, redaction options | Shared filter dialog (fast) | Export explicit only; opt-in sensitive fields |
| MON-EL-52 | Notification center | Alerts, errors, finished jobs | Shared notification stack (fast) | Critical errors remain accessible |
| MON-EL-53 | Monitor settings | Sampling rate, retention, units, alert thresholds, reduced motion | Shared settings transitions (fast) | Local defaults, capabilities, preference persistence |
| MON-EL-54 | Monitor permissions | Access, unavailable features and explanations | Shared permission state (fast) | Never request unnecessary privileges or imply success |
