import type { UserRole } from "@/db/schema";
import { THEKE_ANSICHT_ROLLEN, hasAnyRole } from "@/lib/authz";

// Ein navigierbarer Funktionsbereich der App. "Abmelden" ist bewusst KEIN NavItem
// (eine Aktion, keine Route) und wird separat über die signOutAction gerendert (ADR-031).
// `requiredRoles`: eine der Rollen genügt (ADR-067 D4).
export type NavItem = {
  label: string;
  href: string;
  requiredRoles: readonly UserRole[];
};

// Kanonische Menü-Definition (ADR-031): die einzige Quelle für die Kopfzeilen-Navigation
// UND den Dashboard-Hub. Sichtbarkeit ist Komfort; die eigentliche Durchsetzung bleibt
// in den Routen/Server Actions (requireRole/requireAnyRole, ADR-016).
export const navItems: readonly NavItem[] = [
  { label: "Veranstaltungen", href: "/veranstaltung", requiredRoles: ["veranstalter"] },
  { label: "Katalog", href: "/verwaltung/katalog", requiredRoles: ["verwalter"] },
  { label: "Teilnehmer", href: "/verwaltung/teilnehmer", requiredRoles: ["verwalter"] },
  // Zugangslink der stehenden Theke anzeigen und drucken (beide Rollen, spec-181); Einrichten
  // bleibt auf der Seite Verwaltern vorbehalten.
  { label: "Theke", href: "/verwaltung/theke", requiredRoles: THEKE_ANSICHT_ROLLEN },
];

// Reine Filterfunktion (mockfrei testbar): nur Einträge, für die die Session eine Rolle besitzt.
// Unbekannte, leere oder fehlende Rollen ergeben keine Einträge (fail-closed).
export function visibleNavItems(roles: readonly UserRole[] | undefined | null): NavItem[] {
  return navItems.filter((item) => hasAnyRole(roles, item.requiredRoles));
}
