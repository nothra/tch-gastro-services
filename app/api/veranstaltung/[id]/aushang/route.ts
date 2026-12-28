import { NextResponse } from "next/server";
import { auth } from "@/auth";
import type { Kasse } from "@/db/schema";
import { getVeranstaltung } from "@/db/veranstaltung";
import { THEKE_ANSICHT_ROLLEN, hasAnyRole, hasRole } from "@/lib/authz";
import { aushangModell } from "@/app/_zugang/aushangModell";
import { aushangPdf } from "@/app/_zugang/aushangPdf";
import { zugangsUrl } from "@/app/_zugang/zugangsUrl";
import { KASSE_LABEL, formatDatum } from "@/app/veranstaltung/labels";

// Druckbarer Aushang mit Zugangslink und QR-Code (spec-181, ADR-067 D1) für eine offene
// Veranstaltung oder die stehende Theke – beide sind `veranstaltung`-Zeilen. Node-Runtime, weil
// pdfmake Node-APIs braucht. Liegt wie der Bericht UNTER dem `proxy.ts`-Matcher (authentifiziert).
export const runtime = "nodejs";

const ZUGRIFF_VERWEIGERT = "Zugriff verweigert.";

function ablehnung(error: string, status: number) {
  return NextResponse.json({ error }, { status });
}

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  // Fail-closed in fester Reihenfolge (ADR-067 D1): Rolle → 404 → Rolle je Typ → Status.
  const session = await auth();
  const roles = session?.user?.roles;
  if (!hasAnyRole(roles, THEKE_ANSICHT_ROLLEN)) return ablehnung(ZUGRIFF_VERWEIGERT, 403);

  const veranstaltung = await getVeranstaltung(id);
  if (!veranstaltung) return ablehnung("Veranstaltung nicht gefunden.", 404);

  // Nur die Theke steht auch reinen Verwaltern offen (spec-181 FS1).
  if (veranstaltung.typ === "veranstaltung" && !hasRole(roles, "veranstalter")) {
    return ablehnung(ZUGRIFF_VERWEIGERT, 403);
  }
  if (veranstaltung.status !== "offen") {
    return ablehnung("Drucken nicht möglich: die Veranstaltung ist abgeschlossen.", 409);
  }

  const modell = aushangModell(
    {
      typ: veranstaltung.typ,
      bezeichnung: veranstaltung.bezeichnung,
      datum: formatDatum(veranstaltung.datum),
      kasse: KASSE_LABEL[veranstaltung.kasse as Kasse],
    },
    await zugangsUrl(veranstaltung.token),
  );

  return new NextResponse(new Uint8Array(await aushangPdf(modell)), {
    status: 200,
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": "inline",
      // Das Blatt enthält das Zugangs-Token.
      "Cache-Control": "private, no-store",
    },
  });
}
