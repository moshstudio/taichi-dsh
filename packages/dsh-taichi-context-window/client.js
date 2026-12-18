/**
 * Model-menu row for the saved context window.
 * The native model name stays on the model row. This list row is rendered
 * after the model and reasoning cells.
 */

window.__ModuleLoader__.load({
  id: 'dsh-taichi-context-window',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const NS = 'taichi-context-window'
    const SLOT = 'conversation.input.model.options'
    const API_BASE = 'dsh-taichi-context-window/api'
    const CSS_MARKER = 'dsh-taichi-context-window'
    const EMPTY = Object.freeze({ current: null })

    const zh = {
      'row.label': '上下文窗口',
      'row.aria': '上下文窗口，当前 {value}，对此模型的所有对话生效',
      'row.pending': '读取中',
      'row.unknown': '跟随模型',
      'row.savedAboveCatalog': '已保存 {saved}，模型上限 {base}',
      'panel.title': '上下文窗口',
      'panel.scope': '此模型的所有对话',
      'option.default': '跟随模型默认值',
      'option.output': '最大输出 {value}',
      'option.disabled': '放不下压缩所需的消息',
      'panel.note': '保存在当前 Profile，对该服务商的此模型持续生效，适用于所有对话。另一插件的会话临时窗口不会写回这里。',
      'panel.loading': '读取中…',
      'panel.empty': '当前模型没有更小的可用档位。',
      'panel.error': '无法读取当前上下文窗口',
      'panel.failed': '切换失败',
      'panel.degraded': '已保存的设置无法读取，仍使用模型默认值。',
    }
    const en = {
      'row.label': 'Context window',
      'row.aria': 'Context window, currently {value}, saved for this model in every conversation',
      'row.pending': 'Loading',
      'row.unknown': 'Model default',
      'row.savedAboveCatalog': 'Saved {saved}, model limit {base}',
      'panel.title': 'Context window',
      'panel.scope': 'Every conversation on this model',
      'option.default': 'Follow the model default',
      'option.output': 'Max output {value}',
      'option.disabled': 'Not enough room for compaction',
      'panel.note': 'Saved in this Profile for this provider and model, across every conversation. A session-only window from another plugin is not written back here.',
      'panel.loading': 'Loading…',
      'panel.empty': 'No smaller size is available for the current model.',
      'panel.error': 'Could not read the current context window',
      'panel.failed': 'Could not change the context window',
      'panel.degraded': 'The saved setting could not be read. The model default is still in use.',
    }

    const CSS = `
.tcw_root{display:block;width:100%;min-width:0}
.tcw_cell{box-sizing:border-box;display:flex;align-items:center;gap:6px;width:auto;min-width:100%;height:34px;padding:0 8px;border:none;border-radius:var(--dsw-radius-md);background:transparent;color:var(--dsw-alias-label-primary);font:inherit;font-size:13px;line-height:20px;cursor:pointer;text-align:left;outline:none}
.tcw_cell:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}
.tcw_cell[data-locked="true"]{color:var(--dsw-alias-label-dimmed);cursor:default}
.tcw_label{flex:none;white-space:nowrap}
.tcw_value{flex:auto;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;text-align:right;color:var(--dsw-alias-label-tertiary)}
.tcw_chevron{flex:none;width:12px;height:12px;color:var(--dsw-alias-menu-icon)}
.tcw_list{display:flex;flex-direction:column;min-width:100%;min-height:0;overflow-x:hidden;overflow-y:auto}
.tcw_option{box-sizing:border-box;display:flex;align-items:center;gap:6px;width:auto;min-width:100%;min-height:34px;padding:5px 7px;border:none;border-radius:var(--dsw-radius-md);outline:none;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer}
.tcw_option:focus-visible{background:var(--dsw-alias-interactive-bg-hover)}
.tcw_option:disabled{color:var(--dsw-alias-label-dimmed);cursor:default}
.tcw_copy{display:flex;flex:1;flex-direction:column;min-width:0}
.tcw_name{overflow:hidden;color:inherit;font-size:13px;line-height:18px;font-weight:400;text-overflow:ellipsis;white-space:nowrap}
.tcw_meta{overflow:hidden;color:var(--dsw-alias-label-caption);font-size:11px;line-height:16px;text-overflow:ellipsis;white-space:nowrap}
.tcw_check{display:grid;place-items:center;flex:0 0 14px;width:14px;height:14px;color:var(--dsw-alias-label-primary)}
.tcw_check svg{width:14px;height:14px}
.tcw_status{padding:8px;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:18px}
.tcw_error{display:flex;align-items:flex-start;gap:6px;margin-bottom:3px;padding:6px 7px;border-radius:var(--dsw-radius-md);background:var(--dsw-alias-interactive-bg-hover-danger);color:var(--dsw-alias-state-error-primary);font-size:11px;line-height:16px}
@media (hover:hover){
  .tcw_cell:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
  .tcw_option:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover)}
}
@media (prefers-reduced-motion: reduce){.tcw_cell,.tcw_option{transition:none}}
`

    const CHEVRON = 'M4.3 2.3 8.9 7 4.3 11.7'
    const CHECK = 'M2.5 7.2 5.4 10.2 11.5 3.8'

    function glyph(path, className) {
      return h('svg', {
        viewBox: '0 0 14 14',
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.5,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        className,
        'aria-hidden': 'true',
      }, h('path', { d: path }))
    }

    function formatTokens(value) {
      if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0) return ''
      if (value % 1048576 === 0) return `${value / 1048576}M`
      if (value >= 1024) {
        const kilo = value / 1024
        return Number.isInteger(kilo) ? `${kilo}K` : `${kilo.toFixed(1)}K`
      }
      return String(value)
    }

    function pageBase() {
      try {
        const url = new URL(document.baseURI)
        url.search = ''
        url.hash = ''
        if (!url.pathname.endsWith('/')) url.pathname = url.pathname.slice(0, url.pathname.lastIndexOf('/') + 1)
        return url
      } catch {
        return new URL('/', window.location.origin)
      }
    }

    function apiUrl(resource, query) {
      const url = new URL(`${API_BASE}/${resource}`.replace(/^\/+/, ''), pageBase())
      if (query !== undefined) {
        for (const [key, value] of Object.entries(query)) url.searchParams.set(key, String(value))
      }
      return url.href
    }

    function fill(template, vars) {
      return template.replace(/\{(\w+)\}/g, (match, key) => (
        vars !== undefined && Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match
      ))
    }

    function ContextWindowOption(props) {
      const directory = props.directory
      const subscribe = React.useCallback((listener) => (
        directory && typeof directory.subscribe === 'function' ? directory.subscribe(listener) : () => {}
      ), [directory])
      const getSnapshot = React.useCallback(() => (
        directory && typeof directory.getSnapshot === 'function' ? directory.getSnapshot() : EMPTY
      ), [directory])
      const snapshot = React.useSyncExternalStore(subscribe, getSnapshot, getSnapshot)
      const current = snapshot && snapshot.current
      const providerId = typeof current?.provider === 'string' ? current.provider : ''
      const modelId = typeof current?.model === 'string' ? current.model : ''
      const [state, setState] = React.useState(null)
      const [open, setOpen] = React.useState(false)
      const [busy, setBusy] = React.useState(false)
      const [error, setError] = React.useState(null)
      const rootRef = React.useRef(null)
      const cellRef = React.useRef(null)
      const wasOpen = React.useRef(false)
      const translate = React.useCallback((key, vars) => {
        const template = typeof props.t === 'function' ? props.t(key) : key
        return fill(typeof template === 'string' ? template : key, vars)
      }, [props.t])

      const loadSignal = React.useRef(null)
      const load = React.useCallback(() => {
        if (providerId === '' || modelId === '') return
        loadSignal.current?.abort()
        const controller = new AbortController()
        loadSignal.current = controller
        fetch(apiUrl('state', { provider: providerId, model: modelId }), {
          credentials: 'same-origin',
          headers: { accept: 'application/json' },
          signal: controller.signal,
        }).then((response) => (
          response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))
        )).then((body) => {
          if (controller.signal.aborted) return
          if (body?.ok !== true) {
            setError(translate('panel.error'))
            return
          }
          setState(body)
          setError(null)
        }).catch((cause) => {
          if (controller.signal.aborted || cause?.name === 'AbortError') return
          setError(translate('panel.error'))
        })
      }, [providerId, modelId, translate])

      React.useEffect(() => {
        setState(null)
        setOpen(false)
        load()
        return () => loadSignal.current?.abort()
      }, [load])

      const finish = React.useCallback(() => {
        if (typeof props.dismiss === 'function') props.dismiss()
        else setOpen(false)
      }, [props.dismiss])

      const choose = React.useCallback(async (windowValue) => {
        if (busy || props.locked || providerId === '' || modelId === '') return
        const already = windowValue === null
          ? state?.applied !== true
          : state?.stored === windowValue
        if (already) {
          finish()
          return
        }
        setBusy(true)
        setError(null)
        try {
          const response = await fetch(apiUrl('set'), {
            method: 'POST',
            credentials: 'same-origin',
            headers: { accept: 'application/json', 'content-type': 'application/json' },
            body: JSON.stringify({ provider: providerId, model: modelId, window: windowValue }),
          })
          const body = await response.json().catch(() => null)
          if (!response.ok || body?.ok !== true) {
            throw new Error(typeof body?.error === 'string' ? body.error : `HTTP ${response.status}`)
          }
          setState(body)
          finish()
        } catch (cause) {
          const message = `${translate('panel.failed')}: ${cause instanceof Error ? cause.message : String(cause)}`
          setError(message)
          if (typeof props.reportFailure === 'function') props.reportFailure(message)
        } finally {
          setBusy(false)
        }
      }, [busy, props.locked, props.reportFailure, providerId, modelId, translate, state, finish])

      React.useLayoutEffect(() => {
        const root = rootRef.current
        if (!open || root === null) return undefined
        const menu = root.closest('[role="menu"]')
        if (!(menu instanceof HTMLElement)) return undefined
        const hidden = []
        const hide = (child) => {
          if (!(child instanceof HTMLElement) || hidden.some((item) => item.child === child)) return
          const controls = child instanceof HTMLButtonElement ? [child] : [...child.querySelectorAll('button')]
          if (controls.length === 0 && child.getAttribute('aria-hidden') === 'true') return
          hidden.push({
            child,
            display: child.style.display,
            priority: child.style.getPropertyPriority('display'),
            controls: controls.map((control) => ({ control, disabled: control.disabled })),
          })
          // Author `display: flex` beats the hidden attribute, so the inline
          // priority has to win or the model and effort rows stay on this page.
          child.style.setProperty('display', 'none', 'important')
          for (const control of controls) control.disabled = true
        }
        let node = root
        while (node !== menu && node.parentElement !== null) {
          for (const child of node.parentElement.children) {
            if (child !== node) hide(child)
          }
          node = node.parentElement
        }
        return () => {
          for (const item of hidden) {
            if (item.display === '') item.child.style.removeProperty('display')
            else item.child.style.setProperty('display', item.display, item.priority)
            for (const control of item.controls) control.control.disabled = control.disabled
          }
        }
      }, [open])

      React.useEffect(() => {
        if (open) {
          const selected = rootRef.current?.querySelector('[role="menuitemradio"][aria-checked="true"]:not([disabled])')
            ?? rootRef.current?.querySelector('[role="menuitemradio"]:not([disabled])')
          if (selected instanceof HTMLElement) selected.focus()
        } else if (wasOpen.current) {
          cellRef.current?.focus()
        }
        wasOpen.current = open
      }, [open, state])

      const holdFocus = (event) => {
        if (event.target instanceof Element && event.target.closest('button') !== null) event.preventDefault()
      }
      const effectiveLabel = formatTokens(state?.effective)
      const valueText = state === null && error === null
        ? translate('row.pending')
        : effectiveLabel === '' ? translate('row.unknown') : effectiveLabel
      const savedAbove = state?.stored !== null && state?.stored !== undefined && state?.base !== null
        && state.stored > state.base
        ? translate('row.savedAboveCatalog', { saved: formatTokens(state.stored), base: formatTokens(state.base) })
        : ''
      const shown = [valueText, savedAbove].filter(Boolean).join(' · ')
      const defaultWindow = formatTokens(state?.base)
      const defaultOutput = typeof state?.defaultMaxTokens === 'number'
        ? translate('option.output', { value: formatTokens(state.defaultMaxTokens) })
        : ''
      const defaultDetail = [defaultWindow, defaultOutput].filter(Boolean).join(' · ')
      const presets = Array.isArray(state?.presets) ? state.presets : []

      const optionRow = (key, checked, disabled, label, meta, onPick) => h('button', {
        type: 'button',
        key,
        className: 'tcw_option',
        role: 'menuitemradio',
        title: meta === '' ? undefined : meta,
        'aria-checked': checked ? 'true' : 'false',
        disabled: disabled || busy,
        onMouseDown: holdFocus,
        onClick: () => {
          if (disabled || busy) return
          void onPick()
        },
      },
        h('span', { className: 'tcw_copy' },
          h('span', { className: 'tcw_name' }, label),
          meta === '' ? null : h('span', { className: 'tcw_meta' }, meta),
        ),
        h('span', { className: 'tcw_check' }, checked ? glyph(CHECK, 'tcw_mark') : null),
      )

      return h('div', {
        ref: rootRef,
        className: 'tcw_root',
        onKeyDown: open ? (event) => {
          const back = event.key === 'Escape' || event.key === 'ArrowLeft'
            || (event.key === 'Tab' && event.shiftKey)
          if (!back) return
          event.preventDefault()
          event.stopPropagation()
          setOpen(false)
        } : undefined,
      }, open
        ? h('div', {
          className: 'tcw_list',
          role: 'group',
          'aria-label': translate('panel.title'),
        },
          state?.degraded === true ? h('div', { className: 'tcw_error' }, translate('panel.degraded')) : null,
          error === null ? null : h('div', { className: 'tcw_error', role: 'alert' }, error),
          state === null && error === null ? h('div', { className: 'tcw_status' }, translate('panel.loading')) : null,
          state !== null && presets.length === 0 ? h('div', { className: 'tcw_status' }, translate('panel.empty')) : null,
          optionRow('default', state?.applied !== true, false, translate('option.default'), defaultDetail, () => choose(null)),
          ...presets.map((preset) => optionRow(
            String(preset.window),
            state?.stored === preset.window,
            preset.enabled === false,
            formatTokens(preset.window),
            preset.enabled === false
              ? translate('option.disabled')
              : (typeof preset.maxTokens === 'number'
                ? translate('option.output', { value: formatTokens(preset.maxTokens) })
                : ''),
            () => choose(preset.window),
          )),
        )
        : h('button', {
          ref: cellRef,
          type: 'button',
          className: 'tcw_cell',
          role: 'menuitem',
          'aria-haspopup': 'true',
          'aria-expanded': 'false',
          'aria-label': translate('row.aria', { value: valueText }),
          'data-locked': props.locked ? 'true' : 'false',
          disabled: props.locked === true,
          onMouseDown: holdFocus,
          onClick: (event) => {
            event.preventDefault()
            if (props.locked) return
            setOpen(true)
          },
        },
          h('span', { className: 'tcw_label' }, translate('row.label')),
          h('span', { className: 'tcw_value' }, shown),
          glyph(CHEVRON, 'tcw_chevron'),
        ))
    }

    return {
      inject: ['slots', 'locale', 'modelDirectories'],
      apply(ctx) {
        ctx.effect(() => {
          let style = document.querySelector(`style[data-plugin-css="${CSS_MARKER}"]`)
          const created = style === null
          if (style === null) {
            style = document.createElement('style')
            style.dataset.pluginCss = CSS_MARKER
            document.head.appendChild(style)
          }
          style.textContent = CSS
          return () => {
            if (created) style.remove()
          }
        }, 'taichi-context-window: styles')
        ctx.effect(() => ctx.locale.register(NS, { zh, en }), 'taichi-context-window: dictionaries')
        ctx.slots.inject(SLOT, () => ctx.slots.register({
          name: SLOT,
          id: 'taichi-context-window',
          locale: NS,
          priority: -100,
          inject: (sessionId) => ({
            sessionId,
            directory: ctx.modelDirectories.directoryFor(sessionId).store,
            t: ctx.locale.bind(NS),
          }),
        }, ContextWindowOption))
      },
    }
  },
})
