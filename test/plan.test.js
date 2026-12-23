import test from 'node:test';
import assert from 'node:assert/strict';
import { izradiPlan } from '../js/plan.js';
import { naRedu, sljedeciKorak, ukloniKorak } from '../js/ponavljanje.js';

var jedinice = [{ izvor: 'Stranica 1', tekst: 'Proces je program u izvođenju. '.repeat(30) + 'Objasni razliku između procesa i dretve.' }];

test('pitanje ostaje u isječku dugog teksta', function () {
  var plan = izradiPlan(jedinice, 'os.pdf', 'zadaci', 20, 'auto');
  assert.match(plan.zadaci[0].tekst, /razliku između procesa/);
});

test('odabrano stanje određuje način rada, a broj koraka je ograničen', function () {
  var plan = izradiPlan(jedinice, 'os.pdf', 'ponavljanje', 50, 'umor');
  assert.equal(plan.mod, 'umor');
  assert.ok(plan.zadaci.length >= 1 && plan.zadaci.length <= 10);
});

test('nedovršeni koraci imaju prednost pred ponavljanjem', function () {
  var sada = Date.parse('2026-01-10');
  var plan = { zadaci: [1, 2], dovrseni: [0], ponavljanja: [{ indeks: 0, ponoviOd: '2026-01-09' }] };
  assert.equal(sljedeciKorak(plan, 0, sada), 1);
  plan.dovrseni.push(1);
  assert.equal(sljedeciKorak(plan, 1, sada), 0);
  assert.equal(naRedu(plan, 0, Date.parse('2026-01-08')), false);
});

test('uklanjanje koraka pomiče indekse dovršenih', function () {
  var plan = { zadaci: ['a', 'b', 'c'], dovrseni: [0, 2] };
  assert.ok(ukloniKorak(plan, 1));
  assert.deepEqual(plan.dovrseni, [0, 1]);
  assert.equal(ukloniKorak({ zadaci: ['a'], dovrseni: [] }, 0), false);
});
