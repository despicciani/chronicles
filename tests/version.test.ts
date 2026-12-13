import assert from 'node:assert/strict';
import { test } from 'node:test';
import { compatibleVersion, TABLE_VERSION } from '../src/shared/version';

test('the room accepts exactly its published version including on reconnection', () => {
  assert.equal(TABLE_VERSION,'3.3.4-vigilia.58'); assert.ok(compatibleVersion('3.3.4-vigilia.58'));
  for (const other of [undefined,null,'','3.1','3.2','3.2.0','3.2.1','3.2.1-hud.1','3.3','3.3.1','3.3.2','3.3.3','3.3.4','3.3.4-vigilia.1','3.3.4-vigilia.2','3.3.4-vigilia.3','3.3.4-vigilia.4','3.3.4-vigilia.5','3.3.4-vigilia.6','3.3.4-vigilia.7','3.3.4-vigilia.8','3.3.4-vigilia.9','3.3.4-vigilia.10','3.3.4-vigilia.11','3.3.4-vigilia.12','3.3.4-vigilia.13','3.3.4-vigilia.14','3.3.4-vigilia.15','3.3.4-vigilia.16','3.3.4-vigilia.17','3.3.4-vigilia.18','3.3.4-vigilia.19','3.3.4-vigilia.20','3.3.4-vigilia.21','3.3.4-vigilia.22','3.3.4-vigilia.23','3.3.4-vigilia.24','3.3.4-vigilia.25','3.3.4-vigilia.26','3.3.4-vigilia.27','3.3.4-vigilia.28','3.3.4-vigilia.29','3.3.4-vigilia.30','3.3.4-vigilia.31','3.3.4-vigilia.32','3.3.4-vigilia.33','3.3.4-vigilia.34','3.3.4-vigilia.35','3.3.4-vigilia.36','3.3.4-vigilia.37','3.3.4-vigilia.38','3.3.4-vigilia.39','3.3.4-vigilia.40','3.3.4-vigilia.41','3.3.4-vigilia.42','3.3.4-vigilia.43','3.3.4-vigilia.44','3.3.4-vigilia.45','3.3.4-vigilia.46','3.3.4-vigilia.47','3.3.4-vigilia.48','3.3.4-vigilia.49','3.3.4-vigilia.50','3.3.4-vigilia.51','3.3.4-vigilia.52','3.3.4-vigilia.53','3.3.4-vigilia.54','3.3.4-vigilia.55','3.3.4-vigilia.56','3.3.4-vigilia.57',3.2]) assert.equal(compatibleVersion(other),false);
});
