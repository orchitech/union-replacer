const UnionReplacer = require('../dist/union-replacer.cjs');

describe('MatchingContext', () => {
  /**
   * Replace match.
   *
   * @param {object} mctx - Matching context.
   * @returns {Array} Matching result.
   * @example const r = new UnionReplacer([[/^x|y|z$/, startEndReplace, true]]);
   */
  function startEndReplace(mctx) {
    const l = mctx.match[0].length;
    const s = mctx.atStart() ? 'S' : '_';
    const e = mctx.atEnd() ? 'E' : '_';
    return `[${s}${e}:${l}]`;
  }
  it('recognizes start and end', () => {
    const r = new UnionReplacer([[/^x|y|z$/, startEndReplace, true]]);
    expect(r.replace('xyz')).toBe('[S_:1][__:1][_E:1]');
  });
  it('recognizes start = end match and empty end', () => {
    const r = new UnionReplacer([[/x|$/, startEndReplace, true]]);
    expect(r.replace('x')).toBe('[SE:1][_E:0]');
  });
  it('recognizes empty start and empty end', () => {
    const r = new UnionReplacer([[/^|$/, startEndReplace, true]]);
    expect(r.replace('x')).toBe('[S_:0]x[_E:0]');
  });
  it('recognizes empty start and empty on empty string', () => {
    const r = new UnionReplacer([[/^|$/, startEndReplace, true]]);
    expect(r.replace('')).toBe('[SE:0]');
  });

  // The builder gets the context once more after the last match, for the rest
  // of the input, with nothing matched. atStart() and atEnd() are declared to
  // return a boolean and must not leak the missing match there as null.
  it('recognizes neither start nor end without a match', () => {
    const seen = [];
    const r = new UnionReplacer([[/x/, '']]);
    r.replace('x', {}, {
      addSubjectSlice(subject, start, end, ctx) { seen.push([ctx.atStart(), ctx.atEnd()]); },
      addReplacedString() {},
      build() {},
    });
    expect(seen).toEqual([[true, true], [false, false]]);
  });
});

describe('MatchingContext match accessors', () => {
  // capture(), captureCount, index, input and groups read the match of the
  // combined pattern directly, so that a replacement does not have to pay for
  // building ctx.match. They must agree with ctx.match in every respect.
  const rules = (replacement) => [
    [/(a)(b)?/, replacement, true],
    [/(?<first>c)(d)/, replacement, true],
    [/e/, replacement, true],
  ];

  it('agree with ctx.match', () => {
    const seen = [];
    const r = new UnionReplacer(rules((ctx) => {
      const { match } = ctx;
      seen.push({
        captures: Array.from({ length: match.length + 2 }, (_, i) => ctx.capture(i - 1)),
        captureCount: ctx.captureCount,
        index: ctx.index,
        input: ctx.input,
        groups: ctx.groups,
        expected: {
          captures: [undefined, ...match, undefined],
          captureCount: match.length,
          index: match.index,
          input: match.input,
          groups: match.groups,
        },
      });
      return '';
    }));
    r.replace('xacdabe');
    expect(seen.length).toBe(4);
    seen.forEach(({ expected, ...actual }) => expect(actual).toEqual(expected));
    expect(seen.map((s) => s.captures)).toEqual([
      [undefined, 'a', 'a', undefined, undefined],
      [undefined, 'cd', 'c', 'd', undefined],
      [undefined, 'ab', 'a', 'b', undefined],
      [undefined, 'e', undefined],
    ]);
  });

  it('hand the same ctx.match to the replacement and the builder within a match', () => {
    const fromReplacement = [];
    const fromBuilder = [];
    const r = new UnionReplacer(rules((ctx) => {
      fromReplacement.push(ctx.match);
      return '';
    }));
    r.replace('abcde', {}, {
      addSubjectSlice() {},
      addReplacedString(string, ctx) { fromBuilder.push(ctx.match); },
      build() {},
    });
    expect(fromBuilder.length).toBe(3);
    fromBuilder.forEach((match, i) => expect(match).toBe(fromReplacement[i]));
    expect(fromReplacement[0]).not.toBe(fromReplacement[1]);
  });

  // The builder receives the context once more after the last match, for the
  // rest of the input. Nothing is matched at that point. index and input keep
  // their declared types there, so that type-checked code reading them cannot
  // throw: index is -1, as with indexOf, and input is still the whole input.
  it('report no match after the last match', () => {
    let last;
    const r = new UnionReplacer(rules(() => ''));
    r.replace('xcdx', {}, {
      addSubjectSlice(subject, start, end, ctx) {
        last = {
          match: ctx.match,
          index: ctx.index,
          input: ctx.input,
          groups: ctx.groups,
          captureCount: ctx.captureCount,
          capture: ctx.capture(0),
        };
      },
      addReplacedString() {},
      build() {},
    });
    expect(last).toEqual({
      match: null,
      index: -1,
      input: 'xcdx',
      groups: undefined,
      captureCount: 0,
      capture: undefined,
    });
  });

  // A replacer without the g flag stops after its first match, and the
  // builder call for the rest of the input has always still seen that match
  // in ctx.match. That stays so, and the accessors agree with it.
  ['', 'y'].forEach((flags) => {
    it(`keep the only match of a replacer with flags '${flags}' for the rest of the input`, () => {
      let replaced;
      let last;
      const r = new UnionReplacer([[/a/, (ctx) => { replaced = ctx.match; return 'A'; }, true]], flags);
      const output = r.replace('aba', {}, {
        output: '',
        addSubjectSlice(subject, start, end, ctx) {
          this.output += subject.slice(start, end);
          last = {
            match: ctx.match,
            index: ctx.index,
            captureCount: ctx.captureCount,
            capture: ctx.capture(0),
          };
        },
        addReplacedString(string) { this.output += string; },
        build() { return this.output; },
      });
      expect(output).toBe('Aba');
      expect(last.match).toBe(replaced);
      expect(last).toEqual({
        match: replaced,
        index: 0,
        captureCount: 1,
        capture: 'a',
      });
    });
  });
});
