# Review: Task 487

## Isolation
- Perspektive logik: Sub-Agent factory-review-logik
- Perspektive qualitaet: Sub-Agent factory-review-qualitaet
- Perspektive architektur: Sub-Agent factory-review-architektur

## Kritische Findings (müssen behoben werden)

## Wichtige Findings (sollten behoben werden)
- [x] [logik, qualitaet, architektur] `docs/project/betrieb.md:146` – Lokal entsteht ohne `--trace=retain-on-failure` kein Trace (`on-first-retry`, keine Wiederholung); der beschriebene Weg führte ins Leere. Behoben.
- [x] [qualitaet] `.github/workflows/deploy-gate.yml:188` – Der Kommentar nannte den Grund nicht; der Upload würde leicht wieder eingebaut. Behoben.

## Nitpicks (optional)
- [x] [logik, qualitaet, architektur] `.github/workflows/deploy-gate.yml:188` – „hält nichts außer dem Job-Log fest" war zu weit gefasst. Behoben.
- [x] [qualitaet] `docs/project/betrieb.md:146` – „sonst" schief formuliert. Behoben.
- [x] [qualitaet] `scripts/project/tests/ci-e2e-tests.sh:20` – Gate-Workflow dreimal gelesen. Behoben.
- [x] [logik, qualitaet] `scripts/project/tests/ci-e2e-tests.sh:21` – Runde 2: Teilstring-Vergleich, angehängte Optionen blieben unbemerkt. Behoben (ganze Zeile).
- [x] [architektur] `scripts/project/tests/ci-e2e-tests.sh:2` – Runde 2: Dateikopf nannte das Deploy-Gate nicht. Behoben.
- [x] [architektur] `docs/project/betrieb.md:148` – Runde 2: Verweis auf die Einrichtung der `.env.int` fehlte. Behoben.

## Positives
- Optionen nur im Gate-Workflow, `playwright.config.ts` und der PR-Job bleiben unverändert.

## Empfehlung
APPROVED
