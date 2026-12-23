# Plan učenja

Web-aplikacija koja iz dokumenta (DOCX, PPTX, PDF) izrađuje plan učenja prema cilju, raspoloživom vremenu i stanju korisnika. Dokument se čita u pregledniku.

Prva verzija predstavljena je na obrani, a ostale su nadogradnje glavne verzije.

## Tehnologije

JavaScript, Vite, Node.js, Express, MariaDB.

## Pokretanje

Potrebni su Node.js 22.13 ili noviji i MariaDB.

```bash
npm install
cp .env.example .env.local   # upiši podatke za bazu
npm run db:init
npm run dev                  # http://localhost:5173
```

Produkcija (iza HTTPS-a):

```bash
npm run build
npm start                    # http://localhost:3000
```

Za prvog administratora registriraj račun u aplikaciji, zatim pokreni:

```bash
npm run db:admin -- adresa@primjer.hr
```

## Nadogradnja postojeće baze

```bash
npm install
npm run db:init
```

## Testovi

```bash
npm test
```

API testovi pokreću se samo uz postavljene `TEST_DB_HOST`, `TEST_DB_PORT`, `TEST_DB_USER`, `TEST_DB_PASSWORD` i `TEST_DB_NAME`. Koristi zasebnu testnu bazu.
