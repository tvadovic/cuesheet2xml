# Cuesheet → XML

Webová aplikácia, ktorá z playlistu FM mixu vyrobí XML s metadátami skladieb.

**Otvoriť:** https://tvadovic.github.io/cuesheet2xml/

1. Nahraj .xlsx/.csv alebo vlož bunky skopírované z Google Sheets. Hlavička nie je potrebná; poradie stĺpcov: Interpret, Skladba, Autori hudby, Vydavateľ, Rok (+ SK_IsMusic, SK_IsText, SKAuthor). Voliteľne stĺpec so skutočnou dĺžkou skladby (mm:ss).
2. Časy skladieb: podľa dĺžok z tabuľky, podľa audia mixu (súbor alebo link na Google Drive – prechody sa nájdu automaticky a dajú sa skontrolovať), alebo rovnomerne z celkového času. Voliteľný začiatočný offset.
3. Voliteľne rozdelenie programu na dve časti → dve XML.
4. Stiahni XML.

Všetko beží v prehliadači, nič sa nikam neposiela (okrem stiahnutia mixu z Google Drive).

Vývoj: celá aplikácia je v `index.html` (bez knižníc a buildu), testy `npm test`. Podrobnosti pre vývoj v Claude Code sú v `CLAUDE.md`.
