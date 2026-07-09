const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

const indexHtml = fs.readFileSync(
  path.join(__dirname, '..', 'extension', 'index.html'),
  'utf8',
);
const css = fs.readFileSync(
  path.join(__dirname, '..', 'extension', 'style.css'),
  'utf8',
);

function loadAppContext() {
  const appPath = path.join(__dirname, '..', 'extension', 'app.js');
  const source = fs.readFileSync(appPath, 'utf8');
  const context = {
    console,
    URL,
    Date,
    setTimeout() {},
    clearTimeout,
    requestAnimationFrame() {},
    encodeURIComponent,
    window: { location: { href: '' } },
    document: {
      addEventListener() {},
      getElementById() { return null; },
      querySelectorAll() { return []; },
      createElement() { return { style: {}, remove() {} }; },
      body: { appendChild() {} },
    },
    chrome: {
      runtime: { id: 'test-extension' },
      tabs: { query: async () => [] },
      storage: {
        local: {
          get: async () => ({ deferred: [] }),
          set: async () => {},
        },
      },
    },
    LOCAL_LANDING_PAGE_PATTERNS: [],
    LOCAL_CUSTOM_GROUPS: [],
  };

  vm.createContext(context);
  vm.runInContext(source, context, { filename: appPath });
  return context;
}

test('home page includes a search box, motto, and time display', () => {
  assert.match(indexHtml, /id="webSearchForm"/);
  assert.match(indexHtml, /id="webSearchInput"/);
  assert.match(indexHtml, /id="timeDisplay"/);
  assert.match(indexHtml, /keep looking,don't settle/);
});

test('stylesheet limits tabs to two columns by default and one with saved items', () => {
  assert.match(css, /\.missions\s*{[^}]*columns:\s*2\s+280px;/s);
  assert.match(css, /\.dashboard-columns\.has-deferred\s+\.missions\s*{[^}]*columns:\s*1\s+280px;/s);
  assert.match(css, /\.dashboard-columns\.has-deferred\s*{[^}]*grid-template-columns:\s*minmax\(0,\s*1fr\)\s+minmax\(0,\s*1fr\);/s);
});

test('getTimeDisplay formats the current time as HH:mm', () => {
  const { getTimeDisplay } = loadAppContext();
  const time = getTimeDisplay(new Date('2026-07-09T08:05:00'));

  assert.equal(time, '08:05');
});

test('submitWebSearch navigates to Google search for non-empty queries', () => {
  const context = loadAppContext();
  const event = {
    preventDefaultCalled: false,
    preventDefault() { this.preventDefaultCalled = true; },
    target: {
      elements: {
        webSearchInput: { value: 'tab groups' },
      },
    },
  };

  context.submitWebSearch(event);

  assert.equal(event.preventDefaultCalled, true);
  assert.equal(context.window.location.href, 'https://www.google.com/search?q=tab%20groups');
});
