import { auth } from "@/auth";
import { KASSEN, type Kasse } from "@/db/schema";
import { getThekeForKasse } from "@/db/veranstaltung";
import { THEKE_ANSICHT_ROLLEN, hasAnyRole, hasRole } from "@/lib/authz";
import { ZugangTeilen } from "@/app/_zugang/ZugangTeilen";
import { Card } from "@/app/components/ui/Card";
import { PageHeader } from "@/app/components/ui/PageHeader";
import { KASSE_LABEL } from "@/app/veranstaltung/labels";
import { ThekeSetup } from "./ThekeSetup";

// Stehende Theke je Kasse (spec-181, ADR-067 D3): Zugangslink und QR-Code anzeigen und drucken –
// für Verwalter und Veranstalter. Das Formular zum Einrichten sehen nur Verwalter (AK13);
// `ensureThekeAction` erlaubt weiter beide Rollen. Die Seite liest nur und legt nichts an (AK11).
export default async function ThekePage() {
  const session = await auth();
  const roles = session?.user?.roles;
  if (!hasAnyRole(roles, THEKE_ANSICHT_ROLLEN)) {
    return (
      <main className="flex flex-1 items-center justify-center p-8">
        <p className="text-muted">
          Kein Zugriff – nur Verwalter und Veranstalter dürfen die Theke anzeigen.
        </p>
      </main>
    );
  }

  const theken = await Promise.all(
    KASSEN.map(async (kasse) => ({ kasse, theke: await getThekeForKasse(kasse) })),
  );

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 p-6">
      <PageHeader title="Theke" back={{ href: "/", label: "Startseite" }} />
      {theken.map(({ kasse, theke }) => (
        <ThekeBereich key={kasse} kasse={kasse} theke={theke} />
      ))}
      {hasRole(roles, "verwalter") && <ThekeSetup />}
    </main>
  );
}

function ThekeBereich({
  kasse,
  theke,
}: {
  kasse: Kasse;
  theke: { id: string; token: string } | undefined;
}) {
  const ueberschriftId = `theke-${kasse}`;
  return (
    <section aria-labelledby={ueberschriftId} className="flex flex-col gap-3">
      <h2 id={ueberschriftId}>{KASSE_LABEL[kasse]}</h2>
      {theke ? (
        <Card>
          <ZugangTeilen id={theke.id} token={theke.token} />
        </Card>
      ) : (
        <p className="text-sm text-muted">Noch keine Theke angelegt.</p>
      )}
    </section>
  );
}
