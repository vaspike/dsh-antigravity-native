import { Readable, Writable } from 'node:stream'
import { client, methods, ndJsonStream } from '@agentclientprotocol/sdk'
import manifest from '../../package.json' with { type: 'json' }
import { AntigravityError } from './errors.js'

/**
 * Build the `agy acp` argument list for one configuration generation.
 *
 * `autoApproveTools` is passed through as agy's own `--dangerously-skip-permissions`,
 * which makes agy stop asking the ACP client for tool permission at all. That is the
 * only way to honour a DSH permission preset whose approval policy is `never`: such a
 * preset rejects every approval request before it reaches any answerer, so leaving
 * agy's per-tool asks in place turns them into silent refusals (every tool call is
 * denied and the turn usually ends with an empty reply).
 * @param config - resolved plugin configuration.
 * @returns the ACP subcommand arguments, sandbox first.
 */
export function acpArguments(config) {
  const args = ['acp']
  if (config.sandbox) args.push('--sandbox')
  if (config.autoApproveTools) args.push('--dangerously-skip-permissions')
  return args
}

/** One agy acp subprocess and its single ACP connection. */
export class AcpProcess {
  #child
  #connection
  #config
  #disposal
  #onExit
  initializeResult

  constructor(child, connection, config, onExit) {
    this.#child = child
    this.#connection = connection
    this.#config = config
    this.#onExit = onExit
    void child.done.then(
      () => {
        connection.close()
        this.#onExit()
      },
      () => {
        connection.close()
        this.#onExit()
      },
    )
  }

  static async start({ runtime, config, cwd, onUpdate, onPermission, onExit }) {
    const executable = await runtime.resolveExecutable(config.binaryPath)
    const args = acpArguments(config)
    const child = runtime.spawn({
      argv: [executable, ...args],
      cwd,
      stdio: { stdin: 'pipe', stdout: 'pipe', stderr: 'pipe' },
      graceMs: config.stopGraceMs,
    })
    if (!child.stdin || !child.stdout) {
      child.terminate()
      await child.waitForExit()
      throw new AntigravityError('ACP_STDIO_UNAVAILABLE', 'Antigravity did not expose ACP standard streams.')
    }
    child.stderr?.resume()
    let connection
    try {
      const app = client({ name: manifest.name })
        .onNotification(methods.client.session.update, ({ params }) => {
          onUpdate(params)
        })
        .onRequest(methods.client.session.requestPermission, ({ params }) => onPermission(params))
      connection = app.connect(
        ndJsonStream(
          Writable.toWeb(child.stdin),
          Readable.toWeb(child.stdout),
        ),
      )
      const process = new AcpProcess(child, connection, config, onExit)
      process.initializeResult = await process.#request(
        methods.agent.initialize,
        {
          protocolVersion: 1,
          clientInfo: { name: manifest.name, version: manifest.version },
          clientCapabilities: {
            fs: { readTextFile: false, writeTextFile: false },
            terminal: false,
          },
        },
        config.requestTimeoutMs,
      )
      return process
    } catch (error) {
      connection?.close()
      child.stdin.end()
      try {
        await child.waitForExit(AbortSignal.timeout(config.stopGraceMs))
      } catch {
        child.terminate()
        await child.waitForExit()
      } finally {
        child.stderr?.removeAllListeners()
      }
      throw error
    }
  }

  async #request(method, params, timeoutMs, signal) {
    let timer
    let onAbort
    const interruption = new Promise((_, reject) => {
      if (timeoutMs) {
        timer = setTimeout(() => reject(new AntigravityError('ACP_TIMEOUT', 'The Antigravity operation timed out.')), timeoutMs)
      }
      if (signal) {
        onAbort = () => reject(new AntigravityError('ACP_CANCELLED', 'The Antigravity operation was cancelled.'))
        signal.addEventListener('abort', onAbort, { once: true })
        if (signal.aborted) onAbort()
      }
    })
    try {
      return await Promise.race([this.#connection.agent.request(method, params), interruption])
    } finally {
      clearTimeout(timer)
      if (onAbort) signal?.removeEventListener('abort', onAbort)
    }
  }

  newSession(cwd, mcpServers = []) {
    return this.#request(methods.agent.session.new, { cwd, mcpServers }, this.#config.requestTimeoutMs)
  }

  resumeSession(sessionId, cwd, mcpServers = []) {
    return this.#request(
      methods.agent.session.resume,
      { sessionId, cwd, mcpServers },
      this.#config.requestTimeoutMs,
    )
  }

  loadSession(sessionId, cwd) {
    return this.#request(
      methods.agent.session.load,
      { sessionId, cwd, mcpServers: [] },
      this.#config.requestTimeoutMs,
    )
  }

  listSessions(cwd) {
    return this.#request(methods.agent.session.list, { cwd }, this.#config.requestTimeoutMs)
  }

  setConfigOption(sessionId, configId, value) {
    return this.#request(
      methods.agent.session.setConfigOption,
      { sessionId, configId, value },
      this.#config.requestTimeoutMs,
    )
  }

  get promptCapabilities() {
    const caps = this.initializeResult?.agentCapabilities?.promptCapabilities
    return {
      image: caps?.image === true,
      audio: caps?.audio === true,
      embeddedContext: caps?.embeddedContext === true,
    }
  }

  prompt(sessionId, input, signal) {
    const prompt = typeof input === 'string' ? [{ type: 'text', text: input }] : input
    return this.#request(
      methods.agent.session.prompt,
      { sessionId, prompt },
      undefined,
      signal,
    )
  }

  async cancel(sessionId) {
    await this.#connection.agent.notify(methods.agent.session.cancel, { sessionId })
  }

  async dispose() {
    this.#disposal ??= (async () => {
      this.#connection.close()
      this.#child.stdin?.end()
      let exited = false
      try {
        exited = await this.#child.waitForExit(AbortSignal.timeout(this.#config.stopGraceMs))
      } finally {
        if (!exited) {
          this.#child.terminate()
          await this.#child.waitForExit()
        }
      }
    })()
    return this.#disposal
  }
}
