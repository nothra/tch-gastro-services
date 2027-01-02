import { relative } from "node:path";
import type { FullResult, Reporter, Suite, TestCase } from "@playwright/test/reporter";

// Skip-Wächter des E2E-Laufs am PR (#483, ADR-065 §4). Playwright wertet übersprungene Tests als
// Erfolg; am PR darf keiner fehlen. Eine Ausnahmeliste gibt es bewusst nicht: Was nicht laufen
// soll, steht in `testIgnore` der CI-Konfiguration.
export default class SkipWaechter implements Reporter {
  private suite: Suite | undefined;

  // Ohne diese Angabe hängt Playwright einen eigenen Terminal-Reporter an.
  printsToStdio() {
    return false;
  }

  onBegin(_config: unknown, suite: Suite) {
    this.suite = suite;
  }

  async onEnd(result: FullResult): Promise<{ status: FullResult["status"] } | undefined> {
    // Umfasst auch nicht gestartete Tests, z. B. den Rest einer seriellen Gruppe nach einem Fehlschlag.
    const skipped = this.suite?.allTests().filter((test) => test.outcome() === "skipped") ?? [];
    if (skipped.length === 0) {
      return undefined;
    }

    console.error(
      `\nSkip-Wächter: ${skipped.length} Test(s) übersprungen oder nicht gestartet – ` +
        "in diesem Lauf muss jeder Test laufen (ADR-065):",
    );
    for (const test of skipped) {
      console.error(`  ${describeTest(test)}`);
    }
    return { status: result.status === "passed" ? "failed" : result.status };
  }
}

function describeTest(test: TestCase): string {
  // titlePath(): Wurzel, Projekt und Datei stehen vor Gruppe und Titel.
  const title = test.titlePath().slice(3).join(" › ");
  return `${relative(process.cwd(), test.location.file)}:${test.location.line} › ${title}`;
}
