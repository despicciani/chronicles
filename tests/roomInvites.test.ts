import assert from 'node:assert/strict';
import { test } from 'node:test';
import { decodeRoomCode, encodeRoomCode } from '../src/shared/rulesEngine';

test('a copied invitation resolves to exactly one HTTP origin', () => {
  for (const port of [1, 80, 31371, 51007, 65535]) {
    const code = encodeRoomCode('10.20.30.40', port);
    assert.equal(decodeRoomCode(code.toLowerCase()), 'http://10.20.30.40:' + port);
    assert.equal(decodeRoomCode(code.slice(5).replaceAll('-', '')), 'http://10.20.30.40:' + port);
  }
  assert.equal(decodeRoomCode(' 10.20.30.40 '), 'http://10.20.30.40:31371');
  assert.equal(decodeRoomCode('10.20.30.40:41234'), 'http://10.20.30.40:41234');
  assert.equal(decodeRoomCode(' HTTPS://Sala.example/?ref=convite#mapa '), 'https://sala.example');
  assert.equal(decodeRoomCode('http://localhost:45451/index.html'), 'http://localhost:45451');
  assert.equal(decodeRoomCode('sala.trycloudflare.com'), 'https://sala.trycloudflare.com');
  assert.equal(decodeRoomCode('localhost:45451'), 'http://localhost:45451');
});

test('invalid codes never turn into unrelated addresses', () => {
  for (const raw of ['999.0.0.1','10.20.30.40:0','10.20.30.40:65536','http://','http://host:0',
      'RUNA-0A14-1E28-0000','RUNA-AB!CD-1234','xyz12345678','https://foo@example.org','MESA-ONLINE']) {
    assert.equal(decodeRoomCode(raw), null, raw);
  }
});
