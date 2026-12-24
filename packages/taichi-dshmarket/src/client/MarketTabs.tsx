/**
 * The tab bodies of the Market section other than Installed: Backup, Discover, Favorites, Themes and Blocked, plus the "market gone" notice.
 */

import { Button, Input, Menu } from '@deepseek-ai/dsh-client-ui-primitives'
import { useEffect, useLayoutEffect, useMemo, useState } from 'react'
import css from './Market.module.css'
import secondary from './MarketSecondary.module.css'
import { IconCloseOutline16 } from './icons.ts'
import {
  IconChevronDownOutline14,
  IconChevronUpOutline14,
  IconDownloadOutline16,
  IconFolderOpen16,
  IconFullscreenOutline16,
  IconLinkOutline14,
} from './icons.ts'
import { api, categoryLabel, formatCount, orderedCategories, themeSwatch } from './market-data.ts'
import { SearchInput } from './SearchInput.tsx'
import { MarketLogo } from './MarketLogo.tsx'
import { EmptyResults, FilterMenu, LoadMore, Pager } from './MarketListControls.tsx'
import { CatalogGrid } from './MarketLayout.tsx'
import type { MarketStateCtx } from './market-state.tsx'
import type { MarketInstallCtx } from './market-install.ts'
import type { MarketGroupsBackupCtx } from './market-groups-backup.ts'
import type { MarketRenderCtx } from './market-render.tsx'
import type { MarketSyncCtx } from './market-sync.ts'
import type { MarketOperationsCtx } from './market-operations.ts'
import type { MarketSectionProps } from './market-types.ts'
import { useAiSearch } from './AiSearch.tsx'
import { AiRecommend } from './AiRecommend.tsx'
import { DiscoverStrip } from './DiscoverStrip.tsx'
import store from './DiscoverStore.module.css'
import { ActiveFilters, CategoryRail } from './CategoryRail.tsx'
import { RECOMMENDED_CATEGORY } from './discover-teasers.ts'

type MarketGoneNoticeCtx = { props: MarketSectionProps }
  & Pick<MarketStateCtx, 'reconnecting' | 'setReconnectRound' | 't'>

const HOST_FILTER_NOTE_KEY = 'taichi-dshm-host-filter-note-closed'

/**
 * How many incompatible plugins the compatibility filter hid on this page.
 * Closing it is remembered: the filter itself stays switchable under Filter,
 * so the count is never the only way to know it is on.
 */
function HostFilterNote({ text, t }: { text: string; t: (key: 'dismissNotice') => string }) {
  const [closed, setClosed] = useState(() => {
    try { return localStorage.getItem(HOST_FILTER_NOTE_KEY) === '1' } catch { return false }
  })
  if (closed) return null
  return (
    <div className={`${css.hostFilterNote} ${css.hostFilterNoteRow}`}>
      <span>{text}</span>
      <button
        type="button"
        className={css.bannerClose}
        aria-label={t('dismissNotice')}
        title={t('dismissNotice')}
        onClick={() => {
          setClosed(true)
          try { localStorage.setItem(HOST_FILTER_NOTE_KEY, '1') } catch { /* storage unavailable */ }
        }}
      ><IconCloseOutline16 size={12} /></button>
    </div>
  )
}

export function MarketGoneNotice({ c }: { c: MarketGoneNoticeCtx }) {
  const { reconnecting, setReconnectRound, t } = c
  return (
    <div className={css.empty} role="alert">
      <div><b>{t('marketGoneTitle')}</b></div>
      <div className={css.spec}>{t('marketGoneBody')}</div>
      {reconnecting
        ? <div className={css.spec}>{t('marketGoneReconnecting')}</div>
        : (
            <div>
              <Button variant="outline" size="sm" onClick={() => setReconnectRound(round => round + 1)}>
                {t('marketGoneReconnect')}
              </Button>
            </div>
          )}
    </div>
  )
}


type BackupTabCtx = { props: MarketSectionProps }
  & Pick<MarketStateCtx,
    'autoBackup' | 'backupBusy' | 'fileInputRef' | 'gistBusy' | 'gistId' | 'gistMessage' |
    'gistMode' | 'gistOk' | 'gistResult' | 'gistToken' | 'presetOpen' | 'rememberPassword' |
    'setAutoBackup' | 'setBackupMessage' | 'setGistId' | 'setGistMode' | 'setGistToken' |
    'setPresetOpen' | 'setRememberPassword' | 'setWebdavNeedsPassword' | 'setWebdavPassword' |
    'setWebdavSaved' | 'setWebdavUrl' | 'setWebdavUser' | 't' | 'webdavNeedsPassword' |
    'webdavPassword' | 'webdavUrl' | 'webdavUser'>
  & Pick<MarketInstallCtx, 'downloadFile'>
  & Pick<MarketGroupsBackupCtx,
    'openExportPicker' | 'previewBackup' | 'runGist' | 'runWebdav'>
  & Pick<MarketRenderCtx, 'labelledCheckbox'>

export function BackupTab({ c }: { c: BackupTabCtx }) {
  const {
    autoBackup, backupBusy, downloadFile, fileInputRef, gistBusy, gistId, gistMessage, gistMode,
    gistOk, gistResult, gistToken, labelledCheckbox, openExportPicker, presetOpen, previewBackup,
    rememberPassword, runGist, runWebdav, setAutoBackup, setBackupMessage, setGistId, setGistMode,
    setGistToken, setPresetOpen, setRememberPassword, setWebdavNeedsPassword, setWebdavPassword,
    setWebdavSaved, setWebdavUrl, setWebdavUser, t, webdavNeedsPassword, webdavPassword, webdavUrl,
    webdavUser,
  } = c
  return (
    <div className={css.backupGrid}>
      <section className={css.backupCard}>
        <h3>{t('backupLocal')}</h3>
        <p>{t('backupHint')}</p>
        <div className={css.backupActions}>
          <Button
            variant="primary"
            size="sm"
            icon={<IconDownloadOutline16 size={14} />}
            disabled={backupBusy}
            onClick={() => downloadFile(api('/taichi-dsh-market/backup'), 'dsh-profile-backup.json', t('backupExportFailed') + '：')}
          >{backupBusy ? t('backupWorking') : t('backupDownload')}</Button>
          <Button
            variant="outline"
            size="sm"
            icon={<IconFolderOpen16 size={14} />}
            disabled={backupBusy}
            onClick={() => fileInputRef.current?.click()}
          >{backupBusy ? t('backupWorking') : t('backupImport')}</Button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className={css.hiddenFile}
            tabIndex={-1}
            aria-hidden="true"
            disabled={backupBusy}
            onChange={event => {
              const file = event.currentTarget.files?.[0]
              event.currentTarget.value = ''
              if (file !== undefined) file.text().then(text => previewBackup(JSON.parse(text))).catch(error => setBackupMessage(String(error)))
            }}
          />
        </div>
        <p className={css.backupWarn}>{t('credsWarning')}</p>
      </section>
      <details className={secondary.disclosure} onToggle={event => {
        if (!event.currentTarget.open) setPresetOpen(false)
      }}>
        <summary>
          {t('webdav')}
          {webdavNeedsPassword && <span className={secondary.disclosureWarning}>{t('webdavAutoBackupPaused')}</span>}
        </summary>
        <div className={secondary.backupForm}>
        <Menu
          open={presetOpen}
          onClose={() => setPresetOpen(false)}
          onSelect={id => {
            const urls: Record<string, string> = {
              jianguoyun: 'https://dav.jianguoyun.com/dav/dsh-profile-backup.json',
              koofr: 'https://app.koofr.net/dav/Koofr/dsh-profile-backup.json',
              nextcloud: 'https://nextcloud.example/remote.php/dav/files/USERNAME/dsh-profile-backup.json',
            }
            if (urls[id] !== undefined) setWebdavUrl(urls[id]!)
          }}
          align="start"
          anchor={(
            <Button
              variant="outline"
              size="sm"
              icon={<IconChevronDownOutline14 size={14} />}
              onClick={() => setPresetOpen(o => !o)}
            >{t('webdavPreset')}</Button>
          )}
          items={[
            { id: 'custom', label: t('webdavPreset') },
            { id: 'jianguoyun', label: '坚果云 / Nutstore' },
            { id: 'koofr', label: 'Koofr' },
            { id: 'nextcloud', label: 'Nextcloud' },
          ]}
        />
        <Input className={css.backupInput} icon={<IconLinkOutline14 size={14} />} type="url" value={webdavUrl} placeholder={t('webdavUrl')} onChange={e => setWebdavUrl(e.target.value)} />
        {/* The field had a placeholder and nothing else, so "is this a
            folder or a file?" was answered only by trying it — and a
            reporter who read it as a folder expected the market to
            name the file (#868). Name the shape, and say why the
            name has to stay put: restore looks for that same one. */}
        <p>{t('webdavPathHint')}</p>
        <Input className={css.backupInput} autoComplete="username" value={webdavUser} placeholder={t('webdavUser')} onChange={e => setWebdavUser(e.target.value)} />
        <Input className={css.backupInput} type="password" autoComplete="current-password" value={webdavPassword} placeholder={t('webdavPassword')} onChange={e => { setWebdavPassword(e.target.value); if (e.target.value !== '') setWebdavNeedsPassword(false) }} />
        {labelledCheckbox({
          label: t('webdavRemember'),
          checked: rememberPassword,
          className: css.backupCheck,
          onChange: on => {
            setRememberPassword(on)
            const call = on
              ? (webdavPassword === '' ? null : { action: 'remember', url: webdavUrl.trim(), username: webdavUser, password: webdavPassword })
              : { action: 'forget' }
            if (call === null) return
            fetch(api('/taichi-dsh-market/webdav'), { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(call) })
              .then(() => setWebdavSaved(on ? { remembered: true, url: webdavUrl.trim(), username: webdavUser } : { remembered: false }))
              .catch(() => { /* the next upload carries the choice again */ })
          },
        })}
        <div className={css.backupActions}>
          <Button variant="primary" size="sm" disabled={backupBusy || webdavUrl.trim() === ''} onClick={() => runWebdav('backup')}>{backupBusy ? t('backupWorking') : t('webdavUpload')}</Button>
          <Button variant="outline" size="sm" disabled={backupBusy || webdavUrl.trim() === ''} onClick={() => runWebdav('restore')}>{t('webdavRestore')}</Button>
        </div>
        {labelledCheckbox({
          label: t('autoBackup'),
          checked: autoBackup,
          className: css.backupCheck,
          onChange: setAutoBackup,
        })}
        <p>{t('webdavNote')}</p>
        </div>
      </details>
      <details className={secondary.disclosure}>
        <summary>{t('gist')}</summary>
        <div className={secondary.backupForm}>
        <p>{t('gistNote')}</p>
        <Input
          className={css.backupInput}
          type="password"
          autoComplete="off"
          value={gistToken}
          placeholder={t('gistToken')}
          onChange={e => setGistToken(e.target.value)}
        />
        <Input
          className={css.backupInput}
          icon={<IconLinkOutline14 size={14} />}
          value={gistId}
          placeholder={t('gistId')}
          onChange={e => setGistId(e.target.value)}
        />
        <div className={css.backupActions}>
          <label className={css.backupCheck}>
            <input type="radio" name="gist-mode" checked={gistMode === 'update'} onChange={() => setGistMode('update')} />
            {t('gistModeUpdate')}
          </label>
          <label className={css.backupCheck}>
            <input type="radio" name="gist-mode" checked={gistMode === 'create'} onChange={() => setGistMode('create')} />
            {t('gistModeCreate')}
          </label>
        </div>
        <div className={css.backupActions}>
          <Button variant="outline" size="sm" disabled={gistBusy} onClick={() => runGist('verify')}>{gistBusy ? t('backupWorking') : t('gistVerify')}</Button>
          <Button variant="primary" size="sm" disabled={gistBusy || (gistMode === 'update' && gistId.trim() === '')} onClick={openExportPicker}>{gistBusy ? t('backupWorking') : t('gistExport')}</Button>
          <Button variant="outline" size="sm" disabled={gistBusy || gistId.trim() === ''} onClick={() => runGist('import')}>{t('gistImport')}</Button>
        </div>
        {gistResult !== null && (
          <p className={css.backupCheck}>
            <span>{t('gistCreated')}</span>{' '}
            <a className={css.src} href={gistResult.gistUrl} target="_blank" rel="noreferrer">{gistResult.gistUrl}</a>
          </p>
        )}
        {gistMessage !== null && (
          <div role={gistOk ? 'status' : 'alert'} className={gistOk ? css.backupMessage : css.backupWarn}>{gistMessage}</div>
        )}
        </div>
      </details>
    </div>
  )
}


type CatalogStatusCtx = Pick<MarketStateCtx, 'loadError' | 't'>
  & Pick<MarketSyncCtx, 'loadCatalog'>

function CatalogStatus({ c }: { c: CatalogStatusCtx }) {
  const { loadError, loadCatalog, t } = c
  if (loadError === null) {
    return <div className={css.loading}><span className={css.logoMark}><MarketLogo size={26} animated /></span>{t('loading')}</div>
  }
  return (
    <div className={css.empty}>
      <div>{t('catalogFailSummary')}</div>
      <details className={css.catalogFailDetail}>
        <summary>{t('loadFail')}</summary>
        <div className={css.err}>{loadError}</div>
      </details>
      <Button variant="outline" size="sm" className={css.retryBtn} onClick={() => { void loadCatalog() }}>
        {t('loadRetry')}
      </Button>
    </div>
  )
}

type DiscoverTabCtx = { props: MarketSectionProps } & CatalogStatusCtx
  & Pick<MarketStateCtx,
    'bodyRef' | 'cat' | 'catsWrapRef' | 'compatibleWithHost' | 'data' |
    'discoverSearchReset' | 'hostVersion' | 'lang' | 'q' | 'resetDiscoverSearch' |
    'setCat' | 'setCatsSentinel' | 'setCompatibleWithHost' | 'setQ' | 'setSortDir' |
    'setSortField' | 'setTimeRange' | 'sortDir' | 'sortField' | 'surface' |
    'timeRange' | 'visibleCats'>
  & Pick<MarketInstallCtx,
    'basePage' | 'changePageSize' | 'currentPage' | 'discoverMore' | 'goToPage' |
    'hostHiddenCount' |
    'hostUnavailableCount' | 'loadedHostPackages' | 'pageHostPackages' | 'pagePlugins' | 'pageSize' |
    'pluginsAll' | 'pluginsUnblocked' | 'recentPlugins' | 'recommendedView' | 'recommendPlugins' |
    'totalPages'>
  & Pick<MarketRenderCtx, 'categories' | 'discoverCard'>

export function DiscoverTab({ c }: { c: DiscoverTabCtx }) {
  const {
    basePage, bodyRef, cat, categories, catsWrapRef, changePageSize,
    compatibleWithHost, currentPage, data, discoverCard, discoverMore, discoverSearchReset, goToPage,
    hostHiddenCount, hostUnavailableCount, hostVersion, lang, loadError,
    loadedHostPackages, pageHostPackages, pagePlugins, pageSize, pluginsAll,
    pluginsUnblocked, q, recentPlugins, recommendedView, recommendPlugins,
    resetDiscoverSearch, setCat, setCatsSentinel, setCompatibleWithHost, setQ,
    setSortDir, setSortField, setTimeRange, sortDir, sortField,
    surface, t, timeRange, totalPages, visibleCats,
  } = c
  const [mode, setMode] = useState<'need' | 'recommend' | null>(null)
  const [draft, setDraft] = useState(q)
  const ai = useAiSearch(t)
  const search = (text: string) => {
    if (cat === RECOMMENDED_CATEGORY && text.trim()) setCat('all')
    setQ(text)
  }
  const closeAi = () => { ai.clear(); setMode(null); search(draft) }
  const selectCategory = (id: string) => {
    ai.clear(); setMode(null); setCat(id)
    if (id === RECOMMENDED_CATEGORY) {
      setQ(''); resetDiscoverSearch(n => n + 1); setTimeRange('all'); setSortField('downloads'); setSortDir('desc')
    }
  }
  const moveToCatalog = () => { if (cat === RECOMMENDED_CATEGORY) setCat('all') }
  const picks = useMemo(() => {
    if (!ai.picks || !data) return []
    const byUrl = new Map(data.plugins.map(p => [p.url, p]))
    return ai.picks.flatMap(pick => { const plugin = byUrl.get(pick.url); return plugin ? [{ plugin, why: pick.why }] : [] })
  }, [ai.picks, data])
  if (loadError !== null || data === null) return <CatalogStatus c={c} />
  const browse = <Button size="sm" variant="ghost" onClick={() => selectCategory('all')}>{t('browseAllPlugins')} →</Button>
  const clearSort = () => { setSortField('downloads'); setSortDir('desc') }
  const emptyAction = timeRange !== 'all' ? { label: t('timeAll'), run: () => setTimeRange('all') }
    : compatibleWithHost && basePage.length > 0 ? { label: t('hostAll'), run: () => setCompatibleWithHost(false) }
    : q ? { label: t('clearSearch'), run: () => { setQ(''); resetDiscoverSearch(n => n + 1); bodyRef.current?.querySelector('input')?.focus() } }
    : cat !== 'all' ? { label: t('browseAllPlugins'), run: () => selectCategory('all') } : null
  const selected = !recommendedView && cat === RECOMMENDED_CATEGORY ? 'all' : cat
  return <div className={css.discoverLayout}>
    <CategoryRail mode="rail" data={data} categories={categories} cat={selected} lang={lang} onSelect={selectCategory} t={t} />
    <div className={css.discoverMain}>
      <div className={css.stickyHead}>
        <div className={store.toolbar}>
          <SearchInput key={mode === null ? 'ordinary' : 'ai'} className={store.search} resetToken={discoverSearchReset}
            placeholder={t(mode === null ? 'searchPh' : 'aiSearchOn')} value={mode === null ? q : draft} onCommit={search} t={t}
            explicit={mode === null ? undefined : { onDraft: setDraft, onSubmit: text => { if (mode === 'need') void ai.submit(text) } }} />
          <Button size="sm" variant={mode === null ? 'outline' : 'primary'} aria-expanded={mode !== null} onClick={() => {
            if (mode !== null) closeAi(); else { setDraft(q); setMode('need') }
          }}>{t('discoverAi')}</Button>
          {mode === null && <FilterMenu sortField={sortField} sortDir={sortDir} timeRange={timeRange} hostVersion={hostVersion}
            compatibleWithHost={compatibleWithHost} onSortField={v => { moveToCatalog(); setSortField(v) }}
            onSortDir={v => { moveToCatalog(); setSortDir(v) }} onTimeRange={v => { if (v !== 'all') moveToCatalog(); setTimeRange(v) }}
            onCompatibleWithHost={setCompatibleWithHost} t={t} />}
        </div>
        <CategoryRail mode="chips" data={data} categories={categories} cat={selected} lang={lang} onSelect={selectCategory} t={t} />
        {mode === null && <ActiveFilters timeRange={timeRange} timeLabel={t(timeRange === 'week' ? 'timeWeek' : timeRange === 'month' ? 'timeMonth' : timeRange === 'year' ? 'timeYear' : 'timeAll')}
          sortField={sortField} sortDir={sortDir} sortLabel={`${t(sortField === 'stars' ? 'sortStars' : sortField === 'added' ? 'sortAdded' : 'sortDownloads')} · ${t(sortDir === 'asc' ? 'sortAsc' : 'sortDesc')}`}
          compatible={compatibleWithHost} onClearTime={() => setTimeRange('all')} onClearSort={clearSort} onClearCompat={() => setCompatibleWithHost(false)}
          onClearAll={() => { setTimeRange('all'); clearSort(); setCompatibleWithHost(false) }} t={t} />}
        {mode === null && compatibleWithHost && typeof hostVersion === 'string' && pageHostPackages.length > 0
          && loadedHostPackages >= pageHostPackages.length && (hostHiddenCount > 0 || hostUnavailableCount > 0) && <HostFilterNote t={t}
            text={t(hostUnavailableCount > 0 ? 'hostFilterIncomplete' : 'hostFilterActive').replace('{0}', hostVersion).replace('{1}', String(hostHiddenCount)).replace('{2}', String(hostUnavailableCount))} />}
      </div>
      {mode !== null ? <section className={store.aiPanel} aria-label={t('discoverAi')}>
        <div className={store.aiModes}>
          <Button size="sm" variant={mode === 'need' ? 'outline' : 'ghost'} aria-pressed={mode === 'need'} onClick={() => setMode('need')}>{t('aiByNeed')}</Button>
          <Button size="sm" variant={mode === 'recommend' ? 'outline' : 'ghost'} aria-pressed={mode === 'recommend'} onClick={() => { ai.clear(); setMode('recommend') }}>{t('aiForMe')}</Button>
          <Button size="sm" variant="ghost" onClick={closeAi}>{t('keywordSearch')}</Button>
        </div>
        {mode === 'recommend' ? <AiRecommend t={t} lang={lang} plugins={data.plugins} renderCard={(p, why) => discoverCard(p, why)} /> : <>
          <Button size="sm" variant="primary" disabled={!draft.trim() || ai.running} onClick={() => void ai.submit(draft)}>{t('searchSubmit')}</Button>
          {ai.status}
          {ai.picks !== null && <><h3>{t('aiSuggestions')}</h3>{picks.length > 0
            ? <CatalogGrid items={picks} render={({ plugin, why }) => discoverCard(plugin, why)} /> : <p>{t('aiSearchEmpty')}</p>}</>}
        </>}
      </section> : recommendedView ? <>
        <DiscoverStrip title={t('recommendInstall')} action={browse} plugins={recommendPlugins} renderCard={p => discoverCard(p, undefined, p.url, true)} t={t} />
        <DiscoverStrip title={t('recentlyAdded')} action={recommendPlugins.length === 0 ? browse : undefined} plugins={recentPlugins} renderCard={p => discoverCard(p, undefined, p.url, true)} t={t} />
        {recommendPlugins.length === 0 && recentPlugins.length === 0 && browse}
      </> : <>
        <h2 className={css.catalogHeading}>{t('catalogHeading')}</h2>
        {pagePlugins.length > 0 ? <CatalogGrid items={pagePlugins} render={p => discoverCard(p)} /> : <div className={css.empty}>
          <p>{t(basePage.length > 0 ? 'hostFilterEmpty' : pluginsAll.length > 0 ? 'blockedFilteredEmpty' : 'empty')}</p>
          {emptyAction && <Button size="sm" variant="outline" onClick={emptyAction.run}>{emptyAction.label}</Button>}
        </div>}
        {pluginsUnblocked.length > 0 && (surface === 'plugins' ? discoverMore.atCap
          ? <Button variant="ghost" size="sm" onClick={() => bodyRef.current?.scrollTo({ top: 0 })}>{t('backToTop')}</Button>
          : <LoadMore more={discoverMore.more} onLoad={discoverMore.loadMore} t={t} />
          : <Pager currentPage={currentPage} totalPages={totalPages} pageSize={pageSize} onGoToPage={goToPage} onChangePageSize={changePageSize} t={t} />)}
      </>}
    </div>
  </div>
}

type FavoritesTabCtx = { props: MarketSectionProps } & CatalogStatusCtx
  & Pick<MarketStateCtx,
    'data' | 'favSortDir' | 'favSortField' | 'favTimeRange' | 'favoriteUrls' | 'qFavorites' |
    'setFavSortDir' | 'setFavSortField' | 'setFavTimeRange' | 'setQFavorites' | 'setTab' | 'surface'>
  & Pick<MarketInstallCtx,
    'favoriteListed' | 'favoritePagePlugins' | 'favoritePageThemes' | 'favoritePluginMore' |
    'favoritePluginPagination' | 'favoritePlugins' | 'favoriteStale' | 'favoriteThemeMore' |
    'favoriteThemePagination' | 'favoriteThemes' | 'favoritesAllStale'>
  & Pick<MarketRenderCtx, 'discoverCard' | 'renderStaleFavorites' | 'themePluginCard'>

export function FavoritesTab({ c }: { c: FavoritesTabCtx }) {
  const {
    data, favSortDir, favSortField, favTimeRange, favoriteListed, favoritePagePlugins,
    favoritePageThemes, favoritePluginMore, favoritePluginPagination, favoritePlugins, favoriteStale,
    favoriteThemeMore, favoriteThemePagination, favoriteThemes, favoriteUrls, favoritesAllStale,
    discoverCard, loadError, qFavorites, renderStaleFavorites, setFavSortDir, setFavSortField, setFavTimeRange,
    setQFavorites, setTab, surface, t, themePluginCard,
  } = c
  const [searchReset, setSearchReset] = useState(0)
  const clearSearch = () => {
    setQFavorites('')
    setSearchReset(value => value + 1)
  }
  if (loadError !== null || data === null) return <CatalogStatus c={c} />
  if (favoriteUrls.length === 0) {
    return (
      <div className={secondary.emptyState}>
        <p>{t('favoritesEmpty')}</p>
        <Button variant="primary" size="sm" onClick={() => setTab('discover')}>{t('favoritesBrowseDiscover')}</Button>
      </div>
    )
  }
  return (
    <div className={secondary.collection}>
      {!favoritesAllStale && (
        <div className={secondary.toolbar}>
          <SearchInput
            key="favorites"
            resetToken={searchReset}
            className={css.themeSearch}
            placeholder={t('searchFavoritesPh')}
            value={qFavorites}
            onCommit={setQFavorites}
            t={t}
          />
          <div className={secondary.toolbarActions}>
            <FilterMenu
              sortField={favSortField}
              sortDir={favSortDir}
              timeRange={favTimeRange}
              onSortField={setFavSortField}
              onSortDir={setFavSortDir}
              onTimeRange={setFavTimeRange}
              t={t}
            />
          </div>
        </div>
      )}
      {favoriteListed.length === 0 && !favoritesAllStale && (
        <div className={secondary.emptyState}>
          <p>{t('empty')}</p>
          <div className={secondary.toolbarActions}>
            {qFavorites !== '' && <Button variant="outline" size="sm" onClick={clearSearch}>{t('clearSearch')}</Button>}
            {favTimeRange !== 'all' && <Button variant="outline" size="sm" onClick={() => setFavTimeRange('all')}>{t('clearFilters')}</Button>}
          </div>
        </div>
      )}
      {favoritePlugins.length > 0 && (
        <section className={secondary.collectionSection}>
          <h3 className={secondary.sectionTitle}>{t('favoritesPluginsSection').replace('{0}', String(favoritePlugins.length))}</h3>
          <CatalogGrid items={favoritePagePlugins} render={plugin => discoverCard(plugin)} />
          {surface === 'plugins'
            ? <LoadMore more={favoritePluginMore.more} onLoad={favoritePluginMore.loadMore} t={t} />
            : favoritePluginPagination.totalPages > 1 && (
              <Pager
                currentPage={favoritePluginPagination.currentPage}
                totalPages={favoritePluginPagination.totalPages}
                pageSize={favoritePluginPagination.pageSize}
                onGoToPage={favoritePluginPagination.goToPage}
                onChangePageSize={favoritePluginPagination.changePageSize}
                t={t}
              />
            )}
        </section>
      )}
      {favoriteThemes.length > 0 && (
        <section className={secondary.collectionSection}>
          <h3 className={secondary.sectionTitle}>{t('favoritesThemesSection').replace('{0}', String(favoriteThemes.length))}</h3>
          <div className={`${css.themeGallery} ${secondary.gallery}`}>
            {favoritePageThemes.map(themePluginCard)}
          </div>
          {surface === 'plugins'
            ? <LoadMore more={favoriteThemeMore.more} onLoad={favoriteThemeMore.loadMore} t={t} />
            : favoriteThemePagination.totalPages > 1 && (
              <Pager
                currentPage={favoriteThemePagination.currentPage}
                totalPages={favoriteThemePagination.totalPages}
                pageSize={favoriteThemePagination.pageSize}
                onGoToPage={favoriteThemePagination.goToPage}
                onChangePageSize={favoriteThemePagination.changePageSize}
                t={t}
              />
            )}
        </section>
      )}
      {favoriteStale.length > 0 && (
        <details className={`${secondary.disclosure} ${secondary.stale}`}>
          <summary>{t('favoritesStaleNote').replace('{0}', String(favoriteStale.length))}</summary>
          <div className={secondary.disclosureBody}>{renderStaleFavorites()}</div>
        </details>
      )}
    </div>
  )
}


type ThemesTabCtx = { props: MarketSectionProps } & CatalogStatusCtx
  & Pick<MarketStateCtx,
    'bodyRef' | 'data' | 'qThemes' | 'resetThemeSearch' | 'setQThemes' | 'setThemeSortDir' |
    'setThemeSortField' | 'setThemeTimeRange' | 'setThemesFullscreen' | 'surface' |
    'themeSearchReset' | 'themeSnap' | 'themeSortDir' | 'themeSortField' | 'themeTimeRange' |
    'themesFullscreen'>
  & Pick<MarketInstallCtx,
    'themeMore' | 'themePagePlugins' | 'themePagination' | 'themePlugins' | 'themePluginsAll'>
  & Pick<MarketRenderCtx, 'anyThemePlugins' | 'themeCard' | 'themePluginCard'>

export function ThemesTab({ c }: { c: ThemesTabCtx }) {
  const {
    anyThemePlugins, bodyRef, data, loadError, qThemes, resetThemeSearch, setQThemes, setThemeSortDir,
    setThemeSortField, setThemeTimeRange, setThemesFullscreen, surface, t, themeCard, themeMore,
    themePagePlugins, themePagination, themePluginCard, themePlugins, themePluginsAll,
    themeSearchReset, themeSnap, themeSortDir, themeSortField, themeTimeRange, themesFullscreen,
  } = c
  return (
    <>
      <div className={secondary.toolbar}>
        <SearchInput key="themes" resetToken={themeSearchReset} className={css.themeSearch} placeholder={t('searchPh')} value={qThemes} onCommit={setQThemes} t={t} />
        <div className={secondary.toolbarActions}>
          <FilterMenu
            sortField={themeSortField}
            sortDir={themeSortDir}
            timeRange={themeTimeRange}
            onSortField={setThemeSortField}
            onSortDir={setThemeSortDir}
            onTimeRange={setThemeTimeRange}
            t={t}
          />
          <Button
            variant="outline"
            size="sm"
            icon={<IconFullscreenOutline16 size={16} />}
            aria-pressed={themesFullscreen}
            onClick={() => setThemesFullscreen(value => !value)}
          >{themesFullscreen ? t('themeExitFullscreen') : t('themeFullscreen')}</Button>
        </div>
      </div>
      {/* Light/dark/system live in the official Appearance setting; this
        tab only shows what that setting can't: registered third-party
        palettes (none in the wild yet) and installable theme plugins. */}
      {(() => {
        const extra = themeSnap?.themes.filter(def => def.id !== 'light' && def.id !== 'dark') ?? []
        return extra.length > 0 && (
          <div className={`${css.grid} ${css.themesGrid}`}>
            {extra.map(def => themeCard(def.id, def.id, themeSwatch(def)))}
          </div>
        )
      })()}
      {loadError !== null || data === null
        ? <CatalogStatus c={c} />
        : anyThemePlugins.length === 0
          ? <div className={secondary.emptyState}>{t('themeEmpty')}</div>
          : themePlugins.length === 0
            ? <EmptyResults message={themePluginsAll.length > 0 ? 'blockedFilteredEmpty' : 'empty'} t={t}
                onClear={qThemes !== '' || themeTimeRange !== 'all' ? () => {
                  setQThemes(''); resetThemeSearch(value => value + 1)
                  setThemeTimeRange('all')
                  bodyRef.current?.querySelector('input')?.focus()
                } : undefined}
              />
            : (
                <>
                  <div className={css.themeResultBar}>
                    <span>{t('themeResultCount').replace('{0}', String(themePlugins.length))}</span>
                  </div>
                  <div className={`${css.themeGallery} ${secondary.gallery}`}>
                    {themePagePlugins.map(themePluginCard)}
                  </div>
                  {surface === 'plugins'
                    ? <LoadMore more={themeMore.more} onLoad={themeMore.loadMore} t={t} />
                    : (
                        <Pager
                          currentPage={themePagination.currentPage}
                          totalPages={themePagination.totalPages}
                          pageSize={themePagination.pageSize}
                          onGoToPage={themePagination.goToPage}
                          onChangePageSize={themePagination.changePageSize}
                          t={t}
                        />
                      )}
                </>
              )}
    </>
  )
}


type BlockedTabCtx = Pick<MarketStateCtx, 'blockedNames' | 't'>
  & Pick<MarketOperationsCtx, 'toggleBlock'>

export function BlockedTab({ c }: { c: BlockedTabCtx }) {
  const { blockedNames, t, toggleBlock } = c
  if (blockedNames.length === 0) return <div className={secondary.emptyState}>{t('blockedEmpty')}</div>

  // Use the persisted identities, not the catalog matches: an alias might
  // match more than one card, and neither a missing catalog nor a renamed
  // repository should prevent someone from removing a block.
  return (
    <>
      <p className={secondary.listHint}>{t('blockedTabHint')}</p>
      <ul className={secondary.blockedList}>
        {blockedNames.map(name => (
          <li key={name} className={secondary.blockedItem}>
            <span>{name}</span>
            <Button variant="outline" size="sm" aria-label={`${t('blockRemove')} ${name}`} onClick={() => toggleBlock(name)}>{t('blockRemove')}</Button>
          </li>
        ))}
      </ul>
    </>
  )
}
