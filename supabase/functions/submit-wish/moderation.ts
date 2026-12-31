// Server-side automatic content moderation for Floating Wishes.
// This module runs EXCLUSIVELY inside the `submit-wish` Edge Function and is
// never imported into frontend bundles. Never return or log matched terms.

export interface ModerationResult {
  status: 'approved' | 'pending';
  flagged: boolean;
  reason: string | null;
}

// Maintainable term lists (normalized lowercase stems/tokens).
// Matched using word-boundary or obfuscation-aware regexes so innocent words
// (e.g. "class", "classic", "assessment", "assume", "pass", "grass", "hello",
// "shoot", "boot", "root") are NOT falsely flagged.
const ENGLISH_TERMS = [
  'fuck', 'fucker', 'fucking', 'fucked', 'motherfucker', 'mf',
  'shit', 'shitty', 'bullshit',
  'bitch', 'bitches',
  'bastard', 'asshole', 'dumbass', 'jackass',
  'dickhead', 'cocksucker', 'cunt', 'whore', 'slut', 'rape', 'rapist',
  'nigger', 'nigga', 'faggot', 'retard', 'retarded',
  'porn', 'nude', 'nudes', 'boobs', 'pussy', 'blowjob',
  'kill yourself', 'kys', 'die bitch',
];

const HINGLISH_TERMS = [
  'madarchod', 'maderchod', 'madarchodh', 'madrchod', 'mdrchod',
  'bhenchod', 'behenchod', 'behnchod', 'bhnchod', 'bhenchd', 'bhncd', 'bnchod',
  'bhosdi', 'bhosdike', 'bhosadike', 'bhosda', 'bhosra', 'bhosri', 'bhosrike', 'bsdk', 'bsdi',
  'chutiya', 'chutiye', 'chutya', 'chutiyapa', 'chutiyap', 'chutiapa',
  'chut', 'choot', 'chooth', 'chuut', 'chootiya', 'chootiye', 'chutya',
  'chodu', 'choda', 'chodna', 'chod',
  'gandu', 'gaandu', 'gand', 'gaand', 'gndu',
  'harami', 'haramzada', 'haramkhor',
  'kamina', 'kameena', 'kamini',
  'kutte', 'kutta', 'kutti', 'kutiya',
  'randi', 'raand', 'randwa', 'chinal', 'chinaal',
  'lavda', 'lauda', 'lawda', 'louda', 'loda', 'lodu', 'laude', 'lawde', 'loude', 'lund',
  'jhaat', 'jhatu', 'jhaatu', 'jhantu',
  'muth', 'mutthi', 'tatte', 'tatta',
  'mc', 'bc', 'bkl', 'mkc', 'bkm',
  'teri maa ki', 'teri ma ki', 'teri behen ki', 'teri behn ki', 'teri bhn ki',
  'teri bhain ki', 'teri bhan ki', 'bhn ki', 'behn ki', 'behen ki', 'maa ki', 'ma ki',
];

const HINDI_DEVANAGARI_TERMS = [
  'मादरचोद', 'बहनचोद', 'भोसड़ीके', 'भोसडीके', 'चूतिया', 'चूत', 'चूट',
  'गांडू', 'गांड', 'हरामी', 'हरामज़ादा', 'हरामखोर',
  'कमीना', 'कमीनी', 'कुत्ता', 'कुत्ती', 'कुतिया',
  'रंडी', 'लौड़ा', 'लंड', 'झाटू', 'तेरी बहन की', 'तेरी माँ की',
];

const SHORT_EXACT_TOKENS = new Set(['mf', 'mc', 'bc', 'bkl', 'mkc', 'bkm', 'kys']);

const LEET_MAP: Record<string, string> = {
  '@': 'a',
  '4': 'a',
  '0': 'o',
  '1': 'i',
  '!': 'i',
  '3': 'e',
  '5': 's',
  '$': 's',
  '7': 't',
};

function stripZeroWidth(input: string): string {
  return input.replace(/[\u200B-\u200F\u202A-\u202E\uFEFF]/g, '');
}

function normalizeForModeration(input: string): string {
  const clean = stripZeroWidth(input.normalize('NFKC')).toLowerCase();
  const mapped = Array.from(clean)
    .map((ch) => LEET_MAP[ch] ?? ch)
    .join('');
  return mapped.replace(/\s+/g, ' ').trim();
}

// Collapse 3+ repeated letters (e.g. "fuuuuck" -> "fuck", "chooooot" -> "chot")
function collapseRepeats(input: string): string {
  return input.replace(/([a-z\u0900-\u097F])\1{2,}/g, '$1');
}

function collapseDoubleRepeats(input: string): string {
  return input.replace(/([a-z])\1+/g, '$1');
}

// Hinglish phonetic canonicalization for spelling variants (keeps 'ch' != 'sh'
// so innocent English words like "shoot" are never confused with Hinglish slurs).
function canonicalHinglishToken(token: string): string {
  return collapseDoubleRepeats(
    token
      .replace(/oo+/g, 'u')
      .replace(/ee+/g, 'i')
      .replace(/aa+/g, 'a')
      .replace(/uu+/g, 'u')
      .replace(/th$/g, 't')
      .replace(/dh$/g, 'd')
  );
}

function escapeRegex(term: string): string {
  return term.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Detects obfuscation like "f.u.c.k", "f-u-c-k", "c.h.o.o.t" for words >= 4 chars
function buildObfuscatedPattern(word: string): RegExp {
  const letters = Array.from(word).map((ch) => `${escapeRegex(ch)}+`);
  return new RegExp(`(?<![a-z0-9])${letters.join('[\\s._\\-*•·|/]*')}(?![a-z0-9])`, 'i');
}

function extractTokens(normalized: string): string[] {
  return normalized
    .split(/[^a-z0-9\u0900-\u097F]+/i)
    .map((t) => t.trim())
    .filter(Boolean);
}

const ENGLISH_AND_HINGLISH = [...ENGLISH_TERMS, ...HINGLISH_TERMS];
const SINGLE_WORDS = ENGLISH_AND_HINGLISH.filter((t) => !t.includes(' '));
const SINGLE_WORD_LONG = SINGLE_WORDS.filter((t) => !SHORT_EXACT_TOKENS.has(t) && t.length >= 4);
const PHRASE_TERMS = ENGLISH_AND_HINGLISH.filter((t) => t.includes(' '));
const OBFUSCATED_PATTERNS = SINGLE_WORD_LONG.map((term) => buildObfuscatedPattern(term));
const EXACT_WORD_SET = new Set(SINGLE_WORDS);
const EXACT_COLLAPSED_SET = new Set(
  SINGLE_WORDS.filter((t) => !SHORT_EXACT_TOKENS.has(t)).map((t) => collapseDoubleRepeats(t))
);
const HINGLISH_CANONICAL_SET = new Set(
  HINGLISH_TERMS.filter((t) => !t.includes(' ') && !SHORT_EXACT_TOKENS.has(t) && t.length >= 4).map(
    (t) => canonicalHinglishToken(t)
  )
);

function containsAbusiveLanguage(rawText: string): boolean {
  if (!rawText || typeof rawText !== 'string') return false;

  const normalized = normalizeForModeration(rawText);
  if (!normalized) return false;

  // 1. Devanagari Hindi match
  const rawDev = stripZeroWidth(rawText.normalize('NFKC'));
  for (const term of HINDI_DEVANAGARI_TERMS) {
    if (rawDev.includes(term)) return true;
  }

  // 2. Exact phrase match (single-space normalized + collapsed repeats)
  const collapsed = collapseRepeats(normalized);
  for (const phrase of PHRASE_TERMS) {
    const pRe = new RegExp(`(?<![a-z0-9])${escapeRegex(phrase)}(?![a-z0-9])`, 'i');
    if (pRe.test(normalized) || pRe.test(collapsed)) return true;
  }

  // 3. Word-boundary token match (avoids false positives like "class"/"assessment"/"shoot")
  const tokens = extractTokens(normalized);
  for (const token of tokens) {
    if (EXACT_WORD_SET.has(token)) return true;
    const c1 = collapseRepeats(token);
    if (EXACT_WORD_SET.has(c1)) return true;
    if (!SHORT_EXACT_TOKENS.has(token) && token.length >= 4) {
      if (EXACT_COLLAPSED_SET.has(collapseDoubleRepeats(token))) return true;
      if (HINGLISH_CANONICAL_SET.has(canonicalHinglishToken(token))) return true;
    }
  }

  // 4. Obfuscation match (e.g. "f.u.c.k", "c.h.o.o.t", "f u c k") for terms >= 4 chars
  for (const re of OBFUSCATED_PATTERNS) {
    if (re.test(normalized)) return true;
  }

  return false;
}

/**
 * Moderates wish text and optional display name.
 * Fails closed: if any unexpected error occurs, keeps wish as `pending`.
 */
export function moderateWish(message: string, name: string | null): ModerationResult {
  try {
    if (containsAbusiveLanguage(message)) {
      return {
        status: 'pending',
        flagged: true,
        reason: 'Flagged for review: potentially inappropriate language in message',
      };
    }

    if (name && containsAbusiveLanguage(name)) {
      return {
        status: 'pending',
        flagged: true,
        reason: 'Flagged for review: potentially inappropriate language in name',
      };
    }

    return {
      status: 'approved',
      flagged: false,
      reason: null,
    };
  } catch {
    return {
      status: 'pending',
      flagged: true,
      reason: 'Flagged for review: automated check unavailable',
    };
  }
}
