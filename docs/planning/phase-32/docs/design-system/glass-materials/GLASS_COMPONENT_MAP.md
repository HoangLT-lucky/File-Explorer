# Component-by-component glass mapping

These are material roles, not a directive to apply blur to every element. IDs reference previously exported matrices and overlap by design; reconcile repeated controls to one implementation.

| Source | ID | Component | Material role |
|---|---|---|---|
| foundation | FND-EL-001 | Primary button | accent_control |
| foundation | FND-EL-002 | Secondary button | quiet_control |
| foundation | FND-EL-003 | Tertiary / ghost button | quiet_control |
| foundation | FND-EL-004 | Destructive button | solid_critical |
| foundation | FND-EL-005 | Icon button | quiet_control |
| foundation | FND-EL-006 | Split button | quiet_control |
| foundation | FND-EL-007 | Toggle button | accent_control |
| foundation | FND-EL-008 | Button group | quiet_control |
| foundation | FND-EL-009 | Text link | quiet_control |
| foundation | FND-EL-010 | Text field | inset_control |
| foundation | FND-EL-011 | Search field | inset_control |
| foundation | FND-EL-012 | Multiline textbox | inset_control |
| foundation | FND-EL-013 | Numeric input | inset_control |
| foundation | FND-EL-014 | Unit input | inset_control |
| foundation | FND-EL-015 | Password/secret input | inset_control |
| foundation | FND-EL-016 | Path input | inset_control |
| foundation | FND-EL-017 | Inline rename | inset_control |
| foundation | FND-EL-018 | Tag input | inset_control |
| foundation | FND-EL-019 | Tokenized search | inset_control |
| foundation | FND-EL-020 | Shortcut capture field | inset_control |
| foundation | FND-EL-021 | Input with action | inset_control |
| foundation | FND-EL-022 | Form label | inherit |
| foundation | FND-EL-023 | Helper text | inherit |
| foundation | FND-EL-024 | Validation message | solid_data |
| foundation | FND-EL-025 | Field group | inset_control |
| foundation | FND-EL-026 | Form section | inherit |
| foundation | FND-EL-027 | Form footer | inherit |
| foundation | FND-EL-028 | Checkbox | accent_control |
| foundation | FND-EL-029 | Checkbox group | accent_control |
| foundation | FND-EL-030 | Radio button | accent_control |
| foundation | FND-EL-031 | Radio group | accent_control |
| foundation | FND-EL-032 | Switch | accent_control |
| foundation | FND-EL-033 | Segmented control | accent_control |
| foundation | FND-EL-034 | Single slider | inset_control |
| foundation | FND-EL-035 | Range slider | inset_control |
| foundation | FND-EL-036 | Stepper | inset_control |
| foundation | FND-EL-037 | Rating | accent_control |
| foundation | FND-EL-038 | Color label selector | accent_control |
| foundation | FND-EL-039 | Select dropdown | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-040 | Multi-select dropdown | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-041 | Searchable combobox | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-042 | Autocomplete | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-043 | Drive / volume picker | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-044 | Folder picker | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-045 | Menu button dropdown | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-046 | Filter dropdown | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-047 | Sort dropdown | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-048 | Overflow dropdown | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-049 | Date picker | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-050 | Date range picker | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-051 | Time picker | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-052 | Color picker | floating_glass (inset trigger + floating popup) |
| foundation | FND-EL-053 | File chooser | inherit |
| foundation | FND-EL-054 | Command palette | dialog_glass |
| foundation | FND-EL-055 | Breadcrumb | quiet_control |
| foundation | FND-EL-056 | Tab bar | quiet_control |
| foundation | FND-EL-057 | Sidebar item | quiet_control |
| foundation | FND-EL-058 | Sidebar group | quiet_control |
| foundation | FND-EL-059 | Toolbar / toolbar group | chrome_glass |
| foundation | FND-EL-060 | Pagination | inherit |
| foundation | FND-EL-061 | Back/forward control | inherit |
| foundation | FND-EL-062 | Disclosure / accordion | inherit |
| foundation | FND-EL-063 | Resizable split panel | inherit |
| foundation | FND-EL-064 | Panel / inspector | sidebar_glass |
| foundation | FND-EL-065 | Card / surface | inherit |
| foundation | FND-EL-066 | Divider / separator | inherit |
| foundation | FND-EL-067 | Scroll area | inherit |
| foundation | FND-EL-068 | Tooltip | floating_glass |
| foundation | FND-EL-069 | Popover | floating_glass |
| foundation | FND-EL-070 | Context menu | floating_glass |
| foundation | FND-EL-071 | Submenu | floating_glass |
| foundation | FND-EL-072 | Modal dialog | dialog_glass |
| foundation | FND-EL-073 | Confirmation dialog | solid_critical |
| foundation | FND-EL-074 | Error dialog | solid_critical |
| foundation | FND-EL-075 | File conflict dialog | solid_critical |
| foundation | FND-EL-076 | Permissions dialog | solid_critical |
| foundation | FND-EL-077 | Toast | floating_glass |
| foundation | FND-EL-078 | Notification stack | floating_glass |
| foundation | FND-EL-079 | Inline banner | solid_critical |
| foundation | FND-EL-080 | Status badge | inherit |
| foundation | FND-EL-081 | Progress bar | solid_data |
| foundation | FND-EL-082 | Spinner | inherit |
| foundation | FND-EL-083 | Skeleton | inherit |
| foundation | FND-EL-084 | Empty state | inherit |
| foundation | FND-EL-085 | Error state | solid_critical |
| foundation | FND-EL-086 | Loading overlay | inherit |
| foundation | FND-EL-087 | Data table | solid_data |
| foundation | FND-EL-088 | Table header | solid_data |
| foundation | FND-EL-089 | List row | solid_data |
| foundation | FND-EL-090 | Tree row | solid_data |
| foundation | FND-EL-091 | Grid item | solid_data |
| foundation | FND-EL-092 | Thumbnail | solid_data |
| foundation | FND-EL-093 | Avatar / app icon | solid_data |
| foundation | FND-EL-094 | Metric card | solid_data |
| foundation | FND-EL-095 | Chart legend | solid_data |
| foundation | FND-EL-096 | Chart tooltip | floating_glass |
| foundation | FND-EL-097 | Capacity meter | solid_data |
| foundation | FND-EL-098 | Keyboard shortcut hint | quiet_control |
| foundation | FND-EL-099 | File drop zone | inset_control |
| foundation | FND-EL-100 | Drag preview | inherit |
| foundation | FND-EL-101 | Inline file operation | inherit |
| foundation | FND-EL-102 | Selection action bar | inherit |
| system | INT-001 | App window | chrome_glass |
| system | INT-002 | Sidebar | sidebar_glass |
| system | INT-003 | Sidebar group | quiet_control |
| system | INT-004 | Toolbar | chrome_glass |
| system | INT-005 | Breadcrumb | quiet_control |
| system | INT-006 | Tabs | quiet_control |
| system | INT-007 | Split pane | inherit |
| system | INT-008 | Inspector | sidebar_glass |
| system | INT-009 | Status bar | chrome_glass |
| system | INT-010 | Button | quiet_control |
| system | INT-011 | Icon button | quiet_control |
| system | INT-012 | Toggle button | accent_control |
| system | INT-013 | Switch | accent_control |
| system | INT-014 | Checkbox | accent_control |
| system | INT-015 | Radio | accent_control |
| system | INT-016 | Input | inset_control |
| system | INT-017 | Text area | inset_control |
| system | INT-018 | Select / combobox | floating_glass (inset trigger + floating popup) |
| system | INT-019 | Slider | inset_control |
| system | INT-020 | Stepper | inset_control |
| system | INT-021 | Segmented control | accent_control |
| system | INT-022 | Date picker | floating_glass (inset trigger + floating popup) |
| system | INT-023 | Color picker | floating_glass (inset trigger + floating popup) |
| system | INT-024 | Filter chips | inset_control |
| system | INT-025 | Sort control | quiet_control |
| system | INT-026 | Scroll area | inherit |
| system | INT-027 | Tooltip | floating_glass |
| system | INT-028 | Context menu | floating_glass |
| system | INT-029 | Dropdown menu | floating_glass (inset trigger + floating popup) |
| system | INT-030 | Submenu | floating_glass |
| system | INT-031 | Popover | floating_glass |
| system | INT-032 | Command palette | dialog_glass |
| system | INT-033 | Dialog | dialog_glass |
| system | INT-034 | Confirmation dialog | solid_critical |
| system | INT-035 | Error dialog | solid_critical |
| system | INT-036 | Toast | floating_glass |
| system | INT-037 | Notification stack | floating_glass |
| system | INT-038 | Progress bar | solid_data |
| system | INT-039 | Spinner | inherit |
| system | INT-040 | Skeleton | inherit |
| system | INT-041 | Empty state | inherit |
| system | INT-042 | Inline validation | solid_data |
| system | INT-043 | File list | solid_data |
| system | INT-044 | Folder navigation | solid_data |
| system | INT-045 | Tree view | solid_data |
| system | INT-046 | Grid view | solid_data |
| system | INT-047 | File preview | solid_data |
| system | INT-048 | Drag and drop | solid_data |
| system | INT-049 | Rename | inset_control |
| system | INT-050 | Multiselect | solid_data |
| system | INT-051 | Copy/move queue | solid_data |
| system | INT-052 | Delete/trash | solid_data |
| system | INT-053 | Search results | solid_data |
| system | INT-054 | Thumbnail gallery | solid_data |
| system | INT-055 | Photo zoom | solid_data |
| system | INT-056 | Photo compare | accent_control |
| system | INT-057 | Rating | accent_control |
| system | INT-058 | Color label | solid_data |
| system | INT-059 | EXIF inspector | sidebar_glass |
| system | INT-060 | Storage summary | solid_data |
| system | INT-061 | Treemap | solid_data |
| system | INT-062 | Drive selector | floating_glass (inset trigger + floating popup) |
| system | INT-063 | Disk scan | solid_data |
| system | INT-064 | Large files / folders | solid_data |
| system | INT-065 | Cleanup preview | solid_data |
| system | INT-066 | Cleanup confirmation | solid_critical |
| system | INT-067 | CPU/RAM/disk/network charts | solid_data |
| system | INT-068 | Process list | solid_data |
| system | INT-069 | Process details | sidebar_glass |
| system | INT-070 | Quit / force quit | solid_critical |
| system | INT-071 | Settings navigation | inherit |
| system | INT-072 | Permissions | inherit |
| system | INT-073 | Shortcut editor | inherit |
| system | INT-074 | Appearance preview | inherit |
| system | INT-075 | Archive extraction | solid_data |
| system | INT-076 | Background jobs | solid_data |
| storage | STO-EL-01 | Volume selector | floating_glass (inset trigger + floating popup) |
| storage | STO-EL-02 | Volume card | solid_data |
| storage | STO-EL-03 | Capacity bar | solid_data |
| storage | STO-EL-04 | Category breakdown | solid_data |
| storage | STO-EL-05 | Donut chart | solid_data |
| storage | STO-EL-06 | Capacity warning | solid_critical |
| storage | STO-EL-07 | Storage history | solid_data |
| storage | STO-EL-08 | Filesystem details | sidebar_glass |
| storage | STO-EL-09 | Drive disconnection | solid_critical |
| storage | STO-EL-10 | Scan scope picker | floating_glass (inset trigger + floating popup) |
| storage | STO-EL-11 | Scan progress | solid_data |
| storage | STO-EL-12 | Scan pause/resume/cancel | solid_data |
| storage | STO-EL-13 | Scan results status | solid_data |
| storage | STO-EL-14 | Scan activity log | sidebar_glass |
| storage | STO-EL-15 | Treemap | solid_data |
| storage | STO-EL-16 | Treemap selection | solid_data |
| storage | STO-EL-17 | Treemap drill-down | solid_data |
| storage | STO-EL-18 | Treemap zoom/pan | solid_data |
| storage | STO-EL-19 | Treemap legend | solid_data |
| storage | STO-EL-20 | Treemap tooltip | floating_glass |
| storage | STO-EL-21 | Directory tree | solid_data |
| storage | STO-EL-22 | Sunburst optional | solid_data |
| storage | STO-EL-23 | Large file table | solid_data |
| storage | STO-EL-24 | Largest folder table | solid_data |
| storage | STO-EL-25 | Duplicate groups | solid_data |
| storage | STO-EL-26 | Unused file view | solid_data |
| storage | STO-EL-27 | File type filter | solid_data |
| storage | STO-EL-28 | File inspector | sidebar_glass |
| storage | STO-EL-29 | Protected item indicator | solid_critical |
| storage | STO-EL-30 | Cleanup recommendation | solid_data |
| storage | STO-EL-31 | Cleanup selection | solid_data |
| storage | STO-EL-32 | Reclaimable summary | solid_data |
| storage | STO-EL-33 | Cleanup confirmation | solid_critical |
| storage | STO-EL-34 | Cleanup execution | solid_data |
| storage | STO-EL-35 | Cleanup receipt | solid_data |
| storage | STO-EL-36 | Exclusions editor | solid_data |
| storage | STO-EL-37 | Restore/trash view | solid_data |
| storage | STO-EL-38 | Storage empty/error | solid_critical |
| storage | STO-EL-39 | Storage toolbar | chrome_glass |
| storage | STO-EL-40 | Storage settings | solid_data |
| monitor | MON-EL-01 | System status | solid_data |
| monitor | MON-EL-02 | CPU summary | solid_data |
| monitor | MON-EL-03 | CPU per-core grid | solid_data |
| monitor | MON-EL-04 | CPU history | solid_data |
| monitor | MON-EL-05 | CPU top consumers | solid_data |
| monitor | MON-EL-06 | Memory summary | solid_data |
| monitor | MON-EL-07 | Memory pressure | solid_data |
| monitor | MON-EL-08 | Memory breakdown | solid_data |
| monitor | MON-EL-09 | Swap usage | solid_data |
| monitor | MON-EL-10 | Memory history | solid_data |
| monitor | MON-EL-11 | GPU summary | solid_data |
| monitor | MON-EL-12 | GPU per-engine view | solid_data |
| monitor | MON-EL-13 | GPU history | solid_data |
| monitor | MON-EL-14 | Disk throughput | solid_data |
| monitor | MON-EL-15 | Disk activity | solid_data |
| monitor | MON-EL-16 | Disk selector | floating_glass (inset trigger + floating popup) |
| monitor | MON-EL-17 | Network summary | solid_data |
| monitor | MON-EL-18 | Network interface picker | floating_glass (inset trigger + floating popup) |
| monitor | MON-EL-19 | Network history | solid_data |
| monitor | MON-EL-20 | Energy / battery | inherit |
| monitor | MON-EL-21 | Thermal / fan | inherit |
| monitor | MON-EL-22 | Uptime and refresh | solid_data |
| monitor | MON-EL-23 | Time range selector | accent_control |
| monitor | MON-EL-24 | Chart hover / keyboard cursor | solid_data |
| monitor | MON-EL-25 | Chart legend | solid_data |
| monitor | MON-EL-26 | Chart pause / resume | solid_data |
| monitor | MON-EL-27 | Metric unavailable | solid_data |
| monitor | MON-EL-28 | Process list | solid_data |
| monitor | MON-EL-29 | Process filters | solid_data |
| monitor | MON-EL-30 | Process groups | solid_data |
| monitor | MON-EL-31 | Process tree | solid_data |
| monitor | MON-EL-32 | Process selection | solid_data |
| monitor | MON-EL-33 | Process inspector | sidebar_glass |
| monitor | MON-EL-34 | Process timeline | solid_data |
| monitor | MON-EL-35 | Process context menu | floating_glass |
| monitor | MON-EL-36 | Protected indicator | solid_critical |
| monitor | MON-EL-37 | Graceful quit | solid_critical |
| monitor | MON-EL-38 | Force quit | solid_critical |
| monitor | MON-EL-39 | Action result | solid_data |
| monitor | MON-EL-40 | Application list | solid_data |
| monitor | MON-EL-41 | Application details | sidebar_glass |
| monitor | MON-EL-42 | Application resource history | solid_data |
| monitor | MON-EL-43 | App status / background activity | solid_data |
| monitor | MON-EL-44 | Activity overview | solid_data |
| monitor | MON-EL-45 | Operation queue | solid_data |
| monitor | MON-EL-46 | Operation progress | solid_data |
| monitor | MON-EL-47 | Operation details | sidebar_glass |
| monitor | MON-EL-48 | Operation actions | solid_data |
| monitor | MON-EL-49 | Operation history | solid_data |
| monitor | MON-EL-50 | Activity event stream | solid_data |
| monitor | MON-EL-51 | Log filters / export | solid_data |
| monitor | MON-EL-52 | Notification center | floating_glass |
| monitor | MON-EL-53 | Monitor settings | inherit |
| monitor | MON-EL-54 | Monitor permissions | inherit |
