import { readdirSync } from "node:fs";
import { resolve } from "node:path";

export const E2E_DIR = resolve(__dirname, "../../../e2e");

/** Alle Spec-Dateien unter `e2e/`, relativ zu {@link E2E_DIR} und sortiert. */
export function listeE2eSpecs(): string[] {
  return readdirSync(E2E_DIR, { recursive: true, encoding: "utf8" })
    .filter((name) => /\.(spec|test)\.[cm]?[jt]sx?$/.test(name))
    .sort();
}
