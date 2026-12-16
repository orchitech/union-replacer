# Benchmark

Measures how long `UnionReplacer#replace` takes in a range of scenarios
and compares builds of the library.

```sh
npm run benchmark                                    # the working tree
npm run benchmark -- master dist/union-replacer.cjs.js   # master vs. the working tree
npm run benchmark -- --filter ext- v2.0.1 master     # two revisions, some scenarios
```

`npm run benchmark` first builds `dist/`. Each argument is either a
CommonJS bundle or a git revision. A revision is built from its `src/` with
the current `rollup.config.mjs` into `node_modules/.cache`, so every build
goes through the same Babel settings. Differences are reported relative to
the first argument. `--help` lists the options.

## Method

- Every scenario runs against every bundle in its own Node process, so
  the JIT feedback of one cannot leak into another. The processes for
  different bundles alternate, and the whole set repeats for several rounds.
- A process warms up for 300 ms, then takes 12 samples of about 20 ms each.
  The samples from all rounds are pooled and the median is reported.
- The output of each scenario is checksummed. A warning is printed when
  bundles produce different outputs.
- Every scenario runs against older and newer builds alike. The `api-`
  scenarios fall back to `ctx.match` on builds without `ctx.capture()`.

## Scenarios

The escaping scenarios share ten single-character triggers
(`` \ * _ ` [ ] < > & # ``) and produce identical output. Only the kind of
replacement differs:

| Scenario | Replacement |
| --- | --- |
| `const` | string without `$` |
| `group` | string with `$1` |
| `named` | string with `$<name>` |
| `callback` | `String.prototype.replace`-style callback |
| `ext-read` | extended callback reading `ctx.match` |
| `ext-const` | extended callback that does not touch `ctx` |
| `ext-tokens` | as `ext-const`, with a custom builder collecting tokens |
| `api-text` | extended callback reading `ctx.capture(0)` |
| `api-group` | extended callback reading `ctx.capture(1)` |
| `api-lexer` | as `api-text`, with a builder recording `ctx.index` too |

Inputs have about 2,000 characters per operation:

- `prose`: about 10 matches per 1,000 characters,
- `markup`: about 80 matches per 1,000 characters,
- `short`: about 100 short strings, one `replace` call each.

`highlight / markdown` is the Markdown highlighter from the main README,
with multi-group patterns, backreferences and nested replacers. In
`mixed / markup`, four replacers with different replacement kinds and
builders share one process, so the library's call sites see more than one
shape.

## Columns

- `us/op`: median time of one operation, i.e. processing all of the
  scenario's inputs once.
- `+-`: interquartile range of the samples relative to the median.
- `ns/char`, `ns/match`: the median per input character and per match.
- `over re`: time per match above the floor: running the same combined
  regexp over the same inputs with `exec` alone. It contains everything the
  library adds, including the replacement itself and building the output.
- `vs A`: difference of the median from the first bundle.

Differences of a few percent are within the run-to-run noise. Rerun with
more `--rounds` before relying on them.
