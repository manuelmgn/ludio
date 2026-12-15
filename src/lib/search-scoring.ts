export interface IGDBAlternativeName {
  id?: number
  name?: string
}

export interface IGDBGame {
  id: number
  name: string
  alternative_names?: IGDBAlternativeName[]
  cover?: {
    id: number
    url: string
  }
  total_rating_count?: number
  total_rating?: number
  rating?: number
  hypes?: number
  game_type?: number
  version_parent?: number
  first_release_date?: number
  platforms?: { id?: number; name?: string }[]
}

export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/['’]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function getQueryVariants(query: string): string[] {
  const variants = new Set<string>()
  const trimmed = query.trim()
  variants.add(trimmed)

  // Unaccented version (e.g. Pokémon -> Pokemon)
  const unaccented = trimmed.normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  variants.add(unaccented)

  // Franchise-specific expansions
  if (/pokemon/i.test(unaccented)) {
    variants.add(unaccented.replace(/pokemon/gi, "Pokémon"))
    variants.add(unaccented.replace(/pokemon/gi, "Pokemon"))
  }

  return Array.from(variants).filter((v) => v.length >= 2)
}

export interface TextMatchResult {
  score: number
  strong: boolean
  isExact: boolean
}

export function matchesAcronym(textNorm: string, qCompact: string): boolean {
  if (qCompact.length < 2 || qCompact.length > 6 || !/^[a-z0-9]+$/.test(qCompact)) {
    return false
  }
  const words = textNorm.split(" ").filter(Boolean)
  if (words.length < qCompact.length) return false
  const initials = words.map((w) => w[0]).join("")
  return initials.includes(qCompact)
}

export function scoreTextMatch(
  textNorm: string,
  qNorm: string,
  qWords: string[],
  qCompact: string
): TextMatchResult {
  if (!textNorm || !qNorm) {
    return { score: 0, strong: false, isExact: false }
  }

  const padded = ` ${textNorm} `
  const tWords = textNorm.split(" ").filter(Boolean)

  // 1. Exact match
  if (textNorm === qNorm) {
    return { score: 1000, strong: true, isExact: true }
  }

  // 2. Contiguous whole-word phrase match (e.g. "zelda" in "The Legend of Zelda: ...")
  if (padded.includes(` ${qNorm} `)) {
    const startsBonus = textNorm.startsWith(`${qNorm} `) ? 120 : 0
    return { score: 1000 + startsBonus, strong: true, isExact: false }
  }

  // 3. All query words appear as whole words (e.g. "zelda ocarina")
  if (qWords.length > 1 && qWords.every((w) => padded.includes(` ${w} `))) {
    return { score: 950, strong: true, isExact: false }
  }

  // 4. All query words match word prefixes (e.g. "zeld" -> "Zelda", "poke" -> "Pokémon")
  if (qWords.length > 0 && qWords.every((w) => tWords.some((tw) => tw.startsWith(w)))) {
    const startsBonus = textNorm.startsWith(qNorm) ? 80 : 0
    return { score: 820 + startsBonus, strong: true, isExact: false }
  }

  // 5. Acronym match (e.g. "gta" -> "Grand Theft Auto", "botw" -> "Breath of the Wild")
  if (matchesAcronym(textNorm, qCompact)) {
    return { score: 900, strong: true, isExact: false }
  }

  // 6. Partial word-prefix coverage for multi-word queries
  if (qWords.length > 1) {
    const matched = qWords.filter((w) => tWords.some((tw) => tw.startsWith(w))).length
    if (matched > 0) {
      const ratio = matched / qWords.length
      return { score: Math.round(ratio * 600), strong: ratio >= 0.5, isExact: false }
    }
  }

  return { score: 0, strong: false, isExact: false }
}

export function evaluateGameRelevance(
  game: IGDBGame,
  query: string,
  fromSearchEndpoint: boolean
): { keep: boolean; score: number } {
  const qNorm = normalizeText(query)
  const qWords = qNorm.split(" ").filter(Boolean)
  const qCompact = qNorm.replace(/\s+/g, "")

  const titleNorm = normalizeText(game.name || "")
  const titleMatch = scoreTextMatch(titleNorm, qNorm, qWords, qCompact)

  let bestAltMatch: TextMatchResult = { score: 0, strong: false, isExact: false }
  for (const alt of game.alternative_names ?? []) {
    if (!alt?.name) continue
    const altNorm = normalizeText(alt.name)
    const m = scoreTextMatch(altNorm, qNorm, qWords, qCompact)
    if (
      m.score > bestAltMatch.score ||
      (m.score === bestAltMatch.score && m.isExact && !bestAltMatch.isExact)
    ) {
      bestAltMatch = m
    }
  }

  const hasStrongMatch = titleMatch.strong || bestAltMatch.strong
  // Filter out mid-word substring false positives (e.g. "gta" inside "Eggtastic" or "Ragtag")
  if (!hasStrongMatch && !fromSearchEndpoint) {
    return { keep: false, score: -1 }
  }

  const ratingCount = game.total_rating_count || 0
  const hypes = game.hypes || 0
  const effectivePop = ratingCount + hypes * 0.5

  // 1. Text match score (title or alternative name / acronym)
  let textScore = 0
  if (titleMatch.score >= bestAltMatch.score) {
    textScore = titleMatch.score
    if (titleMatch.isExact) {
      // Exact title boost scales down for obscure 0-rating entries (e.g. 1989 Game & Watch "Zelda")
      textScore += effectivePop >= 10 ? 450 : 120
    }
  } else {
    // Alternative name matched better (e.g. "GTA V" for "Grand Theft Auto V")
    textScore = Math.max(0, bestAltMatch.score - 40)
    if (bestAltMatch.isExact) {
      textScore += effectivePop >= 10 ? 350 : 80
    }
  }

  if (textScore === 0 && fromSearchEndpoint) {
    textScore = 350
  }

  // 2. Logarithmic popularity score (total_rating_count + hypes for upcoming games like GTA VI)
  const popScore = Math.round(Math.log10(1 + effectivePop) * 450)

  // 3. Confidence-weighted critic/user rating boost
  const ratingVal = game.total_rating ?? game.rating ?? 0
  const ratingConfidence = Math.min(ratingCount / 10, 1)
  const ratingScore = Math.round(ratingVal * 2.5 * ratingConfidence)

  // 4. IGDB game_type weighting (replaces deprecated `category`)
  // 0: Main Game, 8: Remake, 9: Remaster, 4: Standalone Expansion, 10: Expanded Game,
  // 2: Expansion, 11: Port, 6: Episode, 1: DLC, 3: Bundle, 7: Season, 13: Pack, 14: Update,
  // 12: Fork, 5: Mod
  let typeScore = 0
  switch (game.game_type) {
    case 0:
      typeScore = 450
      break
    case 8:
    case 9:
      typeScore = 350
      break
    case 4:
    case 10:
      typeScore = 280
      break
    case 2:
    case 11:
    case 6:
      typeScore = 100
      break
    case 1:
    case 3:
    case 7:
    case 13:
    case 14:
      typeScore = -150
      break
    case 12:
      typeScore = -300
      break
    case 5:
      typeScore = -900
      break
    default:
      typeScore = 0
  }

  // 5. Demote special/collector/bundle editions below their parent base game
  const versionPenalty = game.version_parent ? -350 : 0

  // 6. Slightly demote entries without cover art (often stubs or fan placeholders)
  const coverPenalty = game.cover?.url ? 0 : -150

  return {
    keep: true,
    score: textScore + popScore + ratingScore + typeScore + versionPenalty + coverPenalty,
  }
}

