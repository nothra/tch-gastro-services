# Review: Task 474

## Kritische Findings (müssen behoben werden)
- keine

## Wichtige Findings (sollten behoben werden)
- [x] [pnpm-workspace.yaml, Block „parse5 (#474)“; docs/specs/spec-474-*.md, Kontext] „kein Dependabot-Alert“ bzw. „Dependabot zeigt dafür keinen Alert“ stimmt nicht. Es gibt Alert #127 (parse5, GHSA-wp8c-jm64-5g84, Scope development), angelegt am 2026-12-23 und in derselben Sekunde automatisch geschlossen (`auto_dismissed`, nicht `fixed`). In der Liste der offenen Alerts fehlt er deshalb. Vorschlag: „Dependabot-Alert #127, automatisch geschlossen (auto_dismissed), Fund über `pnpm audit`“. Sonst schließt ein späterer Leser aus einer leeren Alert-Liste, dass nichts offen ist. Reine Textkorrektur, die Wirkung des Fixes ist nicht betroffen.

## Nitpicks (optional)
- [x] [pnpm-workspace.yaml, Block „parse5 (#474)“] Das Entfern-Kriterium nennt jsdom 31.3.0; `^8.1.1` deklariert jsdom bereits ab 31.1.0 (31.0.x: `^8.1.0`). Vorschlag: „ab jsdom 31.1.0“.
- [x] [pnpm-workspace.yaml, Block „parse5 (#474)“] Der Major-Sprung entities 8 → 9 steht ohne Begründung da. Ein Halbsatz genügt: parse5 deklariert seit 8.1.0 selbst `entities ^9.0.0`, einziger Nutzer im Baum ist parse5.

## Positives
- Advisory bestätigt: high, betroffen >=7.0.0 <8.1.1, Fix 8.1.1, nicht zurückgezogen. Neueste 7er-Version ist 7.3.0, also kein eigener Fix in dieser Linie.
- Selektor regelkonform: konditional, Caret, 8.x innerhalb derselben Major-Linie; für 7.x greift die dokumentierte Ausnahme (#339). Die Abweichung vom Issue-Text (`>=8.0.0`) ist begründet.
- entities 9.0.0 verletzt die Regel gegen Major-Sprünge nicht: Es folgt aus der Range von parse5, nicht aus einem Override. Node-Anforderung >=20.19.0 passt zu `engines` >=24.
- Override-Wirkung in Wegwerf-Kopien nachgestellt: gegen das Lockfile von `main` ohne Override 8.0.1, mit Override 8.1.1 (Ergebnis identisch zum Branch-Lockfile); ohne Alt-Lockfile beide Male 8.1.1.
- jsdom 29.1.1 mit parse5 8.1.1 verträglich: liegt in der deklarierten Range `^8.0.1`; Parsen, Serialisieren, Entities, Tabelle/SVG und `innerHTML` in einer Stichprobe fehlerfrei.
- AK4 nachgestellt: U+DC00 U+DC00 wirft mit 8.0.1 `RangeError: Invalid code point 1114112`, mit 8.1.1 nicht.
- Floor-Guard: 97 Prüfungen grün; gegen das alte Lockfile wird genau der Fall `parse5|8` rot. Beide Mutationsbelege schlagen an.
- Lockfile-Diff enthält nur parse5 und entities, `package.json` ist unverändert, `pnpm audit` meldet keinen Fund.
- Nicht selbst geprüft: Lint, Typecheck, Format, Build und volle Test-Suite (Angaben aus der Task-Datei).

## Empfehlung
APPROVED
