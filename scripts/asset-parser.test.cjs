const { test } = require('node:test');
const assert = require('node:assert/strict');
const Module = require('node:module');
const path = require('node:path');

test('asset generator parses its splash-size table with the patched HTML parser', async () => {
  const load = Module._load;
  const html = '<main><section><div class="row"><div class="column"><table><tr><td>phone</td><td>1pt (100 px 200)</td></tr><tr><td>tablet</td><td>2pt (300 px 400)</td></tr></table></div></div></section></main>';
  Module._load = function (id, parent, isMain) {
    if (id === 'node-fetch') return async () => ({ text: async () => html });
    return load.call(this, id, parent, isMain);
  };
  try {
    const base = path.dirname(require.resolve('@capacitor/assets/package.json'));
    const { PwaAssetGenerator } = require(path.join(base, 'dist/platforms/pwa/index.js'));
    assert.deepEqual(await new PwaAssetGenerator().getSplashSizes(), ['100200', '300400']);
  } finally {
    Module._load = load;
  }
});
