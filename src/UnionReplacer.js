/*! UnionReplacer 1.0 | orchi.tech | (c) 2019 Orchitech Solutions, s.r.o. | MIT License */

/**
 * UnionReplacer provides a simple and easy-to-use alternative for more complex lexers.
 * From the user perspective, it's just a natural extension of {@link String#replace}
 * functionality. The processing is driven by a single native regular expression
 * combined from user-supplied patterns, which makes it very efficient.
 */

import UnionReplacerElement from './UnionReplacerElement';
import ReplacementStringBuilder from './ReplacementStringBuilder';
import MatchingContext from './MatchingContext';

// Performance-critical
const findMatchingElementEs6 = (elements, fullMatch) => elements
  .find((element) => fullMatch[element.captureNum] !== undefined);
// ...but avoid polyfill
const findMatchingElementEs5 = (elements, fullMatch) => {
  for (let i = 0; i < elements.length; i++) {
    const element = elements[i];
    if (fullMatch[element.captureNum] !== undefined) {
      return element;
    }
  }
  return undefined;
};
const findMatchingElement = Array.prototype.find
  ? findMatchingElementEs6
  : findMatchingElementEs5;

const clampIndex = (n, length) => (n > 0 ? Math.min(Math.floor(n), length) : 0);

const splitsSurrogatePair = (s, i) => {
  const lead = s.charCodeAt(i - 1);
  const trail = s.charCodeAt(i);
  return lead >= 0xD800 && lead <= 0xDBFF && trail >= 0xDC00 && trail <= 0xDFFF;
};

function compile() {
  const regexpStr = this.elements.length > 0
    ? this.elements.map((element) => element.capturePatternStr).join('|')
    : '^[^\\s\\S]';
  this.regexp = new RegExp(regexpStr, this.flags);
  this.fullUnicode = !!(this.regexp.unicode || this.regexp.unicodeSets);
}

/**
 * Class encapsulating several {@link String#replace}-like replacements
 * combined into a single one-pass text processor.
 */
class UnionReplacer {
  /**
   * Create a UnionReplacer instance performing the specified replaces.
   *
   * @param {Array<UnionReplacer.ReplaceTuple>} replaces - Replaces to be performed
   *   specified as an array of {@link UnionReplacer.ReplaceTuple} array tuples.
   *   The order of elements in `replaces` is important: if any pattern is matched,
   *   the corresponding amount of input is consumed and subsequent patterns
   *   will not match on such part of the input.
   * @param {string} [flags=gm] - Flags for replacement, defaults to 'gm'.
   * @throws {SyntaxError} Invalid regular expression pattern encountered while
   *   building the combined pattern. Supplying the same capture group name in
   *   different replacement patterns gets here on engines predating ES2025
   *   duplicate named capture groups.
   * @throws {SyntaxError} Octal escapes are not allowed in patterns.
   * @see {@link https://github.com/orchitech/union-replacer/blob/master/README.md#alternation-semantics|Alternation semantics}
   * @example replacer = new UnionReplacer([[/\$foo\b/, 'bar'], [/\\(.)/, '$1']]);
   * @example
   * // Simple URI encoder
   * replacer = new UnionReplacer([
   *   [/ /, '+'],
   *   [/[^\w.,-]/, (m) => `%${m.charCodeAt(0).toString(16)}`],
   * ]);
   * @example replacer = new UnionReplacer([[/\$foo\b/, 'bar'], [/\\(.)/, '$1']], 'gi');
   * @see RegExp#flags
   */
  constructor(replaces, flags = 'gm') {
    /**
     * @readonly
     * @type {string}
     */
    this.flags = flags;
    /** @private */
    this.elements = [];
    let captureNum = 1;
    replaces.forEach((replace) => {
      const element = new UnionReplacerElement(...replace);
      element.compile(captureNum);
      captureNum += element.captureCount;
      this.elements.push(element);
    });
    compile.call(this);
  }

  /**
   * Build the underlying combined regular expression. This method has no effect
   * since v2.0, as the builder-like functionality has been removed and underlying
   * data structures are prepared in the constructor.
   *
   * @deprecated Since v2.0.
   */
  // eslint-disable-next-line class-methods-use-this
  compile() {
  }

  /**
   * Perform search and replace with the combined patterns and use corresponding
   * replacements for the particularly matched patterns.
   *
   * @method UnionReplacer#replace
   * @variation 1
   * @param {string} subject - Input to search and process.
   * @param {object} [userCtx={}] - User-provided context to be passed as `this`
   *   when calling replacement functions and as a parameter of the builder calls.
   * @param {undefined} [builder] - Leave out or pass `undefined` to get a string.
   * @param {number} [fromIndex] - Index in `subject` to start at, see
   *   {@link UnionReplacer#replace(2)}.
   * @returns {string} New string with the matches replaced. Or any type when a
   *   custom builder is provided.
   * @throws {TypeError} `fromIndex` is given to a replacer with neither the `g`
   *   nor the `y` flag.
   * @example
   * // Escape the rest of the text after a first line handled separately
   * const rest = replacer.replace(text, {}, undefined, firstLineEnd);
   */

  /**
   * Perform search and replace with the combined patterns and use corresponding
   * replacements for the particularly matched patterns. Pass the resulting chunks
   * to an user-provided {@link UnionReplacer.ReplacementBuilder} instead of
   * concatenating them into one string.
   *
   * @variation 2
   * @template T
   * @param {string} subject - Input to search and process.
   * @param {object} userCtx - User-provided context to be passed as `this` when
   *   calling replacement functions and as a parameter of the builder calls.
   * @param {UnionReplacer.ReplacementBuilder<T>} builder - Collects and builds
   *   the result from unmatched subject slices and replaced matches. A custom
   *   builder allows for creating arbitrary structures based on matching or
   *   streaming these chunks without building any output.
   * @param {number} [fromIndex] - Index in `subject` to start at. Only the part
   *   from there on is searched and passed to the builder, so the result leaves
   *   out the part before it. The patterns still see that part: `^`, `\b` and
   *   lookbehind work across `fromIndex`. Positions in the matching context,
   *   `` $` `` and `$'` in replacement strings, and the `offset` and `string`
   *   arguments of replacement functions refer to the whole subject. With the
   *   `y` flag, the first match has to start right at `fromIndex`. Clamped to
   *   `0..subject.length` like the position in {@link String#indexOf}. With the
   *   `u` or `v` flag, an index inside a surrogate pair is moved back to the
   *   start of the pair, as for `lastIndex` in {@link RegExp#exec}. Left out,
   *   the whole subject is processed.
   * @returns {T} Result built by the builder.
   * @throws {TypeError} `fromIndex` is given to a replacer with neither the `g`
   *   nor the `y` flag. Such a regexp always searches from the start.
   * @example replacer.replace('foo');
   */
  replace(subject, userCtx = {}, builder = new ReplacementStringBuilder(), fromIndex = undefined) {
    let start = 0;
    if (fromIndex !== undefined) {
      if (!this.regexp.global && !this.regexp.sticky) {
        throw new TypeError('fromIndex requires a replacer with the g or y flag');
      }
      start = clampIndex(fromIndex, subject.length);
      if (this.fullUnicode && splitsSurrogatePair(subject, start)) {
        start -= 1;
      }
    }
    const ctx = new MatchingContext(this, subject);
    // Allow for reentrancy
    const savedLastIndex = this.regexp.lastIndex;
    try {
      this.regexp.lastIndex = start;
      let prevLastIndex = start;
      let m;
      while ((m = this.regexp.exec(subject)) !== null) {
        const element = findMatchingElement(this.elements, m);
        ctx.setMatch(m, element);
        ctx.reset();
        builder.addSubjectSlice(subject, prevLastIndex, m.index, ctx, userCtx);
        const replaced = element.replacementFn.call(userCtx, ctx);
        builder.addReplacedString(replaced, ctx, userCtx);
        prevLastIndex = Math.min(m.index + m[0].length, ctx.lastIndex);
        // Also would solve eventual reentrant calls, but needed anyway
        this.regexp.lastIndex = ctx.lastIndex;
        if (!this.regexp.global) {
          break;
        }
      }
      if (m === null) {
        ctx.clearMatch();
      }
      builder.addSubjectSlice(subject, prevLastIndex, subject.length, ctx, userCtx);
      return builder.build();
    } finally {
      this.regexp.lastIndex = savedLastIndex;
    }
  }
}

export default UnionReplacer;
