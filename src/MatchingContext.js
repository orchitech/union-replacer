const emptyMatchAdvance = (input, index, fullUnicode) => {
  if (!fullUnicode || index < 0 || index + 1 >= input.length) {
    return 1;
  }
  const c1 = input.charCodeAt(index);
  if (c1 < 0xD800 || c1 > 0xDBFF) {
    return 1;
  }
  const c2 = input.charCodeAt(index + 1);
  return c2 < 0xDC00 || c2 > 0xDFFF ? 1 : 2;
};

/**
 * Encapsulation of matcher variables.
 *
 * @interface
 * @memberof UnionReplacer
 */
class MatchingContext {
  /**
   * @interface
   * @hideconstructor
   */
  constructor(replacer, input) {
    /**
     * The {@link UnionReplacer} instance being used.
     *
     * @name UnionReplacer.MatchingContext#replacer
     * @type {UnionReplacer}
     * @readonly
     */
    this.replacer = replacer;
    /**
     * Position of the last match in the input, the same as `match.index`.
     * -1 when there is no match, that is when `match` is null. Checking it is
     * cheaper than checking `match`, which is built on access.
     *
     * @name UnionReplacer.MatchingContext#index
     * @type {number}
     * @readonly
     */
    this.index = -1;
    /**
     * The whole input being processed, the same as `match.input`.
     *
     * @name UnionReplacer.MatchingContext#input
     * @type {string}
     * @readonly
     */
    this.input = input;
    /**
     * Named capture groups, the same as `match.groups`. Like there, the object
     * holds the names from all the replace patterns, those of the other patterns
     * being undefined. Undefined when no pattern has named groups or when there
     * is no match.
     *
     * @name UnionReplacer.MatchingContext#groups
     * @type {Object<string, (string|undefined)>|undefined}
     * @readonly
     */
    this.groups = undefined;
    /** @private */
    this.fullMatch = null;
    /** @private */
    this.element = null;
    /** @private */
    this.narrowedMatch = null;
    /** @private */
    this.lastIndex = 0;
  }

  /**
   * Last match, as returned by {@link RegExp#exec}, with the captures of the
   * matched replace pattern only. It is built on first access and stays the
   * same object until the next match. Reading
   * {@link UnionReplacer.MatchingContext#capture|capture()} and the other
   * properties instead avoids building it.
   *
   * @type {RegExpExecArray|null}
   * @readonly
   * @see https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/RegExp/exec#Return_value
   */
  get match() {
    if (this.narrowedMatch === null && this.fullMatch !== null) {
      this.narrowedMatch = this.element.narrowMatch(this.fullMatch);
    }
    return this.narrowedMatch;
  }

  /**
   * Number of captures of the matched replace pattern, including the whole
   * match, the same as `match.length`. Zero when there is no match.
   *
   * @type {number}
   * @readonly
   */
  get captureCount() {
    const { element } = this;
    return element ? element.captureCount : 0;
  }

  /**
   * Capture of the matched replace pattern, the same as `match[n]`.
   *
   * @param {number} n - Capture number within the replace pattern, 0 for the
   *   whole match.
   * @returns {string|undefined} The captured text, or `undefined` when the group
   *   did not participate in the match, does not exist, or there is no match.
   */
  capture(n) {
    const { element } = this;
    return element && n >= 0 && n < element.captureCount
      ? this.fullMatch[element.captureNum + n]
      : undefined;
  }

  /**
   * @private
   * @param {RegExpExecArray} fullMatch - Match of the combined pattern.
   * @param {object} element - The matched replace.
   */
  setMatch(fullMatch, element) {
    this.index = fullMatch.index;
    this.groups = fullMatch.groups;
    this.fullMatch = fullMatch;
    this.element = element;
    this.narrowedMatch = null;
  }

  /**
   * @private
   */
  clearMatch() {
    this.index = -1;
    this.groups = undefined;
    this.fullMatch = null;
    this.element = null;
    this.narrowedMatch = null;
  }

  /**
   * Advance matching position `n` characters after the match end position.
   *
   * @param {number} n - Number of characters to skip. Zero and negative values
   *   are valid, but introduce risk of infinite processing. It is then user
   *   responsibility to prevent it.
   */
  skip(n) {
    const m = this.fullMatch;
    this.lastIndex = m.index + m[0].length + n;
  }

  /**
   * Set matching position to `n` characters from match start.
   *
   * @param {number} n - Number of characters jump. Values less than or equal
   *   to match length are valid, but introduce risk of infinite processing.
   *   It is then user responsibility to prevent it.
   */
  jump(n) {
    this.lastIndex = this.fullMatch.index + n;
  }

  /**
   * Reset matching position according to standard regexp match position advancing.
   */
  reset() {
    const m = this.fullMatch;
    const { index } = m;
    const mlen = m[0].length;
    this.lastIndex = index + (mlen > 0
      ? mlen
      : emptyMatchAdvance(m.input, index, this.replacer.fullUnicode));
  }

  /**
   * Determine whether the current match is at the input start.
   *
   * @returns {boolean} `true` if current match is at input start, `false`
   *   otherwise, including when there is no match.
   */
  atStart() {
    const m = this.fullMatch;
    return m !== null && m.index === 0;
  }

  /**
   * Determine whether the current match is at the input end.
   *
   * @returns {boolean} `true` if current match is at input end, `false`
   *   otherwise, including when there is no match.
   */
  atEnd() {
    const m = this.fullMatch;
    return m !== null && m.index + m[0].length >= m.input.length;
  }
}

export default MatchingContext;
