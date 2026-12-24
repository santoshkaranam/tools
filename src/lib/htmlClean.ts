/**
 * Turns pasted rich text (Word, Google Docs, web pages), Markdown or plain
 * text into clean, semantic, sanitised HTML.
 *
 * Sanitising is allow-list based: only the tags and attributes below
 * survive, URLs must be http(s)/mailto/tel/relative, and everything else
 * (scripts, styles, event handlers, iframes, Office markup) is dropped.
 */

const ALLOWED: Record<string, string[]> = {
  p: [],
  br: [],
  hr: [],
  h1: [],
  h2: [],
  h3: [],
  h4: [],
  h5: [],
  h6: [],
  strong: [],
  em: [],
  u: [],
  s: [],
  del: [],
  ins: [],
  sub: [],
  sup: [],
  mark: [],
  small: [],
  code: [],
  pre: [],
  kbd: [],
  blockquote: [],
  ul: [],
  ol: ['start'],
  li: [],
  dl: [],
  dt: [],
  dd: [],
  a: ['href', 'title'],
  img: ['src', 'alt', 'width', 'height'],
  table: [],
  thead: [],
  tbody: [],
  tfoot: [],
  tr: [],
  th: ['colspan', 'rowspan', 'scope'],
  td: ['colspan', 'rowspan'],
  caption: [],
  figure: [],
  figcaption: [],
};

const RENAME: Record<string, string> = { b: 'strong', i: 'em', strike: 's' };
const DROP = new Set([
  'script',
  'style',
  'noscript',
  'iframe',
  'object',
  'embed',
  'meta',
  'link',
  'title',
  'head',
  'xml',
  'template',
  'svg',
  'math',
  'form',
  'input',
  'button',
  'select',
  'textarea',
]);
const BLOCK = new Set([
  'p',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'ul',
  'ol',
  'li',
  'blockquote',
  'pre',
  'table',
  'thead',
  'tbody',
  'tfoot',
  'tr',
  'th',
  'td',
  'caption',
  'figure',
  'figcaption',
  'hr',
  'dl',
  'dt',
  'dd',
  'div',
]);

export type CleanOptions = {
  keepLinks: boolean;
  keepImages: boolean;
  removeEmpty: boolean;
};

const safeUrl = (url: string, img: boolean) => {
  const u = url.trim();
  if (/^(https?:|mailto:|tel:|#|\/|\.\.?\/)/i.test(u)) return u;
  if (img && /^data:image\/(png|jpe?g|gif|webp);base64,/i.test(u)) return u;
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u)) return u; // relative
  return null;
};

function styleWrap(el: Element): string[] {
  const style = (el.getAttribute('style') ?? '').toLowerCase();
  const wraps: string[] = [];
  const weight = style.match(/font-weight:\s*(\w+)/)?.[1];
  if (weight && (weight === 'bold' || Number(weight) >= 600))
    wraps.push('strong');
  if (/font-style:\s*italic/.test(style)) wraps.push('em');
  if (/text-decoration[^;]*underline/.test(style)) wraps.push('u');
  if (/text-decoration[^;]*line-through/.test(style)) wraps.push('s');
  if (/vertical-align:\s*super/.test(style)) wraps.push('sup');
  if (/vertical-align:\s*sub/.test(style)) wraps.push('sub');
  return wraps;
}

function cleanNode(node: Node, out: Node, doc: Document, opts: CleanOptions) {
  node.childNodes.forEach((child) => {
    if (child.nodeType === 3) {
      out.appendChild(doc.createTextNode(child.textContent ?? ''));
      return;
    }
    if (child.nodeType !== 1) return; // comments etc.
    const el = child as Element;
    let tag = el.tagName.toLowerCase().replace(/^o:/, 'o-');
    if (DROP.has(tag) || tag.startsWith('o-') || tag.includes(':')) return;
    tag = RENAME[tag] ?? tag;

    // Google Docs wraps everything in <b style="font-weight:normal">.
    if (
      tag === 'strong' &&
      /font-weight:\s*(normal|400)/i.test(el.getAttribute('style') ?? '')
    ) {
      cleanNode(el, out, doc, opts);
      return;
    }
    if (tag === 'a' && !opts.keepLinks) {
      cleanNode(el, out, doc, opts);
      return;
    }
    if (tag === 'img' && !opts.keepImages) return;

    // Styled spans (Google Docs, Word) → semantic inline tags.
    if (tag === 'span' || tag === 'font') {
      let target: Node = out;
      styleWrap(el).forEach((w) => {
        const wrap = doc.createElement(w);
        target.appendChild(wrap);
        target = wrap;
      });
      cleanNode(el, target, doc, opts);
      return;
    }
    if (
      tag === 'div' ||
      tag === 'section' ||
      tag === 'article' ||
      tag === 'main' ||
      tag === 'header' ||
      tag === 'footer'
    ) {
      const hasBlock = Array.from(el.children).some((c) =>
        BLOCK.has(c.tagName.toLowerCase())
      );
      if (hasBlock) {
        cleanNode(el, out, doc, opts);
        return;
      }
      tag = 'p';
    }
    if (!(tag in ALLOWED)) {
      cleanNode(el, out, doc, opts); // unknown wrapper → keep its content
      return;
    }

    const clean = doc.createElement(tag);
    ALLOWED[tag]!.forEach((attr) => {
      const v = el.getAttribute(attr);
      if (v === null) return;
      if (attr === 'href' || attr === 'src') {
        const safe = safeUrl(v, attr === 'src');
        if (safe) clean.setAttribute(attr, safe);
      } else clean.setAttribute(attr, v);
    });
    if (tag === 'a' && !clean.getAttribute('href')) {
      cleanNode(el, out, doc, opts);
      return;
    }
    if (tag === 'img' && !clean.getAttribute('src')) return;
    cleanNode(el, clean, doc, opts);
    out.appendChild(clean);
  });
}

/** Word "MsoListParagraph" bullets → real <ul>/<ol> lists. */
function fixWordLists(root: Element, doc: Document) {
  const paras = Array.from(root.querySelectorAll('p')).filter(
    (p) =>
      /^\s*([·•o§▪\-–]|\d+[.)]|[a-z][.)])\s+/i.test(p.textContent ?? '') &&
      /mso-list|MsoList/i.test(
        `${p.getAttribute('style') ?? ''} ${p.getAttribute('class') ?? ''}`
      )
  );
  let list: HTMLElement | null = null;
  paras.forEach((p) => {
    const ordered = /^\s*\d+[.)]/.test(p.textContent ?? '');
    const prev = p.previousElementSibling;
    if (!list || prev !== list || (list.tagName === 'OL') !== ordered) {
      list = doc.createElement(ordered ? 'ol' : 'ul');
      p.before(list);
    }
    const li = doc.createElement('li');
    li.innerHTML = p.innerHTML;
    // Remove the fake bullet text Word inserts.
    const first = li.firstChild;
    if (first?.nodeType === 3)
      first.textContent = (first.textContent ?? '').replace(
        /^\s*([·•o§▪\-–]|\d+[.)]|[a-z][.)])\s+/i,
        ''
      );
    li.querySelectorAll(
      '[style*="mso-list:Ignore"], [style*="mso-list: Ignore"]'
    ).forEach((n) => n.remove());
    list.appendChild(li);
    p.remove();
  });
}

function removeEmpty(root: Element) {
  root
    .querySelectorAll('p, h1, h2, h3, h4, h5, h6, li, strong, em, u, s, span')
    .forEach((el) => {
      if (
        !el.textContent?.replace(/[\s\u00a0]/g, '') &&
        !el.querySelector('img, br, hr')
      )
        el.remove();
    });
}

export function cleanHtml(html: string, opts: CleanOptions): string {
  const parser = new DOMParser();
  const src = parser.parseFromString(html, 'text/html');
  fixWordLists(src.body, src);
  const out = document.implementation.createHTMLDocument('');
  const root = out.createElement('div');
  cleanNode(src.body, root, out, opts);
  // Merge whitespace and remove nbsp-only runs.
  root.querySelectorAll('*').forEach((el) => {
    if (el.tagName === 'PRE') return;
    el.childNodes.forEach((node) => {
      const textNode = node;
      if (textNode.nodeType === 3 && !el.closest('pre')) {
        textNode.textContent = (textNode.textContent ?? '').replace(
          /[ \t\r\n]+/g,
          ' '
        );
      }
    });
  });
  if (opts.removeEmpty) removeEmpty(root);
  return root.innerHTML;
}

export function plainTextToHtml(text: string): string {
  const esc = (s: string) =>
    s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return text
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => `<p>${esc(p).replace(/\n/g, '<br>')}</p>`)
    .join('\n');
}

const VOID = new Set(['br', 'hr', 'img']);
const escText = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\u00a0/g, '&nbsp;');
const escAttr = (s: string) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;');

/** Pretty-prints sanitised HTML: block elements on their own lines. */
export function prettyHtml(html: string): string {
  const doc = document.implementation.createHTMLDocument('');
  const root = doc.createElement('div');
  root.innerHTML = html;
  const lines: string[] = [];
  const inline = (n: Node): string => {
    if (n.nodeType === 3) return escText(n.textContent ?? '');
    if (n.nodeType !== 1) return '';
    const el = n as Element;
    const tag = el.tagName.toLowerCase();
    const attrs = Array.from(el.attributes)
      .map((a) => ` ${a.name}="${escAttr(a.value)}"`)
      .join('');
    if (VOID.has(tag)) return `<${tag}${attrs}>`;
    return `<${tag}${attrs}>${Array.from(el.childNodes)
      .map(inline)
      .join('')}</${tag}>`;
  };
  const walk = (n: Node, depth: number) => {
    const pad = '  '.repeat(depth);
    if (n.nodeType === 3) {
      const t = (n.textContent ?? '').trim();
      if (t) lines.push(pad + escText(t));
      return;
    }
    if (n.nodeType !== 1) return;
    const el = n as Element;
    const tag = el.tagName.toLowerCase();
    const hasBlockChild = Array.from(el.children).some((c) =>
      BLOCK.has(c.tagName.toLowerCase())
    );
    if (!BLOCK.has(tag) || !hasBlockChild || tag === 'pre') {
      lines.push(pad + inline(el).trim());
      return;
    }
    const attrs = Array.from(el.attributes)
      .map((a) => ` ${a.name}="${escAttr(a.value)}"`)
      .join('');
    lines.push(`${pad}<${tag}${attrs}>`);
    el.childNodes.forEach((c) => walk(c, depth + 1));
    lines.push(`${pad}</${tag}>`);
  };
  root.childNodes.forEach((c) => walk(c, 0));
  return lines.filter((l) => l.trim()).join('\n');
}

/**
 * Light clean-up for pasted content shown in the source editor: keeps the
 * visual formatting but removes anything that could run code.
 */
export function stripDangerous(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  doc
    .querySelectorAll(
      'script, iframe, object, embed, link, meta, base, form, style'
    )
    .forEach((n) => n.remove());
  doc.querySelectorAll('*').forEach((el) => {
    Array.from(el.attributes).forEach((a) => {
      const name = a.name.toLowerCase();
      if (name.startsWith('on')) el.removeAttribute(a.name);
      else if (
        ['href', 'src', 'xlink:href', 'action', 'formaction'].includes(name) &&
        /^\s*(javascript|vbscript|data:text)/i.test(a.value)
      ) {
        el.removeAttribute(a.name);
      }
    });
  });
  return doc.body.innerHTML;
}
