// Testy čistej logiky z index.html (bez prehliadača). Spustenie: node tests/run.mjs
import fs from 'fs';
import assert from 'assert/strict';

const dir = new URL('.', import.meta.url).pathname;
const html = fs.readFileSync(dir + '../index.html', 'utf8');
const js = html.match(/<script>\n\{([\s\S]*?)\/\/ ---------- UI/)[1];
const f = new Function(js + ';return {readCsv,detect,toTracks,buildXml,writeXml,splitParts,parseTime,parseLen,analyze,pickBounds}')();

let failed = 0;
const test = (name, fn) => { try { fn(); console.log('ok  ', name); } catch (e) { failed++; console.log('FAIL', name, '\n     ', e.message); } };
const tag = (x, t) => [...x.matchAll(new RegExp(`<${t}>([^<]*)</${t}>`, 'g'))].map(m => m[1]);
const unesc = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');

// 1) Rovnomerné delenie musí dať presne vzorové XML zo starého Google Sheetu
const sample = fs.readFileSync(dir + 'sample.xml', 'utf8').replace(/\r/g, '').trimEnd();
const works = [...sample.matchAll(/<work>([\s\S]*?)<\/work>/g)].map(m => m[1]);
const g = (w, k) => unesc(w.match(new RegExp(`<${k}>([^<]*)</${k}>`))[1]);
const tsv = ['Artist\tTrack Name\tAutori hudby\tVydavatel\tRok']
  .concat(works.map(w => [g(w, 'Artist'), g(w, 'Name'), g(w, 'Writers'), g(w, 'CopyrightP'), g(w, 'YearP')].join('\t'))).join('\n');

test('rovnomerné delenie = sample.xml', () => {
  assert.equal(f.buildXml(f.toTracks(f.readCsv(tsv)), f.parseTime('50:48')), sample);
});
test('bez hlavičky = sample.xml', () => {
  assert.equal(f.buildXml(f.toTracks(f.readCsv(tsv.split('\n').slice(1).join('\n'))), 3048), sample);
});

// 2) Rozpoznanie stĺpcov
const cols = rows => f.toTracks(f.readCsv(rows)).map(t => [t.artist, t.name, t.writers, t.label, t.year].join('|'));
test('premenovaná hlavička', () => assert.deepEqual(cols('Umelec\tTitul\tSkladateľ\tLabel\tRok vydania\nA\tT\tW\tL\t2020'), ['A|T|W|L|2020']));
test('prehádzané stĺpce', () => assert.deepEqual(cols('Rok\tNázov skladby\tInterpret\tVydavateľstvo\tAutor hudby\n2020\tT\tA\tL\tW'), ['A|T|W|L|2020']));
test('riadok s názvom nad hlavičkou', () => assert.deepEqual(cols('Playlist\t\t\t\t\nArtist\tTrack Name\tAutori hudby\tVydavatel\tRok\nA\tT\tW\tL\t2020'), ['A|T|W|L|2020']));

// 3) Časy podľa stĺpca s dĺžkou (s hlavičkou aj bez nej)
const lenTsv = fs.readFileSync(dir + 'lengths.tsv', 'utf8');
for (const [name, text] of [['dĺžky s hlavičkou', lenTsv], ['dĺžky bez hlavičky', lenTsv.split('\n').slice(1).join('\n')]]) {
  test(name, () => {
    const tr = f.toTracks(f.readCsv(text));
    const b = [0]; for (const t of tr) b.push(b.at(-1) + t.len);
    const x = f.buildXml(tr, b.at(-1), b);
    assert.deepEqual(tag(x, 'StartPos'), ['0', '125', '335', '470', '860', '1413']);
    assert.deepEqual(tag(x, 'EndPos').at(-1), '1712');
    assert.deepEqual(tag(x, 'SK_IsMusic'), ['', '', '', 'TRUE', 'TRUE', 'TRUE']);
  });
}
test('Excel čas 2:05 uložený ako h:mm', () => assert.equal(f.parseLen((2 * 3600 + 5 * 60) / 86400), 125));

// 4) Rozdelenie na dve časti
test('rozdelenie: skladba ostáva v časti, kde hrá dlhšie', () => {
  const tr = Array.from({ length: 12 }, (_, i) => ({ artist: 'A' + i, name: 'T' + i, start: i * 254, end: (i + 1) * 254 }));
  let [p1, p2] = f.splitParts(tr, 1500, 10);          // skladba 6 (1270–1524) hrá viac v 1. časti
  assert.deepEqual([p1.length, p1.at(-1).e, p2[0].s], [6, 1534, 10]);
  [p1, p2] = f.splitParts(tr, 1290, 10);              // skladba 6 hrá viac v 2. časti
  assert.deepEqual([p1.length, p1.at(-1).e, p2[0].s, p2[0].e], [5, 1280, 10, 244]);
});

// 5) Hľadanie prechodov v audiu na umelom mixe
test('prechody v umelom mixe (±3 s)', () => {
  const sr = 11025, lens = [180, 240, 150, 300, 200, 260, 210, 190], xf = 10, total = lens.reduce((a, b) => a + b, 0);
  const x = new Float32Array(total * sr); let seed = 1; const rnd = () => ((seed = seed * 16807 % 2147483647) / 2147483647) * 2 - 1;
  let pos = 0; const truth = [];
  lens.forEach((L, k) => {
    truth.push(pos);
    const f0 = 110 * Math.pow(1.5, k % 5), f1 = f0 * (k % 2 ? 1.26 : 1.5), cut = 0.05 + 0.12 * (k % 4), amp = 0.15 + 0.05 * (k % 3); let lp = 0;
    for (let i = Math.max(0, pos - xf / 2) * sr; i < Math.min(total, pos + L + xf / 2) * sr; i++) {
      const t = i / sr; let gn = 1; if (t < pos + xf / 2) gn = (t - (pos - xf / 2)) / xf; if (t > pos + L - xf / 2) gn = (pos + L + xf / 2 - t) / xf; gn = Math.max(0, Math.min(1, gn));
      lp += cut * (rnd() - lp); x[i] += gn * amp * (Math.sin(2 * Math.PI * f0 * t) * (0.6 + 0.4 * Math.sin(2 * Math.PI * t * (0.3 + 0.2 * k))) + 0.6 * Math.sin(2 * Math.PI * f1 * t) + 2 * lp);
    }
    pos += L;
  });
  const a = f.analyze(x, sr), b = f.pickBounds(a.score, a.hop, lens.length, total);
  truth.forEach((t, i) => assert.ok(Math.abs(b[i] - t) <= 3, `prechod ${i}: ${b[i]} vs ${t}`));
});

console.log(failed ? `\n${failed} test(ov) zlyhalo` : '\nVšetko OK');
process.exit(failed ? 1 : 0);
