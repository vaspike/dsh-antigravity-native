# Antigravity native ACP

[![npm version](https://img.shields.io/npm/v/dsh-antigravity-native)](https://www.npmjs.com/package/dsh-antigravity-native)

[English](README.md) | 中文

一个把现有 Antigravity CLI（`agy`）登录直接接入 DSH 原生模型选择器、工作区、Session 列表和 Chat 的插件。它是只追加消息的 ACP 客户端，不会向 `agy` 重放 DSH 历史，并支持按需开启向 DSH 原生子代理派发任务。

npm 包：[`dsh-antigravity-native`](https://www.npmjs.com/package/dsh-antigravity-native)

![DSH 原生 Chat 中的 Antigravity ACP 对话](docs/preview.webp)

## 核心特性

- **原生 DSH 体验**：将 `agy` 公布的模型与思考等级直接接入 DSH 模型选择器，并与对应工作区的 Session 持久化绑定。
- **只追加的持久 ACP 会话**：仅转发新发送的用户消息；重启或空闲回收后可通过持久绑定自动 `session/resume` 恢复上下文。
- **流式展示与文件预览**：原生流式输出文本与思考内容；将 `file://` Markdown 链接/图片自动改写为带 `#L...` 行号的本地预览路径；支持图片附件（`PNG`、`JPEG`、`WebP`、`GIF`）、精简工具/Plan 进度（`showToolUpdates`）及失败中断前的思考留存。
- **真实用量、上下文与 `/compact`**：将 `agy` 原始计费用量与上下文水位拆开上报，让 DSH 三项读数各自真实——每条回复操作栏展示真实本轮用量、底栏胶囊展示真实 Session 总消耗与加权缓存命中率、左下角上下文环如实反映 `usage_update.used` 占用并自动探测 `usage_update.size` 窗口上限；同时支持 Antigravity 会话专属 `/compact` 接管。
- **实时 5 小时 / 7 天配额余量**：通过 `agy usage --json`（不消耗模型配额）在 Antigravity 会话输入框底栏展示当前模型分组的 `5h XX% · 7d YY%` 胶囊（点击展开全部分组与重置倒计时），并在 **设置 → Antigravity** 顶部提供实时配额卡片与手动刷新。
- **原生审批与取消**：接入 DSH 审批流（拒绝时优先返回 `reject_once`），停止生成时干净取消 ACP 请求。
- **可选 DSH 原生子代理**：通过实时分组下拉框（支持手动输入兜底）指定非 Antigravity 的 DSH 模型，让 `agy` 经由本地 `dsh_subagents` MCP 桥接派发原生子代理。
- **托管进程生命周期管理**：模型发现优先复用存活会话，主会话支持空闲超时回收（15 分钟）与 LRU 上限（最多 6 个），配置热更新按字段分级生效、不误杀正常对话。

## 从 npm 安装

环境要求：DSH `>=0.3.0-rc.1`（0.3.x 与 0.4.x；已针对 `0.3.0-rc.5` 与 `0.4.0-alpha.1` 验证；`0.4.0` 正式版已纳入兼容清单版本范围，但尚未发布，未做运行时实测）、Node.js `>=22.19`，以及已安装并完成登录的 Antigravity CLI（`agy`）。

```sh
# DSH Web
dsh plugin --profile web add dsh-antigravity-native

# DSH Desktop
dsh plugin --profile desktop add dsh-antigravity-native
```

也可以在 DSH 插件管理器中安装并启用 `dsh-antigravity-native`，随后新建 DSH Session 并选择 **Antigravity ACP** 模型即可。

## 快速开始

1. 如果尚未登录，先在 DSH 之外通过官方 `agy` 完成登录。
2. 安装并启用本插件。
3. 在任意 DSH 工作区中新建 Session，选择 **Antigravity ACP** 模型和思考等级。
4. 直接使用 DSH 原生输入框发送消息，并在原生 Chat 中查看回答。

首次发送消息会在当前工作区创建 `agy` Session，后续轮次复用同一会话；即使后台托管进程因重启、异常断开或空闲回收退出，下一条消息也会自动通过 `session/resume` 无感恢复。

## 模型与 Session 边界

- **实时 `agy` 模型目录**：模型与思考等级来自 `agy` 的 `configOptions`，插件不硬编码目录；若已有同配置在线会话，模型发现会直接复用其元数据而不再额外起进程。
- **同体系模型切换**：新建空 Session 在发送首条消息前可在 Antigravity 与 DSH 原生模型之间自由切换；一旦发送消息并归属 Antigravity，后续仍可在 `agy` 公布的模型间切换，但不能再切换为 DSH 原生模型。
- **禁止跨体系接管**：已使用 DSH 原生模型发起过对话的 Session 不能再切入 Antigravity，已有消息的旧 DSH Session 也不能改用 Antigravity。
- **守卫拦截**：非法的跨体系切换会自动恢复为最近一次合法选择并给出原生提示，`agent/pre-step` 会拒绝残留的跨体系请求。
- **工作目录绑定**：已绑定 Session 不能更换目录；如需切换目录，请新建 DSH Session。

## 历史、工具与审批

- **上下文独立托管**：Antigravity 自行管理上下文、系统提示词、工具调用、Token 统计与 KV Cache。DSH 仅保存用于展示的聊天内容，不会向 `agy` 发送过往 DSH 历史、系统提示词或 DSH 工具声明。每轮会同时记录两份数据：`agy` 原始未缩放的 `PromptResponse.usage`（分别由 `antigravityNativeUsage` 在底栏胶囊展示真实的 Session 总消耗与加权缓存命中率、由 `antigravityNativeTurnUsage` 在每条回复操作栏展示真实的本轮用量与明细），以及按 `agy` 最终 `usage_update.used` 对齐的上下文水位（并在首轮探测到 `usage_update.size` 时立即更新 `request/context` 窗口上限，使 DSH 左下角上下文环如实反映 Antigravity 实际占用）。
- **Antigravity 会话专属 `/compact` 接管**：在 Antigravity 会话中按 Agent 作用域接管 `/compact`，直接触发 `agy` 后端真实的 `/compact` 压缩并回报压缩前后的上下文占用（不改动 DSH 聊天记录与绑定计数）；非 Antigravity 的 DSH 原生会话仍保持 DSH 内置 `/compact` 不变。
- **5 小时与 7 天配额余量**：通过宿主鉴权路由（`/api/antigravity-native/quota`，60 秒缓存 + 并发去重，不消耗模型配额）调用 `agy usage --json`，在 Antigravity 会话的输入框底栏展示当前模型分组的 `5h / 7d` 剩余百分比胶囊（点击展开全部分组、进度条与重置倒计时），并在 **设置 → Antigravity** 顶部提供实时配额卡片与手动刷新。
- **流式本地文件预览**：代码块和行内代码之外的 Markdown `file://` 链接、图片、自动链接和引用定义，会在流式输出中改写为带 `#L...` 行号的本地路径，便于 DSH 直接在侧边栏打开预览。
- **工具与计划进度（`showToolUpdates`）**：ACP 工具通知不会重复执行或转成 DSH 工具卡片；开启 `showToolUpdates`（默认开启）时，精简的工具调用与 Plan 进度摘要会追加到可折叠的思考过程区域中。
- **审批与中断**：权限请求交由 DSH 审批服务处理（将审批策略设为 `ask` 可弹出权限确认卡片）；拒绝时若 `agy` 提供 `reject_once` 则优先选用，不直接中断整轮生成；点击停止会发送 `session/cancel`。
- **自动批准工具（`autoApproveTools`）**：当 DSH 预设的审批策略为 `never` 时，审批请求在到达任何应答者之前就被判为拒绝，于是 `agy` 的逐次工具审批全部变成静默拒绝——每个工具都不执行，整轮往往以空回复结束（`ACP_PERMISSION_DENIED`）。开启本开关会向 `agy` 传递它自己的 `--dangerously-skip-permissions`，让审批请求根本不产生。默认关闭，开启前需确认风险弹框；开启后 DSH 无法审查、拒绝或审计这些工具调用。
- **失败尝试的思考保留**：已记录 Antigravity 路由的失败尝试也会在对话中保留可展开的思考行。
- **操作限制与标题隔离**：重复重试、编辑历史、分叉、重生成与 DSH Compaction 均会被拒绝，以免重演副作用任务；DSH 在一轮结束后追加的宿主上下文（子代理完成通知、转发的 Agent 消息、刷新的时间/记忆快照）会让本轮以 stop 正常结束，而不是被误判为重试报错，并且这些内容不会转发给 `agy`、也不会单独变成一段 prompt。标题生成默认关闭（开启前未达 `agy` 即拒绝）；启用后使用独立的 Utility Session。ACP 初始化会如实上报 `dsh-antigravity-native` 的包名与版本。

### DSH 原生子代理

在 **设置 → Antigravity → DSH 原生子代理模型** 中，可通过实时分组下拉列表选择非 Antigravity 的 DSH 模型（会自动过滤 Antigravity/`agy` 提供方以防递归，也可切换 **手动输入** 填写含 `/` 的自定义 `provider/model`）；选择 **不启用（留空）** 即可关闭。

- 启用后，`agy` 可通过当前会话作用域的 `dsh_subagents` MCP 工具（`start_subagent`、`subagent_status`、`send_subagent_message`）向所选 DSH 模型派发子任务并续聊，调用会消耗对应模型提供方的配额。
- 需要 DSH Host 仅监听本机回环地址（`127.0.0.1` / `localhost`），且启用了原生 `spawn` 子代理后端与会话持久化。
- 子代理活动会实时显示在 DSH 子代理树并保留历史；工具句柄在当前 `agy` 连接周期内有效，插件重载、重连或修改 `subagentRoute` 后会重建桥接。

## 偏好设置与热更新

打开 **设置 → Antigravity** 可查看实时账户配额并编辑全部配置字段，修改会先暂存为草稿，点击 **保存更改** 后一次性写入（外部变更会自动同步未编辑字段，同字段冲突时保留草稿并给出提示）。

- **账户配额卡片**：设置页顶部展示所有 `agy` 模型分组的 5 小时与 7 天剩余百分比、进度条、重置倒计时与 **刷新** 按钮，与输入框底栏配额胶囊共享 60 秒缓存数据。

- **按字段分级热更新**：保存设置无需重启插件，且仅失效受影响部分：
  - 修改 `showToolUpdates`、`generateTitle`、`contextWindow` 等展示/元数据字段时，**不会中断现有 `agy` 对话，也不会重复探测模型**（其中 `showToolUpdates` 下轮立即生效）。
  - 修改 `discoveryWorkspace` 时仅刷新模型发现，不关闭已有对话。
  - 修改 `subagentRoute` 时关闭已有对话进程以便重建 MCP 桥接，但保留模型目录缓存。
  - 修改 `binaryPath`、`sandbox`、`autoApproveTools`、`allowNonLocalhost` 时同时重置目录缓存和现有会话。
- **自动批准开关**：默认关闭；开启前需确认独立的风险提示弹框（确认仅写入草稿，保存后生效）。
- **标题生成开关**：默认关闭；开启前需先确认风险提示弹框（确认仅写入草稿，保存后生效）。`discoveryWorkspace` 仅在开启标题生成时允许编辑，关闭后仅锁定输入框，已保存路径依然生效。
- **子代理模型选择器**：当 DSH 模型目录服务可用时自动按提供方分组加载可选模型，并在适配器或设置变化时刷新；遇到已保存路由暂时离线时自动保留展示，也支持随时切为 **手动输入**。

## 配置

| 字段 | 默认值 | 说明 |
| --- | --- | --- |
| `generateTitle` | `false` | 风险确认后，允许通过独立 `agy` Utility Session 生成模型驱动的 DSH 标题；关闭时保留回退标题 |
| `showToolUpdates` | `true` | 将精简的 ACP 工具调用与 Plan 进度摘要追加到可折叠思考过程中展示 |
| `binaryPath` | `agy` | 现有 Antigravity CLI 可执行文件名或绝对路径 |
| `discoveryWorkspace` | — | 可选的模型发现与 Utility 请求工作区（未设置时使用 DSH 进程目录）；普通会话始终使用对应 DSH Session 的工作区 |
| `sandbox` | `true` | 向 `agy acp` 传递 `--sandbox` |
| `autoApproveTools` | `false` | 向 `agy acp` 传递 `--dangerously-skip-permissions`，使 `agy` 不再请求工具审批；仅审批策略为 `never` 的预设需要开启 |
| `allowNonLocalhost` | `false` | 当 Host 的 Web 监听地址超出回环地址时，允许模型发现和对话请求 |
| `subagentRoute` | — | 选择或填写允许 `agy` 通过 DSH 原生 `spawn` 派发子代理的非 Antigravity `provider/model`；留空关闭 |
| `requestTimeoutMs` | `30000` | ACP 初始化与模型配置超时时间（毫秒） |
| `stopGraceMs` | `5000` | 终止托管子进程前等待 EOF 的宽限时间（毫秒） |
| `contextWindow` | — | 可选的上下文窗口手动覆盖值；留空时会自动探测并持久化各模型的 `usage_update.size`（首次对话前默认兜底 `200000`） |
| `maxPromptBytes` | `180000` | Utility 请求序列化后的最大字节上限 |

## 已知限制

- 不会导入在 DSH 之外已存在的 `agy` 历史会话。
- 已绑定 Antigravity 的 Session 不支持编辑历史、分叉、重生成和 DSH Compaction。
- DSH 核心的 `compaction-basic` 在同一 Session 内切换模型时，会拿当前上下文占用去比对目标模型的 `contextWindow`；当目标模型尚未探测到实际窗口（仍用默认兜底 `200000`）或真实上下文接近上限并触发压缩检查时，仍可能报 `MODEL_SWITCH_COMPACTION_FAILED`。将 `contextWindow` 留空时，插件会自动探测并持久化各模型的 `usage_update.size`；必要时也可在 **设置 → Antigravity** 填写手动覆盖值，或新开 Session。
- 不渲染完整的交互式 ACP 工具卡片、Diff 视图与 Artifacts；开启 `showToolUpdates` 时会在可折叠思考过程中展示精简工具与计划摘要。
- 当 `agy` 与 DSH 附件服务均可用时，支持图片附件（`PNG`、`JPEG`、`WebP`、`GIF`）通过 ACP 图片块原生发送；非图片文件附件尚未原生透传。
- 模型选择器中的体系过滤通过自动恢复非法选择与执行前拒绝实现，而非 Core 选择钩子。
- 本集成未获得 Google 或 DeepSeek 官方认可。个人订阅的使用仍需遵守 Google 当前条款和产品专项说明。

## 验证

```sh
npm install --ignore-scripts
npm run check
node scripts/probe-real.mjs /abs/path/to/workspace
```

真实探针会消耗 Antigravity 配额，且必须在已完成登录的 `agy` CLI 环境中运行。

## 友情链接

- [V2EX](https://v2ex.com/)
- [Linux.do](https://linux.do/)
- [NodeSeek](https://www.nodeseek.com/)
