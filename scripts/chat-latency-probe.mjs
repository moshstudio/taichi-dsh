/**
 * Time one streamed chat completion the way Desktop sees the gateway.
 *
 *   node scripts/chat-latency-probe.mjs --self-check
 *   $env:GATEWAY_URL='http://127.0.0.1:8787'; $env:GATEWAY_TOKEN='...'; node scripts/chat-latency-probe.mjs
 *   $env:GATEWAY_URLS='http://127.0.0.1:8787,https://taichi-gateway.moshangwangluo.com'; node scripts/chat-latency-probe.mjs --matrix
 *
 * Prints CSV: gateway,model,scenario,channel,attempts,headersMs,firstVisibleMs,doneMs,firstKind,status
 * Set TAICHI_LATENCY_TRACE=1 on the gateway and DSH_CHAT_LATENCY=1 on Desktop to align stderr marks.
 */
const HANDSHAKE = new Set(['response.created', 'response.in_progress', 'ping'])

export function visibleKind(payload) {
  if (payload === null || typeof payload !== 'object') return ''
  const choices = payload.choices
  if (!Array.isArray(choices)) return ''
  for (const choice of choices) {
    const delta = choice?.delta
    if (!delta || typeof delta !== 'object') continue
    if (typeof delta.content === 'string' && delta.content.length > 0) return 'content'
    if (typeof delta.reasoning_content === 'string' && delta.reasoning_content.length > 0) return 'reasoning'
    if (Array.isArray(delta.tool_calls) && delta.tool_calls.length > 0) return 'tool'
  }
  return ''
}

export function eventCommits(event) {
  return event.length > 0 && !HANDSHAKE.has(event)
}

function assertCheck(condition, message) {
  if (!condition) {
    console.error(message)
    process.exitCode = 1
  }
}

function selfCheck() {
  assertCheck(eventCommits('response.created') === false, 'handshake must not commit')
  assertCheck(eventCommits('response.output_text.delta') === true, 'text delta must commit')
  assertCheck(visibleKind({ choices: [{ delta: { content: 'OK' } }] }) === 'content', 'content kind')
  assertCheck(visibleKind({ choices: [{ delta: { reasoning_content: '...' } }] }) === 'reasoning', 'reasoning kind')
  assertCheck(visibleKind({ choices: [{ delta: { role: 'assistant' } }] }) === '', 'role is not visible text')
  if (process.exitCode) return
  console.log('self-check ok')
}

function csvCell(value) {
  const text = String(value ?? '')
  return /[",\n]/u.test(text) ? `"${text.replace(/"/gu, '""')}"` : text
}

async function probeOnce(gateway, token, model, scenario) {
  const body = {
    model,
    stream: true,
    messages: [{ role: 'user', content: scenario === 'reasoning' ? '用一句话说明 1+1。' : '只回复 OK' }]
  }
  if (scenario === 'reasoning') body.reasoning_effort = 'high'
  const started = Date.now()
  const response = await fetch(`${gateway.replace(/\/$/u, '')}/v1/chat/completions`, {
    method: 'POST',
    headers: {
      authorization: `Bearer ${token}`,
      'content-type': 'application/json',
      accept: 'text/event-stream'
    },
    body: JSON.stringify(body)
  })
  const headersMs = Date.now() - started
  const channel = response.headers.get('x-taichi-channel') ?? ''
  const attempts = response.headers.get('x-taichi-attempts') ?? ''
  let firstVisibleMs = ''
  let firstKind = ''
  let doneMs = ''
  const reader = response.body?.getReader()
  const decoder = new TextDecoder()
  let pending = ''
  if (reader) {
    while (true) {
      const chunk = await reader.read()
      if (chunk.done) break
      pending += decoder.decode(chunk.value, { stream: true })
      let split = pending.indexOf('\n')
      while (split >= 0) {
        const line = pending.slice(0, split).trim()
        pending = pending.slice(split + 1)
        if (line.startsWith('data:')) {
          const payload = line.slice(5).trim()
          if (payload === '[DONE]') {
            doneMs = Date.now() - started
          } else if (firstKind === '') {
            try {
              const kind = visibleKind(JSON.parse(payload))
              if (kind) {
                firstKind = kind
                firstVisibleMs = Date.now() - started
              }
            } catch {
              // Ignore a partial or non-JSON frame.
            }
          }
        }
        split = pending.indexOf('\n')
      }
    }
  }
  if (doneMs === '') doneMs = Date.now() - started
  return [gateway, model, scenario, channel, attempts, headersMs, firstVisibleMs, doneMs, firstKind, response.status].map(csvCell).join(',')
}

async function main() {
  if (process.argv.includes('--self-check')) {
    selfCheck()
    return
  }
  const token = process.env.GATEWAY_TOKEN ?? ''
  if (token === '') {
    console.error('GATEWAY_TOKEN is required for a live probe. Run with --self-check to verify the classifier.')
    process.exitCode = 1
    return
  }
  const gateways = (process.env.GATEWAY_URLS ?? process.env.GATEWAY_URL ?? 'http://127.0.0.1:8787')
    .split(',')
    .map(item => item.trim())
    .filter(item => item.length > 0)
  const models = (process.env.PROBE_MODELS ?? (process.argv.includes('--matrix')
    ? 'gpt-6.2-sol,claude-sonnet-5,grok-4.7'
    : 'gpt-6.2-sol')).split(',').map(item => item.trim()).filter(Boolean)
  const scenarios = process.argv.includes('--matrix') ? ['short', 'reasoning'] : ['short']
  console.log('gateway,model,scenario,channel,attempts,headersMs,firstVisibleMs,doneMs,firstKind,status')
  for (const gateway of gateways) {
    for (const model of models) {
      for (const scenario of scenarios) {
        try {
          console.log(await probeOnce(gateway, token, model, scenario))
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error)
          console.log([gateway, model, scenario, '', '', '', '', '', '', message].map(csvCell).join(','))
        }
      }
    }
  }
}

await main()
