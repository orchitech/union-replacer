const createStringReplacer = (replacementStr) => function stringReplacer(ctx) {
  const groups = ctx.groups || {};
  return replacementStr.replace(/\$([1-9]\d*)|\$([&`'$])|\$<([^\d\s>][^\s>]*)>/g,
    (s, capture, special, namedCapture) => {
      if (capture && +capture < ctx.captureCount) {
        return ctx.capture(+capture) || '';
      }
      if (special) {
        switch (special) {
          case '$': return '$';
          case '&': return ctx.capture(0);
          case '`': return ctx.input.slice(0, ctx.index);
          case "'": return ctx.input.slice(ctx.index + ctx.capture(0).length);
          default: throw new Error();
        }
      }
      if (namedCapture && namedCapture in groups) {
        return groups[namedCapture] || '';
      }
      return s;
    });
};

const wrapStringReplaceFn = (replacementFn) => function callStringReplaceFn(ctx) {
  const args = [];
  const n = ctx.captureCount;
  for (let i = 0; i < n; i++) {
    args.push(ctx.capture(i));
  }
  args.push(ctx.index, ctx.input);
  if (ctx.groups) {
    args.push(ctx.groups);
  }
  return replacementFn.apply(this, args);
};

/**
 * Single pattern and replacement encapsulation.
 *
 * @private
 */
class UnionReplacerElement {
  constructor(pattern, replacement, extended) {
    if (pattern.constructor !== RegExp) {
      throw new TypeError(`Replacement pattern ${pattern} is not a RegExp.`);
    }
    this.pattern = pattern;
    if (typeof replacement === 'function') {
      this.replacementFn = extended
        ? replacement
        : wrapStringReplaceFn(replacement);
    } else {
      const replacementStr = String(replacement);
      this.replacementFn = createStringReplacer(replacementStr);
    }
  }

  compile(captureNum) {
    let captureCount = 0;
    // regexp adapted from https://github.com/slevithan/xregexp
    const parts = /(\(\?<)(?=[^!=])|(\()(?!\?)|\\([1-9]\d*)|\\[\s\S]|\[(?:[^\\\]]|\\[\s\S])*\]/g;
    const patternStr = this.pattern.source.replace(parts,
      (match, parenNamed, paren, backref) => {
        if (paren || parenNamed) {
          captureCount++;
        } else if (backref) {
          if (+backref > captureCount) {
            throw new SyntaxError(`Octal or backreference to undefined capture group ${backref} in ${this.pattern}`);
          }
          // renumber backreference
          return `\\${+backref + captureNum}`;
        }
        return match;
      });
    this.captureNum = captureNum;
    this.capturePatternStr = `(${patternStr})`;
    this.captureCount = captureCount + 1;
  }

  narrowMatch(m0) {
    const m1 = [];
    const end = this.captureNum + this.captureCount;
    for (let i = this.captureNum; i < end; i++) {
      m1.push(m0[i]);
    }
    m1.index = m0.index;
    m1.input = m0.input;
    m1.groups = m0.groups;
    return m1;
  }
}

export default UnionReplacerElement;
