/**
 * Letter-case conversions. Prose cases (upper, lower, title, sentence)
 * keep the text as-is; identifier cases (camelCase, snake_case…) split
 * on spaces, punctuation and camel boundaries and work line by line.
 */

export type CaseId =
  | 'upper'
  | 'lower'
  | 'title'
  | 'sentence'
  | 'camel'
  | 'pascal'
  | 'snake'
  | 'kebab'
  | 'constant'
  | 'dot'
  | 'path'
  | 'header'
  | 'invert'
  | 'alternating';

const SMALL_WORDS = new Set(
  'a an and as at but by en for if in nor of on or per the to v vs via'.split(
    ' '
  )
);

/** Splits "helloWorld HTTPServer_v2-final" → hello World HTTP Server v2 final */
export function splitWords(text: string): string[] {
  return (
    text
      .replace(/([\p{Ll}\d])(\p{Lu})/gu, '$1 $2')
      .replace(/(\p{Lu})(\p{Lu}\p{Ll})/gu, '$1 $2')
      .match(/[\p{L}\p{N}]+/gu) ?? []
  );
}

const cap = (w: string) =>
  w.charAt(0).toLocaleUpperCase() + w.slice(1).toLocaleLowerCase();

function titleCase(text: string): string {
  let first = true;
  return text.replace(
    /[\p{L}\p{N}][\p{L}\p{N}'’]*/gu,
    (word, offset: number) => {
      const lower = word.toLocaleLowerCase();
      // Capitalise the first word, words after : or . and anything not "small".
      const prev = text.slice(Math.max(0, offset - 2), offset);
      const forced = first || /[:.!?]\s*$/.test(prev);
      first = false;
      if (!forced && SMALL_WORDS.has(lower)) return lower;
      return cap(word);
    }
  );
}

function sentenceCase(text: string): string {
  const lower = text.toLocaleLowerCase();
  return lower
    .replace(
      /(^\s*|[.!?]\s+)(\p{L})/gu,
      (_m, pre: string, ch: string) => pre + ch.toLocaleUpperCase()
    )
    .replace(/\bi\b/g, 'I');
}

const perLine = (text: string, fn: (line: string) => string) =>
  text.split('\n').map(fn).join('\n');

export function convertCase(text: string, id: CaseId): string {
  switch (id) {
    case 'upper':
      return text.toLocaleUpperCase();
    case 'lower':
      return text.toLocaleLowerCase();
    case 'title':
      return titleCase(text);
    case 'sentence':
      return sentenceCase(text);
    case 'invert':
      return [...text]
        .map((c) =>
          c === c.toLocaleUpperCase()
            ? c.toLocaleLowerCase()
            : c.toLocaleUpperCase()
        )
        .join('');
    case 'alternating': {
      let i = 0;
      return [...text]
        .map((c) => {
          if (!/\p{L}/u.test(c)) return c;
          i += 1;
          return i % 2 ? c.toLocaleLowerCase() : c.toLocaleUpperCase();
        })
        .join('');
    }
    default:
      return perLine(text, (line) => {
        const words = splitWords(line);
        if (!words.length) return '';
        const lower = words.map((w) => w.toLocaleLowerCase());
        switch (id) {
          case 'camel':
            return lower[0] + lower.slice(1).map(cap).join('');
          case 'pascal':
            return lower.map(cap).join('');
          case 'snake':
            return lower.join('_');
          case 'kebab':
            return lower.join('-');
          case 'constant':
            return lower.join('_').toLocaleUpperCase();
          case 'dot':
            return lower.join('.');
          case 'path':
            return lower.join('/');
          case 'header':
            return lower.map(cap).join('-');
          default:
            return line;
        }
      });
  }
}

export const CASES: { id: CaseId; label: string; example: string }[] = [
  { id: 'upper', label: 'UPPERCASE', example: 'HELLO WORLD' },
  { id: 'lower', label: 'lowercase', example: 'hello world' },
  { id: 'title', label: 'Title Case', example: 'The Lord of the Rings' },
  {
    id: 'sentence',
    label: 'Sentence case',
    example: 'Hello world. How are you?',
  },
  { id: 'camel', label: 'camelCase', example: 'helloWorld' },
  { id: 'pascal', label: 'PascalCase', example: 'HelloWorld' },
  { id: 'snake', label: 'snake_case', example: 'hello_world' },
  { id: 'kebab', label: 'kebab-case', example: 'hello-world' },
  { id: 'constant', label: 'CONSTANT_CASE', example: 'HELLO_WORLD' },
  { id: 'dot', label: 'dot.case', example: 'hello.world' },
  { id: 'path', label: 'path/case', example: 'hello/world' },
  { id: 'header', label: 'Header-Case', example: 'Hello-World' },
  { id: 'invert', label: 'iNVERT cASE', example: 'hELLO wORLD' },
  { id: 'alternating', label: 'aLtErNaTiNg', example: 'hElLo WoRlD' },
];
