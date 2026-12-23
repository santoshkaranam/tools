/**
 * @jest-environment node
 */
import {
  detectDelimiter,
  findUrlColumn,
  parseCsv,
  parseCsvRows,
  suggestUrlColumn,
} from '../csv';
import { detectTools } from '../detect';
import {
  buildFileName,
  chunk,
  dedupe,
  extractUrls,
  nameFromUrl,
  sanitizeFileName,
} from '../imageDownload';
import { crc32, createZip } from '../zip';

describe('CSV parsing', () => {
  it('handles quotes, escaped quotes, newlines in fields and BOM', () => {
    const rows = parseCsvRows(
      '\uFEFFa,b\n"x, y","He said ""hi"""\n"multi\nline",z\r\n'
    );
    expect(rows).toEqual([
      ['a', 'b'],
      ['x, y', 'He said "hi"'],
      ['multi\nline', 'z'],
    ]);
  });

  it('detects comma, semicolon, tab and pipe delimiters', () => {
    expect(detectDelimiter('a,b,c\n1,2,3')).toBe(',');
    expect(detectDelimiter('a;b;c\n1;2;3')).toBe(';');
    expect(detectDelimiter('a\tb\n1\t2')).toBe('\t');
    expect(detectDelimiter('a|b\n1|2')).toBe('|');
    expect(detectDelimiter('"x;y",b,c')).toBe(',');
  });

  it('treats a first row containing URLs as data', () => {
    const csv = parseCsv('https://x.com/a.jpg,cat\nhttps://x.com/b.jpg,dog');
    expect(csv.hasHeader).toBe(false);
    expect(csv.headers).toEqual(['Column 1', 'Column 2']);
    expect(csv.rows).toHaveLength(2);
  });
});

describe('URL column detection', () => {
  it.each([
    'urls',
    'url',
    'Urls',
    'Url',
    'ImageUrls',
    'image_url',
    'Product Image URL',
  ])('finds a column named %s', (name) => {
    const csv = parseCsv(
      `id,${name},title\n1,https://x.com/1.png,A\n2,https://x.com/2.png,B`
    );
    expect(findUrlColumn(csv)).toBe(1);
  });

  it('prefers the url-named column with the most URLs', () => {
    const csv = parseCsv(
      'page_url,image_url\nnot a link,https://x.com/1.png\n,https://x.com/2.png'
    );
    expect(findUrlColumn(csv)).toBe(1);
  });

  it('returns -1 when no header contains "url" and suggests the best column', () => {
    const csv = parseCsv(
      'sku;picture;name\n1;https://x.com/1.png;A\n2;https://x.com/2.png;B'
    );
    expect(findUrlColumn(csv)).toBe(-1);
    expect(suggestUrlColumn(csv)).toBe(1);
  });
});

describe('URL list and file names', () => {
  it('extracts URLs from free text', () => {
    expect(
      extractUrls(
        'https://a.com/1.jpg, https://a.com/2.png\n(see https://a.com/3.gif). junk'
      )
    ).toEqual([
      'https://a.com/1.jpg',
      'https://a.com/2.png',
      'https://a.com/3.gif',
    ]);
  });

  it('dedupes and chunks', () => {
    expect(dedupe(['a', 'b', 'a'], (x) => x)).toEqual({
      unique: ['a', 'b'],
      duplicates: 1,
    });
    expect(chunk([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });

  it('builds safe, unique file names with the right extension', () => {
    const used = new Map<string, number>();
    const opts = { numbered: false, total: 3, used };
    expect(nameFromUrl('https://x.com/p/cat%201.png?w=200')).toBe('cat 1.png');
    expect(
      buildFileName(
        { id: 0, url: 'https://x.com/p/cat.png' },
        'image/png',
        opts
      )
    ).toBe('cat.png');
    expect(
      buildFileName(
        { id: 1, url: 'https://y.com/q/cat.png' },
        'image/png',
        opts
      )
    ).toBe('cat (2).png');
    expect(
      buildFileName(
        { id: 2, url: 'https://x.com/img?id=7' },
        'image/webp',
        opts
      )
    ).toBe('img.webp');
    expect(
      buildFileName(
        { id: 4, url: 'https://x.com/a', name: 'Red mug: large' },
        'image/jpeg',
        {
          numbered: true,
          total: 12,
          used: new Map(),
        }
      )
    ).toBe('005-Red mug_ large.jpg');
    expect(sanitizeFileName('../etc/passwd')).toBe('_etc_passwd');
  });

  it('suggests the downloader for pasted image links', () => {
    expect(detectTools('https://x.com/a.jpg\nhttps://x.com/b.png')[0]).toBe(
      'images'
    );
  });
});

describe('ZIP writer', () => {
  it('computes standard CRC32', () => {
    expect(crc32(new TextEncoder().encode('123456789')).toString(16)).toBe(
      'cbf43926'
    );
  });

  it('writes a valid archive structure', async () => {
    const zip = createZip([
      { name: 'a.txt', data: new TextEncoder().encode('hello') },
      { name: 'ü.png', data: new Uint8Array([1, 2, 3]) },
    ]);
    const bytes = new Uint8Array(await zip.arrayBuffer());
    const view = new DataView(bytes.buffer);
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    const eocd = bytes.length - 22;
    expect(view.getUint32(eocd, true)).toBe(0x06054b50);
    expect(view.getUint16(eocd + 10, true)).toBe(2);
  });
});
