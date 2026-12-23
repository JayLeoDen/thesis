import test from 'node:test';
import assert from 'node:assert/strict';
import { JSDOM } from 'jsdom';
import { BlobWriter, TextReader, ZipWriter } from '@zip.js/zip.js';
import { ucitajDokument, GreskaDokumenta } from '../js/dokumenti.js';

globalThis.DOMParser = new JSDOM('').window.DOMParser;

async function docx(tijelo) {
  var zip = new ZipWriter(new BlobWriter(), { useWebWorkers: false });
  await zip.add('word/document.xml', new TextReader(
    '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>' + tijelo + '</w:body></w:document>'));
  return new File([await zip.close()], 'a.docx');
}
var p = function (tekst) { return '<w:p><w:r><w:t>' + tekst + '</w:t></w:r></w:p>'; };

test('kratki odlomci spajaju se u jednu cjelinu', async function () {
  var jedinice = await ucitajDokument(await docx(p('Proces') + p('Dretva') + p('RR')));
  assert.deepEqual(jedinice, [{ izvor: 'Odlomci 1–3', tekst: 'Proces\nDretva\nRR' }]);
});

test('tekstni okvir čita se samo jednom', async function () {
  var okvir = '<w:p><w:r><mc:AlternateContent xmlns:mc="urn:mc"><mc:Choice><w:txbxContent>' + p('Okvir') +
    '</w:txbxContent></mc:Choice><mc:Fallback><w:txbxContent>' + p('Okvir') + '</w:txbxContent></mc:Fallback></mc:AlternateContent></w:r></w:p>';
  var jedinice = await ucitajDokument(await docx(okvir));
  assert.equal(jedinice[0].tekst, 'Okvir');
});

test('nepodržani format se odbija', async function () {
  await assert.rejects(ucitajDokument(new File(['x'], 'a.txt')), GreskaDokumenta);
});
