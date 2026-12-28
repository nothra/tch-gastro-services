// Liste der auf semantische Tokens umgestellten Dateien (ADR-052 D3).
//
// SO ERWEITERN: Stellt ein Folge-Issue (#369–#374) eine Seite auf die Bausteine um, kommt ihr
// Pfad hier in `UI_TOKEN_FILES` – sonst nichts. Ab da lehnt `pnpm lint` (pre-commit-Hook und
// required CI-Check `lint`) rohe Tailwind-Farbklassen in dieser Datei ab.
//
// Ein Eintrag ist entweder eine einzelne Datei oder ein Verzeichnis (mit `/` am Ende). Ein
// Verzeichnis deckt alle `*.ts`/`*.tsx` darunter ab, damit neue Dateien in einem bereits
// umgestellten Bereich automatisch mitgeprüft werden.

import { existsSync, statSync } from "node:fs";
import { resolve } from "node:path";

/** Pfade relativ zum Repo-Root. */
export const UI_TOKEN_FILES = [
  "app/components/ui/",
  "app/login/",
  "app/verwaltung/katalog/",
  // #369: die neu geordnete Detailseite samt ihrer neuen Bausteine. Die Unterseiten
  // (verzehr/auslagen/kassieren) und die unveränderten Altformulare bleiben bis #370–#372 außen vor.
  "app/veranstaltung/[id]/page.tsx",
  "app/veranstaltung/[id]/Abschlussbericht.tsx",
  "app/veranstaltung/[id]/ArbeitsschrittKacheln.tsx",
  // #181: Zugangslink, QR-Code und Aushang (vorher in `app/veranstaltung/[id]/`).
  "app/_zugang/",
  // #391: Kopfaktionen (Teilen, Einstellungen, Löschen) samt der Formulare im Dialog (ADR-056 D6).
  "app/veranstaltung/[id]/KopfDialog.tsx",
  "app/veranstaltung/[id]/VeranstaltungLoeschen.tsx",
  "app/veranstaltung/[id]/VeranstaltungMetaForm.tsx",
  "app/veranstaltung/KatalogWechsel.tsx",
  "app/veranstaltung/TeilnehmerHinzufuegenDialog.tsx",
  "app/veranstaltung/ZeileRow.tsx",
  "app/veranstaltung/ZeilenListe.tsx",
  "app/veranstaltung/ZeilenMenue.tsx",
  // #370: die route-neutrale Verzehr-Erfassung (Einzelansicht, beide Zugangswege).
  "app/_verzehr/",
  // #371: Kassieren-Seite samt Summenkarte, Kassier-Formular und Abschluss im Detailseiten-Kopf.
  "app/veranstaltung/[id]/kassieren/",
  "app/veranstaltung/[id]/AbschlussAktion.tsx",
  "app/veranstaltung/KassiereZeileForm.tsx",
  // #403: Kassier-Zeilenliste und Verzehr-Aufschlüsselung (ADR-059 D4).
  "app/veranstaltung/KassierZeilenListe.tsx",
  "app/veranstaltung/VerzehrAufschluesselung.tsx",
  // #374: Kopfzeile, Konto-Menü, Gäste-Kopf und Startseite (ADR-057 D5).
  "app/components/headerStyles.ts",
  "app/components/AppNav.tsx",
  "app/components/KontoMenue.tsx",
  "app/components/PublicHeader.tsx",
  "app/page.tsx",
  "app/veranstaltung/OffeneVeranstaltungen.tsx",
  // #373: Listenseiten mit Anlege-Dialog und die neue Theke-Verwaltung.
  "app/components/FormularDialog.tsx",
  "app/veranstaltung/page.tsx",
  "app/veranstaltung/VeranstaltungAnlegen.tsx",
  "app/veranstaltung/VeranstaltungListe.tsx",
  // #405: die ganze Teilnehmer-Verwaltung im Artikel-Muster (spec-405 AK6.1).
  "app/verwaltung/teilnehmer/",
  "app/verwaltung/theke/",
  // #372: Auslagen-Zeile mit Lösch-Bestätigung (spec-372 AK8).
  "app/veranstaltung/AuslageRow.tsx",
  // #406: die übrige Auslagen-Seite samt Anlege-Dialog (spec-406 AK7.1). `AktionsMenue` deckt
  // bereits der Eintrag `app/components/ui/` ab, `ZeilenMenue.tsx` steht seit #369 hier.
  "app/veranstaltung/[id]/auslagen/page.tsx",
  "app/veranstaltung/AuslageErfassen.tsx",
  "app/veranstaltung/AuslageForm.tsx",
  "app/veranstaltung/AuslagenSummary.tsx",
];

/**
 * Übersetzt die Liste in ESLint-`files`-Muster und prüft dabei jeden Eintrag auf Existenz.
 *
 * Fail-closed (spec AK6.4): Bei leerer oder unlesbarer Liste und bei einem Eintrag, der auf
 * keine Datei zeigt, wirft die Funktion – ESLint bricht dann beim Laden der Config ab und
 * `pnpm lint` ist rot. Ohne diese Prüfung liefe die Regel nach einem Tippfehler still leer,
 * weil ESLint ein `files`-Muster ohne Treffer kommentarlos ignoriert.
 *
 * `repoRoot` ist die Basis, gegen die die Einträge aufgelöst werden. `eslint.config.mjs`
 * übergibt dafür die eigene Dateilage – dieselbe Basis, gegen die ESLint die `files`-Muster
 * auflöst, unabhängig davon, aus welchem Verzeichnis `eslint` gestartet wurde.
 */
export function uiTokenFilePatterns(entries = UI_TOKEN_FILES, repoRoot = process.cwd()) {
  if (!Array.isArray(entries) || entries.length === 0) {
    throw new Error(
      "eslint/ui-token-files.mjs: Liste der umgestellten Dateien ist leer oder unlesbar – " +
        "das Farb-Gate würde still leerlaufen (spec-368 AK6.4).",
    );
  }

  return entries.map((entry) => {
    const absolute = resolve(repoRoot, entry);
    if (!existsSync(absolute)) {
      throw new Error(
        `eslint/ui-token-files.mjs: Eintrag "${entry}" zeigt auf keinen existierenden Pfad ` +
          `(erwartet unter ${absolute}) – bitte Liste korrigieren (spec-368 AK6.4).`,
      );
    }
    const pattern = escapeGlobBrackets(entry);
    return statSync(absolute).isDirectory()
      ? `${pattern.replace(/\/+$/, "")}/**/*.{ts,tsx}`
      : pattern;
  });
}

/**
 * Maskiert eckige Klammern, damit ein App-Router-Segment wie `[id]` im Glob als Text statt als
 * Zeichenklasse gilt (`[` → `[[]`, `]` → `[]]`) – unmaskiert liefe der Eintrag still leer (#369).
 */
function escapeGlobBrackets(entry) {
  return entry.replace(/[[\]]/g, (bracket) => `[${bracket}]`);
}
