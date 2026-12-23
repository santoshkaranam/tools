/**
 * Text statistics. Uses Intl.Segmenter where available so that
 *  - characters are user-perceived (👨‍👩‍👧 or é counts as 1, not 5 or 2)
 *  - words work for languages without spaces (Chinese, Japanese, Thai)
 */
export type TextStats = {
  characters: number;
  charactersNoSpaces: number;
  words: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  bytes: number;
  uniqueWords: number;
  avgWordLength: number;
  readingSeconds: number;
  speakingSeconds: number;
};

const READ_WPM = 238; // average silent reading speed (Brysbaert, 2019)
const SPEAK_WPM = 150;

const hasSegmenter = typeof Intl !== 'undefined' && 'Segmenter' in Intl;

function graphemes(text: string): string[] {
  if (hasSegmenter) {
    const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return Array.from(text);
}

export function wordList(text: string): string[] {
  if (hasSegmenter) {
    const seg = new Intl.Segmenter(undefined, { granularity: 'word' });
    return Array.from(seg.segment(text))
      .filter((s) => s.isWordLike)
      .map((s) => s.segment);
  }
  return text.match(/[\p{L}\p{N}]+(?:['’-][\p{L}\p{N}]+)*/gu) ?? [];
}

function sentenceCount(text: string): number {
  if (!text.trim()) return 0;
  if (hasSegmenter) {
    const seg = new Intl.Segmenter(undefined, { granularity: 'sentence' });
    return Array.from(seg.segment(text)).filter((s) =>
      /[\p{L}\p{N}]/u.test(s.segment)
    ).length;
  }
  return text.split(/[.!?]+(?:\s|$)/).filter((s) => s.trim()).length;
}

export function textStats(text: string): TextStats {
  const chars = graphemes(text);
  const words = wordList(text);
  const lower = words.map((w) => w.toLocaleLowerCase());
  const letters = words.reduce((n, w) => n + graphemes(w).length, 0);
  return {
    characters: chars.length,
    charactersNoSpaces: chars.filter((c) => !/^\s+$/u.test(c)).length,
    words: words.length,
    sentences: sentenceCount(text),
    paragraphs: text.split(/\n\s*\n/).filter((p) => p.trim()).length,
    lines: text ? text.split(/\r\n|\r|\n/).length : 0,
    bytes: new TextEncoder().encode(text).length,
    uniqueWords: new Set(lower).size,
    avgWordLength: words.length ? letters / words.length : 0,
    readingSeconds: Math.ceil((words.length / READ_WPM) * 60),
    speakingSeconds: Math.ceil((words.length / SPEAK_WPM) * 60),
  };
}

const STOP_WORDS = new Set(
  'a an and are as at be but by for from has have he her his i in is it its of on or our she that the their them they this to was we were will with you your not'.split(
    ' '
  )
);

/** Most frequent words, ignoring very common English filler words. */
export function topWords(text: string, limit = 8): [string, number][] {
  const counts = new Map<string, number>();
  wordList(text).forEach((w) => {
    const k = w.toLocaleLowerCase();
    if (k.length < 2 || STOP_WORDS.has(k) || /^\d+$/.test(k)) return;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  });
  return Array.from(counts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit);
}

/** "45 sec", "3 min", "1 min 20 sec". */
export function formatDuration(seconds: number): string {
  if (seconds <= 0) return '0 sec';
  if (seconds < 60) return `${seconds} sec`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m} min ${s} sec` : `${m} min`;
}

/** Common length limits writers check against. */
export const LIMITS = [
  { label: 'X / Twitter post', max: 280, unit: 'characters' },
  { label: 'SMS (1 message)', max: 160, unit: 'characters' },
  { label: 'SEO title', max: 60, unit: 'characters' },
  { label: 'Meta description', max: 160, unit: 'characters' },
  { label: 'LinkedIn post', max: 3000, unit: 'characters' },
  { label: 'Instagram caption', max: 2200, unit: 'characters' },
] as const;
