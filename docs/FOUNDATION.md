# Implemented foundation boundaries

Phase 01 adds an executable subset of the proposed architecture. [ARCHITECTURE.md](ARCHITECTURE.md) remains the future-system design; this document is the source of truth for currently implemented modules.

| Package                 | Responsibility                                                                                                  | Permitted direct dependencies                                                     |
| ----------------------- | --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| explorer-domain         | Validated resource limits and pure invariant errors                                                             | None                                                                              |
| explorer-application    | Request authorization/validation, foundation service, bounded cancellable admission with foreground reservation | Domain; Criterion only for benchmarks                                             |
| explorer-contracts      | Serde wire DTOs and Schemars exporter                                                                           | Serde, serde_json, Schemars                                                       |
| explorer-infrastructure | Embedded TOML config validation and JSON Tracing setup                                                          | Domain, Serde, TOML, Tracing/subscriber; serde_json only in tests                 |
| explorer-desktop        | Tauri composition root, permissioned commands and lifecycle                                                     | Application, contracts, infrastructure, Tauri, Tracing; tauri-build at build time |
| @explorer/contracts     | Generated types/schemas/standalone runtime validators and safe error presentation                               | No runtime library dependency                                                     |
| @explorer/ui            | Shared semantic button/status cards and light/dark design tokens                                                | React peer                                                                        |
| @explorer/tsconfig      | Shared strict TypeScript compiler policy                                                                        | None                                                                              |
| @explorer/desktop       | React foundation window, typed gateway and bounded synthetic rendering diagnostic                               | Shared packages, React/DOM, Tauri API, TanStack Virtual                           |

```mermaid
flowchart TD
  UI[React desktop] --> Shared[UI and generated contracts]
  UI --> Shell[Tauri commands]
  Shell --> App[Application]
  Shell --> Wire[Transport contracts]
  Shell --> Infra[Configuration and diagnostics]
  App --> Domain[Domain resource policy]
  Infra --> Domain
```

`pnpm boundaries` fails undeclared direct Cargo imports, including new packages without a reviewed policy. Rust forbids unsafe source code in inner workspace packages. Phase 02 adds an audited FFI exception only for `explorer-platform`; see [ADR 0009](adr/0009-native-platform-boundary.md). Tauri/OS dependency internals remain outside that lint guarantee. No application→infrastructure or domain→serialization coupling exists.

## Current security surface

Only `foundation_status` and `frontend_ready` are registered in the generated application ACL. A local main-window capability grants these two commands; no remote URL capability or generic filesystem/shell/network command is exposed. Backend checks window identity, protocol version and bounded alphanumeric request ID. DTOs reject unknown fields. Errors expose stable safe messages; unrecognized frontend rejection objects are replaced with a generic message. CSP permits local assets/IPC; development explicitly adds localhost Vite.

`frontend_ready` is a lifecycle acknowledgement. The process exits on this signal only when explicitly launched with `--smoke-test`. It does not enable a debug server or arbitrary code execution. Normal launches remain open. Native code, configuration, schema and logging tests cover relevant policy; full adversarial transport and platform security qualification continues with actual file operations.

## Admission policy

The generic queue is bounded by validated count, reserves one entry for foreground work, reclaims cancelled entries on admission and schedules a background item after at most eight foreground dispatches. Tokens use shared atomic cancellation state. It is a synchronous application primitive, not an execution pool or durable job system. Resource policies are visible in the health response; no idle workers are created just to satisfy a future architecture diagram. Actual I/O/CPU execution, per-volume fairness, byte accounting and durable job states belong to later workloads.
