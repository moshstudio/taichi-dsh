import { useRef, type ReactNode } from 'react'
import { Button, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import { CatalogVersionMark, ConfirmCopyButton, ConfirmWarnIcon, DownloadCount, StarCount } from './MarketCardParts.tsx'
import { OwnerAvatar, ScreenshotStrip } from './MarketImages.tsx'
import { hostRequirementChip } from './MarketStatusParts.tsx'
import { hostCompatibilityKey, installCommandFor, looksTerminal, pluginName, type HostCompatibility, type RegistryPlugin, type Translate } from './market-data.ts'
import type { CatalogInstallState } from './catalog-install-state.ts'
import css from './Market.module.css'
import detail from './CatalogDetail.module.css'

interface Props {
  plugin: RegistryPlugin
  state: CatalogInstallState
  onTasks(): void
  lang: string
  t: Translate
  versionTip: string
  categories: string[]
  profile: string | null | undefined
  replacement?: RegistryPlugin
  compatibility?: HostCompatibility
  capabilities: ReactNode
  onClose(): void
  onInstall(): void
  onOpenImage(shots: string[], index: number): void
}

/** Viewing a catalog item is read-only; installation starts only from the footer. */
export function CatalogDetail({ plugin, state, onTasks, lang, t, versionTip, categories, profile, replacement, compatibility, capabilities, onClose, onInstall, onOpenImage }: Props) {
  const installed = state === 'installed'
  const busy = state !== 'available'
  const requirement = hostRequirementChip(compatibility, hostCompatibilityKey(plugin), t)
  const submitted = useRef(false)
  const blurb = plugin.description?.[lang] || plugin.description?.en
  const terminal = looksTerminal(plugin, lang)
  const command = installCommandFor(plugin.install, profile)
  const source = plugin.url.startsWith('https://') ? plugin.url : null
  return (
    <Modal open title={pluginName(plugin.name, plugin.npm)} className={css.confirmModal} contentClassName={css.confirmContent} onClose={onClose} footer={<>
      <Button variant="ghost" onClick={onClose}>{t(installed ? 'detailClose' : 'cancel')}</Button>
      {state === 'tasks' ? <Button variant="primary" onClick={onTasks}>{t('opTitle')}</Button> : !installed && <Button variant="primary" disabled={busy} onClick={() => {
        if (submitted.current || busy) return
        submitted.current = true
        onInstall()
      }}>{t(state === 'running' ? 'installing' : state === 'environment' ? 'envMissing' : state === 'busy' ? 'installBusy' : 'confirmInstall')}</Button>}
    </>}>
      <div className={detail.body}>
        <div className={detail.identity}>
          <OwnerAvatar name={plugin.name} owner={plugin.owner || ''} icon={plugin.icon ?? undefined} />
          {plugin.owner && <span className={detail.owner}>{plugin.owner}</span>}
          <CatalogVersionMark version={plugin.version} tip={versionTip} dot={false} />
        </div>
        {blurb && <p className={detail.description}>{blurb}</p>}
        {requirement.bad && <p className={css.warnLine}>{t('hostStatusIncompatible')} · {requirement.label}</p>}
        {(terminal || plugin.deprecated) && <aside className={css.installCaution} aria-label={t('installCaution')}>
          {terminal && <><p className={css.installCautionHead}><ConfirmWarnIcon />{t('terminalCautionTitle')}</p>
            <p className={css.installCautionBody}>{t('terminalCautionBody')}</p>
            <p className={css.installCautionFoot}>{t('terminalCautionStartup')} {source && <a className={css.src} href={source + '#readme'} target="_blank" rel="noreferrer">{t('terminalCautionLink')}</a>}</p></>}
          {plugin.deprecated && <p className={css.installCautionBody}>{t('deprecatedWarn')} {replacement?.url.startsWith('https://') && <a className={css.src} href={replacement.url} target="_blank" rel="noreferrer">{t('replacementHint')} {replacement.name}</a>}</p>}
        </aside>}
        <div className={css.confirmFold}>{capabilities}</div>
        <ScreenshotStrip plugin={plugin} onOpen={onOpenImage} />
        <details className={detail.facts}>
          <summary>{t('catalogFacts')}</summary>
          <div className={detail.metadata}>
            {source && <a className={css.src} href={source} target="_blank" rel="noreferrer">{t('viewSourceRepo')}</a>}
            {categories.map(label => <span key={label}>{label}</span>)}
            <DownloadCount plugin={plugin} t={t} dot={false} /><StarCount plugin={plugin} t={t} dot={false} />
            {plugin.added && <span>{t('published')} · {plugin.added}</span>}
          </div>
          {(command.unusable || command.command !== null) && <div className={detail.command}>
            <b>{t('cmdDetails')}</b>
            {command.unusable ? <span>{t('cmdDesktopUnavailable')}</span> : command.command && <><code>{command.command}</code><ConfirmCopyButton text={command.command} label={t('cmdCopy')} copiedLabel={t('cmdCopied')} /></>}
          </div>}
        </details>
        {!installed && <p className={css.confirmFineprint}>{t('confirmWarn')}</p>}
      </div>
    </Modal>
  )
}
