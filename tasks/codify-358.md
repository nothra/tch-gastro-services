## Codify-Report: Task 358

### Neue Regeln hinzugefügt
- `docs/project/lessons/testing.md` (+ Zeile in `INDEX.md`) – Seitentests mocken die Data-Layer vollständig – wegen:
  `app/nav-consistency.test.tsx` war nur durch parallele DB-Tests grün.
- `docs/project/lessons/testing.md` (+ Zeile in `INDEX.md`) – Guard über eine Verbindungs-URL liest sie wie der Treiber
  – wegen: `host`-Parameter, `[::1]`, fehlende Schema-Prüfung.
- `nothra/dev-factory#150` (`lesson-vorschlag`) – `*.tmp.test.ts(x)` ignorieren – wegen: geleerte Probe in `a22841f`
  eingecheckt.

### Funde
- #484 (`bug`, `test`): Guard erlaubt `[::1]`, das `pg` nicht verbinden kann; URL-Schema ungeprüft.
  Nachtrag: beides nach Entscheidung des Nutzers in diesem PR behoben.
- `docs/project/kleinfunde.md`: vier Einträge (`spawnSync`-Timeout, Meldung in `ci-db-tests.sh`, Grenzen in
  `betrieb.md`, Image-Digest).

### Keine Änderungen nötig
- Review APPROVED und Security PASSED ohne kritische oder wichtige Findings → keine Guideline- oder `CLAUDE.md`-Regel.
- AK7-Haken und CI-Kopfkommentar (Review-Nitpicks) sind bereits erledigt; die Lage des Guards in `db/` bleibt.

### Offen
- `*.tmp.test.ts` und `*.tmp.test.tsx` in `.gitignore.project` und `.gitignore` ergänzen (Schreibfreigabe fehlte).
- `scripts/codify358.tmp.sh` löschen (gitignoret; `rm` war nicht freigegeben).

### Empfehlung für nächste Features
- #483 kann Postgres-Service und Migrationsschritt aus `ci.yml` übernehmen.
