import { baza } from './baza.js';

var email = (process.argv[2] || '').trim().toLowerCase();

if (!baza || !email) {
  console.error('Upotreba: npm run db:admin -- adresa@primjer.hr (uz popunjen .env.local)');
  process.exitCode = 1;
  await baza?.end();
} else {
  try {
    var zapis = await baza.query("UPDATE plan_ucenja_korisnici SET uloga = 'admin' WHERE email = ?", [email]);
    if (zapis.affectedRows) {
      console.log(email + ' je sada administrator.');
    } else {
      console.error('Račun ne postoji. Prvo se registriraj u aplikaciji.');
      process.exitCode = 1;
    }
  } catch (greska) {
    console.error('Promjena uloge nije uspjela.', greska.code || greska.message);
    process.exitCode = 1;
  } finally {
    await baza.end();
  }
}
