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
    setTimeout,
    clearTimeout,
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

test('renderArchiveItem includes a delete action on the right', () => {
  const { context } = loadAppContext();
  const html = context.renderArchiveItem({
    id: 'R-75',
    url: 'https://example.com',
    title: 'Archived page',
    favIconUrl: 'https://example.com/favicon.ico',
    completed: true,
    completedAt: new Date().toISOString(),
  });

  assert.match(html, /data-archive-id="R-75"/);
  assert.match(html, /class="chip-favicon"/);
  assert.match(html, /src="https:\/\/example\.com\/favicon\.ico"/);
  assert.match(html, /data-action="delete-archived"/);
  assert.match(html, /data-deferred-id="R-75"/);
  assert.match(html, /title="Delete archived tab"/);
});

test('deleteArchivedTab hides only the requested archived item', async () => {
  const { context, storage } = loadAppContext([
    { id: 'R-75', title: 'Archived page', url: 'https://example.com', completed: true, dismissed: false },
    { id: 'keep', title: 'Keep me', url: 'https://keep.example', completed: true, dismissed: false },
  ]);

  await context.deleteArchivedTab('R-75');

  assert.equal(storage.deferred.find(item => item.id === 'R-75').dismissed, true);
  assert.equal(storage.deferred.find(item => item.id === 'keep').dismissed, false);
});
