## Codify-Report: Task 441

### Neue Regeln hinzugefügt
_Keine._

### Keine Änderungen nötig
Der Diff ist reine Doku/Lock (kein Code); Review Runde 2 APPROVED, Security-Review PASSED ohne Findings.
Das einzige Fehler-Muster – **Review Runde 1, K1**: die Spec nannte nur `INDEX.md`/`PROJECT-CONTEXT.md`/`kleinfunde.md`
als umzustellende Texte, die Köpfe von vier Projekt-Lessons leiteten die Ablage aber ebenfalls selbst her und fielen
erst durch einen Grep über die ganze Dateiklasse auf – ist ein **Rezidiv** bereits dokumentierter Factory-Lessons
(`docs/factory/lessons/INDEX.md`: „Normative Regel … nach jeder Änderung das Kernmuster per Grep über den ganzen Baum“,
aus #375; „Zusage … an mehreren Orten per `git grep` mitziehen“, aus Factory-#55). Eine zweite Formulierung in TCH wäre
Duplikat; ein Factory-Eintrag wäre ein Issue ins öffentliche Factory-Repo und war hier nicht freigegeben.
Der Out-of-Scope-Fund (#428-Drift in vier weiteren Lesson-Köpfen) steht bereits in `docs/project/kleinfunde.md`
(Schritt B); ein Eintrag/Issue wurde nicht doppelt angelegt.

Was gut funktionierte: AK441.5 per **grep vorher/nachher** in der Task-Datei zu belegen machte K1 sofort überprüfbar;
die Task-Datei trennte Erledigtes sauber von menschlichen/freigabepflichtigen Schritten (AK441.2–4).

### Empfehlung für nächste Features
- Offen vor „Fertig": AK441.2 (Token-Recht, menschlich; Hinweis aus `security-441.md`: fine-grained, nur *Issues* auf
  `nothra/dev-factory`), AK441.3 (Probe-Anlage erst nach Freigabe im Chat und nachdem der PR existiert), AK441.4
  (Fallback-Probelauf mit `gh`-Stub; `scripts/probe-f8.tmp.sh` danach löschen, nicht committen), AK441.6 (CI-Lauf auf dem PR).
- Wer eine Regel „nur noch verweisen“ umstellt: Grep über die **gesamte** Dateiklasse (hier `docs/project/lessons/*.md`),
  nicht nur über die in der Spec genannten Dateien.
