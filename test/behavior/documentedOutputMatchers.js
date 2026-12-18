const { diffLines } = require('diff');

/**
 * Render the documented output against the produced one line by line. A line
 * only documented is marked `-`, a line only produced `+`, and a line both
 * have in common a space.
 *
 * @param {string} documented - The output the document shows.
 * @param {string} produced - The output the example produced.
 * @returns {string} The marked lines.
 */
const lineDiff = (documented, produced) => diffLines(documented, produced)
  .map((change) => {
    let mark = ' ';
    if (change.added) {
      mark = '+';
    } else if (change.removed) {
      mark = '-';
    }
    return change.value.replace(/\n$/, '').split('\n').map((line) => `${mark} ${line}`).join('\n');
  })
  .join('\n');

/**
 * Jasmine matchers for documentation examples.
 *
 * Example outputs run to several lines, and the built-in `toBe` prints both
 * strings whole on one line each, with escaped line breaks. Showing the lines
 * that differ makes a failing example readable.
 */
const documentedOutputMatchers = {
  /**
   * Expect the result of an example to be exactly its documented output.
   *
   * @param {object} matchersUtil - Jasmine's matcher utilities.
   * @returns {object} The matcher.
   */
  toBeDocumentedOutput: (matchersUtil) => ({
    compare(actual, expected) {
      if (typeof actual !== 'string') {
        return {
          pass: false,
          message: `Expected the example to produce a string, but it produced ${matchersUtil.pp(actual)}.`,
        };
      }
      const pass = actual === expected;
      return {
        pass,
        message: pass
          ? 'Expected the example not to produce its documented output.'
          : `Expected the example to produce its documented output (- documented, + produced):\n${lineDiff(expected, actual)}`,
      };
    },
  }),
};

module.exports = documentedOutputMatchers;
