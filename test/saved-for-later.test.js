const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function loadAppContext(deferred = []) {
  const appPath = path.join(__dirname, '..', 'extension', 'app.js');
  const source = fs.readFileSync(appPath, 'utf8');
  const storage = { deferred: structuredClone(deferred) };
  const context = {
    console,
    URL,
    Date,
    setTimeout: (fn) => fn(),
    clearTimeout,
    requestAnimationFrame() {},
    performance: { now: () => 0 },
    window: {},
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
          get: async () => structuredClone(storage),
          set: async (next) => Object.assign(storage, structuredClone(next)),
        },
      },
    },
    LOCAL_LANDING_PAGE_PATTERNS: [],
    LOCAL_CUSTOM_GROUPS: [],
  };

  vm.createContext(context);
  vm.runInContext(source, context, { filename: appPath });
  return { context, storage };
}

test('renderDeferredItem shows the saved tab favicon next to the title', () => {
  const { context } = loadAppContext();
  const { renderDeferredItem } = context;
  const html = renderDeferredItem({
    id: 'saved-1',
    url: 'https://www.xiaohongshu.com/explore/example',
    title: '小红书 - 你的生活兴趣社区',
    favIconUrl: 'https://ci.xiaohongshu.com/favicon.ico',
    savedAt: new Date().toISOString(),
  });

  assert.match(html, /class="chip-favicon"/);
  assert.match(html, /src="https:\/\/ci\.xiaohongshu\.com\/favicon\.ico"/);
  assert.match(html, /class="deferred-title"/);
});

test('saveTabForLater persists favIconUrl for later rendering', async () => {
  const { context, storage } = loadAppContext();

  await context.saveTabForLater({
    url: 'https://www.xiaohongshu.com/explore/example',
    title: '小红书 - 你的生活兴趣社区',
    favIconUrl: 'https://ci.xiaohongshu.com/favicon.ico',
  });

  assert.equal(storage.deferred[0].favIconUrl, 'https://ci.xiaohongshu.com/favicon.ico');
});

test('removeChipAndMaybeCard removes an empty mission card after its last tab is saved', () => {
  const { context } = loadAppContext();
  let cardClosed = false;
  const card = {
    querySelectorAll: () => [],
    classList: { add: (name) => { if (name === 'closing') cardClosed = true; } },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 10, height: 10 }),
    remove() {},
  };
  const chip = {
    remove() {},
    closest: (selector) => selector === '.mission-card' ? card : null,
  };

  context.removeChipAndMaybeCard(chip);

  assert.equal(cardClosed, true);
});
