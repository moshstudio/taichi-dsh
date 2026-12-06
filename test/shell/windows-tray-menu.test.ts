import { describe, expect, it, vi } from 'vitest'
import { buildWindowsTrayMenuTemplate, trayUpdateMenuLabel } from '../../src/main/shell/windows-tray-menu'

describe('Windows tray menu', () => {
  it('orders show, reload, quit-and-restart, settings, updates, then exit', () => {
    const actions = {
      show: vi.fn(),
      reloadUi: vi.fn(),
      quitAndRestart: vi.fn(),
      openSettings: vi.fn(),
      checkForUpdates: vi.fn(),
      quit: vi.fn()
    }
    const menu = buildWindowsTrayMenuTemplate('zh', '显示 太极-dsh', { phase: 'idle' }, actions)
    expect(menu.map(item => item.type === 'separator' ? '—' : item.label)).toEqual([
      '显示 太极-dsh',
      '重新加载界面',
      '退出并重启',
      '—',
      '设置',
      '检查更新…',
      '—',
      '退出'
    ])
    menu[0]?.click?.(undefined as never, undefined as never, undefined as never)
    menu[1]?.click?.(undefined as never, undefined as never, undefined as never)
    menu[2]?.click?.(undefined as never, undefined as never, undefined as never)
    menu[4]?.click?.(undefined as never, undefined as never, undefined as never)
    menu[5]?.click?.(undefined as never, undefined as never, undefined as never)
    menu[7]?.click?.(undefined as never, undefined as never, undefined as never)
    expect(actions.show).toHaveBeenCalledOnce()
    expect(actions.reloadUi).toHaveBeenCalledOnce()
    expect(actions.quitAndRestart).toHaveBeenCalledOnce()
    expect(actions.openSettings).toHaveBeenCalledOnce()
    expect(actions.checkForUpdates).toHaveBeenCalledOnce()
    expect(actions.quit).toHaveBeenCalledOnce()
  })

  it('switches the update row to the discovered version while an offer is live', () => {
    expect(trayUpdateMenuLabel('zh', { phase: 'available', availableVersion: '0.4.4' })).toBe('发现新版本 0.4.4')
    expect(trayUpdateMenuLabel('en', { phase: 'downloaded', availableVersion: '1.2.0' })).toBe('Update 1.2.0 Available')
    expect(trayUpdateMenuLabel('zh', { phase: 'up-to-date' })).toBe('检查更新…')
    expect(trayUpdateMenuLabel('en', { phase: 'checking' })).toBe('Check for Updates…')
  })
})
