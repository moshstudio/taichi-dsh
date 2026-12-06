/**
 * Shared catalog search: one normalization and one synonym table for the
 * market list and for AI recall. Keyword search does not slide a two-character
 * window over Chinese; a query expands only through the curated synonym table,
 * including a table term that sits inside a longer token ("通知插件" → 通知).
 */
import { SEARCH_SYNONYM_GROUPS } from './search-synonyms.ts'

/**
 * Insert a separator on every Han ↔ Latin/number boundary so `MCP管理` matches
 * like `MCP 管理`. Punctuation is folded to spaces afterwards.
 */
const searchScriptBoundary = /(?:\p{Script=Han}(?=[\p{Script=Latin}\p{N}])|[\p{Script=Latin}\p{N}](?=\p{Script=Han}))/gu
const hanScript = /\p{Script=Han}/u

/** Normalize package names, human text, and adjacent mixed-script terms alike. */
export function searchText(value: string): string {
  return value.normalize('NFKC').toLowerCase()
    .replace(searchScriptBoundary, '$& ')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim()
    .replace(/\s+/g, ' ')
}

let synonymIndex: Map<string, string[]> | null = null
let synonymKeys: string[] | null = null

function synonymTable(): Map<string, string[]> {
  if (synonymIndex !== null && synonymKeys !== null) return synonymIndex
  const index = new Map<string, Set<string>>()
  for (const group of SEARCH_SYNONYM_GROUPS) {
    const terms = [...new Set(group.terms.map(searchText))].filter(Boolean)
    const broad = (group.broad ?? []).map(searchText).filter(Boolean)
    for (const term of terms) {
      // One-character words would match half the catalog; never expand them.
      if ([...term].length < 2) continue
      const alts = index.get(term) ?? new Set<string>()
      for (const other of [...terms, ...broad]) if (other !== term) alts.add(other)
      index.set(term, alts)
    }
  }
  synonymIndex = new Map([...index].map(([term, alts]) => [term, [...alts]]))
  synonymKeys = [...synonymIndex.keys()]
  return synonymIndex
}

/** Other words that mean the same as a normalized term. Empty when it is not a table key. */
export function synonymsOf(term: string): string[] {
  return synonymTable().get(term) ?? []
}

/**
 * Table terms inside a longer token. Han terms match as substrings; Latin
 * terms match as whole words, so "git" is not found inside "digital".
 * The token itself is not returned.
 */
function containedTerms(token: string): string[] {
  synonymTable()
  const keys = synonymKeys ?? []
  const found: string[] = []
  const padded = ` ${token} `
  for (const term of keys) {
    if (term === token || term.length >= token.length) continue
    if (hanScript.test(term)) {
      if (token.includes(term)) found.push(term)
    } else if (padded.includes(` ${term} `)) {
      found.push(term)
    }
  }
  return found
}

/** One thing the user typed, and the other words that mean it. */
export interface QueryUnit {
  words: string[]
  alts: Array<(text: string) => boolean>
}

export interface QueryPlan {
  query: string
  tokens: string[]
  units: QueryUnit[]
  /** Synonyms of the whole normalized query, when that phrase is a table key. */
  phraseAlts: Array<(text: string) => boolean>
}

/**
 * Latin synonyms match whole words only (plus a plural "s"), so `git` never
 * matches "digital". Han words have no boundaries and match as substrings.
 */
export function synonymMatcher(alt: string): (text: string) => boolean {
  if (hanScript.test(alt)) return text => text.includes(alt)
  const exact = ` ${alt} `
  const plural = ` ${alt}s `
  return text => {
    const padded = ` ${text} `
    return padded.includes(exact) || padded.includes(plural)
  }
}

function unitForTerm(term: string): QueryUnit {
  return { words: [term], alts: synonymsOf(term).map(synonymMatcher) }
}

/** Tokens from a normalized query, expanded by table terms found inside them. */
export function queryPlan(raw: string): QueryPlan {
  const query = searchText(raw)
  const tokens = query === '' ? [] : query.split(' ').filter(Boolean)
  const units: QueryUnit[] = []
  for (const token of tokens) {
    const contained = containedTerms(token)
    if (contained.length > 0) {
      for (const term of contained) units.push(unitForTerm(term))
    } else {
      units.push(unitForTerm(token))
    }
  }
  return {
    query,
    tokens,
    units,
    phraseAlts: synonymsOf(query).map(synonymMatcher),
  }
}

function unitLiteral(text: string, unit: QueryUnit): boolean {
  return unit.words.every(word => text.includes(word))
}

export function textHitsUnit(text: string, unit: QueryUnit): 'literal' | 'synonym' | null {
  if (text === '') return null
  if (unitLiteral(text, unit)) return 'literal'
  if (unit.alts.some(match => match(text))) return 'synonym'
  return null
}

/**
 * Empty query matches everything. Otherwise every expanded word must hit at
 * least one field, literally or through a synonym. A whole-phrase synonym
 * ("image generation" → text2img) satisfies the query on its own.
 */
export function catalogQueryHits(raw: string, fields: Array<string | undefined>): boolean {
  const plan = queryPlan(raw)
  if (plan.query === '') return true
  const texts = fields.flatMap(value => {
    if (typeof value !== 'string' || value === '') return []
    const text = searchText(value)
    return text === '' ? [] : [text]
  })
  if (plan.phraseAlts.some(match => texts.some(text => match(text)))) return true
  if (plan.units.length === 0) return false
  return plan.units.every(unit => texts.some(text => textHitsUnit(text, unit) !== null))
}

export const SEARCH_WEIGHT = {
  name: 700,
  owner: 400,
  preferredDescription: 280,
  otherDescription: 240,
  category: 180,
} as const

export interface WeightedText {
  text: string
  weight: number
}

/**
 * Same-field literal score. Exact text beats a phrase, which beats words
 * scattered in the field. A whole-word hit adds 16, which never crosses into
 * the next tier. Callers pass already-normalized text.
 */
function fieldLiteralScore(text: string, query: string, tokens: string[], weight: number): number {
  if (text === '' || !tokens.every(token => text.includes(token))) return 0
  if (text === query) return weight + 300
  const padded = ` ${text} `
  const wholeWord = tokens.every(token => !hanScript.test(token) && padded.includes(` ${token} `))
  return weight + (text.includes(query) ? 200 : 150) + (wholeWord ? 16 : 0)
}

function combineWeights(weights: number[]): number {
  const max = Math.max(...weights)
  const rest = weights.reduce((sum, weight) => sum + weight, 0) - max
  // The extra fields add less than the gap inside one field (150), so a
  // same-field name hit stays above a name hit plus a description hit.
  return max + Math.floor(rest / 10)
}

/**
 * Rank already-normalized fields. A literal hit outranks every synonym hit.
 * Name weight outranks owner, description, and category. Cross-field matches
 * count: each word may land in a different field.
 */
export function rankNormalizedFields(plan: QueryPlan, fields: WeightedText[]): number {
  if (plan.query === '' || plan.units.length === 0) return 0
  const usable = fields.filter(field => field.text !== '')

  let sameField = 0
  for (const field of usable) {
    if (!plan.units.every(unit => unitLiteral(field.text, unit))) continue
    const tokensPresent = plan.tokens.every(token => field.text.includes(token))
    const score = tokensPresent
      ? fieldLiteralScore(field.text, plan.query, plan.tokens, field.weight)
      : field.weight + 150
    if (score > sameField) sameField = score
  }
  if (sameField > 0) return sameField

  const literalWeights: number[] = []
  let allLiteral = true
  for (const unit of plan.units) {
    let best = 0
    for (const field of usable) {
      if (unitLiteral(field.text, unit) && field.weight > best) best = field.weight
    }
    if (best === 0) allLiteral = false
    literalWeights.push(best)
  }
  if (allLiteral) return combineWeights(literalWeights)

  const mixed: number[] = []
  let covered = true
  for (const unit of plan.units) {
    let bestLiteral = 0
    let bestSynonym = 0
    for (const field of usable) {
      const hit = textHitsUnit(field.text, unit)
      if (hit === 'literal' && field.weight > bestLiteral) bestLiteral = field.weight
      else if (hit === 'synonym') {
        const synonymWeight = Math.floor(field.weight / 10)
        if (synonymWeight > bestSynonym) bestSynonym = synonymWeight
      }
    }
    const best = bestLiteral > 0 ? bestLiteral : bestSynonym
    if (best === 0) covered = false
    mixed.push(best)
  }
  if (covered && mixed.some(weight => weight > 0)) return combineWeights(mixed)

  let phrase = 0
  for (const field of usable) {
    if (!plan.phraseAlts.some(match => match(field.text))) continue
    const synonymWeight = Math.floor(field.weight / 10)
    if (synonymWeight > phrase) phrase = synonymWeight
  }
  return phrase
}
