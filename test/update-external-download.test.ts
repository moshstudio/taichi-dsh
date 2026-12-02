import { afterEach, beforeEach, expect, it, vi } from 'vitest'

const EXTERNAL_FEED = 'https://cdn.example/desktop/releases'
const mocks = vi.hoisted(() => ({
  skipped: vi.fn(),
  catalog: vi.fn(),
  policy: vi.fn(),
  openExternal: vi.fn(),
  updater: {
    setFeedURL: vi.fn(),
    checkForUpdates: vi.fn(),
    downloadUpdate: vi.fn(),
    quitAndInstall: vi.fn(),
    on: vi.fn(),
    autoDownload: false,
    allowDowngrade: false,
    allowPrerelease: false,
    verifyUpdateCodeSignature: true
  }
}))

vi.mock('../src/main/update/version-catalog', async importOriginal => ({
  ...await importOriginal<object>(),
  fetchAvailableReleases: mocks.catalog
}))
vi.mock('../src/main/update/skipped-version', async importOriginal => ({
  ...await importOriginal<object>(),
  readSkippedVersion: mocks.skipped
}))
vi.mock('../src/main/desktop-service', () => ({ checkDesktopUpdate: mocks.policy }))
vi.mock('electron-updater', () => ({ default: { autoUpdater: mocks.updater } }))
vi.mock('electron', () => ({
  app: { isPackaged: true, getVersion: () => '0.8.0', getPath: () => '/nonexistent-desktop-test', isReady: () => true },
  BrowserWindow: { getAllWindows: () => [] },
  powerMonitor: { on: vi.fn(), removeListener: vi.fn() },
  ipcMain: { handle: vi.fn() },
  net: { fetch: vi.fn() },
  shell: { openExternal: mocks.openExternal }
}))

let manager: typeof import('../src/main/update/update-manager')

beforeEach(async () => {
  vi.resetModules()
  vi.clearAllMocks()
  vi.stubGlobal('process', Object.create(process, {
    platform: { value: 'darwin' },
    arch: { value: 'arm64' }
  }))
  mocks.skipped.mockReturnValue(undefined)
  mocks.catalog.mockResolvedValue([{ version: '0.7.0', tag: 'v0.7.0', archiveUrl: `${EXTERNAL_FEED}/0.7.0/` }])
  mocks.openExternal.mockResolvedValue(undefined)
  manager = await import('../src/main/update/update-manager')
  manager.startUpdateManager({ prepareToInstall: async () => {} })
})

afterEach(() => {
  manager.stopUpdateManager()
  vi.unstubAllGlobals()
})

it('disables Windows code-signature checks while macOS stays on the external download path', async () => {
  const verify: unknown = mocks.updater.verifyUpdateCodeSignature
  expect(typeof verify).toBe('function')
  if (typeof verify !== 'function') throw new Error('expected verifier')
  await expect(verify(['陌上网络'], 'update.exe')).resolves.toBeNull()
  mocks.policy.mockResolvedValue({
    updateAvailable: true,
    version: '0.9.0',
    feedUrl: `${EXTERNAL_FEED}/0.9.0/`
  })
  await manager.checkForUpdates(true)
  expect(mocks.updater.checkForUpdates).not.toHaveBeenCalled()
  expect(mocks.updater.setFeedURL).not.toHaveBeenCalled()
  expect(manager.getUpdateStatus()).toMatchObject({
    phase: 'available',
    delivery: 'external',
    availableVersion: '0.9.0'
  })
  await manager.downloadAvailableUpdate()
  expect(mocks.openExternal).toHaveBeenCalledWith(`${EXTERNAL_FEED}/0.9.0/taichi-dsh-mac-arm64.dmg`)
  expect(mocks.updater.downloadUpdate).not.toHaveBeenCalled()
  expect(mocks.updater.quitAndInstall).not.toHaveBeenCalled()
  expect(manager.getUpdateStatus().phase).toBe('external-download')
})

it('opens a historical macOS installer instead of downloading it in-app', async () => {
  await manager.installSpecificVersion('0.7.0')
  expect(mocks.catalog).toHaveBeenCalled()
  expect(mocks.openExternal).toHaveBeenCalledWith(`${EXTERNAL_FEED}/0.7.0/taichi-dsh-mac-arm64.dmg`)
  expect(mocks.updater.downloadUpdate).not.toHaveBeenCalled()
  expect(mocks.updater.quitAndInstall).not.toHaveBeenCalled()
  expect(manager.getUpdateStatus()).toMatchObject({ phase: 'external-download', availableVersion: '0.7.0' })
})

it('does not open a download for a version missing from the history index', async () => {
  await manager.installSpecificVersion('0.6.0')
  expect(mocks.openExternal).not.toHaveBeenCalled()
  expect(manager.getUpdateStatus().phase).toBe('error')
})
