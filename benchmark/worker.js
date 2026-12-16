// Measures one scenario against one bundle in a fresh process, so that the
// JIT feedback of other scenarios and bundles cannot leak into the result.
// Prints the samples as JSON for run.js.

const crypto = require('crypto');
const { performance } = require('perf_hooks');
const cases = require('./cases');

const [bundleFile, caseName, settingsJson] = process.argv.slice(2);
const settings = JSON.parse(settingsJson);
const UnionReplacer = require(bundleFile); // eslint-disable-line import/no-dynamic-require

const runs = cases.find((c) => c.name === caseName).setup(UnionReplacer);

const replaceOnce = ({ replacer, Builder }, subject) => (Builder
  ? replacer.replace(subject, {}, new Builder())
  : replacer.replace(subject));

const replaceAll = () => {
  let size = 0;
  for (let i = 0; i < runs.length; i++) {
    const run = runs[i];
    for (let j = 0; j < run.subjects.length; j++) {
      size += replaceOnce(run, run.subjects[j]).length;
    }
  }
  return size;
};

// The combined regexp alone, without any replacing: the floor the library
// cannot go below.
const scanners = runs.map(({ replacer }) => new RegExp(
  replacer.regexp.source,
  replacer.regexp.flags,
));
const scanAll = () => {
  let count = 0;
  for (let i = 0; i < runs.length; i++) {
    const re = scanners[i];
    const { subjects } = runs[i];
    for (let j = 0; j < subjects.length; j++) {
      re.lastIndex = 0;
      let match;
      while ((match = re.exec(subjects[j])) !== null) {
        if (match[0] === '') {
          re.lastIndex++;
        }
        count++;
      }
    }
  }
  return count;
};

let sink = 0;

const measure = (fn) => {
  const warmupEnd = performance.now() + settings.warmupMs;
  while (performance.now() < warmupEnd) {
    sink += fn();
  }
  let calls = 0;
  const calibrationStart = performance.now();
  while (performance.now() - calibrationStart < settings.sampleMs) {
    sink += fn();
    calls++;
  }
  const reps = Math.max(1, Math.round(calls * (settings.sampleMs
    / (performance.now() - calibrationStart))));
  const samples = [];
  for (let s = 0; s < settings.samples; s++) {
    const start = performance.now();
    for (let r = 0; r < reps; r++) {
      sink += fn();
    }
    samples.push(((performance.now() - start) * 1e6) / reps);
  }
  return samples;
};

const outputs = [];
runs.forEach((run) => run.subjects.forEach((subject) => {
  const result = replaceOnce(run, subject);
  outputs.push(Array.isArray(result) ? result.join('') : result);
}));

const result = {
  chars: runs.reduce((sum, run) => sum + run.subjects.join('').length, 0),
  matches: scanAll(),
  checksum: crypto.createHash('sha1').update(outputs.join('\0')).digest('hex').slice(0, 12),
  samples: measure(replaceAll),
  floorSamples: measure(scanAll),
};
result.sink = sink;
process.stdout.write(JSON.stringify(result));
