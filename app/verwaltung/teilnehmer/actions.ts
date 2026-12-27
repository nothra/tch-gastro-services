"use server";

import { revalidatePath } from "next/cache";
import { requireRole } from "@/lib/authz";
import { firstIssueMessage } from "@/lib/form-errors";
import { createTeilnehmer, setTeilnehmerActive, updateTeilnehmer } from "@/db/teilnehmer";
import { istUnbestaetigtesDuplikat } from "./duplikatPruefung";
import { teilnehmerSchema } from "./schema";

const TEILNEHMER_PATH = "/verwaltung/teilnehmer";
const NO_TEILNEHMER = "Kein Teilnehmer angegeben.";
const TEILNEHMER_NOT_FOUND = "Teilnehmer nicht gefunden.";

// duplikatName trägt die nicht-blockierende Duplikat-Warnung (ADR-022): kein DB-Unique,
// stattdessen ein überstimmbarer Hinweis an der Server-Grenze, gebunden an diesen Namen (#416).
export type TeilnehmerFormState = {
  ok?: boolean;
  error?: string;
  duplikatName?: string;
};

export async function createTeilnehmerAction(
  _prevState: TeilnehmerFormState | undefined,
  formData: FormData,
): Promise<TeilnehmerFormState> {
  await requireRole("verwalter");
  const parsed = teilnehmerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssueMessage(parsed.error) };

  // Duplikat-Warnung ist überstimmbar: bei Treffer ohne zu speichern zurückmelden; erst der
  // Zweitversuch, der genau diesen Namen bestätigt, legt an (ADR-022).
  const { name } = parsed.data;
  if (await istUnbestaetigtesDuplikat(name, formData.get("confirmDuplicate"))) {
    return { duplikatName: name };
  }

  await createTeilnehmer(parsed.data);
  revalidatePath(TEILNEHMER_PATH);
  return { ok: true };
}

export async function updateTeilnehmerAction(
  _prevState: TeilnehmerFormState | undefined,
  formData: FormData,
): Promise<TeilnehmerFormState> {
  await requireRole("verwalter");
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: NO_TEILNEHMER };

  const parsed = teilnehmerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: firstIssueMessage(parsed.error) };

  await updateTeilnehmer(id, parsed.data);
  revalidatePath(TEILNEHMER_PATH);
  return { ok: true };
}

// Deaktivieren/Aktivieren. Meldet einen Zustand statt `void`, damit der Client den Erfolg als
// Toast zeigen und eine Ablehnung sichtbar machen kann (spec-372 AK12, ADR-058 D2).
export async function setTeilnehmerActiveAction(
  _prevState: TeilnehmerFormState | undefined,
  formData: FormData,
): Promise<TeilnehmerFormState> {
  await requireRole("verwalter");
  const id = String(formData.get("id") ?? "");
  if (!id) return { error: NO_TEILNEHMER };

  const updated = await setTeilnehmerActive(id, formData.get("active") === "true");
  if (!updated) return { error: TEILNEHMER_NOT_FOUND };

  revalidatePath(TEILNEHMER_PATH);
  return { ok: true };
}
