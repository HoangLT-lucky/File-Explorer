# Proposed layout wireframes (not screenshots)
## Window shell
```
┌───────────────────────────────────────────────────────────────┐
│ OS controls    [volume ▾] [Overview | Disk Usage | Analysis | Cleanup] [↻] │
├──────────────┬────────────────────────────────────────────────┤
│ Explorer     │ Contextual view                                │
│ Gallery      │                                                │
│ Storage      │ Main content                                   │
│ Monitor      │                                                │
│ Activity     │                                                │
│ Settings     │                                                │
└──────────────┴────────────────────────────────────────────────┘
```
OS controls and drag region use verified platform conventions; tabs/context toolbar may wrap/overflow rather than overlap.
## Overview
```
[Macintosh HD ▾]   [Overview | Disk Usage | File Analysis | Cleanup] [Scan]
Used 342 GB              Available 170 GB              Total 512 GB
[──────────── Used ──────────────────── Available ──────]
Applications  ███████  120 GB
Photos        █████     86 GB
Documents    ████       65 GB
Other ...                              [View Disk Usage]
[Compact scan status only when relevant] [Open Activity]
```
All numbers are fictional layout examples; actual source/units and unknown states required.
## Disk Usage
```
[Scope breadcrumb] [Treemap | List] [Metric ▾] [Filter]
┌────────────────────────────────┬────────────────┐
│ Treemap (main workspace)       │ Optional       │
│ proportional rectangles        │ inspector      │
│                                │ only selected  │
└────────────────────────────────┴────────────────┘
[Compact legend] [Scan status when relevant]
```
## File Analysis
```
[Large Files | Largest Folders | Duplicates | Unused candidates] [Search] [Filter]
Name                      Size             Date            Status
... one virtualized table, one active mode ...
[Selection summary when selected] [Optional details]
```
## Cleanup
```
[Candidate category / risk / reasons] [Exclusions]
[ ] Candidate group             estimated size          reason
[ ] Candidate group             estimated size          reason
[Selected count + estimated reclaimable bytes] [Review]
```
