// Runs every scenario from cases.js against one or more UnionReplacer bundles
// and prints the medians side by side. See README.md in this directory.

const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const cases = require('./cases');

const ROOT = path.resolve(__dirname, '..');
const WORKER = path.join(__dirname, 'worker.js');
const DEFAULT_BUNDLE = 'dist/union-replacer.cjs.js';
const USAGE = `Usage: npm run benchmark -- [options] [bundle|revision ...]

Each argument is a CommonJS bundle file or a git revision. A revision is
built from its src/ with the current rollup.config.mjs. Without arguments,
${DEFAULT_BUNDLE} is measured. Differences are relative to the first one.

Options:
  --rounds <n>      processes per scenario and bundle (default 3)
  --samples <n>     samples per process (default 12)
  --sample-ms <n>   duration of one sample in ms (default 20)
  --warmup-ms <n>   warm-up per process in ms (default 300)
  --filter <regex>  run only the scenarios whose name matches
`;

const fail = (message) => {
  process.stderr.write(`${message}\n`);
  process.exit(1);
};

const parseArgs = (args) => {
  const options = {
    rounds: 3, samples: 12, sampleMs: 20, warmupMs: 300, filter: null, specs: [],
  };
  const numeric = {
    '--rounds': 'rounds', '--samples': 'samples', '--sample-ms': 'sampleMs', '--warmup-ms': 'warmupMs',
  };
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '-h' || arg === '--help') {
      process.stdout.write(USAGE);
      process.exit(0);
    } else if (numeric[arg]) {
      const value = Number(args[++i]);
      if (!(value > 0)) {
        fail(`${arg} needs a positive number`);
      }
      options[numeric[arg]] = value;
    } else if (arg === '--filter') {
      options.filter = new RegExp(args[++i]);
    } else if (arg.startsWith('-')) {
      fail(`Unknown option ${arg}\n\n${USAGE}`);
    } else {
      options.specs.push(arg);
    }
  }
  if (options.specs.length === 0) {
    options.specs.push(DEFAULT_BUNDLE);
  }
  return options;
};

const buildRevision = (revision) => {
  const revParse = spawnSync('git', ['rev-parse', '--verify', '--quiet', `${revision}^{commit}`], {
    cwd: ROOT, encoding: 'utf8',
  });
  if (revParse.status !== 0) {
    return fail(`${revision} is neither a file nor a git revision`);
  }
  const sha = revParse.stdout.trim();
  const dir = path.join(ROOT, 'node_modules', '.cache', 'union-replacer-benchmark', sha);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  execFileSync('tar', ['-x', '-C', dir], {
    input: execFileSync('git', ['archive', sha, 'src'], { cwd: ROOT }),
  });
  execFileSync(process.execPath, [
    path.join(ROOT, 'node_modules', 'rollup', 'dist', 'bin', 'rollup'),
    '--config', path.join(ROOT, 'rollup.config.mjs'), '--silent',
  ], { cwd: dir, stdio: ['ignore', 'ignore', 'inherit'] });
  return { label: `${revision} (${sha.slice(0, 8)})`, file: path.join(dir, DEFAULT_BUNDLE) };
};

const resolveBundle = (spec) => {
  const file = path.resolve(spec);
  if (fs.existsSync(file) && fs.statSync(file).isFile()) {
    return { label: spec, file };
  }
  if (spec === DEFAULT_BUNDLE) {
    return fail(`${DEFAULT_BUNDLE} not found, run the build first`);
  }
  return buildRevision(spec);
};

const median = (sorted) => {
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
};

const quantile = (sorted, q) => sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))];

const summarize = (results) => {
  const samples = [].concat(...results.map((r) => r.samples)).sort((a, b) => a - b);
  const floor = [].concat(...results.map((r) => r.floorSamples)).sort((a, b) => a - b);
  const { chars, matches } = results[0];
  const nsPerOp = median(samples);
  return {
    chars,
    matches,
    nsPerOp,
    iqr: (quantile(samples, 0.75) - quantile(samples, 0.25)) / nsPerOp,
    floorNsPerOp: median(floor),
    checksums: new Set(results.map((r) => r.checksum)),
  };
};

const pad = (value, width) => String(value).padStart(width);
const fixed = (value, digits) => value.toFixed(digits);
const percent = (value) => `${value >= 0 ? '+' : ''}${(value * 100).toFixed(1)}%`;

const main = () => {
  const options = parseArgs(process.argv.slice(2));
  const selected = cases.filter((c) => !options.filter || options.filter.test(c.name));
  if (selected.length === 0) {
    fail('No scenario matches the filter');
  }
  const bundles = options.specs.map(resolveBundle);
  const letters = bundles.map((b, i) => String.fromCharCode(65 + i));
  const settings = JSON.stringify({
    samples: options.samples, sampleMs: options.sampleMs, warmupMs: options.warmupMs,
  });

  const results = selected.map(() => bundles.map(() => []));
  const jobs = [];
  for (let round = 0; round < options.rounds; round++) {
    selected.forEach((benchCase, c) => bundles.forEach((bundle, b) => jobs.push({ c, b })));
  }
  jobs.forEach(({ c, b }, i) => {
    const { name } = selected[c];
    if (process.stderr.isTTY) {
      process.stderr.write(`\r\x1b[K${i + 1}/${jobs.length} ${name} [${letters[b]}]`);
    }
    const child = spawnSync(process.execPath, [WORKER, bundles[b].file, name, settings], {
      encoding: 'utf8',
      maxBuffer: 16 * 1024 * 1024,
    });
    if (child.status !== 0) {
      fail(`\n${name} failed on ${bundles[b].label}:\n${child.stderr}`);
    }
    results[c][b].push(JSON.parse(child.stdout));
  });
  if (process.stderr.isTTY) {
    process.stderr.write('\r\x1b[K');
  }

  const out = [];
  out.push(`node ${process.version} (V8 ${process.versions.v8}), ${os.platform()} ${os.arch()}, ${os.cpus()[0].model}`);
  out.push(`${options.rounds} rounds x ${options.samples} samples x ${options.sampleMs} ms, medians`);
  out.push('');
  bundles.forEach((bundle, b) => out.push(`  ${letters[b]}  ${bundle.label}`));
  out.push('');
  const comparing = bundles.length > 1;
  out.push(`${'scenario'.padEnd(22)}${pad('chars', 6)}${pad('matches', 8)}    ${pad('us/op', 8)}${pad('+-', 6)}`
    + `${pad('ns/char', 9)}${pad('ns/match', 10)}${pad('over re', 9)}${comparing ? pad('vs A', 9) : ''}`);
  const warnings = [];
  selected.forEach((benchCase, c) => {
    const summaries = results[c].map(summarize);
    const base = summaries[0];
    summaries.forEach((s, b) => {
      const head = b === 0
        ? `${benchCase.name.padEnd(22)}${pad(s.chars, 6)}${pad(s.matches, 8)}`
        : ' '.repeat(36);
      const overRegexp = (s.nsPerOp - s.floorNsPerOp) / s.matches;
      out.push(`${head}  ${letters[b]} ${pad(fixed(s.nsPerOp / 1000, 2), 8)}${pad(`${fixed(s.iqr * 100, 1)}%`, 6)}`
        + `${pad(fixed(s.nsPerOp / s.chars, 2), 9)}${pad(fixed(s.nsPerOp / s.matches, 1), 10)}`
        + `${pad(fixed(overRegexp, 1), 9)}${b > 0 ? pad(percent(s.nsPerOp / base.nsPerOp - 1), 9) : ''}`);
      if (s.checksums.size > 1) {
        warnings.push(`${benchCase.name} [${letters[b]}]: output differs between rounds`);
      } else if (b > 0 && [...s.checksums][0] !== [...base.checksums][0]) {
        warnings.push(`${benchCase.name} [${letters[b]}]: output differs from A`);
      }
    });
  });
  if (warnings.length > 0) {
    out.push('', 'Warnings:', ...warnings.map((w) => `  ${w}`));
  }
  process.stdout.write(`${out.join('\n')}\n`);
};

main();
