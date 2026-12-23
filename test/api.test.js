import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

var korijen = fileURLToPath(new URL('..', import.meta.url));
var preskoci = !process.env.TEST_DB_NAME && 'TEST_DB_NAME nije postavljen';

test('API: račun, plan, ponavljanje i vrijeme', { skip: preskoci }, async function (t) {
  var env = { ...process.env, PORT: '3998', HOST: '127.0.0.1', COOKIE_SECURE: 'false', DB_TLS: 'false', DB_SSL_CA_FILE: '' };
  for (var kljuc of ['HOST', 'PORT', 'USER', 'PASSWORD', 'NAME']) env['DB_' + kljuc] = process.env['TEST_DB_' + kljuc] || '';
  execFileSync('node', ['server/postavi-bazu.js'], { cwd: korijen, env: env });
  var server = spawn('node', ['server/index.js'], { cwd: korijen, env: env });
  t.after(function () { server.kill(); });
  await new Promise(function (gotovo) { server.stdout.once('data', gotovo); });

  var kolacic = '';
  var korisnik = '';
  async function api(metoda, putanja, tijelo) {
    var odgovor = await fetch('http://127.0.0.1:3998/api/' + putanja, {
      method: metoda,
      headers: { 'Content-Type': 'application/json', Cookie: kolacic, 'X-Plan-Korisnik': korisnik },
      body: tijelo && JSON.stringify(tijelo)
    });
    kolacic = odgovor.headers.get('set-cookie')?.split(';')[0] || kolacic;
    return { status: odgovor.status, podaci: odgovor.status === 204 ? null : await odgovor.json() };
  }

  assert.equal((await api('GET', 'planovi')).status, 401);
  var racun = await api('POST', 'racun/registracija', { email: 't' + Date.now() + '@test.hr', lozinka: 'lozinka123' });
  assert.equal(racun.status, 201);
  korisnik = String(racun.podaci.id);

  var id = crypto.randomUUID();
  var plan = { naziv: 'x', mod: 'fokus', cilj: 'zadaci', minute: 20, razlog: 'r', zadaci: [{ izvor: 's', uputa: 'u', tekst: 't' }], dovrseni: [] };
  assert.equal((await api('PUT', 'planovi/' + id, plan)).status, 204);
  assert.equal((await api('PATCH', 'planovi/' + id + '/koraci/0', {})).status, 204);
  assert.equal((await api('POST', 'planovi/' + id + '/koraci/0/ponavljanje', { zapamceno: true })).status, 409);
  assert.equal((await api('POST', 'planovi/' + id + '/vrijeme', { sekunde: 90 })).status, 204);
  assert.equal((await api('POST', 'planovi/' + id + '/vrijeme', { sekunde: -1 })).status, 400);

  var spremljen = (await api('GET', 'planovi')).podaci[0];
  assert.equal(spremljen.sekunde, 90);
  assert.equal(spremljen.ponavljanja.length, 1);
});
