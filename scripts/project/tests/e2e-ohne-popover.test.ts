// @vitest-environment node
import { compile } from "tailwindcss";
import { describe, expect, it } from "vitest";
import { ohnePopoverSelektor } from "../../../e2e/helpers/ohne-popover";

// Die Nachstellung ersetzt `:popover-open` im ausgelieferten CSS (ADR-068 D3). Der Klassenname des
// Rückfalls enthält denselben Text, von Tailwind maskiert (`\:popover-open`): Träfe die Ersetzung
// auch ihn, passte das CSS nicht mehr zum HTML und das Menü bliebe trotz Korrektur sichtbar (#495).

// Kopie aus `rueckfallClass` in app/components/KontoMenue.tsx – bei Änderung dort nachziehen.
const RUECKFALL_KLASSE = "not-supports-[selector(:popover-open)]:not-data-offen:hidden";
const MASKIERTER_KLASSENNAME =
  ".not-supports-\\[selector\\(\\:popover-open\\)\\]\\:not-data-offen\\:hidden";

async function tailwindCss() {
  const { build } = await compile("@tailwind utilities;");
  return build([RUECKFALL_KLASSE]);
}

describe("ohnePopoverSelektor", () => {
  it("should_replaceSupportsCondition_when_cssComesFromTailwind", async () => {
    const original = await tailwindCss();
    expect(original).toContain("selector(:popover-open)");

    expect(ohnePopoverSelektor(original)).not.toContain("selector(:popover-open)");
  });

  it("should_keepEscapedClassName_when_cssComesFromTailwind", async () => {
    const original = await tailwindCss();
    expect(original).toContain(MASKIERTER_KLASSENNAME);

    expect(ohnePopoverSelektor(original)).toContain(MASKIERTER_KLASSENNAME);
  });
});
