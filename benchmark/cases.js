/* eslint-disable max-classes-per-file */
// Benchmark scenarios. Each one builds its replacers from the bundle under
// test and lists the inputs a single operation processes. Every scenario
// runs against older and newer builds alike.
//
// The escaping scenarios share one set of ten single-character triggers and
// differ only in the kind of replacement, so their outputs are identical and
// the timings isolate the cost of each replacement path.

const INPUT_LENGTH = 2000;

const TRIGGERS = [
  [/\\/, '\\'], [/\*/, '*'], [/_/, '_'], [/`/, '`'], [/\[/, '['],
  [/\]/, ']'], [/</, '<'], [/>/, '>'], [/&/, '&'], [/#/, '#'],
];

const repeatTo = (sample, length) => {
  let text = '';
  while (text.length < length) {
    text += sample;
  }
  return text.slice(0, length);
};

// About 10 matches per 1,000 characters.
const PROSE = repeatTo(
  'Regular expressions are a compact way to describe patterns in text. '
  + 'Most editors and programming languages support them, although the '
  + 'details differ from one engine to another. A replacement step then '
  + 'turns every match into new text, which is how simple escapers, '
  + 'highlighters and template engines are usually built. Combining many '
  + 'patterns into a single one keeps the input scanned only once & that '
  + 'is an *important* detail for long documents. Section #2 compares a '
  + 'few approaches, see the file_name column. ',
  INPUT_LENGTH,
);

// About 80 matches per 1,000 characters.
const MARKUP = repeatTo(
  'Run `npm install union-replacer` and read [the docs](https://example.com/#usage) '
  + 'before you start. Markdown uses *stars*, _underscores_ and `backticks`, while '
  + 'HTML uses <em>tags</em> & entities. Escape \\* and \\_ in # headings, '
  + '[brackets] in link texts and <angle> brackets in plain paragraphs as well. ',
  INPUT_LENGTH,
);

// Many short strings with a match or two each, the per-call cost dominates.
const SHORT = (() => {
  const labels = [
    'Release notes & changes', 'Fix *emphasis* in nested lists', 'Issue #24',
    'src/file_name.js', 'Plain label', 'Press <kbd>Ctrl</kbd>', 'Options [advanced]',
    'A longer label without anything to escape', 'Prices: 10 & up', 'The `tick` option',
  ];
  const strings = [];
  let length = 0;
  for (let i = 0; length < INPUT_LENGTH; i++) {
    const label = labels[i % labels.length];
    strings.push(label);
    length += label.length;
  }
  return strings;
})();

const README_MARKDOWN = '**Markdown** code to be "highlighted"\n'
  + 'with special care to fenced code blocks:\n'
  + '````\n'
  + '_Markdown_ within fenced code blocks is not *processed*:\n'
  + '```\n'
  + 'Even embedded "fence strings" work well with **UnionEscaper**\n'
  + '```\n'
  + '````\n'
  + '*CommonMark is sweet & cool.*\n'
  + 'Inline `code spans` keep <b>tags</b> and **stars** intact.\n\n';

const MARKDOWN = (() => {
  let text = '';
  while (text.length < INPUT_LENGTH) {
    text += README_MARKDOWN;
  }
  return text;
})();

const escapeRules = (toRule) => TRIGGERS.map(([pattern, char], i) => toRule(pattern, char, i));

const constRules = () => escapeRules((pattern, char) => [pattern, `\\${char}`]);

class TokenBuilder {
  constructor() {
    this.tokens = [];
  }

  addSubjectSlice(subject, start, end) {
    if (start < end) {
      this.tokens.push(subject.slice(start, end));
    }
  }

  addReplacedString(string) {
    this.tokens.push(string);
  }

  build() {
    return this.tokens;
  }
}

// The Markdown highlighter from the README, patterns kept verbatim:
// multi-group patterns with backreferences and replacements that call
// another replacer.
const highlighter = (UnionReplacer) => {
  const htmlEscapes = [
    [/</, '&lt;'],
    [/>/, '&gt;'],
    [/"/, '&quot;'],
    [/&/, '&amp;'],
  ];
  const htmlEscaper = new UnionReplacer(htmlEscapes);
  return new UnionReplacer([
    // eslint-disable-next-line no-useless-escape
    [/^(`{3,}).*\n([\s\S]*?)(^\1`*\s*?$|\Z)/, (match, fence1, pre, fence2) => {
      let block = `<b>${fence1}</b><br />\n`;
      block += `<pre>${htmlEscaper.replace(pre)}</pre><br />\n`;
      block += `<b>${fence2}</b>`;
      return block;
    }],
    [/(^|[^`])(`+)(?!`)(.*?[^`]\2)(?!`)/, (match, lead, delim, code) => (
      `${htmlEscaper.replace(lead)}<code>${htmlEscaper.replace(code)}</code>`
    )],
    [/[*~=+_-`]+/, '<b>$&</b>'],
    [/\n/, '<br />\n'],
  ].concat(htmlEscapes));
};

const run = (replacer, subjects, Builder) => ({ replacer, subjects, Builder });

// The api- scenarios read the match through ctx.capture() and ctx.index.
// Builds predating them fall back to ctx.match, which shows what switching
// to the accessors gains.
const matchApi = (UR) => {
  let probe;
  new UR([[/a/, (ctx) => { probe = ctx; return ''; }, true]]).replace('a');
  if (typeof probe.capture === 'function') {
    return {
      text: (ctx) => ctx.capture(0),
      group1: (ctx) => ctx.capture(1),
      index: (ctx) => ctx.index,
    };
  }
  return {
    text: (ctx) => ctx.match[0],
    group1: (ctx) => ctx.match[1],
    index: (ctx) => ctx.match.index,
  };
};

const lexerBuilder = (index) => class LexerBuilder extends TokenBuilder {
  addReplacedString(string, ctx) {
    this.tokens.push(index(ctx), string);
  }
};

const RUNS = {
  const: (UR, subjects) => run(new UR(constRules()), subjects),
  group: (UR, subjects) => run(new UR(escapeRules((pattern) => [
    new RegExp(`(${pattern.source})`), '\\$1',
  ])), subjects),
  named: (UR, subjects) => run(new UR(escapeRules((pattern, char, i) => [
    new RegExp(`(?<t${i}>${pattern.source})`), `\\$<t${i}>`,
  ])), subjects),
  callback: (UR, subjects) => run(new UR(escapeRules((pattern) => [
    pattern, (match) => `\\${match}`,
  ])), subjects),
  extRead: (UR, subjects) => run(new UR(escapeRules((pattern) => [
    pattern, (ctx) => `\\${ctx.match[0]}`, true,
  ])), subjects),
  extConst: (UR, subjects, Builder) => run(new UR(escapeRules((pattern, char) => {
    const escaped = `\\${char}`;
    return [pattern, () => escaped, true];
  })), subjects, Builder),
};

module.exports = [
  {
    name: 'const / prose',
    description: 'string replacements without $, sparse matches',
    setup: (UR) => [RUNS.const(UR, [PROSE])],
  },
  {
    name: 'const / markup',
    description: 'string replacements without $, dense matches',
    setup: (UR) => [RUNS.const(UR, [MARKUP])],
  },
  {
    name: 'const / short',
    description: 'string replacements without $, many short inputs',
    setup: (UR) => [RUNS.const(UR, SHORT)],
  },
  {
    name: 'group / markup',
    description: 'string replacements with $1',
    setup: (UR) => [RUNS.group(UR, [MARKUP])],
  },
  {
    name: 'named / markup',
    description: 'string replacements with $<name>',
    setup: (UR) => [RUNS.named(UR, [MARKUP])],
  },
  {
    name: 'callback / markup',
    description: 'String.prototype.replace-style callbacks',
    setup: (UR) => [RUNS.callback(UR, [MARKUP])],
  },
  {
    name: 'ext-read / markup',
    description: 'extended callbacks reading ctx.match',
    setup: (UR) => [RUNS.extRead(UR, [MARKUP])],
  },
  {
    name: 'ext-const / markup',
    description: 'extended callbacks not touching ctx',
    setup: (UR) => [RUNS.extConst(UR, [MARKUP])],
  },
  {
    name: 'ext-tokens / markup',
    description: 'extended callbacks not touching ctx, token builder',
    setup: (UR) => [RUNS.extConst(UR, [MARKUP], TokenBuilder)],
  },
  {
    name: 'api-text / markup',
    description: 'extended callbacks reading ctx.capture(0)',
    setup: (UR) => {
      const { text } = matchApi(UR);
      return [run(new UR(escapeRules((pattern) => [
        pattern, (ctx) => `\\${text(ctx)}`, true,
      ])), [MARKUP])];
    },
  },
  {
    name: 'api-group / markup',
    description: 'extended callbacks reading ctx.capture(1)',
    setup: (UR) => {
      const { group1 } = matchApi(UR);
      return [run(new UR(escapeRules((pattern) => [
        new RegExp(`(${pattern.source})`), (ctx) => `\\${group1(ctx)}`, true,
      ])), [MARKUP])];
    },
  },
  {
    name: 'api-lexer / markup',
    description: 'ctx.capture(0) and ctx.index into a token builder',
    setup: (UR) => {
      const { text, index } = matchApi(UR);
      return [run(new UR(escapeRules((pattern) => [
        pattern, text, true,
      ])), [MARKUP], lexerBuilder(index))];
    },
  },
  {
    name: 'highlight / markdown',
    description: 'README Markdown highlighter, nested replacers',
    setup: (UR) => [run(highlighter(UR), [MARKDOWN])],
  },
  {
    name: 'mixed / markup',
    description: 'const, callback, ext-read and ext-tokens in one process',
    setup: (UR) => [
      RUNS.const(UR, [MARKUP]),
      RUNS.callback(UR, [MARKUP]),
      RUNS.extRead(UR, [MARKUP]),
      RUNS.extConst(UR, [MARKUP], TokenBuilder),
    ],
  },
];
