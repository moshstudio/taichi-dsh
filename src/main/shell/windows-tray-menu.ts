import type { MenuItemConstructorOptions } from 'electron'
import { desktopMenuMessages } from './menu-messages'

/** Update snapshot needed to choose the tray update label. */
export interface TrayUpdateSnapshot {
  phase: string
  availableVersion?: string
}

export interface WindowsTrayMenuActions {
  show: () => void
  reloadUi: () => void
  quitAndRestart: () => void
  openSettings: () => void
  checkForUpdates: () => void
  quit: () => void
}

/** Prefer a concrete release label when one is already known. */
export function trayUpdateMenuLabel(locale: string, status: TrayUpdateSnapshot): string {
  const text = desktopMenuMessages(locale)
  const version = status.availableVersion?.trim()
  if (
    version !== undefined
    && version !== ''
    && (status.phase === 'available' || status.phase === 'downloading' || status.phase === 'downloaded')
  ) {
    return text.updateAvailable.replaceAll('{version}', version)
  }
  return text.update
}

/**
 * Windows tray context menu. Show / reload / full relaunch stay above settings
 * and updates; Exit stays last after a separator.
 */
export function buildWindowsTrayMenuTemplate(
  locale: string,
  showLabel: string,
  status: TrayUpdateSnapshot,
  actions: WindowsTrayMenuActions
): MenuItemConstructorOptions[] {
  const text = desktopMenuMessages(locale)
  return [
    { label: showLabel, click: actions.show },
    { label: text.reloadUi, click: actions.reloadUi },
    { label: text.quitAndRestart, click: actions.quitAndRestart },
    { type: 'separator' },
    { label: text.settings, click: actions.openSettings },
    { label: trayUpdateMenuLabel(locale, status), click: actions.checkForUpdates },
    { type: 'separator' },
    { label: text.exit, click: actions.quit }
  ]
}
