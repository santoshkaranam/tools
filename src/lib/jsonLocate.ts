/**
 * Minimal strict JSON scanner used only after JSON.parse has failed, to find
 * the position of the first error with a consistent message in every browser
 * (engines word these differently and newer V8 often omits the position).
 */
/* eslint-disable @typescript-eslint/no-use-before-define -- value(), object()
   and array() are mutually recursive; function declarations are hoisted. */

export type JsonSyntaxError = { position: number; message: string };

export function locateJsonError(text: string): JsonSyntaxError | undefined {
  let i = 0;

  const fail = (message: string): never => {
    throw Object.assign(new Error(message), { position: i });
  };
  const ws = () => {
    while (i < text.length && ' \t\n\r'.includes(text[i]!)) i += 1;
  };
  const describe = () => (i >= text.length ? 'end of input' : `"${text[i]}"`);

  const literal = (word: string) => {
    if (text.startsWith(word, i)) i += word.length;
    else fail(`Unexpected ${describe()} — expected a value`);
  };

  const string = () => {
    i += 1; // opening quote
    while (i < text.length) {
      const c = text[i]!;
      if (c === '"') {
        i += 1;
        return;
      }
      if (c === '\\') {
        const n = text[i + 1];
        if (n === 'u') {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) {
            i += 1;
            fail('Invalid \\u escape — needs 4 hex digits');
          }
          i += 6;
        } else if (n !== undefined && '"\\/bfnrt'.includes(n)) {
          i += 2;
        } else {
          i += 1;
          fail(`Invalid escape "\\${n ?? ''}" in string`);
        }
      } else if (c < ' ') {
        fail(
          c === '\n'
            ? 'Unterminated string (line break inside quotes)'
            : 'Control character in string must be escaped'
        );
      } else {
        i += 1;
      }
    }
    fail('Unterminated string');
  };

  const number = () => {
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
    if (!m) fail(`Unexpected ${describe()} — invalid number`);
    i += m![0].length;
  };

  const value = (): void => {
    ws();
    const c = text[i];
    if (c === '{') return object();
    if (c === '[') return array();
    if (c === '"') return string();
    if (c === 't') return literal('true');
    if (c === 'f') return literal('false');
    if (c === 'n') return literal('null');
    if (c === '-' || (c !== undefined && c >= '0' && c <= '9')) return number();
    if (c === "'")
      return fail('Strings must use double quotes (") not single quotes');
    return fail(`Unexpected ${describe()} — expected a value`);
  };

  function object(): void {
    i += 1;
    ws();
    if (text[i] === '}') {
      i += 1;
      return;
    }
    for (;;) {
      ws();
      if (text[i] !== '"') {
        if (text[i] === '}') fail('Trailing comma before "}" is not allowed');
        fail(
          `Unexpected ${describe()} — property names must be in double quotes`
        );
      }
      string();
      ws();
      if (text[i] !== ':')
        fail(`Expected ":" after property name, found ${describe()}`);
      i += 1;
      value();
      ws();
      if (text[i] === ',') {
        i += 1;
      } else if (text[i] === '}') {
        i += 1;
        return;
      } else {
        fail(`Expected "," or "}" after property value, found ${describe()}`);
      }
    }
  }

  function array(): void {
    i += 1;
    ws();
    if (text[i] === ']') {
      i += 1;
      return;
    }
    for (;;) {
      value();
      ws();
      if (text[i] === ',') {
        i += 1;
        ws();
        if (text[i] === ']') fail('Trailing comma before "]" is not allowed');
      } else if (text[i] === ']') {
        i += 1;
        return;
      } else {
        fail(`Expected "," or "]" after array item, found ${describe()}`);
      }
    }
  }

  try {
    value();
    ws();
    if (i < text.length)
      fail(`Unexpected ${describe()} after the end of the JSON value`);
    return undefined;
  } catch (e) {
    const err = e as Error & { position?: number };
    return { position: err.position ?? i, message: err.message };
  }
}
