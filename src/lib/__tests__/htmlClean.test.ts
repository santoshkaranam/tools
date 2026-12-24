import {
  cleanHtml,
  plainTextToHtml,
  prettyHtml,
  stripDangerous,
} from '../htmlClean';

const opts = { keepLinks: true, keepImages: true, removeEmpty: true };

describe('cleanHtml', () => {
  it('removes scripts, styles, event handlers and unsafe links', () => {
    const out = cleanHtml(
      '<p style="color:red" class="x" onclick="evil()">Hi <a href="javascript:alert(1)">bad</a> <a href="https://ok.dev">ok</a></p><script>alert(1)</script><iframe src="x"></iframe><img src="x" onerror="evil()">',
      opts
    );
    expect(out).toBe(
      '<p>Hi bad <a href="https://ok.dev">ok</a></p><img src="x">'
    );
  });

  it('converts Google Docs styled spans to semantic tags', () => {
    const docs =
      '<b style="font-weight:normal;" id="docs-internal-guid-1"><p dir="ltr"><span style="font-weight:700">Bold</span> and <span style="font-style:italic">italic</span></p></b>';
    expect(cleanHtml(docs, opts)).toBe(
      '<p><strong>Bold</strong> and <em>italic</em></p>'
    );
  });

  it('turns Word bullet paragraphs into lists and drops Office markup', () => {
    const word =
      '<p class="MsoListParagraph" style="mso-list:l0 level1 lfo1">· First<o:p></o:p></p><p class="MsoListParagraph" style="mso-list:l0 level1 lfo1">· Second</p><p class="MsoNormal">After</p>';
    expect(cleanHtml(word, opts)).toBe(
      '<ul><li>First</li><li>Second</li></ul><p>After</p>'
    );
  });

  it('honours options and pretty-prints', () => {
    expect(
      cleanHtml(
        '<p><a href="https://x.dev">link</a><img src="https://x.dev/a.png"></p><p> </p>',
        { keepLinks: false, keepImages: false, removeEmpty: true }
      )
    ).toBe('<p>link</p>');
    expect(
      prettyHtml('<ul><li>a</li><li><strong>b</strong></li></ul><p>c</p>')
    ).toBe(
      '<ul>\n  <li>a</li>\n  <li><strong>b</strong></li>\n</ul>\n<p>c</p>'
    );
    expect(plainTextToHtml('a < b\nline 2\n\nnext')).toBe(
      '<p>a &lt; b<br>line 2</p>\n<p>next</p>'
    );
  });
});

describe('stripDangerous', () => {
  it('keeps formatting but removes executable parts', () => {
    const out = stripDangerous(
      '<p style="color:red" onclick="x()">Hi <a href="javascript:x()">a</a><img src="y" onerror="x()"><script>x()</script></p>'
    );
    expect(out).toBe('<p style="color:red">Hi <a>a</a><img src="y"></p>');
  });
});
