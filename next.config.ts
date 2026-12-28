import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // pdfmake/pdfkit aus dem Server-Bundle externalisieren (#193). pdfkit lädt seine
  // Standard-Font-Metriken zur Laufzeit über `fs.readFileSync(__dirname + "/data/*.afm")`.
  // Bündelt Turbopack pdfkit in den Route-Chunk, ersetzt es `__dirname` durch den Build-
  // Sentinel `/ROOT/...` (existiert zur Laufzeit nicht) → ENOENT → HTTP 500 auf Vercel.
  // Extern gehalten bleibt pdfkit in node_modules mit korrektem `__dirname`; das File-Tracing
  // (@vercel/nft) zieht die `.afm`-Dateien an ihren echten Pfad. Einziger direkter
  // Konsument ist `lib/pdf.ts` (Abschlussbericht und Aushang, Node-Routen).
  //
  // exceljs (#468): unzipper >=0.12 lädt `@aws-sdk/client-s3` lazy per require() (S3-Quelle,
  // von uns nie genutzt). Turbopack löst jedes require() beim Bündeln auf und bricht den Build
  // ab (Module not found). Extern gehalten, lädt Node das Modul erst zur Laufzeit; das
  // File-Tracing nimmt exceljs samt unzipper/jszip/archiver mit (gemessen im .nft.json).
  serverExternalPackages: ["pdfmake", "exceljs"],
};

export default nextConfig;
