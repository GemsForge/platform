import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check } from '../scripts/check-scannability.mjs';

const rules = (md) => check(md).map((p) => p.rule);

test('labelled, short blocks pass', () => {
  assert.deepEqual(check('# Title\n\n**Summary:** short.\n\n- **Item:** one.\n'), []);
});

test('a paragraph without a bold label fails', () => {
  assert.deepEqual(rules('Plain text with no label.\n'), ['label']);
});

test('a paragraph over 60 words fails', () => {
  const long = '**Label:** ' + 'word '.repeat(70);
  assert.ok(rules(long).includes('length'));
});

test('more than two prose paragraphs in a row fails', () => {
  const md = '**A:** one.\n\n**B:** two.\n\n**C:** three.\n';
  assert.ok(rules(md).includes('prose-run'));
});

test('a bare URL fails but a described link passes', () => {
  assert.ok(rules('**Link:** see https://example.com now.\n').includes('link'));
  assert.deepEqual(check('**Link:** see [the example](https://example.com).\n'), []);
});

test('a long section with no list or table fails', () => {
  const para = (n) => `**P${n}:** ` + 'word '.repeat(50) + '\n\n';
  const md = '## Section\n\n' + para(1) + '| a |\n|---|\n| b |\n\n' + '## Next\n\n' + para(2) + para(3) + para(4);
  const problems = check(md);
  assert.equal(problems.filter((p) => p.rule === 'structure').length, 1);
});

test('a process of 3 steps needs a Mermaid flowchart', () => {
  const steps = '## Steps\n\n1. **One:** a.\n2. **Two:** b.\n3. **Three:** c.\n';
  assert.ok(rules(steps).includes('visual'));
  assert.deepEqual(check(steps + '\n```mermaid\nflowchart LR\n  A --> B\n```\n'), []);
});

test('quoted content is exempt and ends a prose run', () => {
  const quote = '> Draft post: plain words with no label, see https://example.com, ' + 'word '.repeat(70) + '\n';
  assert.deepEqual(check('**Draft:** the post below.\n\n' + quote), []);
  assert.deepEqual(check('**A:** one.\n\n**B:** two.\n\n' + quote + '\n**C:** three.\n'), []);
});

test('an informational doc needs a labelled example', () => {
  const md = '# How to\n\n**What this is:** a short guide.\n';
  assert.deepEqual(rules(md), []);
  assert.deepEqual(check(md, { informational: true }).map((p) => p.rule), ['example']);
  assert.deepEqual(check(md + '\n**Example:** `npm test` prints 12 passing.\n', { informational: true }), []);
  assert.deepEqual(check(md + '\n## 2. Example\n\n**Run:** one.\n', { informational: true }), []);
});

test('the standard itself passes', () => {
  assert.deepEqual(check(readFileSync(new URL('../standards/scannability.md', import.meta.url), 'utf8'), { informational: true }), []);
});
