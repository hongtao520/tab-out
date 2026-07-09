const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

const css = fs.readFileSync(
  path.join(__dirname, '..', 'extension', 'style.css'),
  'utf8',
);

test('stylesheet declares light and dark color scheme support', () => {
  assert.match(css, /color-scheme:\s*light dark;/);
});

test('stylesheet follows Chrome dark appearance with prefers-color-scheme', () => {
  assert.match(css, /@media\s*\(\s*prefers-color-scheme:\s*dark\s*\)/);
  assert.match(css, /--paper:\s*#101827;/);
  assert.match(css, /--card-bg:\s*#172235;/);
  assert.match(css, /--ink:\s*#f4efe8;/);
  assert.match(css, /--search-bg:\s*#0b111d;/);
  assert.match(css, /\.web-search\s*{[^}]*background:\s*var\(--search-bg\);/s);
});
