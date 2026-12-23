import { Router } from 'express';
import { MODOVI, CILJEVI } from '../js/plan.js';
import { baza } from './baza.js';
import { traziPrijavu, ucitajKorisnika } from './racun.js';

var planovi = Router({ mergeParams: true });
var RAZMACI = [1, 3, 7, 14];

function danaOdSada(dana) { return new Date(Date.now() + dana * 24 * 60 * 60 * 1000); }
function valjaneSekunde(sekunde) { return Number.isInteger(sekunde) && sekunde >= 0 && sekunde <= 86400; }

function tekst(vrijednost, duljina) {
  return typeof vrijednost === 'string' && vrijednost.trim() && vrijednost.length <= duljina;
}

function valjanPlan(plan) {
  return plan && tekst(plan.naziv, 240) && tekst(plan.razlog, 300)
    && Object.hasOwn(MODOVI, plan.mod) && Object.hasOwn(CILJEVI, plan.cilj)
    && [10, 20, 35, 50].includes(plan.minute)
    && Array.isArray(plan.zadaci) && plan.zadaci.length >= 1 && plan.zadaci.length <= 10
    && plan.zadaci.every(function (zadatak) {
      return zadatak && tekst(zadatak.izvor, 100) && tekst(zadatak.uputa, 750) && tekst(zadatak.tekst, 750);
    })
    && Array.isArray(plan.dovrseni) && new Set(plan.dovrseni).size === plan.dovrseni.length
    && plan.dovrseni.every(function (i) { return Number.isInteger(i) && i >= 0 && i < plan.zadaci.length; });
}

planovi.use(ucitajKorisnika, traziPrijavu, function (req, res, dalje) {
  req.vlasnikPlana = req.korisnik.id;
  if (req.params.korisnikId !== undefined) {
    if (req.korisnik.uloga !== 'admin') return res.status(403).json({ kod: 'admin-potreban' });
    var id = Number(req.params.korisnikId);
    if (!/^[1-9][0-9]{0,9}$/.test(req.params.korisnikId) || id > 4294967295) {
      return res.status(400).json({ kod: 'neispravan-korisnik' });
    }
    req.vlasnikPlana = id;
  }
  dalje();
});
planovi.param('id', function (req, res, dalje, id) {
  if (!/^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id)) {
    return res.status(400).json({ kod: 'neispravan-plan' });
  }
  dalje();
});

planovi.get('/', async function (req, res) {
  var redovi = await baza.query(
    `SELECT p.id, p.naziv, p.nacin, p.cilj, p.minute, p.razlog, p.stvoren,
      p.sekunde, k.redni_broj, k.izvor, k.uputa, k.tekst, k.dovrsen, k.faza, k.ponovi_od
     FROM plan_ucenja_planovi p JOIN plan_ucenja_koraci k ON k.plan_id = p.id
     WHERE p.korisnik_id = ?
     ORDER BY p.stvoren DESC, p.id, k.redni_broj`,
    [req.vlasnikPlana]
  );
  var rezultat = new Map();
  redovi.forEach(function (red) {
    if (!rezultat.has(red.id)) {
      rezultat.set(red.id, {
        id: red.id, naziv: red.naziv, mod: red.nacin, cilj: red.cilj, minute: red.minute,
        razlog: red.razlog, stvoren: red.stvoren, sekunde: red.sekunde, zadaci: [], dovrseni: [], ponavljanja: []
      });
    }
    var plan = rezultat.get(red.id);
    plan.zadaci.push({ izvor: red.izvor, uputa: red.uputa, tekst: red.tekst });
    if (red.dovrsen) plan.dovrseni.push(red.redni_broj);
    if (red.ponovi_od) plan.ponavljanja.push({ indeks: red.redni_broj, ponoviOd: red.ponovi_od });
  });
  res.json(Array.from(rezultat.values()));
});

async function upisiKorake(veza, id, plan, stari) {
  await veza.batch('INSERT INTO plan_ucenja_koraci (plan_id, redni_broj, izvor, uputa, tekst, dovrsen, faza, ponovi_od) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    plan.zadaci.map(function (zadatak, i) {
      var dovrsen = plan.dovrseni.includes(i);
      var raniji = (stari || []).find(function (red) {
        return red.dovrsen && red.uputa === zadatak.uputa && red.tekst === zadatak.tekst;
      });
      var faza = dovrsen && raniji ? raniji.faza : 0;
      var ponoviOd = !dovrsen ? null : raniji ? raniji.ponovi_od : danaOdSada(RAZMACI[0]);
      return [id, i, zadatak.izvor, zadatak.uputa, zadatak.tekst, dovrsen ? 1 : 0, faza, ponoviOd];
    })
  );
}

planovi.put('/:id', async function (req, res) {
  var id = req.params.id;
  var plan = req.body;
  if (!valjanPlan(plan)) return res.status(400).json({ kod: 'neispravan-plan' });

  var veza = await baza.getConnection();
  try {
    await veza.beginTransaction();
    await veza.query(
      'INSERT INTO plan_ucenja_planovi (id, korisnik_id, naziv, nacin, cilj, minute, razlog, sekunde, stvoren) VALUES (?, ?, ?, ?, ?, ?, ?, ?, UTC_TIMESTAMP(3))',
      [id, req.vlasnikPlana, plan.naziv, plan.mod, plan.cilj, plan.minute, plan.razlog, valjaneSekunde(plan.sekunde) ? plan.sekunde : 0]
    );
    await upisiKorake(veza, id, plan);
    await veza.commit();
    res.sendStatus(204);
  } catch (greska) {
    await veza.rollback();
    if (greska.code === 'ER_NO_REFERENCED_ROW_2') return res.status(404).json({ kod: 'korisnik-nije-pronadjen' });
    if (greska.code !== 'ER_DUP_ENTRY') throw greska;
    var postojeci = await veza.query('SELECT id FROM plan_ucenja_planovi WHERE id = ? AND korisnik_id = ?', [id, req.vlasnikPlana]);
    if (!postojeci.length) return res.status(404).json({ kod: 'plan-nije-pronadjen' });
    res.sendStatus(204);
  } finally {
    veza.release();
  }
});

planovi.patch('/:id', async function (req, res) {
  if (req.korisnik.uloga !== 'admin') return res.status(403).json({ kod: 'admin-potreban' });
  var id = req.params.id;
  var plan = req.body;
  if (!valjanPlan(plan)) return res.status(400).json({ kod: 'neispravan-plan' });

  var veza = await baza.getConnection();
  try {
    await veza.beginTransaction();
    var zapisi = await veza.query(
      'SELECT id FROM plan_ucenja_planovi WHERE id = ? AND korisnik_id = ? FOR UPDATE',
      [id, req.vlasnikPlana]
    );
    if (!zapisi.length) {
      await veza.rollback();
      return res.status(404).json({ kod: 'plan-nije-pronadjen' });
    }
    await veza.query(
      'UPDATE plan_ucenja_planovi SET naziv = ?, nacin = ?, cilj = ?, minute = ?, razlog = ? WHERE id = ?',
      [plan.naziv, plan.mod, plan.cilj, plan.minute, plan.razlog, id]
    );
    var stari = await veza.query('SELECT uputa, tekst, dovrsen, faza, ponovi_od FROM plan_ucenja_koraci WHERE plan_id = ?', [id]);
    await veza.query('DELETE FROM plan_ucenja_koraci WHERE plan_id = ?', [id]);
    await upisiKorake(veza, id, plan, stari);
    await veza.commit();
    res.sendStatus(204);
  } catch (greska) {
    await veza.rollback();
    throw greska;
  } finally {
    veza.release();
  }
});

planovi.patch('/:id/koraci/:indeks', async function (req, res) {
  if (!/^[0-9]$/.test(req.params.indeks)) return res.status(400).json({ kod: 'neispravan-korak' });

  var parametri = [danaOdSada(RAZMACI[0]), req.params.id, Number(req.params.indeks), req.vlasnikPlana];
  var rezultat = await baza.query(
    `UPDATE plan_ucenja_koraci k JOIN plan_ucenja_planovi p ON p.id = k.plan_id
     SET k.ponovi_od = IF(k.dovrsen = 1, k.ponovi_od, ?), k.dovrsen = 1 WHERE p.id = ? AND k.redni_broj = ? AND p.korisnik_id = ?`,
    parametri
  );
  if (!rezultat.affectedRows) return res.status(404).json({ kod: 'plan-nije-pronadjen' });
  res.sendStatus(204);
});

planovi.post('/:id/koraci/:indeks/ponavljanje', async function (req, res) {
  var zapamceno = req.body?.zapamceno;
  if (!/^[0-9]$/.test(req.params.indeks) || typeof zapamceno !== 'boolean') {
    return res.status(400).json({ kod: 'neispravan-korak' });
  }
  var kljuc = [req.params.id, Number(req.params.indeks), req.vlasnikPlana];
  var redovi = await baza.query(
    `SELECT k.faza, k.ponovi_od FROM plan_ucenja_koraci k JOIN plan_ucenja_planovi p ON p.id = k.plan_id
     WHERE p.id = ? AND k.redni_broj = ? AND p.korisnik_id = ? AND k.ponovi_od <= UTC_TIMESTAMP()`,
    kljuc
  );
  if (!redovi.length) return res.status(409).json({ kod: 'nije-na-redu' });
  var faza = zapamceno ? redovi[0].faza + 1 : 0;
  var zapis = await baza.query(
    'UPDATE plan_ucenja_koraci SET faza = ?, ponovi_od = ? WHERE plan_id = ? AND redni_broj = ? AND faza = ? AND ponovi_od = ?',
    [faza, faza < RAZMACI.length ? danaOdSada(RAZMACI[faza]) : null, kljuc[0], kljuc[1], redovi[0].faza, redovi[0].ponovi_od]
  );
  if (!zapis.affectedRows) return res.status(409).json({ kod: 'nije-na-redu' });
  res.sendStatus(204);
});

planovi.post('/:id/vrijeme', async function (req, res) {
  var sekunde = req.body?.sekunde;
  if (!valjaneSekunde(sekunde) || sekunde < 1 || sekunde > 3600) return res.status(400).json({ kod: 'neispravno-vrijeme' });
  var rezultat = await baza.query(
    'UPDATE plan_ucenja_planovi SET sekunde = sekunde + ? WHERE id = ? AND korisnik_id = ?',
    [sekunde, req.params.id, req.vlasnikPlana]
  );
  if (!rezultat.affectedRows) return res.status(404).json({ kod: 'plan-nije-pronadjen' });
  res.sendStatus(204);
});

planovi.delete('/:id', async function (req, res) {
  var rezultat = await baza.query('DELETE FROM plan_ucenja_planovi WHERE id = ? AND korisnik_id = ?', [req.params.id, req.vlasnikPlana]);
  if (!rezultat.affectedRows) return res.status(404).json({ kod: 'plan-nije-pronadjen' });
  res.sendStatus(204);
});

export { planovi };
