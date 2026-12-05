#!/usr/bin/env node
/**
 * Trigger the CI unsigned release path (production identity, no code signing).
 *
 * Usage:
 *   node scripts/release/trigger-unsigned.mjs [version] [--ref main] [--checks standard|extended] [--dry-run]
 *
 * With no version, picks the next patch after the highest of:
 * package.json version, latest GitHub Release tag, and recent git tags.
 */
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*))?(?:\+[\da-zA-Z-]+(?:\.[\da-zA-Z-]+)*)?$/

export function parseArgs(argv) {
  let version
  let ref = 'main'
  let checks = 'standard'
  let dryRun = false
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    if (arg === '--dry-run') dryRun = true
    else if (arg === '--ref') ref = argv[++i] ?? ''
    else if (arg === '--checks') checks = argv[++i] ?? ''
    else if (arg.startsWith('-')) throw new Error(`Unknown flag: ${arg}`)
    else if (!version) version = arg
    else throw new Error(`Unexpected argument: ${arg}`)
  }
  if (!ref) throw new Error('--ref requires a branch or SHA')
  if (!['standard', 'extended'].includes(checks)) {
    throw new Error(`--checks must be standard or extended, got "${checks}"`)
  }
  return { version, ref, checks, dryRun }
}

export function stripV(tag) {
  return tag.startsWith('v') ? tag.slice(1) : tag
}

export function parseSemver(value) {
  const match = SEMVER.exec(value)
  if (!match) return null
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    prerelease: match[4] ?? '',
    raw: value,
  }
}

export function compareSemver(a, b) {
  if (a.major !== b.major) return a.major - b.major
  if (a.minor !== b.minor) return a.minor - b.minor
  if (a.patch !== b.patch) return a.patch - b.patch
  if (!a.prerelease && b.prerelease) return 1
  if (a.prerelease && !b.prerelease) return -1
  return a.prerelease.localeCompare(b.prerelease)
}

export function nextPatch(version) {
  const parsed = parseSemver(version)
  if (!parsed) throw new Error(`Invalid SemVer: ${version}`)
  if (parsed.prerelease) {
    throw new Error(`Refusing to auto-bump prerelease "${version}"; pass an explicit version`)
  }
  return `${parsed.major}.${parsed.minor}.${parsed.patch + 1}`
}

export function highestVersion(versions) {
  const parsed = versions.map(parseSemver).filter(Boolean)
  if (parsed.length === 0) throw new Error('No SemVer versions found to bump from')
  parsed.sort(compareSemver)
  return parsed.at(-1).raw
}

function runGh(args, { allowFail = false } = {}) {
  try {
    return execFileSync('gh', args, {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim()
  } catch (error) {
    if (allowFail) return ''
    const stderr = error.stderr?.toString?.() ?? error.message
    throw new Error(`gh ${args.join(' ')} failed: ${stderr}`)
  }
}

export function collectKnownVersions({
  packageVersion,
  releaseTags = [],
  gitTags = [],
} = {}) {
  const versions = []
  if (typeof packageVersion === 'string') versions.push(packageVersion)
  for (const tag of releaseTags) {
    const cleaned = stripV(String(tag ?? ''))
    if (SEMVER.test(cleaned)) versions.push(cleaned)
  }
  for (const tag of gitTags) {
    const cleaned = stripV(String(tag ?? ''))
    if (SEMVER.test(cleaned)) versions.push(cleaned)
  }
  return versions
}

function collectKnownVersionsFromGitHub() {
  const pkg = JSON.parse(readFileSync(path.join(root, 'package.json'), 'utf8'))
  const releaseTags = []
  const releaseList = runGh(['release', 'list', '--limit', '20', '--json', 'tagName'], { allowFail: true })
  if (releaseList) {
    for (const item of JSON.parse(releaseList)) releaseTags.push(item.tagName)
  }
  const gitTags = runGh(
    ['api', 'repos/{owner}/{repo}/tags?per_page=20', '--jq', '.[].name'],
    { allowFail: true },
  ).split(/\r?\n/).filter(Boolean)
  return collectKnownVersions({
    packageVersion: pkg.version,
    releaseTags,
    gitTags,
  })
}

export function resolveUnsignedVersion(requested, knownVersions) {
  const version = requested ?? nextPatch(highestVersion(knownVersions))
  if (!SEMVER.test(version) || version.startsWith('v')) {
    throw new Error(`version must be non-v SemVer (e.g. 0.12.3), got "${version}"`)
  }
  return version
}

export function buildWorkflowArgs({ version, ref, checks }) {
  return [
    'workflow', 'run', 'release.yml',
    '--ref', ref,
    '-f', 'mode=unsigned',
    '-f', 'target=all',
    '-f', `version=${version}`,
    '-f', `checks=${checks}`,
  ]
}

function main() {
  const { version: requested, ref, checks, dryRun } = parseArgs(process.argv.slice(2))
  const version = resolveUnsignedVersion(
    requested,
    requested ? [] : collectKnownVersionsFromGitHub(),
  )
  const args = buildWorkflowArgs({ version, ref, checks })
  console.log(`Unsigned release ${version} on ${ref} (checks=${checks})`)
  if (dryRun) {
    console.log(`dry-run: gh ${args.join(' ')}`)
    return
  }
  runGh(args)
  const runs = runGh([
    'run', 'list',
    '--workflow', 'release.yml',
    '--limit', '1',
    '--json', 'url,databaseId,status,displayTitle',
  ])
  const latest = JSON.parse(runs)[0]
  if (latest?.url) console.log(latest.url)
  else console.log('Triggered. Check Actions > Release desktop installers.')
}

const isDirectRun = process.argv[1]
  && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href

if (isDirectRun) {
  try {
    main()
  } catch (error) {
    console.error(error instanceof Error ? error.message : error)
    process.exitCode = 1
  }
}
