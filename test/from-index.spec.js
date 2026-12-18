const UnionReplacer = require('../dist/union-replacer.cjs');

// fromIndex lets a caller handle a part of the subject on its own and have
// the replacer go on after it, without copying the rest of the subject and
// shifting every position. The combined regexp still runs on the whole
// subject from lastIndex, so the patterns see what precedes fromIndex.
describe('UnionReplacer.replace with fromIndex', () => {
  const recordingBuilder = () => ({
    calls: [],
    addSubjectSlice(subject, start, end) { this.calls.push(['slice', start, end]); },
    addReplacedString(string) { this.calls.push(['replaced', string]); },
    build() { return this.calls; },
  });

  it('replaces in the rest of the subject only', () => {
    const r = new UnionReplacer([[/a/, 'A']]);
    expect(r.replace('aaba', {}, undefined, 1)).toBe('AbA');
  });

  it('gives the builder slices from fromIndex on', () => {
    const r = new UnionReplacer([[/a/, 'A']]);
    expect(r.replace('xxbab', {}, recordingBuilder(), 2)).toEqual([
      ['slice', 2, 3], ['replaced', 'A'], ['slice', 4, 5],
    ]);
  });

  it('replaces like on the sliced subject when no pattern looks behind', () => {
    const r = new UnionReplacer([[/a+/, '<$&>'], [/(b)(c)?/, '[$2$1]'], [/x/, (m) => m.toUpperCase()]]);
    const subject = 'xaabcbaxxcab';
    for (let i = 0; i <= subject.length; i++) {
      expect(r.replace(subject, {}, undefined, i)).toBe(r.replace(subject.slice(i)));
    }
  });

  it('lets the patterns see the part before fromIndex', () => {
    const r = new UnionReplacer([[/(?<=a)b/, 'B'], [/\bc/, 'W'], [/^d/, 'L']]);
    expect(r.replace('abcd', {}, undefined, 1)).toBe('Bcd');
    expect(r.replace('a\ndab c', {}, undefined, 2)).toBe('LaB W');
  });

  it('gives match positions in the whole subject', () => {
    const seen = [];
    const r = new UnionReplacer([[/a/, (ctx) => {
      const { match } = ctx;
      seen.push([ctx.index, match.index, ctx.input, match.input, ctx.atStart(), ctx.atEnd()]);
      return '';
    }, true]]);
    r.replace('aba', {}, undefined, 1);
    expect(seen).toEqual([[2, 2, 'aba', 'aba', false, true]]);
    seen.length = 0;
    r.replace('aba', {}, undefined, 0);
    expect(seen.map((s) => s[4])).toEqual([true, false]);
  });

  // The part before fromIndex is left out of the result, but not out of the
  // subject: replacements refer to it like String.prototype.replace would
  // with lastIndex set on the same regexp.
  it('gives replacements the whole subject', () => {
    expect(new UnionReplacer([[/b/, "[$`|$']"]]).replace('abc', {}, undefined, 1))
      .toBe('[a|c]c');
    expect(new UnionReplacer([[/b/, (m, offset, string) => `${offset}:${string}`]])
      .replace('abc', {}, undefined, 1))
      .toBe('1:abcc');
  });

  it('clamps fromIndex like String.prototype.indexOf', () => {
    const r = new UnionReplacer([[/a/, 'A']]);
    expect(r.replace('aa', {}, undefined, -1)).toBe('AA');
    expect(r.replace('aa', {}, undefined, NaN)).toBe('AA');
    expect(r.replace('aa', {}, undefined, 1.5)).toBe('A');
    expect(r.replace('aa', {}, undefined, 2)).toBe('');
    expect(r.replace('aa', {}, undefined, Infinity)).toBe('');
  });

  it('still matches at the end when starting there', () => {
    const r = new UnionReplacer([[/$/, 'E']]);
    expect(r.replace('ab', {}, undefined, 2)).toBe('E');
    expect(r.replace('ab', {}, undefined, Infinity)).toBe('E');
  });

  it('starts sticky matching at fromIndex', () => {
    const r = new UnionReplacer([[/a/, 'A']], 'gy');
    expect(r.replace('baab', {}, undefined, 1)).toBe('AAb');
    expect(r.replace('baab', {}, undefined, 0)).toBe('baab');
  });

  it('replaces the only sticky match at fromIndex without the g flag', () => {
    const r = new UnionReplacer([[/a/, 'A']], 'y');
    expect(r.replace('baab', {}, undefined, 1)).toBe('Aab');
    expect(r.replace('bbab', {}, undefined, 1)).toBe('bab');
  });

  // A regexp with neither g nor y ignores lastIndex and always searches from
  // the start, so such a replacer cannot honour fromIndex. Ignoring it like
  // RegExp#exec ignores lastIndex would put the part before fromIndex into
  // the result. The error comes whatever the value, so that it does not
  // depend on the input and shows on the first call.
  ['m', ''].forEach((flags) => {
    it(`rejects fromIndex on a replacer with flags '${flags}'`, () => {
      const r = new UnionReplacer([[/a/, 'A']], flags);
      expect(() => r.replace('aa', {}, undefined, 1)).toThrowError(TypeError);
      expect(() => r.replace('aa', {}, undefined, 0)).toThrowError(TypeError);
      expect(() => r.replace('aa', {}, recordingBuilder(), 0)).toThrowError(TypeError);
      expect(r.replace('aa', {}, undefined, undefined)).toBe('Aa');
      expect(r.regexp.lastIndex).toBe(0);
    });
  });

  it('allows reentrant calls with fromIndex', () => {
    const r = new UnionReplacer([
      [/\[([^\]]*)\]/, (ctx) => `(${ctx.replacer.replace(ctx.input, {}, undefined, ctx.index + 2).length})`, true],
      [/x/, 'X'],
    ]);
    expect(r.replace('x[ax]x', {}, undefined, 1)).toBe('(3)X');
    expect(r.regexp.lastIndex).toBe(0);
  });
});
