const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const vm = require('node:vm');

function loadAppContext() {
  const appPath = path.join(__dirname, '..', 'extension', 'app.js');
  const source = fs.readFileSync(appPath, 'utf8');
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
      createElement() {
        return {
          style: {},
          remove() {},
        };
      },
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

test('renderDomainCard prefers Chrome tab favIconUrl over domain fallback', () => {
  const { renderDomainCard } = loadAppContext();
  const html = renderDomainCard({
    domain: 'www.xiaohongshu.com',
    tabs: [{
      id: 1,
      url: 'https://www.xiaohongshu.com/explore/example',
      title: '小红书 - 你的生活兴趣社区',
      favIconUrl: 'https://ci.xiaohongshu.com/favicon-rednote.ico',
    }],
  });

  assert.match(html, /src="https:\/\/ci\.xiaohongshu\.com\/favicon-rednote\.ico"/);
  assert.match(html, /data-fallback-src="https:\/\/www\.google\.com\/s2\/favicons\?domain=www\.xiaohongshu\.com&amp;sz=16"/);
});

test('renderDomainCard falls back to domain favicon service when tab has no icon', () => {
  const { renderDomainCard } = loadAppContext();
  const html = renderDomainCard({
    domain: 'github.com',
    tabs: [{
      id: 2,
      url: 'https://github.com/zarazhangrui/tab-out',
      title: 'zarazhangrui/tab-out',
    }],
  });

  assert.match(html, /src="https:\/\/www\.google\.com\/s2\/favicons\?domain=github\.com&amp;sz=16"/);
});
