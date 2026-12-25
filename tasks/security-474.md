# Security Review: Task 474

Geprüft: `git diff origin/main...HEAD` (Stand `0839e02`) plus die zu diesem Zeitpunkt uncommitteten Änderungen an `pnpm-workspace.yaml` (nur Kommentare) und Doku. Kein App-Code geändert, `package.json` unverändert.

## Kritische Findings (Blocker)
- keine

## Wichtige Findings
- keine

## Hinweise
- [ ] [Lieferkette] `parse5@8.1.1` hat keine npm-Attestation und keinen `gitHead`; es wurde vom Maintainer `fb55` veröffentlicht, 8.0.1 und 8.1.0 von `43081j`. Attestations fehlen auch bei den geprüften Vorversionen ab 7.2.0. Der Inhalt wurde deshalb gegen den Quellcode geprüft (siehe Nachweise): keine Abweichung. Kein Handlungsbedarf.
- [ ] [Lokal] In `node_modules/.pnpm` dieses Worktrees liegen noch die Verzeichnisse `parse5@8.0.1` und `entities@8.0.0`. Kein anderes Paket verweist darauf, das Lockfile kennt sie nicht; eine Neuinstallation legt sie nicht an. Kein Handlungsbedarf.

## Nachweise
- **parse5, GHSA-wp8c-jm64-5g84 / CVE-2026-133245 (high): behoben.** Betroffen laut Advisory >=7.0.0 <8.1.1. Im Lockfile steht nur 8.1.1, und jsdom ist darauf verlinkt. Der Fix-Commit `9b57bf87` ist im Tag v8.1.1 enthalten.
- **Nachgestellt:** neun Eingaben mit aufeinanderfolgenden Low-Surrogates (Text, Attribut, Kommentar, Script, Plaintext, Tag-Name, U+DFFF-Paar, 1001 Stück, reines Paar), jeweils mit `parse` (mit und ohne `onParseError`), `parseFragment` und zeichenweise in den Tokenizer geschrieben. 8.0.1 wirft in allen Fällen `RangeError`, 8.1.1 in keinem. Gültige Paare bleiben erhalten. jsdom verarbeitet die Eingabe ohne Fehler.
- **Streaming-Parser:** `parse5-parser-stream`, `parse5-sax-parser` und `parse5-html-rewriting-stream` sind nicht installiert; das zeichenweise Schreiben steht stellvertretend dafür.
- **Weitere Kopien:** `vite@8.3.8` bündelt parse5 in `dist/node/chunks/dist.js`, und zwar 8.1.1 mit enthaltenem Fix (am Code geprüft, nicht ausgeführt). Eine Suche in den `.js`-, `.mjs`- und `.cjs`-Dateien unter `node_modules/.pnpm` nach typischen parse5-Merkmalen fand keine weitere gebündelte Kopie.
- **Lieferkette:** Zwei neue Paketversionen, sonst keine Änderung im Lockfile.

  | Paket | Veröffentlicht | Publisher | Attestation |
  |---|---|---|---|
  | parse5 8.1.1 | 2026-11-07 | fb55, ohne CI-Nachweis | nein |
  | entities 9.0.0 | 2026-10-29 | GitHub Actions (Trusted Publisher) | ja, Tag v9.0.0 von `fb55/entities` (Inhalt gelesen, Signatur nicht verifiziert) |

  - Integrity: Lockfile, Registry und selbst berechneter Hash der Tarballs stimmen überein. Die npm-Registry-Signaturen beider Versionen sind gültig.
  - Der installierte Inhalt ist mit den Tarballs identisch.
  - Quellcode: Alle `.js`-Dateien (15 parse5, 8 entities) entsprechen dem transpilierten TypeScript der GitHub-Tags v8.1.1 und v9.0.0 (ohne Kommentare verglichen).
  - Keine Install-Skripte, `allowBuilds` ist unverändert. Keine Aufrufe von Netzwerk, Dateisystem, Prozessen oder `eval` im Paketcode.
  - Advisories: Die GitHub-Datenbank führt für parse5 nur das hier behobene, für entities keines.
- **`pnpm audit` und `pnpm audit --prod`:** keine Funde.
- **Dependabot:** Alert #127 zu diesem Advisory steht auf `auto_dismissed` (Scope development, 2026-12-23).
- **Floor-Guard:** einzeln mit den echten Assert-Helfern ausgeführt, 97 grün, 0 rot; die parse5-Fälle für Linie 7 und 8 samt Mutationsbelegen sind dabei.
- **Exposition:** nur Entwicklung (jsdom als Vitest-Umgebung), kein Weg für fremde Eingaben in der ausgelieferten App.
- **Übrige Prüfpunkte** (Input, Auth, Secrets, Fehlerausgaben): nicht berührt.

## Ergebnis
PASSED
