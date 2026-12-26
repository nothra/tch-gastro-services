import { test } from "@playwright/test";
import { nurMitDatenSchalter } from "../../../../../e2e/helpers/daten";

test.describe("Datenanlegend", () => {
  nurMitDatenSchalter();
  test("legt Daten an", () => {});
});

test("liest nur", () => {});
