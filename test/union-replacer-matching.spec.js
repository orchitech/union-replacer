const itMatchesStringReplace = require('./behavior/itMatchesStringReplace');
const UnionReplacer = require('../dist/union-replacer.cjs');

// Where the match boundaries land is the library's own business: it drives one
// combined regexp rather than the rule's, and then has to advance past each
// match itself. These are the edge cases where that is easy to get wrong --
// empty matches, matches at the very start or end, surrogate pairs -- each one
// pinned to what String.prototype.replace does with the same single rule.
const CASES = [
  ['ignores unicode surrogate pairs by default', '=\uD83D\uDC362=', /\b/g, '_'],
  ['respects unicode surrogate pairs with the u flag', '=\uD83D\uDC362=', /\b/gu, '_'],
  ['works with surrogate pairs at the beggining and end', '\uD83D\uDC362', /\b/gu, '_'],
  ['treats leading match', 'abc', /^./g, '_'],
  ['treats trailing match', 'abc', /.$/g, '_'],
  ['treats consecutive matches', 'abc', /./g, '$`'],
  ['works when nothing matched', 'abc', /[^\s\S]/g, '_'],
];

// In full-unicode mode, an empty match right before a surrogate pair has to be
// stepped over together with the whole pair. Stepping into the middle of it
// sends exec() back to the start of the pair, to the same empty match, and the
// replace never returns. The word boundary cases above never match there, so
// it is pinned separately for both flags that switch the mode on. A v regexp
// reports `unicode` as false, which is how v got missed. A flag unknown to the
// engine is a parse error in a literal, so the patterns are built from strings,
// and only once the engine is known to accept the flag.
const flagSupported = (flag) => {
  try {
    return !!new RegExp('', flag);
  // eslint-disable-next-line no-unused-vars
  } catch (e) {
    return false;
  }
};

describe('UnionReplacer.prototype.replace matching', () => {
  CASES.forEach((testCase) => itMatchesStringReplace(...testCase));

  ['u', 'v'].forEach((flag) => {
    it(`steps over surrogate pairs after empty matches with the ${flag} flag`, () => {
      if (!flagSupported(flag)) {
        pending(`this engine does not implement the RegExp ${flag} flag`);
      }
      const pattern = new RegExp('(?:)', `g${flag}`);
      // Spelled out rather than taken from String.prototype.replace: with v,
      // V8 in Node 22 and 24 has the same bug there and never returns.
      [
        ['\uD83D\uDC36', '|\uD83D\uDC36|'],
        ['=\uD83D\uDC362=', '|=|\uD83D\uDC36|2|=|'],
        ['\uD83D\uDC36\uD83D\uDC36', '|\uD83D\uDC36|\uD83D\uDC36|'],
      ].forEach(([input, expected]) => {
        // A regression loops instead of failing, so give up after the most
        // matches an input can have: one at every code unit and one at the end.
        let matches = 0;
        const replacement = () => {
          matches += 1;
          if (matches > input.length + 1) {
            throw new Error(`more than ${input.length + 1} matches in ${JSON.stringify(input)}`);
          }
          return '|';
        };
        expect(new UnionReplacer([[pattern, replacement]], pattern.flags).replace(input))
          .withContext(JSON.stringify(input))
          .toBe(expected);
      });
    });
  });
});
