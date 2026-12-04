# cuesheet2xml

Webová aplikácia pre rádio: z playlistu FM mixu vyrobí XML s metadátami skladieb (StartPos/EndPos v sekundách). Nahrádza pôvodný Google Sheet „cuesheet2xml“. Používa sa hlavne na mobile.

- Naživo: https://tvadovic.github.io/cuesheet2xml/ (GitHub Pages z vetvy `main`, koreň repozitára; nasadí sa samo po pushi, trvá to 1–2 min)
- Používateľ komunikuje po slovensky, stručne. UI texty, commit správy aj tento súbor sú po slovensky.

## Štruktúra

- `index.html` – celá aplikácia v jednom súbore (HTML + CSS + JS), **bez knižníc a bez buildu**. Tak to má ostať: musí fungovať aj ako samostatný súbor otvorený z disku.
- `tests/run.mjs` – testy čistej logiky v Node (`npm test` alebo `node tests/run.mjs`). Vyberajú JS z `index.html` medzi `<script>\n{` a komentárom `// ---------- UI`, takže všetka testovateľná logika musí byť **nad** týmto komentárom a nesmie siahať na DOM.
- `tests/sample.xml` – skutočný export zo starého Google Sheetu; rovnomerné delenie musí dať presne tento výstup (znak po znaku).
- `tests/lengths.tsv` – vzor tabuľky so stĺpcom „Skutočná dĺžka skladby [mm:ss]“.

## Formát XML (nemeniť bez súhlasu používateľa)

```
<?xml version="1.0" encoding="UTF-8"?>
<METADATA>
<VERSION>a01</VERSION>
  <work>
    <Class>MUS_FM</Class>  Artist, Name, Writers, CopyrightP, YearP, SK_IsMusic, SK_IsText, SKAuthor,
    StartPos, EndPos, CopyrightC (= CopyrightP), YearC (= YearP)
  </work>
</METADATA>   ← bez koncového \n
```
`Class` = hodnota zo stĺpca „Class“/„Trieda“, ak ho tabuľka má a bunka nie je prázdna, inak `MUS_FM` (v režime bez hlavičky sa Class nepriraďuje). Ďalšie stĺpce: ak má tabuľka hlavičku, každý stĺpec, ktorý nie je priradený žiadnemu poľu, ide na koniec `<work>` (za `YearC`) ako značka s názvom hlavičky (medzery → `_`, znaky nepovolené v XML názve sa vynechajú, `extraCols()`); hlavička začínajúca `#` sa vynechá, názov zhodný s pevnou značkou sa preskočí; bez hlavičky sa ďalšie stĺpce nezapisujú. Prázdne hodnoty ako `<Tag></Tag>`, `&` `<` `>` escapované. SK_IsMusic/SK_IsText sa zapisujú tak, ako sú v tabuľke (napr. `TRUE`; booleany z .xlsx → `TRUE`/`FALSE`).

## Vstup (krok 1)

- .xlsx (vlastný mini-parser: zip cez `DecompressionStream('deflate-raw')` + regex na XML), .csv/.tsv, alebo bunky skopírované z Google Sheets (TSV) do textového poľa.
- Hlavička je **nepovinná**. Bez hlavičky platí poradie: Interpret, Skladba, Autori hudby, Vydavateľ, Rok, SK_IsMusic, SK_IsText, SKAuthor; stĺpec s hodnotami mm:ss sa automaticky berie ako dĺžka skladby, nech je kdekoľvek.
- Hlavičku rozpozná `detect()` podľa synoným v `SYN`. Riadok s rokom alebo mm:ss hlavičkou byť nemôže (dáta ako „The Leaf Label“ obsahujú slovo „label“ – kvôli tomu je toto pravidlo).
- Časť „Stĺpce“ umožňuje ručné priradenie; výber sa ukladá do localStorage (`colmap`) podľa názvu hlavičky.

## Časy skladieb (krok 2) – tri režimy

1. **Podľa dĺžok** (predvolený, ak má každá skladba dĺžku): kumulatívne; celkový čas = súčet dĺžok. Excel čas „2:05“ uložený ako 2 h 5 min sa číta ako 2:05 (`parseLen`).
2. **Časy z audia**: mix sa nahrá zo súboru alebo z linku (Google Drive cez Drive API v3 `?alt=media&key=…`; kľúč `DEFAULT_GKEY` je obmedzený na `tvadovic.github.io/*` a Drive API, je zámerne verejný). Audio sa dekóduje na 11 025 Hz mono, `analyze()` počíta zmenu spektra (20 pásiem, krok 0,5 s, okno ±12 s) + bonus za ticho, `pickBounds()` vyberie n−1 prechodov dynamickým programovaním s minimálnou dĺžkou skladby. Prechody sa dajú ručne prepísať a vypočuť (▶ prehrá od 8 s pred prechodom). Celkový čas sa doplní z dĺžky audia.
3. **Rovnomerne**: celkový čas / počet skladieb, hranice `Math.round(i*total/n)` (tak to robil pôvodný sheet).

**Začiatočný offset** sa pripočíta ku všetkým StartPos/EndPos.

## Rozdelenie na dve časti (krok 3)

Zadá sa čas rozdelenia v mixe → dve XML (`nazov_1.xml`, `nazov_2.xml`), obe s rovnakým offsetom. Skladba na hranici ide do časti, kde hrá dlhšie: v 1. časti dohrá celá (EndPos môže presiahnuť čas rozdelenia), v 2. časti začne na 0 + offset. 2. časť vždy začína svojou prvou skladbou na 0 + offset (`splitParts`). Tieto pravidlá určil používateľ.

## Pasce

- `[hidden]{display:none!important}` je nutné – triedy s `display:flex` by inak prebili atribút `hidden`.
- File input v `.drop` musí prekrývať celý rámik (`position:absolute;inset:0;opacity:0`), inak ťuknutie nič neurobí.
- Sťahovanie: mimo Claude cez `<a download>`; ako Claude artifact cez `claude.use("downloads")` (.xml nie je na zozname povolených prípon → záložne .zip).
- Pri UI zmenách over aj šírku mobilu (~390 px).

## Testovanie

`npm test` po každej zmene logiky. UI sa dá overiť headless Chromom (Playwright): vložiť TSV do `#paste`, súbory cez `set_input_files` na `#file`/`#audio`, výstup čítať z `#xml`/`#xml2`. Pri zmene výberu súborov testuj aj skutočné kliknutie na rámik (`expect_file_chooser`).

## Git

Commit správy po slovensky, autor `tvadovic`. Pushuje sa priamo do `main` (= nasadenie).
