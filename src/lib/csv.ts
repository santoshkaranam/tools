/**
 * Small RFC 4180 CSV parser (quoted fields, "" escapes, newlines inside
 * quotes, BOM) with delimiter detection — enough for spreadsheets exported
 * from Excel, Google Sheets or databases.
 */

export type ParsedCsv = {
  headers: string[];
  rows: string[][];
  delimiter: string;
  /** False when the first row already contained data (e.g. a URL). */
  hasHeader: boolean;
};

const DELIMITERS = [',', ';', '\t', '|'];

/** Picks the delimiter that occurs most (outside quotes) in the first line. */
export function detectDelimiter(text: string): string {
  const firstLine: string[] = [];
  let quoted = false;
  for (const ch of text) {
    if (ch === '"') quoted = !quoted;
    if (!quoted && (ch === '\n' || ch === '\r')) break;
    if (!quoted) firstLine.push(ch);
  }
  let best = ',';
  let bestCount = 0;
  DELIMITERS.forEach((d) => {
    const n = firstLine.filter((c) => c === d).length;
    if (n > bestCount) {
      best = d;
      bestCount = n;
    }
  });
  return best;
}

export function parseCsvRows(
  input: string,
  delimiter = detectDelimiter(input)
): string[][] {
  const text = input.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"' && field === '') {
      quoted = true;
    } else if (ch === delimiter) {
      row.push(field);
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  // Drop completely empty lines.
  return rows.filter((r) => r.some((c) => c.trim() !== ''));
}

const looksLikeUrl = (v: string) => /^https?:\/\/\S+$/i.test(v.trim());

export function parseCsv(input: string): ParsedCsv {
  const delimiter = detectDelimiter(input);
  const all = parseCsvRows(input, delimiter);
  if (!all.length)
    return { headers: [], rows: [], delimiter, hasHeader: false };
  const width = Math.max(...all.map((r) => r.length));
  const first = all[0]!;
  const hasHeader = !first.some(looksLikeUrl);
  const headers = Array.from({ length: width }, (_, i) =>
    hasHeader && first[i]?.trim() ? first[i]!.trim() : `Column ${i + 1}`
  );
  const rows = (hasHeader ? all.slice(1) : all).map((r) =>
    Array.from({ length: width }, (_, i) => (r[i] ?? '').trim())
  );
  return { headers, rows, delimiter, hasHeader };
}

/** Number of cells in a column that are http(s) URLs. */
export function urlCount(csv: ParsedCsv, column: number): number {
  return csv.rows.filter((r) => looksLikeUrl(r[column] ?? '')).length;
}

/**
 * Column whose name contains "url" (Url, URLs, image_url, ImageUrls…);
 * when several match, the one with the most valid URLs wins. Returns -1 if
 * no header contains "url".
 */
export function findUrlColumn(csv: ParsedCsv): number {
  const candidates = csv.headers
    .map((h, i) => ({ i, named: /url/i.test(h), count: urlCount(csv, i) }))
    .filter((c) => c.named);
  if (!candidates.length) return -1;
  candidates.sort((a, b) => b.count - a.count);
  return candidates[0]!.i;
}

/** Best guess when no column is named *url*: the one with most URLs. */
export function suggestUrlColumn(csv: ParsedCsv): number {
  let best = 0;
  let bestCount = -1;
  csv.headers.forEach((_, i) => {
    const n = urlCount(csv, i);
    if (n > bestCount) {
      best = i;
      bestCount = n;
    }
  });
  return best;
}
