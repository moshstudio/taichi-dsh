import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { validatePluginSwitch } from 'dsh-desktop-market-installer/plugin-state'
import { DesktopAccountService } from '../src/main/enterprise/account-service'
import { readCreditSummary, readGatewayModels, readMediaModels } from '../src/main/enterprise/gateway-client'
import { ensureTaichiProvider, restoreBuiltinAccount, stripDisabledAccountRows } from '../src/main/enterprise/provider-config'
import { AccountSessionStore, type SecretBox } from '../src/main/enterprise/session-store'
import { readDisabledHostPlugins, setHostPluginEnabled } from '../src/main/profile/host-plugin-state'
import { DESKTOP_SAFE_PRODUCT_PATCH, buildDesktopProductPatch } from '../src/main/shell/product-patch'
import { ACCOUNT_ACCESS_ENV, ACCOUNT_PLUGIN_NAME } from '../src/shared/account-gateway'

const directories: string[] = []
afterEach(async () => {
  await Promise.all(directories.splice(0).map(path => rm(path, { recursive: true, force: true })))
})

const listed = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  context_length: 200_000,
  top_provider: { max_completion_tokens: 8192 },
  ...extra
})

const box: SecretBox = {
  seal: async plain => Buffer.from(plain, 'utf8').toString('base64'),
  open: async sealed => Buffer.from(sealed, 'base64').toString('utf8')
}

describe('builtin account gateway', () => {
  it('reads the display name the official listing uses when name is absent', () => {
    const models = readGatewayModels({ data: [listed('gpt-6.1-sol', { display_name: 'GPT 6.1 Sol' })] })
    expect(models.map(model => model.name)).toEqual(['GPT 6.1 Sol'])
    expect(models[0]?.price).toBeUndefined()
  })

  it('keeps catalog defaults per model and shares the provider level only when every model agrees', () => {
    const models = readGatewayModels({
      data: [
        listed('gpt-6.2-sol', {
          reasoning: {
            mandatory: true,
            supported_efforts: ['low', 'medium', 'high'],
            default_effort: 'medium'
          }
        }),
        listed('gemini-4-hydrogen', {
          reasoning: {
            mandatory: true,
            supported_efforts: ['low', 'medium', 'high', 'xhigh'],
            default_effort: 'high'
          }
        }),
        listed('older', {
          reasoning: { mandatory: true, supported_efforts: ['low', 'high'] }
        })
      ]
    })
    expect(models[0]).toMatchObject({
      reasoningEfforts: { low: 'low', medium: 'medium', high: 'high' },
      defaultEffort: 'medium'
    })
    expect(models[1]).toMatchObject({
      reasoningEfforts: { low: 'low', medium: 'medium', high: 'high', xhigh: 'xhigh' },
      defaultEffort: 'high'
    })
    expect(models[2]?.reasoningEfforts).toEqual({ low: 'low', high: 'high' })
    expect(models[2]?.defaultEffort).toBeUndefined()

    const agreed = ensureTaichiProvider('- id: other\n', {
      baseURL: 'https://gateway.test/v1',
      models: [
        models[0]!,
        {
          ...models[0]!,
          id: 'gpt-6.2-astra',
          name: 'gpt-6.2-astra'
        }
      ]
    })
    expect(agreed.text).toMatch(/reasoning: medium\s*\n\s*models:/)
    expect(agreed.text).toContain('baseURL: https://gateway.test/v1')
    expect(agreed.text).toContain('reasoning: medium')

    const mixed = ensureTaichiProvider('- id: other\n', {
      baseURL: 'https://gateway.test/v1',
      models: models.slice(0, 2)
    })
    expect(mixed.text).not.toMatch(/reasoning: (?:medium|high)\s*\n\s*models:/)
    expect(mixed.text).toContain('id: gpt-6.2-sol')
    expect(mixed.text).toContain('reasoning: medium')
    expect(mixed.text).toContain('id: gemini-4-hydrogen')
    expect(mixed.text).toContain('reasoning: high')

    const partial = ensureTaichiProvider('- id: other\n', {
      baseURL: 'https://gateway.test/v1',
      models
    })
    expect(partial.text).not.toMatch(/reasoning: (?:medium|high)\s*\n\s*models:/)
    expect(partial.text).toContain('reasoning: medium')
    expect(partial.text).toContain('reasoning: high')
    expect(partial.text).toContain('id: older')

    const legacy = ensureTaichiProvider('- id: other\n', {
      baseURL: 'https://gateway.test/v1',
      models: [{ id: 'plain', name: 'plain', contextWindow: 1000, maxTokens: 100 }]
    })
    expect(legacy.text).not.toContain('reasoning:')
  })

  it('reads image and video credit prices and drops hidden or invalid rows', () => {
    expect(readMediaModels({
      data: [
        { id: 'shown', name: ' Shown ', credits: 12, show_in_picker: true },
        {
          id: 'tiered',
          name: 'Tiered',
          credits: 150,
          quality_credits: { '1k': 150, '2k': 400, '4k': 400, '8k': 900, low: 'nope' }
        },
        { id: 'hidden', name: 'Hidden', credits: 3, show_in_picker: false },
        { id: '  ', name: 'blank' },
        { name: 'missing' },
        { id: 'free', credits: 0 },
        { id: 'bad-price', name: 'Bad', credits: -4 },
        { id: 'fraction', name: 'Fraction', credits: 12.5, quality_credits: { '1k': 10.5, '2k': 20 } },
        { id: 'nan-price', credits: Number.NaN }
      ]
    }, 'image')).toEqual([
      { id: 'shown', name: 'Shown', credits: 12 },
      {
        id: 'tiered',
        name: 'Tiered',
        credits: 150,
        qualityCredits: [
          { tier: '1k', credits: 150 },
          { tier: '2k', credits: 400 },
          { tier: '4k', credits: 400 }
        ]
      },
      { id: 'free', name: 'free', credits: 0 },
      { id: 'bad-price', name: 'Bad' },
      { id: 'fraction', name: 'Fraction', qualityCredits: [{ tier: '2k', credits: 20 }] },
      { id: 'nan-price', name: 'nan-price' }
    ])
    expect(readMediaModels({
      data: [
        { id: 'grok', name: 'Grok', credits: 4800, default_duration: 10 },
        { id: 'veo', credits: 2600 },
        { id: 'hidden-video', show_in_picker: false, credits: 9 },
        { id: 'fraction-video', name: 'Fraction', credits: 9.5 },
        { credits: 1 }
      ]
    }, 'video')).toEqual([
      { id: 'grok', name: 'Grok', credits: 4800 },
      { id: 'veo', name: 'veo', credits: 2600 },
      { id: 'hidden-video', name: 'hidden-video', credits: 9 },
      { id: 'fraction-video', name: 'Fraction' }
    ])
    expect(readMediaModels({ data: [] }, 'image')).toEqual([])
    expect(readMediaModels({ invalid: true }, 'video')).toBeUndefined()
    expect(readMediaModels(null, 'image')).toBeUndefined()
  })

  it('reads a credit summary and rejects a list that contains an invalid entry', () => {
    expect(readCreditSummary({
      consumed: 30,
      recharged: 700,
      usageCount: 1,
      consumption: [{ id: 'request-used', amount: 30, createdAt: '2026-11-18T15:40:00.000Z', model: 'demo-chat' }],
      recharge: [{ id: 'signup-1', amount: 600, createdAt: '2026-11-18T15:00:00.000Z', kind: 'signup' }],
      daily: [{ date: '2026-11-18', consumed: 30, recharged: 700, count: 1 }],
      hourly: [{ hour: '2026-11-18T23', consumed: 30, recharged: 700, count: 1 }]
    })).toEqual({
      consumed: 30,
      recharged: 700,
      usageCount: 1,
      consumption: [{ id: 'request-used', amount: 30, createdAt: '2026-11-18T15:40:00.000Z', model: 'demo-chat' }],
      recharge: [{ id: 'signup-1', amount: 600, createdAt: '2026-11-18T15:00:00.000Z', kind: 'signup' }],
      daily: [{ date: '2026-11-18', consumed: 30, recharged: 700, count: 1 }],
      hourly: [{ hour: '2026-11-18T23', consumed: 30, recharged: 700, count: 1 }]
    })
    expect(readCreditSummary({
      consumed: 30,
      recharged: 700,
      usageCount: 1,
      consumption: [{ id: 'request-used', amount: 30, createdAt: '2026-11-18T15:40:00.000Z', model: 'demo-chat' }],
      recharge: [{ id: 'signup-1', amount: 600, createdAt: '2026-11-18T15:00:00.000Z', kind: 'signup' }],
      daily: [{ date: '2026-11-18', consumed: 30, recharged: 700, count: 1 }],
      hourly: [{ hour: '2026-11-18T23:00', consumed: 30, recharged: 700, count: 1 }]
    })).toBeUndefined()
    expect(readCreditSummary({
      consumed: 30,
      recharged: 700,
      usageCount: 1,
      consumption: [{ id: 'request-used', amount: 30, createdAt: '2026-11-18T15:40:00.000Z', model: 'demo-chat' }],
      recharge: [{ id: 'signup-1', amount: 600, createdAt: '2026-11-18T15:00:00.000Z', kind: 'signup' }],
      daily: [{ date: '2026-11-18', consumed: 30, recharged: 700, count: 1 }]
    })).toEqual({
      consumed: 30,
      recharged: 700,
      usageCount: 1,
      consumption: [{ id: 'request-used', amount: 30, createdAt: '2026-11-18T15:40:00.000Z', model: 'demo-chat' }],
      recharge: [{ id: 'signup-1', amount: 600, createdAt: '2026-11-18T15:00:00.000Z', kind: 'signup' }],
      daily: [{ date: '2026-11-18', consumed: 30, recharged: 700, count: 1 }]
    })
    expect(readCreditSummary({ balance: 40 })).toBeUndefined()
    expect(readCreditSummary({
      consumed: 1,
      recharged: 1,
      usageCount: 0,
      consumption: [{ id: 'bad', amount: -1, createdAt: '2026-11-18T15:40:00.000Z' }],
      recharge: []
    })).toBeUndefined()
    expect(readCreditSummary({
      consumed: 1,
      recharged: 0,
      usageCount: 0,
      consumption: [],
      recharge: [],
      daily: [{ date: '2026-11-18', consumed: 1, recharged: 0, count: 0.5 }]
    })).toBeUndefined()
  })

  it('reads credit prices and ignores a listing price that is not a complete credit rate', () => {
    const models = readGatewayModels({
      data: [
        listed('priced', {
          name: 'Priced',
          pricing: {
            input_credits_per_million: 2500,
            output_credits_per_million: 10000,
            cache_credits_per_million: 250,
            cache_write_5m_credits_per_million: 3125,
            cache_write_1h_credits_per_million: 1.25,
            input_list_credits_per_million: 14000.5,
            output_list_credits_per_million: 10000,
            savings_ratio: 0.98,
            official_input_yuan_per_million: 14,
            long_context: { min_input_tokens: 272001, input: 2, output: 1.5, cache: 2, cache_write: 2 },
            peak: { multiplier: 0.15, weekdays: [0, 4], windows: [['01:00', '04:00']] },
            ignored: true
          }
        }),
        listed('gemini-3.8-flash', {
          name: 'Gemini 3.8 Flash',
          pricing: {
            // Gateway already applied the 0.15 multiplier; desktop only accepts whole credits.
            input_credits_per_million: 15,
            output_credits_per_million: 60,
            cache_credits_per_million: 2,
            input_list_credits_per_million: 100,
            output_list_credits_per_million: 400,
            savings_ratio: 0.85
          }
        }),
        listed('fractional', {
          pricing: {
            input_credits_per_million: 15.1,
            output_credits_per_million: 60
          }
        }),
        listed('partial', { pricing: { input_credits_per_million: 1 } }),
        listed('plain')
      ]
    })
    expect(models.map(model => ({ id: model.id, price: model.price }))).toEqual([
      {
        id: 'priced',
        price: {
          inputPerMillion: 2500,
          outputPerMillion: 10000,
          cachePerMillion: 250,
          cacheWrite5mPerMillion: 3125,
          savingsRatio: 0.98,
          longContext: { minInputTokens: 272001, input: 2, output: 1.5, cache: 2, cacheWrite: 2 },
          peak: { multiplier: 0.15, weekdays: [0, 4], windows: [['01:00', '04:00']] }
        }
      },
      {
        id: 'gemini-3.8-flash',
        price: {
          inputPerMillion: 15,
          outputPerMillion: 60,
          cachePerMillion: 2,
          listInputPerMillion: 100,
          listOutputPerMillion: 400,
          savingsRatio: 0.85
        }
      },
      { id: 'fractional', price: undefined },
      { id: 'partial', price: undefined },
      { id: 'plain', price: undefined }
    ])
  })

  it('mounts the account plugin in both product patches and refuses removal', async () => {
    expect(buildDesktopProductPatch()).toContain('name: dsh-taichi-account')
    expect(DESKTOP_SAFE_PRODUCT_PATCH).toContain('name: dsh-taichi-account')
    expect(buildDesktopProductPatch()).toContain('name: dsh-taichi-web')
    expect(DESKTOP_SAFE_PRODUCT_PATCH).toContain('name: dsh-taichi-web')
    const home = await mkdtemp(join(tmpdir(), 'dsh-account-'))
    directories.push(home)
    await expect(validatePluginSwitch(home, ACCOUNT_PLUGIN_NAME, false)).rejects.toThrow(/cannot be disabled/u)
    await setHostPluginEnabled(home, ACCOUNT_PLUGIN_NAME, false)
    expect(await readDisabledHostPlugins(home)).not.toContain(ACCOUNT_PLUGIN_NAME)
  })

  it('keeps other model providers while installing the gateway provider', async () => {
    const source = `- id: custom
  config:
    root: !!js dshHomePath('kept')
- id: llm-pi-ai
  name: "@deepseek-ai/dsh-llm-pi-ai"
  config:
    providers:
      own:
        api: openai-completions
        baseURL: https://example.test/v1
`
    const disabled = stripDisabledAccountRows(`- id: ${ACCOUNT_PLUGIN_NAME}\n  disabled: true\n${source}`)
    expect(disabled.text).not.toContain(ACCOUNT_PLUGIN_NAME)
    expect(disabled.text).toContain('dshHomePath')
    const merged = ensureTaichiProvider(source, {
      baseURL: 'https://gateway.test/v1',
      models: [{ id: 'demo-chat', name: 'demo-chat', contextWindow: 200_000, maxTokens: 8192 }]
    })
    expect(merged.text).toContain('apiKeyEnv: TAICHI_GATEWAY_ACCESS_TOKEN')
    expect(merged.text).toContain('streamIdleTimeoutMs: 300000')
    expect(merged.text).toContain('maxRetries: 2')
    expect(merged.text).toContain('TRANSPORT')
    expect(merged.text).not.toMatch(/retryableCodes:[\s\S]*?\bTIMEOUT\b/)
    expect(merged.text).toContain(ACCOUNT_ACCESS_ENV)
    expect(merged.text).toContain('baseURL: https://example.test/v1')
    expect(merged.text).toContain('baseURL: https://gateway.test/v1')
    expect(merged.text).toContain("dshHomePath('kept')")
  })

  it('stores only a sealed refresh token and writes the provider after login', async () => {
    const home = await mkdtemp(join(tmpdir(), 'dsh-account-session-'))
    directories.push(home)
    const profile = join(home, 'profile')
    const store = new AccountSessionStore(join(home, 'account-session.json'), box)
    await store.write({ refreshToken: 'refresh-secret', email: 'owner@example.com' })
    const onDisk = await readFile(join(home, 'account-session.json'), 'utf8')
    expect(onDisk).not.toContain('refresh-secret')
    expect(await store.read()).toEqual({ refreshToken: 'refresh-secret', email: 'owner@example.com' })

    const calls: string[] = []
    const fetchImpl: typeof fetch = async (input, init) => {
      const url = String(input)
      calls.push(url)
      const body = JSON.parse(String(init?.body ?? '{}')) as { refreshToken?: string }
      if (url.endsWith('/login')) {
        return new Response(JSON.stringify({ accessToken: 'access-secret', refreshToken: 'refresh-next' }), { status: 200 })
      }
      if (url.endsWith('/refresh')) {
        expect(body.refreshToken).toBe('refresh-next')
        return new Response(JSON.stringify({ accessToken: 'access-host', refreshToken: 'refresh-host' }), { status: 200 })
      }
      if (url.endsWith('/models')) return new Response(JSON.stringify({ data: [listed('demo-chat', {
        name: 'Demo Chat',
        architecture: { input_modalities: ['text', 'image', 'file'] },
        reasoning: { mandatory: false, supported_efforts: ['high', 'none'], default_effort: 'none', default_enabled: false }
      })] }), { status: 200 })
      if (url.endsWith('/balance')) return new Response(JSON.stringify({ balance: 40 }), { status: 200 })
      return new Response('{}', { status: 404 })
    }
    const account = new DesktopAccountService({
      gatewayUrl: 'https://gateway.test',
      sessionFile: join(home, 'account-session.json'),
      profileDir: profile,
      secretBox: box,
      hostReady: () => true,
      fetchImpl
    })
    const status = await account.login('owner@example.com', 'correct-horse')
    expect(status.signedIn).toBe(true)
    expect(status.needsRestart).toBe(true)
    expect(status.balance).toBe(40)
    expect(status.models).toEqual([{ id: 'demo-chat', name: 'Demo Chat' }])
    const patch = await readFile(join(profile, 'cordis.patch.yml'), 'utf8')
    expect(patch).toContain('https://gateway.test/v1')
    expect(patch).toContain('demo-chat')
    expect(patch).toContain('contextWindow: 200000')
    expect(patch).toContain('maxTokens: 8192')
    expect(patch).toContain('image')
    expect(patch).toContain('thinkingFormat: openrouter')
    expect(patch).toContain('off: none')
    expect(patch).toContain('reasoning: off')
    expect(patch).not.toContain('1000000')
    expect(patch).not.toContain('128000')
    expect(patch).not.toContain('access-secret')
    const prepared = await account.prepareHost()
    expect(prepared).toEqual({ TAICHI_GATEWAY_ACCESS_TOKEN: 'access-host' })
    expect(calls.some(url => url.endsWith('/refresh'))).toBe(true)
    await restoreBuiltinAccount(profile)
  })

  it('reports accepted mail steps, check-in, and a restart after sign-out', async () => {
    const home = await mkdtemp(join(tmpdir(), 'dsh-account-flow-'))
    directories.push(home)
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input)
      if (url.endsWith('/register') || url.endsWith('/verify') || url.endsWith('/password-reset')) {
        return new Response(null, { status: 202 })
      }
      if (url.endsWith('/login')) {
        return new Response(JSON.stringify({ accessToken: 'access', refreshToken: 'refresh' }), { status: 200 })
      }
      if (url.endsWith('/models')) return new Response(JSON.stringify({ data: [listed('demo-chat')] }), { status: 200 })
      if (url.endsWith('/balance')) return new Response(JSON.stringify({ balance: 40 }), { status: 200 })
      if (url.endsWith('/check-in')) return new Response(JSON.stringify({ balance: 41 }), { status: 200 })
      if (url.endsWith('/logout')) return new Response(null, { status: 204 })
      return new Response('{}', { status: 404 })
    }
    const account = new DesktopAccountService({
      gatewayUrl: 'https://gateway.test',
      sessionFile: join(home, 'account-session.json'),
      profileDir: join(home, 'profile'),
      secretBox: box,
      hostReady: () => true,
      fetchImpl
    })
    const registered = await account.register('owner@example.com', 'correct-horse')
    expect(registered).toMatchObject({ signedIn: false, message: 'accepted' })
    const verified = await account.verify('123456')
    expect(verified.message).toBe('accepted')
    const reset = await account.requestPasswordReset('owner@example.com')
    expect(reset.message).toBe('accepted')
    const confirmed = await account.confirmPasswordReset('123456', 'new-horse')
    expect(confirmed.message).toBe('accepted')
    const signedIn = await account.login('owner@example.com', 'new-horse')
    expect(signedIn.models).toEqual([{ id: 'demo-chat', name: 'demo-chat' }])
    const checked = await account.checkIn()
    expect(checked).toMatchObject({
      signedIn: true,
      balance: 41,
      message: 'checked_in',
      models: [{ id: 'demo-chat', name: 'demo-chat' }],
      checkedIn: true,
      profile: { models: 'ready', balance: 'ready' }
    })
    const signedOut = await account.logout()
    expect(signedOut).toMatchObject({
      signedIn: false,
      needsRestart: true,
      message: 'restart_to_sign_out',
      email: '',
      balance: null,
      models: []
    })
  })

  it('reports a rejected code separately from a gateway rate limit or a failed request', async () => {
    const home = await mkdtemp(join(tmpdir(), 'dsh-account-code-'))
    directories.push(home)
    let verifyCalls = 0
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input)
      if (url.endsWith('/verify')) {
        verifyCalls += 1
        if (verifyCalls === 1) return Response.json({ error: 'token_expired' }, { status: 400 })
        if (verifyCalls === 2) return Response.json({ error: 'rate_limited' }, { status: 429 })
        throw new TypeError('fetch failed')
      }
      if (url.endsWith('/password-reset')) return Response.json({ error: 'invalid_token' }, { status: 400 })
      return new Response('{}', { status: 404 })
    }
    const account = new DesktopAccountService({
      gatewayUrl: 'https://gateway.test',
      sessionFile: join(home, 'account-session.json'),
      profileDir: join(home, 'profile'),
      secretBox: box,
      fetchImpl
    })
    expect((await account.verify('000000')).message).toBe('code_rejected')
    expect((await account.verify('000000')).message).toBe('rate_limited')
    expect((await account.confirmPasswordReset('000000', 'new-horse-1')).message).toBe('code_rejected')
    await expect(account.verify('000000')).rejects.toThrow(/request failed/u)
  })

  it('surfaces an unregistered email when a password reset is requested', async () => {
    const home = await mkdtemp(join(tmpdir(), 'dsh-account-missing-'))
    directories.push(home)
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input)
      if (url.endsWith('/password-reset')) return Response.json({ error: 'email_not_registered' }, { status: 404 })
      return new Response('{}', { status: 404 })
    }
    const account = new DesktopAccountService({
      gatewayUrl: 'https://gateway.test',
      sessionFile: join(home, 'account-session.json'),
      profileDir: join(home, 'profile'),
      secretBox: box,
      fetchImpl
    })
    expect((await account.requestPasswordReset('missing@example.com')).message).toBe('email_not_registered')
  })

  it('does not ask for a restart when sign-out happens before the host is running', async () => {
    const home = await mkdtemp(join(tmpdir(), 'dsh-account-idle-'))
    directories.push(home)
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input)
      if (url.endsWith('/login')) {
        return new Response(JSON.stringify({ accessToken: 'access', refreshToken: 'refresh' }), { status: 200 })
      }
      if (url.endsWith('/models')) return new Response(JSON.stringify({ data: [] }), { status: 200 })
      if (url.endsWith('/balance')) return new Response(JSON.stringify({ balance: 1 }), { status: 200 })
      if (url.endsWith('/logout')) return new Response(null, { status: 204 })
      return new Response('{}', { status: 404 })
    }
    const account = new DesktopAccountService({
      gatewayUrl: 'https://gateway.test',
      sessionFile: join(home, 'account-session.json'),
      profileDir: join(home, 'profile'),
      secretBox: box,
      hostReady: () => false,
      fetchImpl
    })
    await account.login('owner@example.com', 'correct-horse')
    const signedOut = await account.logout()
    expect(signedOut.needsRestart).toBe(false)
    expect(signedOut.message).toBe('')
    expect(signedOut.signedIn).toBe(false)
  })

  it('does not install a model that omits its real context or output limit', async () => {
    const home = await mkdtemp(join(tmpdir(), 'dsh-account-incomplete-'))
    directories.push(home)
    const profile = join(home, 'profile')
    const fetchImpl: typeof fetch = async (input) => {
      const url = String(input)
      if (url.endsWith('/login')) {
        return new Response(JSON.stringify({ accessToken: 'access', refreshToken: 'refresh' }), { status: 200 })
      }
      if (url.endsWith('/models')) {
        return new Response(JSON.stringify({ data: [
          { id: 'bare' },
          { id: 'context-only', context_length: 200000 },
          listed('kept', { architecture: { input_modalities: ['text'] } })
        ] }), { status: 200 })
      }
      if (url.endsWith('/balance')) return new Response(JSON.stringify({ balance: 4 }), { status: 200 })
      return new Response('{}', { status: 404 })
    }
    const account = new DesktopAccountService({
      gatewayUrl: 'https://gateway.test',
      sessionFile: join(home, 'account-session.json'),
      profileDir: profile,
      secretBox: box,
      hostReady: () => true,
      fetchImpl
    })
    const status = await account.login('owner@example.com', 'correct-horse')
    expect(status.models).toEqual([{ id: 'kept', name: 'kept' }])
    const patch = await readFile(join(profile, 'cordis.patch.yml'), 'utf8')
    expect(patch).toContain('id: kept')
    expect(patch).not.toContain('bare')
    expect(patch).not.toContain('context-only')
    expect(patch).not.toContain('1000000')
    expect(patch).not.toContain('128000')
    expect(patch).not.toContain('defaultContextWindow')
    expect(patch).not.toContain('defaultMaxTokens')
  })
})
