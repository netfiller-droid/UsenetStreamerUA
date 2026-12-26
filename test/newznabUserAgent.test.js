const { withEnv } = require('./helpers');
const test = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { DEFAULT_SEARCH_UA } = require('../src/utils/userAgent');
const { fetchIndexerResults, getEnvNewznabConfigs } = require('../src/services/newznab');

const PLAN = { type: 'tvsearch', query: 'Example Show', rawQuery: 'Example Show', tokens: [] };

test('Direct Newznab searches send per-indexer, global, then built-in search User-Agent', async (t) => {
  const seen = [];
  const server = http.createServer((req, res) => {
    seen.push(req.headers['user-agent']);
    res.setHeader('Content-Type', 'application/xml');
    res.end('<rss><channel><item><title>Example</title><link>https://indexer.example/nzb</link></item></channel></rss>');
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  t.after(() => {
    server.close();
    server.closeAllConnections?.();
  });

  const endpoint = `http://127.0.0.1:${server.address().port}`;
  const search = async (searchUserAgent, globalUserAgent, expected) => withEnv({
    NEWZNAB_ENDPOINT_01: endpoint,
    NEWZNAB_API_KEY_01: 'key',
    NEWZNAB_NAME_01: 'Direct',
    NEWZNAB_SEARCH_UA_01: searchUserAgent,
    USER_AGENT_SEARCH: globalUserAgent,
  }, async () => {
    const [config] = getEnvNewznabConfigs();
    await fetchIndexerResults(config, PLAN, {});
    assert.strictEqual(seen.at(-1), expected);
  });

  await search('IndexerSearch/1', 'GlobalSearch/1', 'IndexerSearch/1');
  await search('🚀', 'GlobalSearch/1', 'GlobalSearch/1');
  await search('', 'GlobalSearch/1', 'GlobalSearch/1');
  await search('', '', DEFAULT_SEARCH_UA);
  assert.deepStrictEqual(seen, [
    'IndexerSearch/1',
    'GlobalSearch/1',
    'GlobalSearch/1',
    DEFAULT_SEARCH_UA,
  ]);
});
