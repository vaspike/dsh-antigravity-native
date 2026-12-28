# Antigravity native ACP

[![npm version](https://img.shields.io/npm/v/dsh-antigravity-native)](https://www.npmjs.com/package/dsh-antigravity-native)

English | [中文](README.zh.md)

A DSH bundle that integrates existing Antigravity CLI (`agy`) logins directly into DSH's native model selector, Workspace, Session list, and Chat. It acts as an append-only ACP client rather than replaying DSH history, with optional opt-in delegation to native DSH subagents.

Published as [`dsh-antigravity-native`](https://www.npmjs.com/package/dsh-antigravity-native) on npm.

![Antigravity ACP conversation running in native DSH Chat](docs/preview.webp)

## Key features

- **Native DSH UX**: Exposes `agy`-advertised models and thinking levels directly in the DSH model picker, bound per Session to its DSH Workspace.
- **Append-only ACP persistence**: Forwards only new user messages; restarts and idle evictions resume the bound `agy` Session seamlessly via stored bindings.
- **Rich streaming & preview**: Converts ACP text and thinking into native Chat streams, rewrites `file://` Markdown links/images to DSH preview paths with `#L...` line ranges, supports image attachments (`PNG`, `JPEG`, `WebP`, `GIF`), surfaces compact ACP tool/plan progress (`showToolUpdates`), and retains failed-attempt thinking rows.
- **True usage, context & `/compact`**: Separates `agy`'s raw billed usage from context pressure so all three DSH readouts stay accurate — per-turn usage on each reply, cumulative session totals with weighted cache hit rate in the composer dock, and real `usage_update.used` context occupancy with auto-detected `usage_update.size` windows — plus Antigravity-scoped `/compact` delegation.
- **Live 5h & 7d quota**: Shows remaining 5-hour and weekly account quota (`5h XX% · 7d YY%`) for the active model group in the Antigravity composer dock (click to expand all groups and reset timers) and in a live quota card at the top of **Settings → Antigravity**, powered by `agy usage --json` without spending LLM quota.
- **Native approval & cancellation**: Integrates with DSH's approval service (selecting `reject_once` on denial when offered) and cancels pending ACP prompts cleanly on stop.
- **Opt-in DSH subagents**: Configure a non-Antigravity DSH `provider/model` via a live grouped dropdown (with manual entry fallback) to let `agy` delegate tasks through the local `dsh_subagents` MCP bridge.
- **Managed process lifecycle**: Reuses live sessions for model discovery, caches active `agy` processes with idle TTL (15 min) and LRU eviction (up to 6 sessions), and applies selective settings reload without killing unaffected sessions.

## Install from npm

Requires DSH `>=0.3.0-rc.1` (0.3.x and 0.4.x; tested against `0.3.0-rc.5` and `0.4.0-alpha.1`; `0.4.0` stable is covered by the compatibility manifest ranges but was not yet published for runtime testing), Node.js `>=22.19`, and an installed, already authenticated Antigravity CLI (`agy`).

```sh
# DSH Web
dsh plugin --profile web add dsh-antigravity-native

# DSH Desktop
dsh plugin --profile desktop add dsh-antigravity-native
```

You can also install and enable `dsh-antigravity-native` via DSH's plugin manager, then create a new DSH Session and select an **Antigravity ACP** model.

## Quick start

1. Sign in with the official `agy` CLI outside DSH if it is not already signed in.
2. Install and enable this bundle.
3. Start a new DSH Session in any Workspace and select an **Antigravity ACP** model and thinking level.
4. Chat through the standard DSH composer and inspect responses in native Chat.

The first prompt creates an `agy` Session in that DSH Session's working directory, and later turns continue the same session. If the managed `agy` process stops, restarts, or is evicted after idling, the next prompt restores it automatically via `session/resume`.

## Model and Session boundaries

- **Live `agy` catalog**: Model and thinking choices come from `agy` `configOptions`; nothing is hardcoded. When a live session is already active, model discovery reuses its metadata instead of spawning an extra probe process.
- **Same-family switching**: Before the first message is sent, a new empty Session can switch freely between Antigravity and DSH-native models. Once a Session commits to Antigravity, it can switch among `agy`-advertised models, but cannot switch to a DSH-native model.
- **No cross-family adoption**: Once a Session has sent a message with a DSH-native model, it cannot switch to Antigravity, and existing DSH Sessions with prior messages cannot adopt Antigravity.
- **Guard enforcement**: An illegal cross-family selection is restored to the latest valid choice with a native notice, and `agent/pre-step` rejects any remaining cross-family request.
- **Fixed Workspace**: A bound Session's working directory cannot change; start a new DSH Session for another directory.

## History, tools, and approvals

- **Independent context ownership**: Antigravity owns its own context, system prompts, tools, token accounting, and KV cache. DSH stores messages only for Chat display; prior DSH history, system prompts, and DSH tool declarations are not sent to `agy`. Each turn records both `agy`'s unmodified billed `PromptResponse.usage` (folded into `antigravityNativeUsage` for the composer usage pill's true session totals and weighted cache hit rate, and `antigravityNativeTurnUsage` for each reply's true per-turn usage disclosure in `conversation.chat.assistant-actions`) and a trailing context-pressure sample aligned to `agy`'s final `usage_update.used` (with immediate `request/context` window adoption on the first turn so DSH's context meter reflects real Antigravity occupancy).
- **Native `/compact` delegation**: In Antigravity-bound Sessions, `/compact` is shadowed at the Agent scope to invoke `agy`'s own `/compact` command (reporting before/after context usage without altering DSH chat history); DSH-native Sessions keep DSH's built-in `/compact` untouched.
- **5-hour & 7-day account quota**: Queries `agy usage --json` through an authenticated Host route (`/api/antigravity-native/quota`, 60s TTL cache + single-flight deduplication, zero LLM quota consumed) and surfaces remaining 5-hour and weekly limits in both an Antigravity-only composer dock pill (`5h XX% · 7d YY%` for the active model group, with a click-open panel for all groups) and a live card at the top of **Settings → Antigravity**.
- **In-stream preview links**: Markdown `file://` links, images, autolinks, and reference definitions outside code fences and inline code are rewritten on the fly to local filesystem paths with `#L...` line ranges so DSH opens them in preview.
- **Tool & plan summaries (`showToolUpdates`)**: ACP tool notifications are never re-executed as DSH tools. When `showToolUpdates` is enabled (default), compact tool call and plan progress summaries are appended to the collapsible thinking (`reasoning`) stream.
- **Approvals & cancellation**: Tool permission requests route through DSH's approval service (use a DSH preset with approval set to `ask` to review permission cards). Denials select `reject_once` when offered by `agy` without aborting the whole prompt; stopping sends `session/cancel` cleanly.
- **Auto-approval (`autoApproveTools`)**: A preset whose approval policy is `never` rejects every request before it reaches an answerer, so `agy`'s per-tool asks become silent refusals — each tool call is denied and the turn usually ends with no reply (`ACP_PERMISSION_DENIED`). Enabling this switch passes `agy`'s own `--dangerously-skip-permissions`, so `agy` never asks and DSH never has to deny. It is off by default and confirmed by a risk dialog, because DSH then cannot review, deny or audit those tool calls.
- **Interrupted reasoning**: Chat retains reasoning emitted by `agy`, including a collapsed thinking row for failed attempts with a recorded Antigravity route.
- **Mutation guards & utility isolation**: Duplicate retries, history edits, forks, regeneration, and DSH compaction are rejected instead of replaying an uncertain task. Host context DSH appends after a turn (settled child notices, relayed agent messages, refreshed time/memory snapshots) ends that turn with a stop instead of failing as a retry; it is never forwarded to `agy` and never becomes a prompt of its own. Title generation uses an isolated Utility Session when `generateTitle` is enabled (disabled by default; declined before spawning `agy` when off). ACP initialization reports the real `dsh-antigravity-native` name and version.

### Native DSH subagents

In **Settings → Antigravity → Native DSH subagent model**, select a non-Antigravity DSH model from the live grouped dropdown (Antigravity/`agy` providers are filtered out to prevent recursion; **Manual entry** is available as a fallback for custom `provider/model` IDs, including IDs containing `/`). Select **Disabled (none)** to turn delegation off.

- Enabling this option lets `agy` delegate tasks to the selected DSH model via the session-scoped `dsh_subagents` MCP tools (`start_subagent`, `subagent_status`, `send_subagent_message`), which incurs usage with that model's provider.
- Requires a loopback-only DSH Host (`127.0.0.1` / `localhost`) with DSH's native `spawn` subagent backend and Session persistence enabled.
- Child runs appear in DSH's subagent tree and remain in DSH history; handles stay valid for the lifetime of the `agy` connection (reconnecting, reloading, or changing `subagentRoute` creates a fresh bridge).

## Preferences & live updates

Open **Settings → Antigravity** to check live account quota and edit all plugin settings. Edits are staged locally and saved together via **Save changes** (external updates refresh untouched fields; same-field conflicts preserve your draft with a notice).

- **Account quota card**: Displays all `agy` model groups' 5-hour and 7-day remaining percentages, progress bars, reset countdowns, and a **Refresh** action at the top of the settings page, sharing the same 60-second cached store as the composer dock pill.

- **Selective hot reload**: Saving updates live configuration without restarting the plugin and invalidates only what changed:
  - Display/metadata fields (`showToolUpdates`, `generateTitle`, `contextWindow`, etc.) take effect without killing active `agy` sessions or re-probing models.
  - `discoveryWorkspace` refreshes model discovery without closing active chat sessions.
  - `subagentRoute` closes cached sessions so MCP bridges rebuild cleanly, while keeping the model catalog cached.
  - `binaryPath`, `sandbox`, `autoApproveTools`, and `allowNonLocalhost` reset both discovery and cached sessions.
- **Title generation**: Off by default; enabling it opens a risk confirmation dialog first (staged on confirm, applied on save). `discoveryWorkspace` is editable only while `generateTitle` is on, though any saved path remains active when locked.
- **Auto-approval**: Off by default; enabling it opens its own risk confirmation dialog first (staged on confirm, applied on save).
- **Subagent model selector**: Automatically fetches configured non-Antigravity DSH models when DSH's catalog service is available, refreshes on adapter/settings updates, retains temporarily unavailable saved routes, and supports toggling to **Manual entry**.

## Configuration

| Field | Default | Meaning |
| --- | --- | --- |
| `generateTitle` | `false` | Allow model-backed DSH titles via an independent `agy` Utility Session after risk confirmation; when off, DSH keeps its fallback title |
| `showToolUpdates` | `true` | Append compact ACP tool call and plan progress summaries into the collapsible thinking section |
| `binaryPath` | `agy` | Existing Antigravity CLI executable name or absolute path |
| `discoveryWorkspace` | — | Optional workspace for model discovery and utility requests (defaults to DSH's process cwd); ordinary sessions always use their own DSH Workspace |
| `sandbox` | `true` | Pass `--sandbox` to `agy acp` |
| `autoApproveTools` | `false` | Pass `--dangerously-skip-permissions` to `agy acp` so `agy` never asks for tool permission; only needed for presets whose approval policy is `never` |
| `allowNonLocalhost` | `false` | Allow model discovery and prompts when the Host's Web listener binds beyond loopback |
| `subagentRoute` | — | Non-Antigravity DSH `provider/model` selected or entered for `agy` delegation via DSH's native `spawn` backend; unset disables delegation |
| `requestTimeoutMs` | `30000` | ACP initialization and model configuration timeout (ms) |
| `stopGraceMs` | `5000` | EOF grace period (ms) before terminating a managed subprocess |
| `contextWindow` | — | Optional manual override for context window metadata reported to DSH; leave unset to auto-detect and persist each model's `usage_update.size` (defaults to `200000` before a model's first prompt) |
| `maxPromptBytes` | `180000` | Maximum serialized utility prompt size in bytes |

## Known limitations

- Existing `agy` Sessions created outside DSH are not imported.
- Editing, forking, regeneration, and DSH compaction are rejected for Antigravity-bound Sessions.
- Because `compaction-basic` checks accumulated conversation usage against `contextWindow` when switching models in the same Session, switching to an unprobed model or near a model's real window threshold can still fail with `MODEL_SWITCH_COMPACTION_FAILED`; leaving `contextWindow` unset lets the plugin auto-detect and persist each model's `usage_update.size` (falling back to `200000` before its first prompt), and you can still set an explicit override in **Settings → Antigravity** or start a new Session if needed.
- Full interactive ACP tool cards, diffs, and artifacts are not rendered; when `showToolUpdates` is enabled, compact tool call and plan summaries appear inside the collapsible thinking block.
- Image attachments (`PNG`, `JPEG`, `WebP`, `GIF`) are forwarded natively when supported by both `agy` and DSH's attachment store; non-image file attachments are not forwarded natively.
- Model-family filtering in the picker is enforced via automatic selection restoration and execution-time rejection rather than a Core selection hook.
- This integration has no Google or DeepSeek endorsement. Personal-subscription use remains subject to Google's terms and product-specific clarifications.

## Verification

```sh
npm install --ignore-scripts
npm run check
node scripts/probe-real.mjs /abs/path/to/workspace
```

The real probe consumes Antigravity quota and requires an already authenticated `agy` CLI.

## Friendly links

- [V2EX](https://v2ex.com/)
- [Linux.do](https://linux.do/)
- [NodeSeek](https://www.nodeseek.com/)
