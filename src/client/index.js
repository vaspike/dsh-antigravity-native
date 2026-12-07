window.__ModuleLoader__.load({
  id: 'dsh-antigravity-native',
  factory(require) {
    const React = require('react')
    const ReactDOM = require('react-dom')
    const h = React.createElement
    const namespace = 'antigravityNative'
    const configNamespace = 'antigravity-native'
    const dictionaries = {
      en: {
        nav: 'Antigravity',
        title: 'Antigravity preferences',
        intro: 'Configure the existing agy CLI connection. No authentication credentials are stored here.',
        loading: 'Loading Antigravity preferences',
        unavailable: 'Antigravity preferences are unavailable. Enable the plugin and reload this page.',
        readOnly: 'This profile is read-only. You can review the values but cannot save changes.',
        save: 'Save changes',
        saving: 'Saving…',
        discard: 'Discard changes',
        saveFailed: 'Could not save these preferences. Your entries are still here; try again.',
        externalChange: 'A field you edited changed elsewhere. Your draft is preserved; review it before saving.',
        titleGroup: 'Session titles',
        generateTitle: 'Generate titles with Antigravity',
        generateTitleHint: 'Use an independent agy Utility Session for model-backed DSH titles. When off, DSH keeps its fallback title.',
        displayGroup: 'Chat display',
        showToolUpdates: 'Show tool and plan progress in thinking',
        showToolUpdatesHint: 'Append compact ACP tool call and plan status summaries into the collapsible thinking section.',
        titleRiskTitle: 'Enable Antigravity title generation?',
        titleRiskBody: 'DSH sends the title prompt and selected conversation text to a separate agy session using your existing login. This may consume quota and sends that content to the upstream model provider.',
        titleRiskTerms: 'Personal-subscription use remains subject to the provider’s terms. This integration is not endorsed by Google.',
        titleRiskNote: 'Confirmation stages the switch only. Select Save changes to apply it.',
        titleRiskCancel: 'Cancel',
        titleRiskConfirm: 'I understand, enable',
        discoveryWorkspace: 'Discovery workspace',
        discoveryWorkspaceHint: 'Model discovery and Utility requests use this directory. Leave it empty to use the DSH process working directory.',
        discoveryWorkspaceLockedHint: 'The saved directory still applies to model discovery. Enable title generation to edit it.',
        discoveryWorkspacePlaceholder: 'DSH process working directory',
        connectionGroup: 'Connection',
        binaryPath: 'agy executable',
        binaryPathHint: 'Executable name or absolute path of the existing Antigravity CLI.',
        invalidBinaryPath: 'Enter an executable name or path',
        subagentRoute: 'Native DSH subagent model',
        subagentRouteHint: 'Choose a non-Antigravity DSH model for agy workspace delegation, or leave disabled.',
        subagentRouteNone: 'Disabled (none)',
        subagentRouteLoading: 'Loading DSH models…',
        subagentRouteLoadFailed: 'Could not load DSH models. You can retry or switch to manual entry.',
        subagentRoutePartial: 'Some providers failed to load. Switch to manual entry if a model is missing.',
        subagentRouteEmpty: 'No other DSH models found. Configure another provider or use manual entry.',
        subagentRouteUnavailableSuffix: ' (unavailable)',
        subagentRouteManual: 'Manual entry',
        subagentRouteSelect: 'Choose from list',
        subagentRouteRetry: 'Retry',
        invalidSubagentRoute: 'Enter a non-Antigravity DSH provider/model',
        failedReasoning: 'Thinking from interrupted Antigravity response',
        sandbox: 'Use the agy sandbox',
        sandboxHint: 'Pass --sandbox to every agy acp process.',
        autoApproveTools: 'Auto-approve Antigravity tools',
        autoApproveToolsHint: 'Pass --dangerously-skip-permissions so agy never asks for tool permission. Only needed for approval=never presets (which reject every ask); presets that ask prompt per tool call normally.',
        approveRiskTitle: 'Auto-approve every Antigravity tool?',
        approveRiskBody: 'agy will run its tools, including shell commands and file writes, without asking DSH for permission. DSH cannot review, deny or audit those calls, and this switch overrides the permission preset you selected.',
        approveRiskTerms: 'Use it only in workspaces where agy is meant to act unattended. Turning it off restores per-tool asks.',
        approveRiskNote: 'Confirmation stages the switch only. Select Save changes to apply it.',
        approveRiskCancel: 'Cancel',
        approveRiskConfirm: 'I understand, auto-approve',
        allowNonLocalhost: 'Allow non-localhost deployments',
        allowNonLocalhostHint: 'Allow model discovery and prompts when the DSH Web listener binds beyond localhost. agy still uses the Host machine’s existing login.',
        limitsGroup: 'Request limits',
        requestTimeoutMs: 'ACP request timeout',
        requestTimeoutMsHint: 'Milliseconds allowed for ACP initialization and model configuration.',
        stopGraceMs: 'Process stop grace',
        stopGraceMsHint: 'Milliseconds to wait for EOF before terminating a managed process.',
        contextWindow: 'Context window metadata',
        contextWindowHint: 'Leave blank to auto-detect each model’s usage_update.size (defaults to 200000 before first prompt). Enter a positive integer to override.',
        contextWindowPlaceholder: 'Auto-detect (default 200000)',
        maxPromptBytes: 'Maximum Utility prompt bytes',
        maxPromptBytesHint: 'Largest serialized Utility request accepted by the plugin.',
        invalidNumber: 'Enter a positive integer no greater than 2147483647',
        usageTitle: 'Token usage',
        usageCacheHitPill: 'Cache hit {percent}%',
        usageCacheHit: 'Cache hit',
        usageInput: 'Uncached input',
        usageCacheRead: 'Cached input',
        usageCacheWrite: 'Cache write',
        usageOutput: 'Output',
        usageCount: '{count} tok',
        turnUsageTitle: 'Turn usage',
        turnUsageConsumed: 'Usage {total}',
        turnUsageModel: 'Provider / model',
        turnUsageReasoning: ' ({tokens} reasoning)',
        quotaTitle: 'Antigravity quota',
        quotaCardTitle: 'Account quota remaining',
        quotaCardHint: 'Queried via agy usage --json using your existing agy login (does not consume model quota).',
        quotaLoading: 'Checking Antigravity quota…',
        quotaRefreshing: 'Refreshing…',
        quotaRefresh: 'Refresh',
        quotaRetry: 'Retry',
        quotaUnavailable: 'Could not load Antigravity quota.',
        quotaEmpty: 'No quota buckets returned by agy.',
        quotaActiveGroup: 'Active',
        quotaFiveHour: '5-hour remaining',
        quotaWeekly: '7-day remaining',
        quotaPillLabel: '5h/7d',
        quotaPillError: 'Quota !',
        quotaResetAt: 'Resets in {countdown} ({time})',
        quotaResetCountdown: 'Resets in {countdown}',
        quotaRefreshingSoon: 'Refreshing soon',
        quotaResetDaysHours: '{days}d {hours}h',
        quotaResetHoursMinutes: '{hours}h {minutes}m',
        quotaResetMinutes: '{minutes}m',
        quotaUpdatedAt: 'Updated {time}',
      },
      zh: {
        nav: 'Antigravity',
        title: 'Antigravity 偏好设置',
        intro: '配置现有 agy CLI 连接，这里不保存任何认证凭据。',
        loading: '正在加载 Antigravity 偏好设置',
        unavailable: 'Antigravity 偏好设置不可用，请启用插件后重新加载此页面',
        readOnly: '当前 Profile 为只读，可查看配置但不能保存修改。',
        save: '保存更改',
        saving: '正在保存…',
        discard: '放弃更改',
        saveFailed: '无法保存偏好设置，输入内容已保留，请重试',
        externalChange: '你编辑过的字段已在其他地方发生变化。草稿已保留，请检查后保存。',
        titleGroup: 'Session 标题',
        generateTitle: '使用 Antigravity 生成标题',
        generateTitleHint: '通过独立的 agy Utility Session 生成 DSH 标题。关闭后，DSH 保留回退标题。',
        displayGroup: '对话展示',
        showToolUpdates: '在思考过程展示工具与计划进度',
        showToolUpdatesHint: '将 ACP 的工具调用与 Plan 状态摘要精简追加到可折叠的思考过程区域中。',
        titleRiskTitle: '要启用 Antigravity 标题生成吗？',
        titleRiskBody: 'DSH 会通过现有登录，把标题提示词和相关对话文本发送到独立的 agy 会话。这会向上游模型提供方传输相关内容，并可能消耗配额。',
        titleRiskTerms: '个人订阅的使用仍受提供方条款约束。本集成未获得 Google 官方认可。',
        titleRiskNote: '确认只会将开关放入草稿，仍需点击“保存更改”才会生效。',
        titleRiskCancel: '取消',
        titleRiskConfirm: '我已了解，启用',
        discoveryWorkspace: 'Discovery 工作区',
        discoveryWorkspaceHint: '模型发现和 Utility 请求使用此目录。留空时使用 DSH 进程工作目录。',
        discoveryWorkspaceLockedHint: '已保存的目录仍用于模型发现；启用标题生成后可编辑。',
        discoveryWorkspacePlaceholder: 'DSH 进程工作目录',
        connectionGroup: '连接',
        binaryPath: 'agy 可执行文件',
        binaryPathHint: '现有 Antigravity CLI 的可执行文件名或绝对路径。',
        invalidBinaryPath: '请输入可执行文件名或路径',
        subagentRoute: 'DSH 原生子代理模型',
        subagentRouteHint: '选择允许 agy 在当前工作区派发原生子代理的非 Antigravity DSH 模型，或保持禁用。',
        subagentRouteNone: '不启用（留空）',
        subagentRouteLoading: '正在加载 DSH 模型列表…',
        subagentRouteLoadFailed: '无法加载 DSH 模型列表，可重试或切换为手动输入。',
        subagentRoutePartial: '部分模型提供方加载失败，如未显示目标模型可切换为手动输入。',
        subagentRouteEmpty: '未发现其他可用的 DSH 模型，请先配置其他提供方或使用手动输入。',
        subagentRouteUnavailableSuffix: '（当前不可用）',
        subagentRouteManual: '手动输入',
        subagentRouteSelect: '从列表选择',
        subagentRouteRetry: '重试',
        invalidSubagentRoute: '请输入非 Antigravity 的 DSH provider/model',
        failedReasoning: 'Antigravity 中断前的思考',
        sandbox: '使用 agy 沙箱',
        sandboxHint: '向每个 agy acp 进程传递 --sandbox。',
        autoApproveTools: '自动批准 Antigravity 工具调用',
        autoApproveToolsHint: '传递 --dangerously-skip-permissions，让 agy 不再逐个请求工具审批。仅当使用审批策略为 never 的预设（会静默拒绝所有审批）时需要开启；会弹出确认卡片的预设可直接逐次审批。',
        approveRiskTitle: '要自动批准所有 Antigravity 工具吗？',
        approveRiskBody: 'agy 将直接执行工具，包括 shell 命令与文件写入，不再向 DSH 请求许可。DSH 无法审查、拒绝或审计这些调用，该开关会覆盖你选择的权限预设。',
        approveRiskTerms: '仅在允许 agy 无人值守操作的目录里使用。关闭该开关即可恢复逐次审批。',
        approveRiskNote: '确认只会将开关放入草稿，仍需点击“保存更改”才会生效。',
        approveRiskCancel: '取消',
        approveRiskConfirm: '我已了解，自动批准',
        allowNonLocalhost: '允许非 localhost 部署',
        allowNonLocalhostHint: '当 DSH Web 监听地址超出 localhost 时，允许模型发现和对话请求。agy 仍使用 Host 所在机器的现有登录。',
        limitsGroup: '请求限制',
        requestTimeoutMs: 'ACP 请求超时',
        requestTimeoutMsHint: 'ACP 初始化和模型配置允许的毫秒数。',
        stopGraceMs: '进程停止宽限',
        stopGraceMsHint: '终止托管进程前等待 EOF 的毫秒数。',
        contextWindow: '上下文窗口元数据',
        contextWindowHint: '留空则自动探测各模型的 usage_update.size（首次对话前默认 200000）；填写正整数可手动覆盖。',
        contextWindowPlaceholder: '自动探测（默认 200000）',
        maxPromptBytes: 'Utility 提示词字节上限',
        maxPromptBytesHint: '插件接受的序列化 Utility 请求最大字节数。',
        invalidNumber: '请输入不大于 2147483647 的正整数',
        usageTitle: 'Token 用量',
        usageCacheHitPill: '缓存命中 {percent}%',
        usageCacheHit: '缓存命中',
        usageInput: '未缓存输入',
        usageCacheRead: '缓存读取',
        usageCacheWrite: '缓存写入',
        usageOutput: '输出',
        usageCount: '{count} tok',
        turnUsageTitle: '本轮用量',
        turnUsageConsumed: '用量 {total}',
        turnUsageModel: '提供方 / 模型',
        turnUsageReasoning: '（其中推理 {tokens}）',
        quotaTitle: 'Antigravity 配额',
        quotaCardTitle: '账户配额剩余',
        quotaCardHint: '通过现有 agy 登录调用 agy usage --json 查询，不消耗模型配额。',
        quotaLoading: '正在查询 Antigravity 配额…',
        quotaRefreshing: '刷新中…',
        quotaRefresh: '刷新',
        quotaRetry: '重试',
        quotaUnavailable: '无法获取 Antigravity 配额。',
        quotaEmpty: 'agy 未返回配额分组数据。',
        quotaActiveGroup: '当前',
        quotaFiveHour: '5 小时剩余',
        quotaWeekly: '7 天剩余',
        quotaPillLabel: '5h/7d',
        quotaPillError: '配额 !',
        quotaResetAt: '{countdown}后刷新（{time}）',
        quotaResetCountdown: '{countdown}后刷新',
        quotaRefreshingSoon: '即将刷新',
        quotaResetDaysHours: '{days} 天 {hours} 小时',
        quotaResetHoursMinutes: '{hours} 小时 {minutes} 分钟',
        quotaResetMinutes: '{minutes} 分钟',
        quotaUpdatedAt: '更新于 {time}',
      },
    }
    const numberFields = ['requestTimeoutMs', 'stopGraceMs', 'contextWindow', 'maxPromptBytes']

    function toDraft(value) {
      return {
        generateTitle: value.generateTitle === true,
        showToolUpdates: value.showToolUpdates !== false,
        binaryPath: value.binaryPath ?? '',
        discoveryWorkspace: value.discoveryWorkspace ?? '',
        sandbox: value.sandbox !== false,
        autoApproveTools: value.autoApproveTools === true,
        allowNonLocalhost: value.allowNonLocalhost === true,
        subagentRoute: value.subagentRoute ?? '',
        requestTimeoutMs: String(value.requestTimeoutMs ?? ''),
        stopGraceMs: String(value.stopGraceMs ?? ''),
        contextWindow: String(value.contextWindow ?? ''),
        maxPromptBytes: String(value.maxPromptBytes ?? ''),
      }
    }

    const subagentRoutePattern = /^([\w.-]+)\/([^\s]+)$/
    const antigravityProviderPattern = /antigravity|(^|[-_.])agy($|[-_.])/i

    function isLegalSubagentRoute(value) {
      const route = subagentRoutePattern.exec(value)
      return Boolean(route && !antigravityProviderPattern.test(route[1]))
    }

    function filterSubagentGroups(groups) {
      if (!Array.isArray(groups)) return []
      const filtered = []
      for (const group of groups) {
        const providerId = typeof group?.id === 'string' ? group.id.trim() : ''
        if (!providerId || antigravityProviderPattern.test(providerId)) continue
        const models = []
        for (const model of Array.isArray(group?.models) ? group.models : []) {
          const modelId = typeof model?.id === 'string' ? model.id.trim() : ''
          if (!modelId) continue
          const route = `${providerId}/${modelId}`
          if (!isLegalSubagentRoute(route)) continue
          const modelName = typeof model?.name === 'string' && model.name.trim() ? model.name.trim() : modelId
          models.push({
            value: route,
            label: modelName !== modelId ? `${modelName} (${modelId})` : modelId,
          })
        }
        if (models.length > 0) {
          const providerName = typeof group?.name === 'string' && group.name.trim() ? group.name.trim() : providerId
          filtered.push({ id: providerId, name: providerName, models })
        }
      }
      return filtered
    }

    const defaultCatalogSnapshot = { available: false, status: 'idle', groups: [], partial: false }

    function createSubagentCatalogStore() {
      let state = { ...defaultCatalogSnapshot }
      let loader = null
      let generation = 0
      const listeners = new Set()

      const publish = next => {
        state = { ...state, ...next }
        for (const listener of listeners) listener(state)
      }

      async function load() {
        if (!loader || state.status === 'loading') return
        const token = ++generation
        publish({ status: 'loading', partial: false })
        try {
          const response = await loader()
          if (token !== generation) return
          if (response?.ok) {
            publish({
              status: 'ready',
              groups: filterSubagentGroups(response.value?.groups),
              partial: Array.isArray(response.value?.failures) && response.value.failures.length > 0,
            })
          } else {
            publish({ status: 'error' })
          }
        } catch {
          if (token !== generation) return
          publish({ status: 'error' })
        }
      }

      function refresh() {
        generation += 1
        if (listeners.size > 0 && loader) {
          if (state.status === 'loading') state = { ...state, status: 'idle', partial: false }
          void load()
        } else {
          publish({ status: 'idle', partial: false })
        }
      }

      return {
        getSnapshot: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        ensureLoaded() {
          if (loader && state.status === 'idle') void load()
        },
        retry() {
          if (!loader) return
          generation += 1
          state = { ...state, status: 'idle', partial: false }
          void load()
        },
        attach(remote, scope, fallbackEffect) {
          const modelCatalog = remote?.session?.modelCatalog
          if (typeof modelCatalog !== 'function') return
          loader = () => modelCatalog.call(remote.session)
          generation += 1
          publish({ available: true, status: 'idle', groups: [], partial: false })
          if (listeners.size > 0) void load()
          const registerEffect = typeof scope?.effect === 'function' ? scope.effect.bind(scope) : fallbackEffect
          if (typeof remote.$on === 'function' && typeof registerEffect === 'function') {
            registerEffect(() => remote.$on('llm/adapters-updated', () => { refresh() }), 'antigravity-native: subagent catalog adapters')
            registerEffect(() => remote.$on('settings/document-updated', () => { refresh() }), 'antigravity-native: subagent catalog settings')
          }
          if (typeof registerEffect === 'function') {
            registerEffect(() => () => {
              loader = null
              generation += 1
              publish({ ...defaultCatalogSnapshot })
            }, 'antigravity-native: subagent catalog cleanup')
          }
        },
      }
    }

    function validation(draft) {
      const errors = {}
      if (!draft.binaryPath.trim()) errors.binaryPath = true
      if (draft.subagentRoute.trim() && !isLegalSubagentRoute(draft.subagentRoute.trim())) {
        errors.subagentRoute = true
      }
      for (const key of numberFields) {
        const raw = draft[key].trim()
        if (key === 'contextWindow' && !raw) continue
        const value = Number(raw)
        if (!Number.isSafeInteger(value) || value <= 0 || value > 2147483647) errors[key] = true
      }
      return errors
    }

    function operations(edits, host) {
      const ops = []
      for (const [key, edit] of Object.entries(edits)) {
        if (edit.value === host[key]) continue
        if (key === 'discoveryWorkspace' || key === 'subagentRoute') {
          ops.push(edit.value.trim()
            ? { op: 'set', path: [key], value: key === 'subagentRoute' ? edit.value.trim() : edit.value }
            : { op: 'unset', path: [key] })
        } else if (key === 'contextWindow') {
          ops.push(edit.value.trim()
            ? { op: 'set', path: [key], value: Number(edit.value.trim()) }
            : { op: 'unset', path: [key] })
        } else {
          ops.push({ op: 'set', path: [key], value: numberFields.includes(key) ? Number(edit.value) : edit.value })
        }
      }
      return ops
    }

    function TextField(props) {
      const messageId = `${props.id}-message`
      const invalid = props.invalid === true
      return h('div', { className: 'agy-native-field' },
        h('div', { className: 'agy-native-field-head' },
          h('label', { className: 'agy-native-label', htmlFor: props.id }, props.label),
        ),
        h('input', {
          id: props.id,
          className: 'agy-native-input',
          type: 'text',
          inputMode: props.numeric ? 'numeric' : undefined,
          autoComplete: 'off',
          spellCheck: false,
          value: props.value,
          placeholder: props.placeholder ?? '',
          disabled: props.disabled,
          readOnly: props.readOnly,
          'aria-invalid': invalid || undefined,
          'aria-describedby': messageId,
          onChange: event => props.onChange(event.target.value),
        }),
        h('p', {
          id: messageId,
          className: invalid ? 'agy-native-invalid' : 'agy-native-hint',
        }, invalid ? props.invalidLabel : props.hint),
      )
    }

    function SwitchField(props) {
      const hintId = `${props.id}-hint`
      return h('div', { className: 'agy-native-field' },
        h('div', { className: 'agy-native-field-head' },
          h('label', { className: 'agy-native-label', htmlFor: props.id }, props.label),
          h('button', {
            id: props.id,
            className: 'agy-native-switch',
            type: 'button',
            role: 'switch',
            'aria-checked': props.checked,
            'aria-label': props.label,
            'aria-describedby': hintId,
            disabled: props.disabled,
            onClick: () => props.onChange(!props.checked),
          }, h('span', { className: 'agy-native-thumb' })),
        ),
        h('p', { id: hintId, className: 'agy-native-hint' }, props.hint),
      )
    }

    function useCatalog(catalog) {
      const [snapshot, setSnapshot] = React.useState(() => catalog ? catalog.getSnapshot() : defaultCatalogSnapshot)
      React.useEffect(() => {
        if (!catalog) return undefined
        setSnapshot(catalog.getSnapshot())
        const unsubscribe = catalog.subscribe(next => setSnapshot(next))
        catalog.ensureLoaded()
        return unsubscribe
      }, [catalog])
      return snapshot
    }

    function SubagentRouteField(props) {
      const { t } = props
      const catalogState = useCatalog(props.catalog)
      const [manual, setManual] = React.useState(false)
      const useSelect = catalogState.available && !manual
      const messageId = `${props.id}-message`
      const invalid = props.invalid === true
      const normalized = props.value.trim()
      const groups = catalogState.groups
      const inCatalog = normalized !== '' && groups.some(group => group.models.some(model => model.value === normalized))

      let hintText = t('subagentRouteHint')
      if (useSelect) {
        if (catalogState.status === 'loading') hintText = t('subagentRouteLoading')
        else if (catalogState.status === 'error') hintText = t('subagentRouteLoadFailed')
        else if (catalogState.status === 'ready' && groups.length === 0) hintText = t('subagentRouteEmpty')
        else if (catalogState.status === 'ready' && catalogState.partial) {
          hintText = `${t('subagentRouteHint')} ${t('subagentRoutePartial')}`
        }
      }

      const control = useSelect
        ? h('select', {
          id: props.id,
          className: 'agy-native-input',
          value: normalized,
          disabled: props.saving || props.readOnly,
          'aria-invalid': invalid || undefined,
          'aria-describedby': messageId,
          onChange: event => props.onChange(event.target.value),
        },
          h('option', { value: '' }, t('subagentRouteNone')),
          normalized && !inCatalog ? h('option', { value: normalized },
            catalogState.status === 'ready' ? `${normalized}${t('subagentRouteUnavailableSuffix')}` : normalized) : null,
          groups.map(group => h('optgroup', { key: group.id, label: group.name },
            group.models.map(model => h('option', { key: model.value, value: model.value }, model.label)))),
        )
        : h('input', {
          id: props.id,
          className: 'agy-native-input',
          type: 'text',
          autoComplete: 'off',
          spellCheck: false,
          value: props.value,
          disabled: props.saving,
          readOnly: props.readOnly,
          'aria-invalid': invalid || undefined,
          'aria-describedby': messageId,
          onChange: event => props.onChange(event.target.value),
        })

      return h('div', { className: 'agy-native-field' },
        h('div', { className: 'agy-native-field-head' },
          h('label', { className: 'agy-native-label', htmlFor: props.id }, t('subagentRoute')),
          catalogState.available ? h('div', { className: 'agy-native-inline-actions' },
            useSelect && catalogState.status === 'error' ? h('button', {
              type: 'button',
              className: 'agy-native-inline-button',
              disabled: props.saving,
              onClick: () => props.catalog.retry(),
            }, t('subagentRouteRetry')) : null,
            h('button', {
              type: 'button',
              className: 'agy-native-inline-button',
              disabled: props.saving,
              onClick: () => setManual(current => !current),
            }, useSelect ? t('subagentRouteManual') : t('subagentRouteSelect')),
          ) : null,
        ),
        control,
        h('p', {
          id: messageId,
          className: invalid ? 'agy-native-invalid' : 'agy-native-hint',
        }, invalid ? t('invalidSubagentRoute') : hintText),
      )
    }

    function Group({ title, children }) {
      return h('section', { className: 'agy-native-group' },
        h('h3', { className: 'agy-native-group-title' }, title), children)
    }

    /**
     * Confirmation dialog shared by the two switches that widen agy's own autonomy.
     * `kind` scopes the element ids and the modal shortcut name so both dialogs can
     * exist in one document without colliding.
     */
    function RiskDialog(props) {
      const { t, kind } = props
      const cancelRef = React.useRef(null)
      const confirmRef = React.useRef(null)
      const dialogRef = React.useRef(null)
      const latest = React.useRef(props)
      latest.current = props
      React.useEffect(() => {
        const previous = document.activeElement
        cancelRef.current?.focus()
        const onKeyDown = event => {
          if (event.key === 'Escape') {
            event.preventDefault()
            event.stopImmediatePropagation()
            latest.current.onCancel()
            return
          }
          if (event.key !== 'Tab') return
          const first = cancelRef.current
          const last = confirmRef.current
          if (!first || !last) return
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault()
            last.focus()
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault()
            first.focus()
          } else if (!dialogRef.current?.contains(document.activeElement)) {
            event.preventDefault()
            first.focus()
          }
        }
        document.addEventListener('keydown', onKeyDown, true)
        return () => {
          document.removeEventListener('keydown', onKeyDown, true)
          if (previous?.isConnected) previous.focus()
        }
      }, [])
      const titleId = `antigravity-${kind}-risk-title`
      const bodyId = `antigravity-${kind}-risk-body`
      return ReactDOM.createPortal(h('div', { className: 'agy-native-risk-root', role: 'presentation' },
        h('div', { className: 'agy-native-risk-mask', 'aria-hidden': true, onClick: props.onCancel }),
        h('div', {
          ref: dialogRef,
          className: 'agy-native-risk-dialog',
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': titleId,
          'aria-describedby': bodyId,
          tabIndex: -1,
          'data-shortcut-modal': `antigravity-${kind}-risk`,
        },
          h('div', { className: 'agy-native-risk-content' },
            h('h2', { id: titleId, className: 'agy-native-risk-title' }, t(`${kind}RiskTitle`)),
            h('div', { id: bodyId, className: 'agy-native-risk-body' },
              h('p', null, t(`${kind}RiskBody`)),
              h('p', null, t(`${kind}RiskTerms`)),
              h('p', { className: 'agy-native-risk-note' }, t(`${kind}RiskNote`)),
            ),
          ),
          h('div', { className: 'agy-native-risk-footer' },
            h('button', { ref: cancelRef, type: 'button', className: 'agy-native-secondary-button', onClick: props.onCancel }, t(`${kind}RiskCancel`)),
            h('button', { ref: confirmRef, type: 'button', className: 'agy-native-primary-button', onClick: props.onConfirm }, t(`${kind}RiskConfirm`)),
          ),
        ),
      ), document.body)
    }

    function Editor(props) {
      const { t } = props
      const [edits, setEdits] = React.useState({})
      const [saving, setSaving] = React.useState(false)
      const [failed, setFailed] = React.useState(false)
      const [confirming, setConfirming] = React.useState(undefined)
      const host = toDraft(props.value)
      const draft = {
        ...host,
        ...Object.fromEntries(Object.entries(edits).map(([key, edit]) => [key, edit.value])),
      }
      const errors = validation(draft)
      const invalid = Object.keys(errors).length > 0
      const pendingOperations = operations(edits, host)
      const dirty = pendingOperations.length > 0
      const conflict = Object.entries(edits).some(([key, edit]) =>
        host[key] !== edit.base && host[key] !== edit.value)
      const disabled = saving || !props.writable
      const edit = (key, value) => {
        setFailed(false)
        setEdits(current => {
          if (value === host[key]) {
            const next = { ...current }
            delete next[key]
            return next
          }
          return { ...current, [key]: { value, base: current[key]?.base ?? host[key] } }
        })
      }
      const save = () => {
        if (disabled || invalid || !dirty) return
        setFailed(false)
        setSaving(true)
        void Promise.resolve()
          .then(() => props.save(pendingOperations, props.revision))
          .then(accepted => {
            setFailed(!accepted)
            if (accepted) setEdits({})
          }, () => { setFailed(true) })
          .finally(() => { setSaving(false) })
      }
      return h('form', {
        className: 'agy-native-form',
        onSubmit: event => { event.preventDefault(); save() },
      },
        !props.writable ? h('p', { className: 'agy-native-notice', role: 'status' }, t('readOnly')) : null,
        conflict ? h('p', { className: 'agy-native-conflict', role: 'status' }, t('externalChange')) : null,
        h(Group, { title: t('titleGroup') },
          h(SwitchField, {
            id: 'antigravity-generateTitle',
            label: t('generateTitle'),
            hint: t('generateTitleHint'),
            checked: draft.generateTitle,
            disabled,
            onChange: value => {
              if (value) setConfirming('title')
              else edit('generateTitle', false)
            },
          }),
          h(TextField, {
            id: 'antigravity-discoveryWorkspace',
            label: t('discoveryWorkspace'),
            hint: t(draft.generateTitle ? 'discoveryWorkspaceHint' : 'discoveryWorkspaceLockedHint'),
            placeholder: t('discoveryWorkspacePlaceholder'),
            value: draft.discoveryWorkspace,
            disabled: saving,
            readOnly: !props.writable || !draft.generateTitle,
            onChange: value => edit('discoveryWorkspace', value),
          }),
        ),
        h(Group, { title: t('displayGroup') },
          h(SwitchField, {
            id: 'antigravity-showToolUpdates',
            label: t('showToolUpdates'),
            hint: t('showToolUpdatesHint'),
            checked: draft.showToolUpdates,
            disabled,
            onChange: value => edit('showToolUpdates', value),
          }),
        ),
        h(Group, { title: t('connectionGroup') },
          h(TextField, {
            id: 'antigravity-binaryPath',
            label: t('binaryPath'),
            hint: t('binaryPathHint'),
            invalidLabel: t('invalidBinaryPath'),
            invalid: errors.binaryPath,
            value: draft.binaryPath,
            disabled: saving,
            readOnly: !props.writable,
            onChange: value => edit('binaryPath', value),
          }),
          h(SwitchField, {
            id: 'antigravity-sandbox',
            label: t('sandbox'),
            hint: t('sandboxHint'),
            checked: draft.sandbox,
            disabled,
            onChange: value => edit('sandbox', value),
          }),
          h(SwitchField, {
            id: 'antigravity-autoApproveTools',
            label: t('autoApproveTools'),
            hint: t('autoApproveToolsHint'),
            checked: draft.autoApproveTools,
            disabled,
            onChange: value => {
              if (value) setConfirming('approve')
              else edit('autoApproveTools', false)
            },
          }),
          h(SwitchField, {
            id: 'antigravity-allowNonLocalhost',
            label: t('allowNonLocalhost'),
            hint: t('allowNonLocalhostHint'),
            checked: draft.allowNonLocalhost,
            disabled,
            onChange: value => edit('allowNonLocalhost', value),
          }),
        ),
        h(Group, { title: t('subagentRoute') },
          h(SubagentRouteField, {
            id: 'antigravity-subagentRoute',
            invalid: errors.subagentRoute,
            value: draft.subagentRoute,
            saving,
            readOnly: !props.writable,
            catalog: props.catalog,
            t,
            onChange: value => edit('subagentRoute', value),
          }),
        ),
        h(Group, { title: t('limitsGroup') },
          numberFields.map(key => h(TextField, {
            key,
            id: `antigravity-${key}`,
            label: t(key),
            hint: t(`${key}Hint`),
            invalidLabel: t('invalidNumber'),
            invalid: errors[key],
            numeric: true,
            value: draft[key],
            placeholder: key === 'contextWindow' ? t('contextWindowPlaceholder') : undefined,
            disabled: saving,
            readOnly: !props.writable,
            onChange: value => edit(key, value),
          })),
        ),
        h('div', { className: 'agy-native-footer' },
          failed ? h('p', { className: 'agy-native-invalid', role: 'alert' }, t('saveFailed')) : null,
          h('button', {
            type: 'button',
            className: 'agy-native-secondary-button',
            disabled: disabled || !dirty,
            onClick: () => { setFailed(false); setEdits({}) },
          }, t('discard')),
          h('button', {
            type: 'submit',
            className: 'agy-native-primary-button',
            disabled: disabled || !dirty || invalid,
          }, saving ? t('saving') : t('save')),
        ),
        confirming ? h(RiskDialog, {
          t,
          key: confirming,
          kind: confirming,
          onCancel: () => { setConfirming(undefined) },
          onConfirm: () => {
            edit(confirming === 'title' ? 'generateTitle' : 'autoApproveTools', true)
            setConfirming(undefined)
          },
        }) : null,
      )
    }

    function SettingsSection(props) {
      const snapshot = props.useSettings(value => value)
      const { t } = props
      let content
      if (snapshot.status === 'loading') {
        content = h('div', { className: 'agy-native-loading', role: 'status', 'aria-label': t('loading') },
          h('span', { className: 'agy-native-spinner' }))
      } else if (snapshot.status !== 'ready' || snapshot.value === undefined) {
        content = h('p', { className: 'agy-native-notice', role: 'status' }, t('unavailable'))
      } else {
        content = h(Editor, {
          value: snapshot.value,
          revision: snapshot.revision,
          writable: snapshot.writable,
          save: props.save,
          catalog: props.catalog,
          t,
        })
      }
      return h('div', { className: 'agy-native-page' },
        h('style', null, styles),
        h('header', { className: 'agy-native-header' },
          h('h2', { className: 'agy-native-title' }, t('title')),
          h('p', { className: 'agy-native-intro' }, t('intro')),
        ),
        props.quota ? h(QuotaCard, { quota: props.quota, t }) : null,
        content,
      )
    }

    const styles = `
      .agy-native-page { display: flex; flex-direction: column; width: 100%; max-width: 720px; color: var(--dsw-alias-label-primary); }
      .agy-native-header { margin-bottom: 16px; }
      .agy-native-title { margin: 0; font-size: 16px; line-height: 24px; font-weight: 500; }
      .agy-native-intro { margin: 6px 0 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-tertiary); }
      .agy-native-form { display: flex; flex-direction: column; }
      .agy-native-group { padding: 16px 0 4px; border-top: 0.5px solid var(--dsw-alias-border-l2); }
      .agy-native-group-title { margin: 0; font-size: 13px; line-height: 20px; font-weight: 500; color: var(--dsw-alias-label-secondary); }
      .agy-native-field { display: flex; flex-direction: column; gap: 6px; padding: 12px 0; }
      .agy-native-field + .agy-native-field { border-top: 0.5px solid var(--dsw-alias-border-l2); }
      .agy-native-field-head { display: flex; align-items: center; gap: 12px; min-height: 24px; }
      .agy-native-label { flex: 1; min-width: 0; font-size: 13px; line-height: 20px; font-weight: 500; color: var(--dsw-alias-label-primary); }
      .agy-native-inline-actions { display: flex; align-items: center; gap: 10px; flex: 0 0 auto; }
      .agy-native-inline-button { border: 0; padding: 0; background: transparent; font: inherit; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-business-primary); cursor: pointer; }
      .agy-native-inline-button:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; }
      .agy-native-inline-button:focus-visible { outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; border-radius: 3px; }
      .agy-native-input { box-sizing: border-box; width: 100%; height: 34px; padding: 0 12px; border: 0.5px solid var(--dsw-alias-border-l4); border-radius: var(--dsw-radius-md); background: var(--dsw-alias-bg-layer-3); font: inherit; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-primary); }
      .agy-native-input:focus-visible { outline: none; border-color: var(--dsw-alias-state-business-primary); }
      .agy-native-input:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; }
      .agy-native-input[readonly] { color: var(--dsw-alias-label-secondary); }
      .agy-native-input[aria-invalid='true'] { border-color: var(--dsw-alias-state-error-primary); }
      .agy-native-hint, .agy-native-invalid, .agy-native-notice { margin: 0; font-size: 12px; line-height: 18px; }
      .agy-native-hint, .agy-native-notice { color: var(--dsw-alias-label-tertiary); }
      .agy-native-invalid { color: var(--dsw-alias-state-error-primary); }
      .agy-native-notice { margin-bottom: 12px; }
      .agy-native-conflict { margin: 0 0 12px; font-size: 12px; line-height: 18px; color: var(--dsw-alias-state-warn-label); }
      .agy-native-switch { box-sizing: border-box; position: relative; flex: 0 0 auto; width: 36px; height: 20px; padding: 2px; border: 0; border-radius: 999px; corner-shape: round; background: var(--dsw-alias-border-l3); cursor: pointer; }
      .agy-native-switch[aria-checked='true'] { background: var(--dsw-alias-brand-primary); }
      .agy-native-switch:disabled { cursor: default; opacity: 0.5; }
      .agy-native-switch:focus-visible { outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 2px; }
      .agy-native-thumb { display: block; width: 16px; height: 16px; border-radius: 50%; corner-shape: round; background: var(--dsw-alias-label-primary-foreground); transition: transform 120ms ease; }
      .agy-native-switch[aria-checked='false'] .agy-native-thumb { background: var(--dsw-alias-switch-thumb); }
      .agy-native-switch[aria-checked='true'] .agy-native-thumb { transform: translateX(16px); }
      .agy-native-footer { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; padding-top: 16px; }
      .agy-native-footer .agy-native-invalid { flex: 1 1 240px; }
      .agy-native-primary-button, .agy-native-secondary-button { box-sizing: border-box; border-radius: var(--dsw-radius-md); padding: 5px 14px; font: inherit; font-size: 13px; line-height: 20px; cursor: pointer; }
      .agy-native-primary-button { border: 1px solid transparent; background: var(--dsw-alias-label-primary); color: var(--dsw-alias-bg-layer-3); }
      .agy-native-secondary-button { border: 0.5px solid var(--dsw-alias-border-l4); background: var(--dsw-alias-bg-layer-3); color: var(--dsw-alias-label-primary); }
      .agy-native-primary-button:disabled, .agy-native-secondary-button:disabled { opacity: 0.4; cursor: default; }
      .agy-native-primary-button:focus-visible, .agy-native-secondary-button:focus-visible { outline: var(--dsw-focus-ring-width) solid var(--dsw-focus-ring-color, var(--dsw-alias-state-business-primary)); outline-offset: 1px; }
      .agy-native-risk-root { position: fixed; inset: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; padding: max(24px, var(--dsh-frame-overlay-top, 24px)) 24px; }
      .agy-native-risk-mask { position: absolute; inset: var(--dsh-frame-chrome-top, 0px) 0 0; background: var(--dsw-alias-bg-mask-1); backdrop-filter: var(--dsw-mask-blur); }
      .agy-native-risk-dialog { box-sizing: border-box; position: relative; display: flex; flex-direction: column; gap: 20px; width: min(420px, 100%); max-height: 100%; padding: 22px 0 24px; overflow: auto; border-radius: var(--dsw-radius-panel); background: var(--dsw-alias-bg-layer-2); box-shadow: var(--dsw-elevation-prominent); color: var(--dsw-alias-label-primary); }
      .agy-native-risk-dialog:focus { outline: none; }
      .agy-native-risk-content { padding: 0 24px; }
      .agy-native-risk-title { margin: 0 0 12px; font-size: 16px; line-height: 24px; font-weight: 500; }
      .agy-native-risk-body { font-size: 13px; line-height: 20px; }
      .agy-native-risk-body p { margin: 0; }
      .agy-native-risk-body p + p { margin-top: 12px; }
      .agy-native-risk-note { color: var(--dsw-alias-label-secondary); }
      .agy-native-risk-footer { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; padding: 0 24px; }
      .agy-native-loading { display: flex; justify-content: center; padding: 32px; }
      .agy-native-spinner { box-sizing: border-box; width: 20px; height: 20px; border: 2px solid var(--dsw-alias-border-l3); border-top-color: var(--dsw-alias-brand-primary); border-radius: 50%; animation: agy-native-spin 800ms linear infinite; }
      .agy-native-quota-card { margin-bottom: 16px; padding: 14px 16px; border: 0.5px solid var(--dsw-alias-border-l3); border-radius: var(--dsw-radius-lg, 12px); background: var(--dsw-alias-bg-layer-2, transparent); }
      .agy-native-quota-head { display: flex; align-items: center; justify-content: space-between; gap: 12px; }
      .agy-native-quota-title { margin: 0; font-size: 13px; line-height: 20px; font-weight: 500; color: var(--dsw-alias-label-primary); }
      .agy-native-quota-hint { margin: 4px 0 0; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-tertiary); }
      .agy-native-quota-groups { display: flex; flex-direction: column; gap: 12px; margin-top: 12px; }
      .agy-native-quota-group { padding-top: 10px; border-top: 0.5px solid var(--dsw-alias-border-l2); }
      .agy-native-quota-group:first-child { padding-top: 0; border-top: 0; }
      .agy-native-quota-group-name { font-size: 12px; line-height: 18px; font-weight: 500; color: var(--dsw-alias-label-primary); }
      .agy-native-quota-group-desc { margin: 2px 0 6px; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary); }
      .agy-native-quota-buckets { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px 16px; margin-top: 6px; }
      .agy-native-quota-bucket { display: flex; flex-direction: column; gap: 4px; }
      .agy-native-quota-bucket-row { display: flex; align-items: baseline; justify-content: space-between; gap: 8px; font-size: 12px; line-height: 18px; }
      .agy-native-quota-bucket-label { color: var(--dsw-alias-label-secondary); }
      .agy-native-quota-bucket-pct { font-weight: 500; font-variant-numeric: tabular-nums; color: var(--dsw-alias-label-primary); }
      .agy-native-quota-bar { height: 5px; border-radius: 999px; background: var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.2)); overflow: hidden; }
      .agy-native-quota-fill { height: 100%; border-radius: 999px; background: var(--dsw-alias-brand-primary, #2563eb); transition: width 160ms ease; }
      .agy-native-quota-reset { font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary); font-variant-numeric: tabular-nums; }
      .agy-native-quota-meta { margin: 10px 0 0; font-size: 11px; line-height: 16px; color: var(--dsw-alias-label-tertiary); }
      @keyframes agy-native-spin { to { transform: rotate(360deg); } }
      @media (pointer: coarse) { .agy-native-input { height: 40px; font-size: 16px; line-height: 24px; } }
      @media (prefers-reduced-motion: reduce) { .agy-native-thumb { transition: none; } .agy-native-spinner { animation-duration: 1600ms; } }
    `

    const PROVIDER = 'antigravity-native'
    const ROUTE = 'antigravity-native/request-route'
    const KIND = 'antigravity-native/failed-reasoning'
    const SLOT = 'conversation.chat.node'
    const startMatch = event => ({ id: String(event.seq), role: 'start' })
    const unchanged = context => context.state
    function failedReasoning(stream) {
      if (!Array.isArray(stream)) return []
      const blocks = new Map()
      let finish
      function reasoningBlock(index) {
        if (!Number.isSafeInteger(index) || index < 0) return undefined
        if (!blocks.has(index)) blocks.set(index, { parts: [] })
        return blocks.get(index)
      }
      function append(index, texts) {
        if (!Array.isArray(texts) || !texts.every(text => typeof text === 'string')) return
        const block = reasoningBlock(index)
        if (block && block.final === undefined) {
          for (const text of texts) block.parts.push(text)
        }
      }
      for (const record of stream) {
        if (record?.type === 'reasoning-chunks') {
          append(record.index, record.texts)
          continue
        }
        if (record?.type !== 'chunk') continue
        const chunk = record.chunk
        switch (chunk?.type) {
          case 'block-start':
            if (chunk.blockType === 'reasoning') reasoningBlock(chunk.index)
            break
          case 'reasoning-delta':
            append(chunk.index, [chunk.text])
            break
          case 'block-end': {
            if (chunk.block?.type !== 'reasoning' || typeof chunk.block.text !== 'string') break
            const block = reasoningBlock(chunk.index)
            if (block && block.final === undefined) block.final = chunk.block.text
            break
          }
          case 'finish':
            finish = chunk.reason?.kind
            break
        }
      }
      if (finish !== 'error' && finish !== 'aborted') return []
      return [...blocks.values()].map(block => block.final ?? block.parts.join('')).filter(text => text.trim() !== '')
    }
    /** Add a display-only row for Antigravity reasoning retained in failed attempts. */
    function registerFailedReasoning(ctx, label) {
      ctx.uiConversation.events.register({
        kind: ROUTE,
        match: { 'request/header': startMatch },
        start: (_context, { event }) => ({ provider: event.data?.header?.config?.provider }),
        update: unchanged,
      })
      ctx.uiConversation.events.register({
        kind: KIND,
        target: 'chat',
        match: { 'assistant/attempt': startMatch },
        start: (_context, { event }, reader) => ({
          blocks: reader.previous(ROUTE)?.state?.provider === PROVIDER ? failedReasoning(event.data?.stream) : [],
        }),
        update: unchanged,
        buildViewNode(context) {
          const blocks = context.state?.blocks
          if (!blocks?.length || !context.start) return null
          return {
            key: context.key,
            kind: KIND,
            id: context.id,
            target: 'chat',
            anchorSeq: context.start.event.seq,
            location: context.start.location,
            visibility: 'visible',
            groupTree: 'process',
            data: { blocks },
          }
        },
      })
      const h = React.createElement
      const FailedReasoning = ({ node, locale }) => h('details', null,
        h('summary', null, label(locale)),
        node.data.blocks.map((text, index) => h('p', {
          key: index,
          style: { whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' },
        }, text)),
      )
      ctx.slots.inject(SLOT, () => ctx.slots.register({ name: SLOT, key: KIND }, FailedReasoning))
    }

    const ANTIGRAVITY_USAGE_PROJECTION = 'antigravityNativeUsage'
    const ANTIGRAVITY_TURN_USAGE_PROJECTION = 'antigravityNativeTurnUsage'
    const QUOTA_ROUTE = '/api/antigravity-native/quota'
    const CLIENT_QUOTA_STALE_MS = 60 * 1000

    function resolveFetchCarrier() {
      if (typeof globalThis !== 'undefined' && typeof globalThis.__DSH_TRANSPORT__?.fetch === 'function') {
        return globalThis.__DSH_TRANSPORT__.fetch
      }
      if (typeof fetch === 'function') return fetch
      return undefined
    }

    function quotaRouteUrl(refresh) {
      const path = refresh ? `${QUOTA_ROUTE}?refresh=1` : QUOTA_ROUTE
      if (typeof document !== 'undefined' && typeof document.baseURI === 'string' && document.baseURI) {
        try {
          return new URL(path, document.baseURI).toString()
        } catch {
          return path
        }
      }
      return path
    }

    function createQuotaStore() {
      let state = { status: 'idle', refreshing: false, data: null, error: null }
      let inFlight = null
      const listeners = new Set()

      function publish(next) {
        state = next
        for (const listener of [...listeners]) listener()
      }

      async function load(forceRefresh) {
        const carrier = resolveFetchCarrier()
        if (!carrier) {
          publish({ ...state, status: state.data ? 'ready' : 'error', refreshing: false, error: 'Fetch transport unavailable' })
          return
        }
        if (inFlight && !forceRefresh) return inFlight
        publish({
          ...state,
          status: state.data ? 'ready' : 'loading',
          refreshing: true,
          error: state.data ? state.error : null,
        })
        const run = (async () => {
          try {
            const response = await carrier(quotaRouteUrl(forceRefresh), {
              method: 'GET',
              credentials: 'same-origin',
            })
            let body
            try {
              body = await response.json()
            } catch {
              body = null
            }
            if (!response.ok || !body?.ok || !body.quota) {
              const message = typeof body?.message === 'string' && body.message.trim()
                ? body.message.trim()
                : `HTTP ${response.status}`
              publish({
                status: state.data ? 'ready' : 'error',
                refreshing: false,
                data: state.data,
                error: message,
              })
              return
            }
            publish({
              status: 'ready',
              refreshing: false,
              data: body.quota,
              error: null,
            })
          } catch (error) {
            const message = error instanceof Error && error.message ? error.message : String(error)
            publish({
              status: state.data ? 'ready' : 'error',
              refreshing: false,
              data: state.data,
              error: message,
            })
          } finally {
            if (inFlight === run) inFlight = null
          }
        })()
        inFlight = run
        return run
      }

      return {
        getSnapshot: () => state,
        subscribe(listener) {
          listeners.add(listener)
          return () => { listeners.delete(listener) }
        },
        ensureLoaded() {
          if (state.status === 'idle') void load(false)
        },
        refresh() {
          void load(true)
        },
        maybeRefreshAfterTurn() {
          if (state.refreshing) return
          if (!state.data) {
            if (state.status === 'idle') void load(false)
            return
          }
          if ((Date.now() - state.data.fetchedAt) >= CLIENT_QUOTA_STALE_MS) {
            void load(false)
          }
        },
      }
    }

    function useQuotaSnapshot(quota) {
      const [snapshot, setSnapshot] = React.useState(() => quota.getSnapshot())
      React.useEffect(() => {
        setSnapshot(quota.getSnapshot())
        return quota.subscribe(() => setSnapshot(quota.getSnapshot()))
      }, [quota])
      return snapshot
    }

    function pad2(value) {
      return String(value).padStart(2, '0')
    }

    function formatClockTime(epochMs) {
      const date = new Date(epochMs)
      if (Number.isNaN(date.getTime())) return ''
      return `${pad2(date.getHours())}:${pad2(date.getMinutes())}:${pad2(date.getSeconds())}`
    }

    function formatShortLocalTime(iso, now = Date.now()) {
      const date = new Date(iso)
      if (Number.isNaN(date.getTime())) return ''
      const current = new Date(now)
      const time = `${pad2(date.getHours())}:${pad2(date.getMinutes())}`
      if (date.getFullYear() === current.getFullYear()
        && date.getMonth() === current.getMonth()
        && date.getDate() === current.getDate()) {
        return time
      }
      return `${pad2(date.getMonth() + 1)}/${pad2(date.getDate())} ${time}`
    }

    function formatQuotaReset(iso, t, now = Date.now()) {
      if (!iso) return null
      const target = Date.parse(iso)
      if (!Number.isFinite(target) || target <= 0) return null
      const diffMs = target - now
      if (diffMs <= 0) return t('quotaRefreshingSoon')
      const totalMinutes = Math.max(1, Math.ceil(diffMs / 60_000))
      const days = Math.floor(totalMinutes / (60 * 24))
      const hours = Math.floor((totalMinutes % (60 * 24)) / 60)
      const minutes = totalMinutes % 60
      let countdown
      if (days > 0) countdown = t('quotaResetDaysHours', { days, hours })
      else if (hours > 0) countdown = t('quotaResetHoursMinutes', { hours, minutes })
      else countdown = t('quotaResetMinutes', { minutes })
      const localTime = formatShortLocalTime(iso, now)
      return localTime
        ? t('quotaResetAt', { countdown, time: localTime })
        : t('quotaResetCountdown', { countdown })
    }

    function isFiveHourBucket(bucket) {
      return bucket?.window === '5h' || /5h|five/i.test(bucket?.id ?? '') || /5h|five/i.test(bucket?.name ?? '')
    }

    function isWeeklyBucket(bucket) {
      return bucket?.window === 'weekly' || /week|7d/i.test(bucket?.id ?? '') || /week|7d/i.test(bucket?.name ?? '')
    }

    function orderQuotaBuckets(buckets) {
      const list = Array.isArray(buckets) ? [...buckets] : []
      return list.sort((left, right) => {
        const rank = bucket => (isFiveHourBucket(bucket) ? 0 : isWeeklyBucket(bucket) ? 1 : 2)
        return rank(left) - rank(right)
      })
    }

    function selectPrimaryQuotaGroup(groups, activeModel) {
      if (!Array.isArray(groups) || groups.length === 0) return undefined
      if (typeof activeModel === 'string' && activeModel.trim()) {
        const normalized = activeModel.toLowerCase()
        if (/claude|gpt|openai|anthropic/.test(normalized)) {
          const match = groups.find(group => /claude|gpt/i.test(`${group.name} ${group.description ?? ''}`))
          if (match) return match
        }
        if (/gemini|orchestrator/.test(normalized)) {
          const match = groups.find(group => /gemini/i.test(`${group.name} ${group.description ?? ''}`))
          if (match) return match
        }
        const direct = groups.find(group =>
          `${group.name} ${group.description ?? ''}`.toLowerCase().includes(normalized))
        if (direct) return direct
      }
      return groups[0]
    }

    const QUOTA_BAR_COLOR = 'var(--dsw-alias-brand-primary, #2563eb)'

    function quotaBucketLabel(bucket, t) {
      if (isFiveHourBucket(bucket)) return t('quotaFiveHour')
      if (isWeeklyBucket(bucket)) return t('quotaWeekly')
      return bucket.name || bucket.window
    }

    function QuotaIcon() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 14,
        height: 14,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.35,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        style: { width: '14px', height: '14px', flex: 'none' },
      },
      h('circle', { cx: 8, cy: 8, r: 5.5 }),
      h('path', { d: 'M8 5v3.25l2.25 1.5' }))
    }

    function QuotaCard({ quota, t }) {
      const snapshot = useQuotaSnapshot(quota)
      React.useEffect(() => {
        quota.ensureLoaded()
      }, [quota])

      const groups = snapshot.data?.groups ?? []
      return h('section', { className: 'agy-native-quota-card', 'aria-label': t('quotaCardTitle') },
        h('div', { className: 'agy-native-quota-head' },
          h('div', null,
            h('h3', { className: 'agy-native-quota-title' }, t('quotaCardTitle')),
            h('p', { className: 'agy-native-quota-hint' }, t('quotaCardHint')),
          ),
          h('button', {
            type: 'button',
            className: 'agy-native-inline-button',
            disabled: snapshot.refreshing,
            onClick: () => quota.refresh(),
          }, snapshot.refreshing ? t('quotaRefreshing') : t('quotaRefresh')),
        ),
        snapshot.status === 'loading' && !snapshot.data
          ? h('p', { className: 'agy-native-quota-meta', role: 'status' }, t('quotaLoading'))
          : null,
        snapshot.error
          ? h('p', { className: 'agy-native-invalid', role: 'alert', style: { marginTop: '8px' } },
            snapshot.error || t('quotaUnavailable'))
          : null,
        groups.length > 0
          ? h('div', { className: 'agy-native-quota-groups' },
            groups.map(group => h('div', { key: group.name, className: 'agy-native-quota-group' },
              h('div', { className: 'agy-native-quota-group-name' }, group.name),
              group.description ? h('p', { className: 'agy-native-quota-group-desc' }, group.description) : null,
              h('div', { className: 'agy-native-quota-buckets' },
                orderQuotaBuckets(group.buckets).map(bucket => {
                  const resetText = formatQuotaReset(bucket.resetTime, t)
                  return h('div', { key: bucket.id, className: 'agy-native-quota-bucket' },
                    h('div', { className: 'agy-native-quota-bucket-row' },
                      h('span', { className: 'agy-native-quota-bucket-label' }, quotaBucketLabel(bucket, t)),
                      h('span', { className: 'agy-native-quota-bucket-pct' }, `${bucket.remainingPercent}%`),
                    ),
                    h('div', { className: 'agy-native-quota-bar', 'aria-hidden': true },
                      h('div', {
                        className: 'agy-native-quota-fill',
                        style: {
                          width: `${Math.max(0, Math.min(100, bucket.remainingPercent))}%`,
                        },
                      }),
                    ),
                    resetText ? h('span', { className: 'agy-native-quota-reset' }, resetText) : null,
                  )
                }),
              ),
            )),
          )
          : (snapshot.status === 'ready' && !snapshot.error
            ? h('p', { className: 'agy-native-quota-meta' }, t('quotaEmpty'))
            : null),
        snapshot.data?.fetchedAt
          ? h('p', { className: 'agy-native-quota-meta' },
            t('quotaUpdatedAt', { time: formatClockTime(snapshot.data.fetchedAt) }))
          : null,
      )
    }

    function formatCompactTokens(value) {
      const scaled = candidate => (candidate >= 100
        ? String(Math.round(candidate))
        : String(Math.round(candidate * 10) / 10))
      if (value < 1_000) return String(value)
      if (value < 1_000_000) return `${scaled(value / 1_000)}K`
      return `${scaled(value / 1_000_000)}M`
    }

    function formatExactTokens(value) {
      const digits = String(Math.max(0, Math.trunc(value)))
      const groups = []
      for (let end = digits.length; end > 0; end -= 3) {
        groups.unshift(digits.slice(Math.max(0, end - 3), end))
      }
      return groups.join(',')
    }

    function roundedPercentUnits(cacheReadTokens, denominator, decimalPlaces = 0) {
      const unitsPerPercent = decimalPlaces === 0 ? 1 : 10
      const scale = unitsPerPercent * 100
      const doubledScale = scale * 2
      const denominatorQuotient = Math.floor(denominator / doubledScale)
      const denominatorRemainder = denominator % doubledScale
      let lower = 0
      let upper = scale
      while (lower < upper) {
        const candidate = Math.floor((lower + upper + 1) / 2)
        const factor = candidate * 2 - 1
        const threshold = factor * denominatorQuotient
          + Math.ceil(factor * denominatorRemainder / doubledScale)
        if (cacheReadTokens >= threshold) lower = candidate
        else upper = candidate - 1
      }
      return lower
    }

    function displayPercentUnits(units, decimalPlaces) {
      if (decimalPlaces === 0) return String(units)
      const whole = Math.floor(units / 10)
      const tenths = units % 10
      return tenths === 0 ? String(whole) : `${whole}.${tenths}`
    }

    function formatCacheHitPercent(cacheReadTokens, promptTokens, decimalPlaces = 0) {
      if (!(promptTokens > 0)) return null
      const clampedRead = Math.min(promptTokens, Math.max(0, cacheReadTokens))
      const missedInputTokens = promptTokens - clampedRead
      if (missedInputTokens === 0) return '100'
      const roundedUnits = roundedPercentUnits(clampedRead, promptTokens, decimalPlaces)
      const fullHitUnits = decimalPlaces === 0 ? 100 : 1_000
      if (roundedUnits < fullHitUnits) return displayPercentUnits(roundedUnits, decimalPlaces)
      let distinguishingPlaces = 1
      let scaledDoubleGap = missedInputTokens * 200
      const denominatorTens = Math.floor(promptTokens / 10)
      while (scaledDoubleGap <= denominatorTens) {
        scaledDoubleGap *= 10
        distinguishingPlaces += 1
      }
      const denominatorOnes = promptTokens % 10
      let roundedLoss = 5
      for (let loss = 1; loss < 5; loss += 1) {
        const factor = loss * 2 + 1
        const threshold = factor * denominatorTens + Math.floor(factor * denominatorOnes / 10)
        if (scaledDoubleGap <= threshold) {
          roundedLoss = loss
          break
        }
      }
      return `99.${'9'.repeat(distinguishingPlaces - 1)}${10 - roundedLoss}`
    }

    function DatabaseIcon() {
      return h('svg', {
        viewBox: '0 0 16 16',
        width: 14,
        height: 14,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.35,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': true,
        style: { width: '14px', height: '14px', flex: 'none' },
      },
      h('ellipse', { cx: 8, cy: 3.75, rx: 4.75, ry: 1.75 }),
      h('path', { d: 'M3.25 3.75v8.5c0 .97 2.13 1.75 4.75 1.75s4.75-.78 4.75-1.75v-8.5' }),
      h('path', { d: 'M3.25 8c0 .97 2.13 1.75 4.75 1.75S12.75 8.97 12.75 8' }))
    }

    /**
     * Replaces the built-in composer `usage` pill so Antigravity-bound sessions display
     * durable cumulative billed totals (and honest weighted cache hit rate) from the
     * `antigravityNativeUsage` projection while non-Antigravity sessions read `tokenUsage`.
     */
    function ComposerUsagePill({ useProjection, useChatSettings, t }) {
      const agyUsage = useProjection?.(ANTIGRAVITY_USAGE_PROJECTION)
      const coreUsage = useProjection?.('tokenUsage')
      const mode = useChatSettings?.(snapshot => snapshot?.value?.performanceUsage) ?? 'detailed'
      const [open, setOpen] = React.useState(false)
      const [hovered, setHovered] = React.useState(false)
      const [panelPosition, setPanelPosition] = React.useState(null)
      const rootRef = React.useRef(null)
      const panelRef = React.useRef(null)

      const usage = agyUsage ?? coreUsage
      const uncachedInputTokens = usage?.uncachedInputTokens ?? 0
      const cacheReadTokens = usage?.cacheReadTokens ?? 0
      const cacheWriteTokens = usage?.cacheWriteTokens ?? 0
      const outputTokens = usage?.outputTokens ?? 0
      const billedInput = uncachedInputTokens + cacheReadTokens + cacheWriteTokens
      const total = billedInput + outputTokens
      const visible = Boolean(usage) && (billedInput > 0 || outputTokens > 0)

      React.useEffect(() => {
        if ((!visible || mode === 'compact') && open) setOpen(false)
      }, [visible, mode, open])

      React.useEffect(() => {
        if (!open) return undefined
        const updatePosition = () => {
          const rect = rootRef.current?.getBoundingClientRect?.()
          if (!rect || typeof window === 'undefined') return
          const viewportWidth = window.innerWidth || 0
          const viewportHeight = window.innerHeight || 0
          const left = Math.max(12, Math.min(rect.left, Math.max(12, viewportWidth - 312)))
          const bottom = Math.max(12, viewportHeight - rect.top + 8)
          setPanelPosition({ left, bottom })
        }
        updatePosition()
        const onKeyDown = event => {
          if (event?.key === 'Escape') setOpen(false)
        }
        const onPointerDown = event => {
          const target = event?.target
          if (rootRef.current?.contains?.(target) || panelRef.current?.contains?.(target)) return
          setOpen(false)
        }
        document.addEventListener?.('keydown', onKeyDown)
        document.addEventListener?.('pointerdown', onPointerDown)
        window.addEventListener?.('resize', updatePosition)
        return () => {
          document.removeEventListener?.('keydown', onKeyDown)
          document.removeEventListener?.('pointerdown', onPointerDown)
          window.removeEventListener?.('resize', updatePosition)
        }
      }, [open])

      if (!visible) return null

      const cacheHit = formatCacheHitPercent(cacheReadTokens, billedInput)
      const cacheHitText = cacheHit !== null ? t('usageCacheHitPill', { percent: cacheHit }) : null
      const pillAnchorStyle = {
        display: 'inline-flex',
        minWidth: 0,
        fontSize: 'calc(var(--dsh-content-font-size-secondary, 13px) - 1px)',
        lineHeight: 'calc(20px + var(--dsh-content-font-delta-secondary, 0px))',
      }
      const basePillStyle = {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        boxSizing: 'border-box',
        maxWidth: '100%',
        padding: '1px 8px',
        border: 'none',
        borderRadius: 'var(--dsw-radius-sm, 6px)',
        background: 'transparent',
        color: 'var(--dsw-alias-label-tertiary, #6b7280)',
        font: 'inherit',
        fontVariantNumeric: 'tabular-nums',
        lineHeight: 'inherit',
        whiteSpace: 'nowrap',
      }
      const labelStyle = {
        minWidth: 0,
        overflow: 'hidden',
        textOverflow: 'ellipsis',
      }

      if (mode === 'compact') {
        if (cacheHitText === null) return null
        return h('span', { style: pillAnchorStyle, 'data-composer-stat': 'usage' },
          h('span', { style: basePillStyle, title: cacheHitText },
            h(DatabaseIcon),
            h('span', { style: labelStyle }, cacheHitText),
          ),
        )
      }

      const totalText = t('usageCount', { count: formatCompactTokens(total) })
      const fullText = cacheHitText ? `${totalText} · ${cacheHitText}` : totalText
      const exactCount = value => t('usageCount', { count: formatExactTokens(value) })
      const activePillStyle = {
        ...basePillStyle,
        cursor: 'pointer',
        ...(open || hovered
          ? {
            background: 'var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.12))',
            color: 'var(--dsw-alias-label-secondary, #374151)',
          }
          : {}),
      }
      const panelStyle = {
        position: 'fixed',
        zIndex: 1100,
        boxSizing: 'border-box',
        width: 'max-content',
        minWidth: 'min(300px, calc(100vw - 24px))',
        maxWidth: 'min(440px, calc(100vw - 24px))',
        padding: '16px',
        border: '1px solid var(--dsw-alias-border-l1, rgba(127, 127, 127, 0.2))',
        borderRadius: 'var(--dsw-radius-lg, 12px)',
        background: 'var(--dsw-specific-menu, #ffffff)',
        backdropFilter: 'var(--dsw-menu-backdrop-filter, none)',
        boxShadow: 'var(--dsw-elevation-prominent, 0 12px 32px rgba(0, 0, 0, 0.16))',
        fontSize: '12px',
        lineHeight: '18px',
        color: 'var(--dsw-alias-label-secondary, #374151)',
        cursor: 'default',
        maxHeight: 'calc(100dvh - 24px)',
        overflowX: 'hidden',
        overflowY: 'auto',
        left: `${panelPosition?.left ?? 12}px`,
        bottom: `${panelPosition?.bottom ?? 56}px`,
        margin: 0,
      }
      const detailsRows = [
        cacheHit !== null && [t('usageCacheHit'), `${cacheHit}%`],
        [t('usageInput'), exactCount(uncachedInputTokens)],
        [t('usageCacheRead'), exactCount(cacheReadTokens)],
        cacheWriteTokens !== 0 && [t('usageCacheWrite'), exactCount(cacheWriteTokens)],
        [t('usageOutput'), exactCount(outputTokens)],
      ].filter(Boolean)

      const dialog = open && typeof document !== 'undefined' && document.body
        ? ReactDOM.createPortal(
          h('div', {
            ref: panelRef,
            role: 'dialog',
            'aria-label': t('usageTitle'),
            style: panelStyle,
          },
          h('div', {
            style: {
              display: 'flex',
              justifyContent: 'space-between',
              gap: '16px',
              marginBottom: '8px',
              color: 'var(--dsw-alias-label-primary, #111827)',
              fontWeight: 500,
            },
          },
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0 } },
            h(DatabaseIcon),
            t('usageTitle'),
          ),
          h('span', { style: { fontVariantNumeric: 'tabular-nums' } }, exactCount(total))),
          h('div', {
            'aria-hidden': true,
            style: {
              marginBottom: '10px',
              borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.2))',
            },
          }),
          h('dl', {
            'data-session-stats-usage': '',
            style: {
              display: 'grid',
              gridTemplateColumns: 'minmax(76px, auto) minmax(0, 1fr)',
              gap: '6px 16px',
              margin: 0,
              color: 'var(--dsw-alias-label-tertiary, #6b7280)',
            },
          }, detailsRows.flatMap(([rowLabel, rowValue], index) => [
            h('dt', { key: `dt-${index}`, style: { minWidth: 0, margin: 0 } }, rowLabel),
            h('dd', {
              key: `dd-${index}`,
              style: {
                minWidth: 0,
                margin: 0,
                color: 'var(--dsw-alias-label-secondary, #374151)',
                fontVariantNumeric: 'tabular-nums',
                textAlign: 'right',
              },
            }, rowValue),
          ]))),
          document.body,
        )
        : null

      return h('span', { ref: rootRef, style: pillAnchorStyle, 'data-composer-stat': 'usage' },
        h('button', {
          type: 'button',
          style: activePillStyle,
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          'aria-label': fullText,
          title: open ? undefined : fullText,
          onMouseEnter: () => setHovered(true),
          onMouseLeave: () => setHovered(false),
          onClick: () => setOpen(current => !current),
        },
        h(DatabaseIcon),
        h('span', { style: labelStyle },
          totalText,
          cacheHitText
            ? h('span', {
              'aria-hidden': true,
              style: { color: 'var(--dsw-alias-separator-primary, #9ca3af)', margin: '0 6px' },
            }, '·')
            : null,
          cacheHitText)),
        dialog,
      )
    }

    /**
     * Additive `conversation.chat.assistant-actions` entry disclosing true multi-step
     * Antigravity per-turn billed usage while DSH's built-in TurnUsagePanel stays hidden.
     */
    function AssistantTurnUsageAction({ messageId, useProjection, useChatSettings, t }) {
      const usage = useProjection?.(ANTIGRAVITY_TURN_USAGE_PROJECTION, map => (map && messageId ? map[messageId] : undefined))
      const mode = useChatSettings?.(snapshot => snapshot?.value?.performanceUsage) ?? 'detailed'
      const [open, setOpen] = React.useState(false)
      const [hovered, setHovered] = React.useState(false)
      const [panelPosition, setPanelPosition] = React.useState(null)
      const rootRef = React.useRef(null)
      const panelRef = React.useRef(null)

      const visible = mode === 'detailed' && Boolean(usage)

      React.useEffect(() => {
        if (!visible && open) setOpen(false)
      }, [visible, open])

      React.useEffect(() => {
        if (!open) return undefined
        const updatePosition = () => {
          const rect = rootRef.current?.getBoundingClientRect?.()
          if (!rect || typeof window === 'undefined') return
          const viewportWidth = window.innerWidth || 0
          const viewportHeight = window.innerHeight || 0
          const left = Math.max(12, Math.min(rect.left, Math.max(12, viewportWidth - 312)))
          const bottom = Math.max(12, viewportHeight - rect.top + 8)
          setPanelPosition({ left, bottom })
        }
        updatePosition()
        const onKeyDown = event => {
          if (event?.key === 'Escape') setOpen(false)
        }
        const onPointerDown = event => {
          const target = event?.target
          if (rootRef.current?.contains?.(target) || panelRef.current?.contains?.(target)) return
          setOpen(false)
        }
        document.addEventListener?.('keydown', onKeyDown)
        document.addEventListener?.('pointerdown', onPointerDown)
        window.addEventListener?.('resize', updatePosition)
        return () => {
          document.removeEventListener?.('keydown', onKeyDown)
          document.removeEventListener?.('pointerdown', onPointerDown)
          window.removeEventListener?.('resize', updatePosition)
        }
      }, [open])

      if (!visible) return null

      const exactCount = value => t('usageCount', { count: formatExactTokens(value) })
      const compactTotal = t('usageCount', { count: formatCompactTokens(usage.totalTokens) })
      const triggerLabel = t('turnUsageConsumed', { total: compactTotal })
      const promptTokens = Math.max(0, usage.totalTokens - usage.outputTokens)
      const cacheHit = usage.cacheReadTokens === undefined
        ? null
        : formatCacheHitPercent(usage.cacheReadTokens, promptTokens, 1)
      const routeText = usage.route ? `${usage.route.provider}/${usage.route.model}` : ''

      const triggerStyle = {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '5px',
        boxSizing: 'border-box',
        height: '24px',
        padding: '0 6px',
        border: 'none',
        borderRadius: 'var(--dsw-radius-sm, 6px)',
        background: open || hovered
          ? 'var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.12))'
          : 'transparent',
        color: open || hovered
          ? 'var(--dsw-alias-label-secondary, #374151)'
          : 'var(--dsw-alias-label-tertiary, #6b7280)',
        font: 'inherit',
        fontSize: 'calc(var(--dsh-content-font-size-secondary, 13px) - 1px)',
        fontVariantNumeric: 'tabular-nums',
        lineHeight: 1,
        whiteSpace: 'nowrap',
        cursor: 'pointer',
      }
      const panelStyle = {
        position: 'fixed',
        zIndex: 1100,
        boxSizing: 'border-box',
        width: 'max-content',
        minWidth: 'min(300px, calc(100vw - 24px))',
        maxWidth: 'min(440px, calc(100vw - 24px))',
        padding: '16px',
        border: '1px solid var(--dsw-alias-border-l1, rgba(127, 127, 127, 0.2))',
        borderRadius: 'var(--dsw-radius-lg, 12px)',
        background: 'var(--dsw-specific-menu, #ffffff)',
        backdropFilter: 'var(--dsw-menu-backdrop-filter, none)',
        boxShadow: 'var(--dsw-elevation-prominent, 0 12px 32px rgba(0, 0, 0, 0.16))',
        fontSize: '12px',
        lineHeight: '18px',
        color: 'var(--dsw-alias-label-secondary, #374151)',
        cursor: 'default',
        maxHeight: 'calc(100dvh - 24px)',
        overflowX: 'hidden',
        overflowY: 'auto',
        left: `${panelPosition?.left ?? 12}px`,
        bottom: `${panelPosition?.bottom ?? 56}px`,
        margin: 0,
      }

      const outputContent = usage.reasoningTokens !== undefined
        ? [
          exactCount(usage.outputTokens),
          h('span', {
            key: 'reasoning',
            style: { color: 'var(--dsw-alias-label-tertiary, #6b7280)', whiteSpace: 'nowrap' },
          }, t('turnUsageReasoning', { tokens: exactCount(usage.reasoningTokens) })),
        ]
        : exactCount(usage.outputTokens)

      const detailsRows = [
        routeText && [t('turnUsageModel'), routeText, { overflowWrap: 'anywhere' }],
        cacheHit !== null && [t('usageCacheHit'), `${cacheHit}%`],
        [t('usageInput'), exactCount(usage.uncachedInputTokens)],
        usage.cacheReadTokens !== undefined && [t('usageCacheRead'), exactCount(usage.cacheReadTokens)],
        usage.cacheWriteTokens !== undefined && [t('usageCacheWrite'), exactCount(usage.cacheWriteTokens)],
        [t('usageOutput'), outputContent],
      ].filter(Boolean)

      const dialog = open && typeof document !== 'undefined' && document.body
        ? ReactDOM.createPortal(
          h('div', {
            ref: panelRef,
            role: 'dialog',
            'aria-label': t('turnUsageTitle'),
            style: panelStyle,
          },
          h('div', {
            style: {
              display: 'flex',
              justifyContent: 'space-between',
              gap: '16px',
              marginBottom: '8px',
              color: 'var(--dsw-alias-label-primary, #111827)',
              fontWeight: 500,
            },
          },
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0 } },
            h(DatabaseIcon),
            t('turnUsageTitle'),
          ),
          h('span', { style: { fontVariantNumeric: 'tabular-nums' } }, exactCount(usage.totalTokens))),
          h('div', {
            'aria-hidden': true,
            style: {
              marginBottom: '10px',
              borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.2))',
            },
          }),
          h('dl', {
            'data-turn-usage-details': '',
            style: {
              display: 'grid',
              gridTemplateColumns: 'minmax(76px, auto) minmax(0, 1fr)',
              gap: '6px 16px',
              margin: 0,
              color: 'var(--dsw-alias-label-tertiary, #6b7280)',
            },
          }, detailsRows.flatMap(([rowLabel, rowValue, extraStyle], index) => [
            h('dt', { key: `dt-${index}`, style: { minWidth: 0, margin: 0 } }, rowLabel),
            h('dd', {
              key: `dd-${index}`,
              style: {
                minWidth: 0,
                margin: 0,
                color: 'var(--dsw-alias-label-secondary, #374151)',
                fontVariantNumeric: 'tabular-nums',
                textAlign: 'right',
                ...(extraStyle ?? {}),
              },
            }, rowValue),
          ]))),
          document.body,
        )
        : null

      return h('span', { ref: rootRef, style: { display: 'inline-flex', alignItems: 'center' } },
        h('button', {
          type: 'button',
          style: triggerStyle,
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          'aria-label': triggerLabel,
          onMouseEnter: () => setHovered(true),
          onMouseLeave: () => setHovered(false),
          onClick: () => setOpen(current => !current),
        },
        h(DatabaseIcon),
        h('span', null, triggerLabel)),
        dialog,
      )
    }

    function registerComposerUsagePill(ctx, t) {
      return ctx.slots.inject('conversation.composer.dock', () => {
        const chatForm = ctx.configForms?.get?.('chat')
        const injectFace = () => ({
          ...(chatForm ? { hooks: { chatSettings: chatForm } } : {}),
          t,
        })
        return ctx.slots.register({
          name: 'conversation.composer.dock',
          id: 'usage',
          order: 1,
          priority: -1,
          locale: namespace,
          inject: injectFace,
        }, ComposerUsagePill)
      })
    }

    /**
     * Additive `conversation.composer.dock` pill visible only on Antigravity sessions,
     * showing 5-hour and 7-day remaining quota for the active model group with a
     * click-open dialog listing all groups and a manual refresh control.
     */
    function ComposerQuotaPill({ useProjection, quota, t }) {
      const selection = useProjection?.('modelSelection')
      const agyUsage = useProjection?.(ANTIGRAVITY_USAGE_PROJECTION)
      const activeRoute = selection?.next ?? selection?.lastUsed
      const isAntigravity = activeRoute?.provider === PROVIDER || Boolean(agyUsage)
      const activeModel = activeRoute?.provider === PROVIDER ? activeRoute.model : undefined
      const snapshot = useQuotaSnapshot(quota)
      const [open, setOpen] = React.useState(false)
      const [hovered, setHovered] = React.useState(false)
      const [panelPosition, setPanelPosition] = React.useState(null)
      const rootRef = React.useRef(null)
      const panelRef = React.useRef(null)
      const lastUsageTotalRef = React.useRef(0)

      const usageTotal = agyUsage
        ? (agyUsage.uncachedInputTokens ?? 0)
          + (agyUsage.cacheReadTokens ?? 0)
          + (agyUsage.cacheWriteTokens ?? 0)
          + (agyUsage.outputTokens ?? 0)
        : 0

      React.useEffect(() => {
        if (!isAntigravity) {
          if (open) setOpen(false)
          return
        }
        quota.ensureLoaded()
      }, [isAntigravity, quota, open])

      React.useEffect(() => {
        if (!isAntigravity) return
        if (usageTotal > 0 && usageTotal !== lastUsageTotalRef.current) {
          const hadPrevious = lastUsageTotalRef.current > 0
          lastUsageTotalRef.current = usageTotal
          if (hadPrevious) quota.maybeRefreshAfterTurn()
        }
      }, [isAntigravity, usageTotal, quota])

      React.useEffect(() => {
        if (!open) return undefined
        const updatePosition = () => {
          const rect = rootRef.current?.getBoundingClientRect?.()
          if (!rect || typeof window === 'undefined') return
          const viewportWidth = window.innerWidth || 0
          const viewportHeight = window.innerHeight || 0
          const left = Math.max(12, Math.min(rect.left, Math.max(12, viewportWidth - 332)))
          const bottom = Math.max(12, viewportHeight - rect.top + 8)
          setPanelPosition({ left, bottom })
        }
        updatePosition()
        const onKeyDown = event => {
          if (event?.key === 'Escape') setOpen(false)
        }
        const onPointerDown = event => {
          const target = event?.target
          if (rootRef.current?.contains?.(target) || panelRef.current?.contains?.(target)) return
          setOpen(false)
        }
        document.addEventListener?.('keydown', onKeyDown)
        document.addEventListener?.('pointerdown', onPointerDown)
        window.addEventListener?.('resize', updatePosition)
        return () => {
          document.removeEventListener?.('keydown', onKeyDown)
          document.removeEventListener?.('pointerdown', onPointerDown)
          window.removeEventListener?.('resize', updatePosition)
        }
      }, [open])

      if (!isAntigravity) return null

      const groups = snapshot.data?.groups ?? []
      const primaryGroup = selectPrimaryQuotaGroup(groups, activeModel)
      const fiveHour = primaryGroup?.buckets?.find(isFiveHourBucket)
      const weekly = primaryGroup?.buckets?.find(isWeeklyBucket)

      const parts = []
      if (fiveHour) parts.push(`5h ${fiveHour.remainingPercent}%`)
      if (weekly) parts.push(`7d ${weekly.remainingPercent}%`)

      let pillText
      if (parts.length > 0) {
        pillText = parts.join(' · ')
      } else if (snapshot.status === 'loading' || snapshot.refreshing) {
        pillText = `${t('quotaPillLabel')} …`
      } else if (snapshot.error) {
        pillText = t('quotaPillError')
      } else {
        pillText = t('quotaPillLabel')
      }

      const pillAnchorStyle = {
        display: 'inline-flex',
        minWidth: 0,
        fontSize: 'calc(var(--dsh-content-font-size-secondary, 13px) - 1px)',
        lineHeight: 'calc(20px + var(--dsh-content-font-delta-secondary, 0px))',
      }
      const buttonStyle = {
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        boxSizing: 'border-box',
        maxWidth: '100%',
        padding: '1px 8px',
        border: 'none',
        borderRadius: 'var(--dsw-radius-sm, 6px)',
        background: open || hovered
          ? 'var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.12))'
          : 'transparent',
        color: open || hovered
          ? 'var(--dsw-alias-label-secondary, #374151)'
          : 'var(--dsw-alias-label-tertiary, #6b7280)',
        font: 'inherit',
        fontVariantNumeric: 'tabular-nums',
        lineHeight: 'inherit',
        whiteSpace: 'nowrap',
        cursor: 'pointer',
      }
      const panelStyle = {
        position: 'fixed',
        zIndex: 1100,
        boxSizing: 'border-box',
        width: 'max-content',
        minWidth: 'min(320px, calc(100vw - 24px))',
        maxWidth: 'min(420px, calc(100vw - 24px))',
        padding: '16px',
        border: '1px solid var(--dsw-alias-border-l1, rgba(127, 127, 127, 0.2))',
        borderRadius: 'var(--dsw-radius-lg, 12px)',
        background: 'var(--dsw-specific-menu, #ffffff)',
        backdropFilter: 'var(--dsw-menu-backdrop-filter, none)',
        boxShadow: 'var(--dsw-elevation-prominent, 0 12px 32px rgba(0, 0, 0, 0.16))',
        fontSize: '12px',
        lineHeight: '18px',
        color: 'var(--dsw-alias-label-secondary, #374151)',
        cursor: 'default',
        maxHeight: 'calc(100dvh - 24px)',
        overflowX: 'hidden',
        overflowY: 'auto',
        left: `${panelPosition?.left ?? 12}px`,
        bottom: `${panelPosition?.bottom ?? 56}px`,
        margin: 0,
      }

      const dialog = open && typeof document !== 'undefined' && document.body
        ? ReactDOM.createPortal(
          h('div', {
            ref: panelRef,
            role: 'dialog',
            'aria-label': t('quotaTitle'),
            style: panelStyle,
          },
          h('div', {
            style: {
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '16px',
              marginBottom: '8px',
              color: 'var(--dsw-alias-label-primary, #111827)',
              fontWeight: 500,
            },
          },
          h('span', { style: { display: 'inline-flex', alignItems: 'center', gap: '6px', minWidth: 0 } },
            h(QuotaIcon),
            t('quotaTitle'),
          ),
          h('button', {
            type: 'button',
            disabled: snapshot.refreshing,
            onClick: () => quota.refresh(),
            style: {
              border: 0,
              padding: 0,
              background: 'transparent',
              font: 'inherit',
              fontSize: '12px',
              color: snapshot.refreshing
                ? 'var(--dsw-alias-label-tertiary, #6b7280)'
                : 'var(--dsw-alias-state-business-primary, #2563eb)',
              cursor: snapshot.refreshing ? 'default' : 'pointer',
            },
          }, snapshot.refreshing ? t('quotaRefreshing') : t('quotaRefresh'))),
          h('div', {
            'aria-hidden': true,
            style: {
              marginBottom: '10px',
              borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.2))',
            },
          }),
          snapshot.status === 'loading' && !snapshot.data
            ? h('p', { style: { margin: 0, color: 'var(--dsw-alias-label-tertiary, #6b7280)' } }, t('quotaLoading'))
            : null,
          snapshot.error
            ? h('p', { style: { margin: '0 0 8px', color: 'var(--dsw-alias-state-error-primary, #dc2626)' } },
              snapshot.error || t('quotaUnavailable'))
            : null,
          groups.length > 0
            ? h('div', {
              'data-antigravity-quota-groups': '',
              style: { display: 'flex', flexDirection: 'column', gap: '12px' },
            },
            groups.map((group, groupIndex) => {
              const isActiveGroup = primaryGroup && group.name === primaryGroup.name
              return h('div', {
                key: group.name,
                style: groupIndex > 0
                  ? { paddingTop: '10px', borderTop: '0.5px solid var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.2))' }
                  : undefined,
              },
              h('div', {
                style: {
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '8px',
                  marginBottom: '6px',
                  color: 'var(--dsw-alias-label-primary, #111827)',
                  fontWeight: 500,
                },
              },
              h('span', null, group.name),
              isActiveGroup
                ? h('span', {
                  style: {
                    fontSize: '11px',
                    lineHeight: '16px',
                    padding: '0 6px',
                    borderRadius: '999px',
                    background: 'var(--dsw-alias-interactive-bg-hover, rgba(127, 127, 127, 0.14))',
                    color: 'var(--dsw-alias-label-secondary, #374151)',
                    fontWeight: 400,
                  },
                }, t('quotaActiveGroup'))
                : null),
              h('div', { style: { display: 'flex', flexDirection: 'column', gap: '8px' } },
                orderQuotaBuckets(group.buckets).map(bucket => {
                  const resetText = formatQuotaReset(bucket.resetTime, t)
                  return h('div', { key: bucket.id, style: { display: 'flex', flexDirection: 'column', gap: '3px' } },
                    h('div', {
                      style: {
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '12px',
                        fontVariantNumeric: 'tabular-nums',
                      },
                    },
                    h('span', { style: { color: 'var(--dsw-alias-label-tertiary, #6b7280)' } },
                      quotaBucketLabel(bucket, t)),
                    h('span', { style: { color: 'var(--dsw-alias-label-primary, #111827)', fontWeight: 500 } },
                      `${bucket.remainingPercent}%`)),
                    h('div', {
                      'aria-hidden': true,
                      style: {
                        height: '5px',
                        borderRadius: '999px',
                        background: 'var(--dsw-alias-border-l2, rgba(127, 127, 127, 0.2))',
                        overflow: 'hidden',
                      },
                    },
                    h('div', {
                      style: {
                        height: '100%',
                        width: `${Math.max(0, Math.min(100, bucket.remainingPercent))}%`,
                        borderRadius: '999px',
                        background: QUOTA_BAR_COLOR,
                      },
                    })),
                    resetText
                      ? h('span', {
                        style: {
                          fontSize: '11px',
                          lineHeight: '16px',
                          color: 'var(--dsw-alias-label-tertiary, #6b7280)',
                          fontVariantNumeric: 'tabular-nums',
                        },
                      }, resetText)
                      : null,
                  )
                }),
              ))
            }))
            : null,
          snapshot.data?.fetchedAt
            ? h('p', {
              style: {
                margin: '10px 0 0',
                fontSize: '11px',
                lineHeight: '16px',
                color: 'var(--dsw-alias-label-tertiary, #6b7280)',
              },
            }, t('quotaUpdatedAt', { time: formatClockTime(snapshot.data.fetchedAt) }))
            : null),
          document.body,
        )
        : null

      return h('span', { ref: rootRef, style: pillAnchorStyle, 'data-composer-stat': 'antigravity-quota' },
        h('button', {
          type: 'button',
          style: buttonStyle,
          'aria-haspopup': 'dialog',
          'aria-expanded': open,
          'aria-label': `${t('quotaTitle')}: ${pillText}`,
          title: open ? undefined : `${t('quotaTitle')}: ${pillText}`,
          onMouseEnter: () => setHovered(true),
          onMouseLeave: () => setHovered(false),
          onClick: () => setOpen(current => !current),
        },
        h(QuotaIcon),
        h('span', { style: { minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis' } }, pillText)),
        dialog,
      )
    }

    function registerComposerQuotaPill(ctx, quota, t) {
      return ctx.slots.inject('conversation.composer.dock', () => ctx.slots.register({
        name: 'conversation.composer.dock',
        id: 'antigravity-quota',
        order: 2,
        locale: namespace,
        inject: () => ({ quota, t }),
      }, ComposerQuotaPill))
    }

    function registerAssistantTurnUsageAction(ctx, t) {
      return ctx.slots.inject('conversation.chat.assistant-actions', () => {
        const chatForm = ctx.configForms?.get?.('chat')
        const injectFace = () => ({
          ...(chatForm ? { hooks: { chatSettings: chatForm } } : {}),
          t,
        })
        return ctx.slots.register({
          name: 'conversation.chat.assistant-actions',
          id: 'antigravity-turn-usage',
          order: 20,
          locale: namespace,
          inject: injectFace,
        }, AssistantTurnUsageAction)
      })
    }

    return {
      inject: ['slots', 'locale', 'configForms'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(namespace, dictionaries), 'antigravity-native: settings copy')
        const form = ctx.configForms.get(configNamespace)
        const t = ctx.locale.bind(namespace)
        const catalog = createSubagentCatalogStore()
        const quota = createQuotaStore()
        ctx.inject(['uiConversation'], scope => registerFailedReasoning(scope, () => t('failedReasoning')))
        ctx.inject(['remote', 'remote.session'], scope => catalog.attach(scope.remote, scope, ctx.effect.bind(ctx)))
        ctx.effect(() => registerComposerUsagePill(ctx, t), 'antigravity-native: composer usage pill')
        ctx.effect(() => registerComposerQuotaPill(ctx, quota, t), 'antigravity-native: composer quota pill')
        ctx.effect(() => registerAssistantTurnUsageAction(ctx, t), 'antigravity-native: turn usage action')
        ctx.effect(() => ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section',
          id: configNamespace,
          order: 60,
          label: () => t('nav'),
          inject: () => ({
            hooks: { settings: form },
            save: (ops, revision) => form.mutate(ops, revision),
            catalog,
            quota,
            t,
          }),
        }, SettingsSection)), 'antigravity-native: settings page')
      },
    }
  },
})
