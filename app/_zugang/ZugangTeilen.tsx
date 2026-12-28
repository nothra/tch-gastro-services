import QRCode from "qrcode";
import { buttonClasses } from "@/app/components/ui/Button";
import { LinkKopieren } from "./LinkKopieren";
import { zugangsUrl } from "./zugangsUrl";

// Zugang zur Selbstbedienung (F7, #54, ADR-034 D5/D6): der login-freie Link zu `theke/[token]` als
// kopierbarer Text und als QR-Code, dazu der druckbare Aushang (spec-181, ADR-067). Genutzt im
// Dialog „Link & QR teilen" der Detailseite (ADR-053 D5, ADR-056 D3) und je Kasse auf
// `/verwaltung/theke`. Der QR wird server-seitig als SVG-String erzeugt (`qrcode`) und inline
// gerendert – null Client-Bundle; `qrcode` wird nie im Client importiert. Wird nur für offene
// Veranstaltungen eingebunden (Aufrufstelle).
export async function ZugangTeilen({ id, token }: { id: string; token: string }) {
  const url = await zugangsUrl(token);
  const qrSvg = await QRCode.toString(url, { type: "svg", margin: 1 });

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-muted">
        Teilnehmer öffnen diesen Link (oder scannen den QR-Code) und erfassen ihren Verzehr selbst –
        ohne Anmeldung.
      </p>

      <LinkKopieren url={url} />

      <div
        className="mx-auto h-48 w-48 [&>svg]:h-full [&>svg]:w-full"
        role="img"
        aria-label="QR-Code zum Selbstbedienungs-Link"
        dangerouslySetInnerHTML={{ __html: qrSvg }}
      />

      {/* Kein `next/link`: das Ziel ist ein PDF, keine Seite. Gedruckt wird aus dem PDF-Betrachter
          im neuen Tab (ADR-067 D1). */}
      <a
        href={`/api/veranstaltung/${id}/aushang`}
        target="_blank"
        rel="noopener"
        className={buttonClasses({ variant: "secondary", className: "self-center" })}
      >
        Drucken
      </a>
    </div>
  );
}
