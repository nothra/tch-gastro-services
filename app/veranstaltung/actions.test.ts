import { describe, it, expect, vi, beforeEach } from "vitest";
import type { Session } from "next-auth";
import type {
  Auslage,
  Catalog,
  CatalogItem,
  Teilnehmer,
  Veranstaltung,
  VeranstaltungZeile,
} from "@/db/schema";
import { ForbiddenError } from "@/lib/authz";
import { DB_FEHLER_FORMEN } from "@/lib/db-errors.fixtures";
import { TEILNEHMER_NAME_MAX } from "@/app/verwaltung/teilnehmer/schema";

// Gemockt wird die externe Grenze (auth()) sowie Data-Layer und Cache. Der Rollen-Guard
// (lib/authz) läuft echt – er gehört zur selben Server-Schicht (Testing-Standards).
vi.mock("@/auth", () => ({ auth: vi.fn() }));
vi.mock("@/db/veranstaltung", () => ({
  createVeranstaltung: vi.fn(),
  createTeilnehmerMitZeile: vi.fn(),
  addZeilen: vi.fn(),
  removeZeile: vi.fn(),
  setErhalten: vi.fn(),
  getVeranstaltung: vi.fn(),
  getVeranstaltungByToken: vi.fn(),
  getZeile: vi.fn(),
  getZeileByTeilnehmer: vi.fn(),
  listZeilen: vi.fn(),
  ensureThekeForKasse: vi.fn(),
  setVeranstaltungCatalog: vi.fn(),
  updateVeranstaltungMeta: vi.fn(),
  deleteVeranstaltung: vi.fn(),
}));
vi.mock("@/db/veranstaltung-status", () => ({
  abschliessenVeranstaltung: vi.fn(),
  wiedereroeffnenVeranstaltung: vi.fn(),
}));
vi.mock("@/db/teilnehmer", () => ({
  getTeilnehmer: vi.fn(),
  getTeilnehmerByIds: vi.fn(),
  findActiveByName: vi.fn(),
}));
// Der Mock ersetzt das ganze Modul – die Konstante muss mitgeliefert werden, sonst reichte die
// Action `undefined` als Katalogbezug durch und die Wiring-Assertion unten wäre wertlos.
vi.mock("@/db/catalog", () => ({
  getCatalogItem: vi.fn(),
  getCatalogById: vi.fn(),
  STANDARD_CATALOG_ID: "standard",
}));
vi.mock("@/db/verzehr", () => ({
  adjustMenge: vi.fn(),
  getPosition: vi.fn(),
  listPositionen: vi.fn(),
}));
vi.mock("@/db/auslage", () => ({
  createAuslage: vi.fn(),
  updateAuslage: vi.fn(),
  setAuslageStatus: vi.fn(),
  removeAuslage: vi.fn(),
  listAuslagen: vi.fn(),
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
// Der Limiter ist modul-lokaler Singleton-State (ADR-044 D1) – gemockt, damit jeder Test
// seinen Zustand selbst setzt und keine Testreihenfolge-Abhängigkeit entsteht. Die echte
// Fenster-Arithmetik inkl. der produktiven Parameter ist in `lib/rate-limit.test.ts` getestet.
vi.mock("@/lib/rate-limit", () => ({
  selfServiceVerzehrRateLimiter: { tryAcquire: vi.fn() },
}));

import { revalidatePath } from "next/cache";
import { selfServiceVerzehrRateLimiter } from "@/lib/rate-limit";
import { auth } from "@/auth";
import { findActiveByName, getTeilnehmer, getTeilnehmerByIds } from "@/db/teilnehmer";
import { getCatalogById, getCatalogItem } from "@/db/catalog";
import { adjustMenge, getPosition, listPositionen } from "@/db/verzehr";
import {
  addZeilen,
  createTeilnehmerMitZeile,
  createVeranstaltung,
  deleteVeranstaltung,
  ensureThekeForKasse,
  getVeranstaltung,
  getVeranstaltungByToken,
  getZeile,
  getZeileByTeilnehmer,
  listZeilen,
  removeZeile,
  setErhalten,
  setVeranstaltungCatalog,
  updateVeranstaltungMeta,
} from "@/db/veranstaltung";
import { abschliessenVeranstaltung, wiedereroeffnenVeranstaltung } from "@/db/veranstaltung-status";
import {
  createAuslage,
  listAuslagen,
  removeAuslage,
  setAuslageStatus,
  updateAuslage,
} from "@/db/auslage";
import {
  addZeilenAction,
  adjustVerzehrAction,
  adjustVerzehrByTokenAction,
  createAuslageAction,
  createVeranstaltungAction,
  createWalkInAction,
  deleteVeranstaltungAction,
  ensureThekeAction,
  kassiereZeileAction,
  removeAuslageAction,
  removeZeileAction,
  setAuslageStatusAction,
  setStatusAction,
  setVeranstaltungCatalogAction,
  updateAuslageAction,
  updateVeranstaltungMetaAction,
} from "./actions";

const authMock = vi.mocked(auth as unknown as () => Promise<Session | null>);
const createMock = vi.mocked(createVeranstaltung);
const addZeilenMock = vi.mocked(addZeilen);
const getTeilnehmerByIdsMock = vi.mocked(getTeilnehmerByIds);
const removeZeileMock = vi.mocked(removeZeile);
const setErhaltenMock = vi.mocked(setErhalten);
const revalidatePathMock = vi.mocked(revalidatePath);
const abschliessenMock = vi.mocked(abschliessenVeranstaltung);
const wiedereroeffnenMock = vi.mocked(wiedereroeffnenVeranstaltung);
const getVeranstaltungMock = vi.mocked(getVeranstaltung);
const getVeranstaltungByTokenMock = vi.mocked(getVeranstaltungByToken);
const getZeileMock = vi.mocked(getZeile);
const getZeileByTeilnehmerMock = vi.mocked(getZeileByTeilnehmer);
const listZeilenMock = vi.mocked(listZeilen);
const listPositionenMock = vi.mocked(listPositionen);
const ensureThekeMock = vi.mocked(ensureThekeForKasse);
const getTeilnehmerMock = vi.mocked(getTeilnehmer);
const createTeilnehmerMitZeileMock = vi.mocked(createTeilnehmerMitZeile);
const findActiveByNameMock = vi.mocked(findActiveByName);
const getCatalogItemMock = vi.mocked(getCatalogItem);
const getCatalogByIdMock = vi.mocked(getCatalogById);
const setVeranstaltungCatalogMock = vi.mocked(setVeranstaltungCatalog);
const updateVeranstaltungMetaMock = vi.mocked(updateVeranstaltungMeta);
const deleteVeranstaltungMock = vi.mocked(deleteVeranstaltung);
const listAuslagenMock = vi.mocked(listAuslagen);
const adjustMengeMock = vi.mocked(adjustMenge);
const tryAcquireMock = vi.mocked(selfServiceVerzehrRateLimiter.tryAcquire);
const getPositionMock = vi.mocked(getPosition);
const createAuslageMock = vi.mocked(createAuslage);
const updateAuslageMock = vi.mocked(updateAuslage);
const setAuslageStatusMock = vi.mocked(setAuslageStatus);
const removeAuslageMock = vi.mocked(removeAuslage);

function form(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.append(key, value);
  return data;
}

function sessionWithRoles(roles: string[]): Session {
  return {
    user: { id: "u1", name: "Vera Veranstalter", roles },
    expires: "2099-01-01T00:00:00.000Z",
  } as Session;
}

// Bewusst NICHT der Standard-Katalog (#346): nur so unterscheidet die Wiring-Assertion an der
// Verzehr-Grenze zwischen „löst über veranstaltung.catalogId auf" und „nimmt weiter die
// Konstante". Mit 'standard' als Fixture-Wert wäre sie in beiden Fällen grün.
const KATALOG_B_ID = "kat-b";

const offeneVeranstaltung: Veranstaltung = {
  id: "v1",
  typ: "veranstaltung",
  bezeichnung: "Montagsrunde",
  datum: new Date("2026-07-13"),
  kasse: "montagsrunde",
  catalogId: KATALOG_B_ID,
  status: "offen",
  token: "tok",
  createdAt: new Date(),
  updatedAt: new Date(),
};

const katalogB: Catalog = {
  id: KATALOG_B_ID,
  name: "Dorfmeisterschaften",
  active: true,
  sortOrder: 0,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const person: Teilnehmer = {
  id: "t1",
  name: "Anna Beispiel",
  typ: "person",
  mitglied: true,
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const validVeranstaltung = {
  bezeichnung: "Montagsrunde",
  datum: "2026-07-13",
  kasse: "montagsrunde",
  catalogId: KATALOG_B_ID,
};

const zeile: VeranstaltungZeile = {
  id: "z1",
  veranstaltungId: "v1",
  teilnehmerId: "t1",
  anzeigename: "Anna Beispiel",
  erhaltenCents: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

// Soll-Wert als Literal, nicht aus dem Mock gelesen (Testing-Standards). Der Drift-Guard in
// db/catalog.test.ts hält Produktions-Konstante und Migrations-Literal gegeneinander – er liest
// dieses Literal hier nicht mit; es ist unabhängig auf denselben Wert gesetzt.
const STANDARD_CATALOG_ID = "standard";

const cola: CatalogItem = {
  id: "c1",
  catalogId: KATALOG_B_ID,
  name: "Cola",
  size: "",
  priceCents: 250,
  category: "getraenk",
  sortOrder: 0,
  active: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const auslage: Auslage = {
  id: "a1",
  veranstaltungId: "v1",
  teilnehmerId: "t1",
  kategorie: "sonstiges",
  betragCents: 550,
  zweck: "Grillfleisch",
  status: "offen",
  createdAt: new Date(),
  updatedAt: new Date(),
};

const validAuslage = {
  teilnehmerId: "t1",
  kategorie: "sonstiges",
  betrag: "5,50",
  zweck: "Grillfleisch",
};

beforeEach(() => {
  vi.resetAllMocks();
  authMock.mockResolvedValue(sessionWithRoles(["veranstalter"]));
  getVeranstaltungMock.mockResolvedValue(offeneVeranstaltung);
  getVeranstaltungByTokenMock.mockResolvedValue(offeneVeranstaltung);
  getZeileMock.mockResolvedValue(zeile);
  getZeileByTeilnehmerMock.mockResolvedValue(zeile);
  listZeilenMock.mockResolvedValue([]);
  listPositionenMock.mockResolvedValue([]);
  setErhaltenMock.mockResolvedValue(zeile);
  abschliessenMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });
  wiedereroeffnenMock.mockResolvedValue(offeneVeranstaltung);
  getTeilnehmerMock.mockResolvedValue(person);
  getTeilnehmerByIdsMock.mockResolvedValue([person]);
  addZeilenMock.mockResolvedValue([zeile]);
  removeZeileMock.mockResolvedValue(zeile);
  createTeilnehmerMitZeileMock.mockResolvedValue(zeile);
  getCatalogItemMock.mockResolvedValue(cola);
  getCatalogByIdMock.mockResolvedValue(katalogB);
  setVeranstaltungCatalogMock.mockResolvedValue({ ...offeneVeranstaltung, catalogId: "kat-c" });
  listAuslagenMock.mockResolvedValue([]);
  updateVeranstaltungMetaMock.mockResolvedValue(offeneVeranstaltung);
  deleteVeranstaltungMock.mockResolvedValue(offeneVeranstaltung);
  createAuslageMock.mockResolvedValue(auslage);
  updateAuslageMock.mockResolvedValue(auslage);
  setAuslageStatusMock.mockResolvedValue(auslage);
  removeAuslageMock.mockResolvedValue(auslage);
  adjustMengeMock.mockResolvedValue({
    id: "p1",
    zeileId: "z1",
    catalogItemId: "c1",
    einzelpreisCents: null,
    menge: 1,
    createdAt: new Date(),
    updatedAt: new Date(),
  });
  tryAcquireMock.mockReturnValue(true);
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

describe("createVeranstaltungAction", () => {
  it("should_createDatierteVeranstaltung_when_inputValid", async () => {
    const result = await createVeranstaltungAction(undefined, form(validVeranstaltung));

    expect(result).toEqual({ ok: true });
    expect(createMock).toHaveBeenCalledWith(
      expect.objectContaining({ bezeichnung: "Montagsrunde", kasse: "montagsrunde" }),
    );
    expect(createMock.mock.calls[0][0].datum).toBeInstanceOf(Date);
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));

    await expect(createVeranstaltungAction(undefined, form(validVeranstaltung))).rejects.toThrow(
      ForbiddenError,
    );
    expect(createMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_kasseMissing", async () => {
    const { kasse, ...withoutKasse } = validVeranstaltung;
    void kasse;
    const result = await createVeranstaltungAction(undefined, form(withoutKasse));

    expect(result.error).toBeDefined();
    expect(createMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_datumMissing", async () => {
    const { datum, ...withoutDatum } = validVeranstaltung;
    void datum;
    const result = await createVeranstaltungAction(undefined, form(withoutDatum));

    expect(result.error).toBeDefined();
    expect(createMock).not.toHaveBeenCalled();
  });

  it("should_persistChosenCatalog_when_catalogActive", async () => {
    // #346 AK1: der gewählte Katalog landet an der Veranstaltung – nicht der Spalten-Default.
    await createVeranstaltungAction(undefined, form(validVeranstaltung));

    expect(createMock).toHaveBeenCalledWith(expect.objectContaining({ catalogId: KATALOG_B_ID }));
  });

  it("should_returnErrorAndNotPersist_when_catalogUnknown", async () => {
    // #346 FS1: Server-Grenze, nicht nur die Optionsliste des Formulars.
    getCatalogByIdMock.mockResolvedValue(undefined);

    const result = await createVeranstaltungAction(undefined, form(validVeranstaltung));

    expect(result.error).toBe("Katalog nicht gefunden.");
    expect(createMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_catalogInactive", async () => {
    // #346 AK6: ein deaktivierter Katalog ist nicht neu wählbar – auch nicht per direktem Request.
    getCatalogByIdMock.mockResolvedValue({ ...katalogB, active: false });

    const result = await createVeranstaltungAction(undefined, form(validVeranstaltung));

    expect(result.error).toBe("Der Katalog ist nicht aktiv.");
    expect(createMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_catalogIdMissing", async () => {
    const { catalogId, ...withoutCatalog } = validVeranstaltung;
    void catalogId;

    const result = await createVeranstaltungAction(undefined, form(withoutCatalog));

    expect(result.error).toBe("Bitte einen Katalog wählen.");
    expect(createMock).not.toHaveBeenCalled();
  });
});

describe("setVeranstaltungCatalogAction", () => {
  const wechsel = { id: "v1", catalogId: "kat-c" };

  it("should_switchCatalog_when_noVerzehrErfasst", async () => {
    // #346 AK3: ohne erfassten Verzehr ist der Wechsel erlaubt.
    const result = await setVeranstaltungCatalogAction(undefined, form(wechsel));

    expect(result).toEqual({ ok: true });
    expect(setVeranstaltungCatalogMock).toHaveBeenCalledWith("v1", "kat-c");
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1/verzehr");
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    // #346 AK8: das Rollen-Gate greift serverseitig, unabhängig von der UI.
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));

    await expect(setVeranstaltungCatalogAction(undefined, form(wechsel))).rejects.toThrow(
      ForbiddenError,
    );
    expect(setVeranstaltungCatalogMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_verzehrBereitsErfasst", async () => {
    // #346 AK4/FS2: die Sperre wird zum Zeitpunkt der Action geprüft, nicht beim Rendern.
    listPositionenMock.mockResolvedValue([
      {
        zeileId: "z1",
        catalogItemId: "c1",
        menge: 1,
        name: "Cola",
        size: "",
        priceCents: 250,
        category: "getraenk",
        active: true,
      },
    ]);

    const result = await setVeranstaltungCatalogAction(undefined, form(wechsel));

    expect(result.error).toBe(
      "Katalogwechsel nicht möglich: für diese Veranstaltung ist bereits Verzehr erfasst.",
    );
    expect(setVeranstaltungCatalogMock).not.toHaveBeenCalled();
  });

  it("should_switchCatalog_when_positionExistsButMengeZero", async () => {
    // #346 AK4, zweite Hälfte: eine auf 0 zurückgesetzte Position ist KEIN erfasster Verzehr –
    // eine reine Zeilen-Existenz-Prüfung auf verzehr_position würde hier falsch sperren.
    listPositionenMock.mockResolvedValue([
      {
        zeileId: "z1",
        catalogItemId: "c1",
        menge: 0,
        name: "Cola",
        size: "",
        priceCents: 250,
        category: "getraenk",
        active: true,
      },
    ]);

    const result = await setVeranstaltungCatalogAction(undefined, form(wechsel));

    expect(result).toEqual({ ok: true });
    expect(setVeranstaltungCatalogMock).toHaveBeenCalledWith("v1", "kat-c");
  });

  it("should_returnErrorAndNotPersist_when_veranstaltungNotFound", async () => {
    getVeranstaltungMock.mockResolvedValue(undefined);

    const result = await setVeranstaltungCatalogAction(undefined, form(wechsel));

    expect(result.error).toBe("Veranstaltung nicht gefunden.");
    expect(setVeranstaltungCatalogMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_veranstaltungAbgeschlossen", async () => {
    // #346 AK5: abgeschlossene Veranstaltungen bleiben unveränderlich.
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });

    const result = await setVeranstaltungCatalogAction(undefined, form(wechsel));

    expect(result.error).toBe("Die Veranstaltung ist abgeschlossen und schreibgeschützt.");
    expect(setVeranstaltungCatalogMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_zielKatalogUnknown", async () => {
    getCatalogByIdMock.mockResolvedValue(undefined);

    const result = await setVeranstaltungCatalogAction(undefined, form(wechsel));

    expect(result.error).toBe("Katalog nicht gefunden.");
    expect(setVeranstaltungCatalogMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_zielKatalogInactive", async () => {
    // #346 AK6/FS1: deaktivierter Zielkatalog wird serverseitig abgelehnt.
    getCatalogByIdMock.mockResolvedValue({ ...katalogB, active: false });

    const result = await setVeranstaltungCatalogAction(undefined, form(wechsel));

    expect(result.error).toBe("Der Katalog ist nicht aktiv.");
    expect(setVeranstaltungCatalogMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_idMissing", async () => {
    const result = await setVeranstaltungCatalogAction(undefined, form({ catalogId: "kat-c" }));

    expect(result.error).toBe("Keine Veranstaltung angegeben.");
    expect(setVeranstaltungCatalogMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_catalogIdMissing", async () => {
    const result = await setVeranstaltungCatalogAction(undefined, form({ id: "v1" }));

    expect(result.error).toBe("Bitte einen Katalog wählen.");
    expect(setVeranstaltungCatalogMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_guardedUpdateMatchedNoRow", async () => {
    // #346 FS2/FS4: der guarded UPDATE meldet den nebenläufigen Abschluss über `undefined` –
    // ohne Auswertung meldete die Action Erfolg für einen Schreibvorgang, der nie stattfand.
    setVeranstaltungCatalogMock.mockResolvedValue(undefined);

    const result = await setVeranstaltungCatalogAction(undefined, form(wechsel));

    expect(result.error).toBe("Die Veranstaltung ist abgeschlossen und schreibgeschützt.");
  });
});

describe("updateVeranstaltungMetaAction", () => {
  const meta = {
    id: "v1",
    bezeichnung: "Sommerfest",
    datum: "2026-08-01",
    kasse: "vereinskasse",
  };

  it("should_persistAllThreeFields_when_inputValid", async () => {
    // #352 AK1: Bezeichnung, Kasse und Datum werden übernommen; das Datum passiert die
    // Zod-Grenze als Date, nicht als String.
    const result = await updateVeranstaltungMetaAction(undefined, form(meta));

    expect(result).toEqual({ ok: true });
    expect(updateVeranstaltungMetaMock).toHaveBeenCalledWith("v1", {
      bezeichnung: "Sommerfest",
      datum: new Date("2026-08-01"),
      kasse: "vereinskasse",
    });
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung");
  });

  it("should_revalidateEveryRouteShowingTheBezeichnung_when_metaChanged", async () => {
    // Die drei Unterseiten rendern `veranstaltung.bezeichnung` in ihrer Überschrift – ohne
    // Revalidierung zeigten sie nach dem Umbenennen weiter den alten Namen. Dieselbe Regel,
    // nach der der Katalogwechsel `verzehr` und der Statuswechsel `kassieren` mitnimmt.
    await updateVeranstaltungMetaAction(undefined, form(meta));

    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1/verzehr");
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1/auslagen");
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1/kassieren");
    // Die öffentliche Teilnehmer-Route rendert alle drei geänderten Felder (`/theke/[token]`:
    // Bezeichnung als h1, Datum und Kasse in der Unterzeile) und ist als einzige der betroffenen
    // Routen ohne Auth-Gate full-route-cache-fähig – ohne diese Zeile zeigt der bereits geteilte
    // QR-Link dauerhaft den alten Stand. Präzedenzfall: `adjustVerzehrByTokenAction`.
    expect(revalidatePathMock).toHaveBeenCalledWith("/theke/tok");
  });

  it("should_notForwardCatalogId_when_itIsSubmittedAnyway", async () => {
    // #352: das Bearbeiten-Formular darf den Katalog nicht mitändern – sonst umginge es die
    // Verzehr-Sperre des eigenen Katalogwechsel-Wegs (#346 AK4).
    await updateVeranstaltungMetaAction(undefined, form({ ...meta, catalogId: "kat-fremd" }));

    expect(updateVeranstaltungMetaMock).toHaveBeenCalledWith(
      "v1",
      expect.not.objectContaining({ catalogId: expect.anything() }),
    );
    expect(setVeranstaltungCatalogMock).not.toHaveBeenCalled();
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    // #352 AK11: das Rollen-Gate greift serverseitig, unabhängig von der UI.
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));

    await expect(updateVeranstaltungMetaAction(undefined, form(meta))).rejects.toThrow(
      ForbiddenError,
    );
    expect(updateVeranstaltungMetaMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_bezeichnungEmpty", async () => {
    // #352 AK2, erste Hälfte – serverseitig, nicht nur per `required` im Formular.
    const result = await updateVeranstaltungMetaAction(
      undefined,
      form({ ...meta, bezeichnung: "   " }),
    );

    expect(result.error).toBe("Bezeichnung ist erforderlich.");
    expect(updateVeranstaltungMetaMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_datumEmpty", async () => {
    // #352 AK2, zweite Hälfte: leeres Datum.
    const result = await updateVeranstaltungMetaAction(undefined, form({ ...meta, datum: "" }));

    expect(result.error).toBe("Datum ist erforderlich.");
    expect(updateVeranstaltungMetaMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_datumInvalid", async () => {
    // #352 AK2, zweite Hälfte: ungültiges Datum – eigene Meldung, eigener Zweig.
    const result = await updateVeranstaltungMetaAction(
      undefined,
      form({ ...meta, datum: "kein-datum" }),
    );

    expect(result.error).toBe("Datum ist ungültig.");
    expect(updateVeranstaltungMetaMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_veranstaltungNotFound", async () => {
    // #352 FS4: fremde/unbekannte Id läuft in einen neutralen Fehler, kein IDOR.
    getVeranstaltungMock.mockResolvedValue(undefined);

    const result = await updateVeranstaltungMetaAction(undefined, form(meta));

    expect(result.error).toBe("Veranstaltung nicht gefunden.");
    expect(updateVeranstaltungMetaMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_veranstaltungAbgeschlossen", async () => {
    // #352 AK3/FS5: abgeschlossene Veranstaltungen bleiben schreibgeschützt.
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });

    const result = await updateVeranstaltungMetaAction(undefined, form(meta));

    expect(result.error).toBe("Die Veranstaltung ist abgeschlossen und schreibgeschützt.");
    expect(updateVeranstaltungMetaMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_typTheke", async () => {
    // #352 AK10: die stehende Theke ist nicht Teil dieses Features – serverseitig abgelehnt,
    // auch wenn die UI die Aktion ohnehin nicht anbietet.
    getVeranstaltungMock.mockResolvedValue({
      ...offeneVeranstaltung,
      typ: "theke",
      datum: null,
      bezeichnung: "Stehende Theke",
    });

    const result = await updateVeranstaltungMetaAction(undefined, form(meta));

    expect(result.error).toBe("Die stehende Theke kann nicht bearbeitet oder gelöscht werden.");
    expect(updateVeranstaltungMetaMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_idMissing", async () => {
    const { id, ...withoutId } = meta;
    void id;

    const result = await updateVeranstaltungMetaAction(undefined, form(withoutId));

    expect(result.error).toBe("Keine Veranstaltung angegeben.");
    expect(updateVeranstaltungMetaMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_guardedUpdateMatchedNoRow", async () => {
    // #352 FS3/FS5: der guarded UPDATE meldet den nebenläufigen Abschluss über `undefined` –
    // ohne Auswertung meldete die Action Erfolg für einen Schreibvorgang, der nie stattfand.
    updateVeranstaltungMetaMock.mockResolvedValue(undefined);

    const result = await updateVeranstaltungMetaAction(undefined, form(meta));

    expect(result.error).toBe("Die Veranstaltung ist abgeschlossen und schreibgeschützt.");
  });
});

describe("deleteVeranstaltungAction", () => {
  const loeschen = { id: "v1" };

  // Eine erfasste Verzehr-Position dieser Veranstaltung; `menge` variiert je Testfall.
  function position(menge: number) {
    return {
      zeileId: "z1",
      catalogItemId: "c1",
      menge,
      name: "Cola",
      size: "",
      priceCents: 250,
      category: "getraenk" as const,
      active: true,
    };
  }

  it("should_deleteAndReturnOk_when_noVerzehrAndNoAuslage", async () => {
    // #352 AK4 + spec-372 Q7: Hard-Delete, danach meldet die Action Erfolg; zur Übersicht
    // navigiert der Client, damit der Toast den Seitenwechsel überlebt (ADR-058 D2). Die
    // Detailseite existiert nicht mehr – deshalb keine Revalidierung ihres Pfads.
    const result = await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(result).toEqual({ ok: true });
    expect(deleteVeranstaltungMock).toHaveBeenCalledWith("v1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung");
    expect(revalidatePathMock).not.toHaveBeenCalledWith("/veranstaltung/v1");
  });

  it("should_revalidateThekeRoute_when_deleted", async () => {
    // Der geteilte QR-Link (`/theke/<token>`) überlebt den Hard-Delete: ohne Revalidierung
    // liefert die einzige auth-freie – und damit full-route-cache-fähige – Route der
    // Veranstaltung sie weiter aus, und ein Strich darauf läuft in „Veranstaltung nicht
    // gefunden." statt in die 404-Seite. Der Token stammt aus der `.returning()`-Zeile des
    // guarded DELETE, also aus dem tatsächlich entfernten Datensatz.
    await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(revalidatePathMock).toHaveBeenCalledWith("/theke/tok");
  });

  it("should_delete_when_zeilenExistButNothingKassiert", async () => {
    // #352 AK7 + FS6: Teilnehmer-Zeilen ohne Fachdaten sperren das Löschen NICHT. `erhaltenCents
    // = null` ist zugleich der Zustand nach einem zurückgenommenen Kassiervorgang
    // (`setErhalten(null)`) – auch der gibt das Löschen wieder frei.
    listZeilenMock.mockResolvedValue([zeile, { ...zeile, id: "z2", erhaltenCents: null }]);

    const result = await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(deleteVeranstaltungMock).toHaveBeenCalledWith("v1");
    expect(result).toEqual({ ok: true });
  });

  it("should_rejectWithFirstReasonInOrder_when_allSperrenApply", async () => {
    // spec-372 AK11: die Action nutzt dieselbe Sperren-Liste wie der Dialog und lehnt mit dem
    // ersten Grund ab (Verzehr → Kassiert → Auslage).
    listPositionenMock.mockResolvedValue([position(1)]);
    listZeilenMock.mockResolvedValue([{ ...zeile, erhaltenCents: 500 }]);
    listAuslagenMock.mockResolvedValue([
      {
        id: "a1",
        teilnehmerId: "t1",
        anzeigename: "Anna Beispiel",
        kategorie: "sonstiges",
        betragCents: 550,
        zweck: null,
        status: "offen",
      },
    ]);

    const result = await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(result.error).toBe(
      "Löschen nicht möglich: für diese Veranstaltung ist bereits Verzehr erfasst.",
    );
    expect(deleteVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotDelete_when_geldKassiertOhneVerzehr", async () => {
    // #352 AK12: `kassiereZeile` verlangt keinen Verzehr – eine reine Spende hinterlässt eine
    // Zeile mit `erhaltenCents`, aber keine Position mit `menge > 0` und keine Auslage. Ohne
    // eigene Sperre fiele dieses Bargeld beim Hard-Delete lautlos aus der Kasse.
    listPositionenMock.mockResolvedValue([]);
    listAuslagenMock.mockResolvedValue([]);
    listZeilenMock.mockResolvedValue([{ ...zeile, erhaltenCents: 1000 }]);

    const result = await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(result.error).toBe(
      "Löschen nicht möglich: für diese Veranstaltung ist bereits Geld kassiert.",
    );
    expect(deleteVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotDelete_when_kassiertBetragIsZero", async () => {
    // #352 AK12, Grenzfall: `0` heißt „kassiert, und zwar nichts" – nur `null` heißt „noch nicht
    // kassiert". Eine Truthiness-Prüfung statt `!== null` ließe genau diese Zeile durch.
    listZeilenMock.mockResolvedValue([{ ...zeile, erhaltenCents: 0 }]);

    const result = await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(result.error).toBe(
      "Löschen nicht möglich: für diese Veranstaltung ist bereits Geld kassiert.",
    );
    expect(deleteVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_rejectAndNotDelete_when_userLacksVeranstalterRole", async () => {
    // #352 AK11.
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));

    await expect(deleteVeranstaltungAction(undefined, form(loeschen))).rejects.toThrow(
      ForbiddenError,
    );
    expect(deleteVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotDelete_when_verzehrErfasst", async () => {
    // #352 AK5/FS3: die Sperre wird zum Zeitpunkt der Action geprüft, nicht beim Rendern des
    // Bestätigungsdialogs. Eigene Meldung – die des Katalogwechsels spräche hier vom Wechsel.
    listPositionenMock.mockResolvedValue([position(1)]);

    const result = await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(result.error).toBe(
      "Löschen nicht möglich: für diese Veranstaltung ist bereits Verzehr erfasst.",
    );
    expect(deleteVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_delete_when_positionExistsButMengeZero", async () => {
    // #352 FS1: `verzehr_position` löscht seine Zeile bei menge = 0 nicht. Eine reine
    // Zeilen-Existenz-Prüfung würde hier falsch sperren – gefiltert wird auf `menge > 0`.
    listPositionenMock.mockResolvedValue([position(0)]);

    const result = await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(deleteVeranstaltungMock).toHaveBeenCalledWith("v1");
    expect(result).toEqual({ ok: true });
  });

  it("should_returnErrorAndNotDelete_when_auslageErfasst", async () => {
    // #352 AK6: eine Auslage sperrt unabhängig von ihrem Status (offen/erstattet).
    listAuslagenMock.mockResolvedValue([
      {
        id: "a1",
        teilnehmerId: "t1",
        anzeigename: "Anna Beispiel",
        kategorie: "sonstiges",
        betragCents: 550,
        zweck: "Grillfleisch",
        status: "erstattet",
      },
    ]);

    const result = await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(result.error).toBe(
      "Löschen nicht möglich: für diese Veranstaltung ist bereits eine Auslage erstattet oder erfasst.",
    );
    expect(deleteVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotDelete_when_veranstaltungNotFound", async () => {
    // #352 FS4: kein IDOR über eine fremde Veranstaltung.
    getVeranstaltungMock.mockResolvedValue(undefined);

    const result = await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(result.error).toBe("Veranstaltung nicht gefunden.");
    expect(deleteVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotDelete_when_veranstaltungAbgeschlossen", async () => {
    // #352: abgeschlossene Veranstaltungen sind auch gegen Löschen geschützt.
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });

    const result = await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(result.error).toBe("Die Veranstaltung ist abgeschlossen und schreibgeschützt.");
    expect(deleteVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotDelete_when_typTheke", async () => {
    // #352 AK10: die stehende Theke lässt sich über diesen Weg nicht entfernen.
    getVeranstaltungMock.mockResolvedValue({
      ...offeneVeranstaltung,
      typ: "theke",
      datum: null,
      bezeichnung: "Stehende Theke",
    });

    const result = await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(result.error).toBe("Die stehende Theke kann nicht bearbeitet oder gelöscht werden.");
    expect(deleteVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_idMissing", async () => {
    const result = await deleteVeranstaltungAction(undefined, form({}));

    expect(result.error).toBe("Keine Veranstaltung angegeben.");
    expect(deleteVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_guardedDeleteMatchedNoRow", async () => {
    // #352 FS3/FS4: der guarded DELETE meldet über `undefined`, dass er keine Zeile traf
    // (nebenläufiger Abschluss oder Zweit-Löschung). Ohne Auswertung meldete die Action Erfolg
    // für einen Löschvorgang, der nie stattfand.
    deleteVeranstaltungMock.mockResolvedValue(undefined);

    const result = await deleteVeranstaltungAction(undefined, form(loeschen));

    expect(result.error).toBe("Die Veranstaltung ist abgeschlossen und schreibgeschützt.");
    expect(result.ok).toBeUndefined();
  });
});

describe("addZeilenAction (#369 AK12/AK14/FS1/FS2/FS4, ADR-053 D3)", () => {
  const berta: Teilnehmer = { ...person, id: "t2", name: "Berta Beispiel" };

  // Mehrfachauswahl: jede angehakte Checkbox sendet ein eigenes `teilnehmerId`-Feld.
  function auswahl(veranstaltungId: string | null, teilnehmerIds: string[]): FormData {
    const data = new FormData();
    if (veranstaltungId !== null) data.append("veranstaltungId", veranstaltungId);
    for (const id of teilnehmerIds) data.append("teilnehmerId", id);
    return data;
  }

  it("should_addAllSelectedWithServerSideSnapshotNames_when_inputValid", async () => {
    getTeilnehmerByIdsMock.mockResolvedValue([person, berta]);

    const result = await addZeilenAction(undefined, auswahl("v1", ["t1", "t2"]));

    expect(result).toEqual({ ok: true });
    expect(getTeilnehmerByIdsMock).toHaveBeenCalledWith(["t1", "t2"]);
    expect(addZeilenMock).toHaveBeenCalledWith("v1", [person, berta]);
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1");
  });

  it("should_addOnce_when_sameTeilnehmerSubmittedTwice", async () => {
    await addZeilenAction(undefined, auswahl("v1", ["t1", "t1"]));

    expect(getTeilnehmerByIdsMock).toHaveBeenCalledWith(["t1"]);
  });

  it("should_rejectWithHintAndNotPersist_when_nothingSelected", async () => {
    // AK14: Hinzufügen ohne Auswahl nennt den Grund und legt nichts an.
    const result = await addZeilenAction(undefined, auswahl("v1", []));

    expect(result.error).toBe("Bitte mindestens einen Teilnehmer wählen.");
    expect(addZeilenMock).not.toHaveBeenCalled();
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    // FS4: die Action prüft die Rolle serverseitig, unabhängig von der Oberfläche.
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));

    await expect(addZeilenAction(undefined, auswahl("v1", ["t1"]))).rejects.toThrow(ForbiddenError);
    expect(addZeilenMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_veranstaltungIdMissing", async () => {
    const result = await addZeilenAction(undefined, auswahl(null, ["t1"]));

    expect(result.error).toBe("Keine Veranstaltung angegeben.");
    expect(getVeranstaltungMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_veranstaltungNotFound", async () => {
    getVeranstaltungMock.mockResolvedValue(undefined);

    const result = await addZeilenAction(undefined, auswahl("x", ["t1"]));

    expect(result.error).toBe("Veranstaltung nicht gefunden.");
    expect(addZeilenMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_veranstaltungClosedMeanwhile", async () => {
    // FS1: auf dem zweiten Gerät abgeschlossen, während der Dialog offen war.
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });

    const result = await addZeilenAction(undefined, auswahl("v1", ["t1"]));

    expect(result.error).toBe("Die Veranstaltung ist abgeschlossen und schreibgeschützt.");
    expect(addZeilenMock).not.toHaveBeenCalled();
  });

  it("should_nameInactiveTeilnehmerAndPersistNothing_when_oneDeactivatedMeanwhile", async () => {
    // FS2: Soft-Delete-Prüfung nach dem Laden (ADR-022) – kein Teilerfolg für die gültige Auswahl.
    getTeilnehmerByIdsMock.mockResolvedValue([person, { ...berta, active: false }]);

    const result = await addZeilenAction(undefined, auswahl("v1", ["t1", "t2"]));

    expect(result.error).toBe("Nicht mehr wählbar: Berta Beispiel. Es wurde niemand hinzugefügt.");
    expect(addZeilenMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1");
  });

  it("should_rejectAndPersistNothing_when_teilnehmerIdUnknown", async () => {
    // Eine unbekannte Id (manipulierter Request) hat keinen Namen, den die Meldung nennen könnte.
    getTeilnehmerByIdsMock.mockResolvedValue([person]);

    const result = await addZeilenAction(undefined, auswahl("v1", ["t1", "gibt-es-nicht"]));

    expect(result.error).toBe("Teilnehmer nicht gefunden. Es wurde niemand hinzugefügt.");
    expect(addZeilenMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1");
  });

  it("should_nameAlreadyErfasstTeilnehmerAndPersistNothing_when_oneAddedMeanwhile", async () => {
    // FS2: auf einem anderen Gerät inzwischen erfasst – Meldung nennt den Namen, keine Dublette.
    getTeilnehmerByIdsMock.mockResolvedValue([person, berta]);
    listZeilenMock.mockResolvedValue([{ ...zeile, teilnehmerId: "t2", anzeigename: "Berta B." }]);

    const result = await addZeilenAction(undefined, auswahl("v1", ["t1", "t2"]));

    expect(result.error).toBe("Bereits erfasst: Berta Beispiel. Es wurde niemand hinzugefügt.");
    expect(addZeilenMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1");
  });

  // Im Rennen kennt die Action die Betroffenen nicht mehr; sie sagt aber wie die Vor-Checks, dass
  // niemand angelegt wurde (FS2).
  const RENNEN_MELDUNG =
    "Bereits erfasst: jemand aus der Auswahl wurde gerade auf einem anderen Gerät erfasst. Es wurde niemand hinzugefügt.";

  describe.each(DB_FEHLER_FORMEN)("DB-Fehler $form", ({ dbFehler }) => {
    it("should_returnDuplicateMessage_when_insertHitsUniqueViolationInRace", async () => {
      // Das Rennen NACH dem Vor-Check: der Unique-Index ist die verbindliche Grenze.
      addZeilenMock.mockRejectedValue(dbFehler("23505"));

      const result = await addZeilenAction(undefined, auswahl("v1", ["t1"]));

      expect(result.error).toBe(RENNEN_MELDUNG);
      expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1");
    });

    it("should_rethrow_when_insertFailsWithOtherDbError", async () => {
      const error = dbFehler("23503");
      addZeilenMock.mockRejectedValue(error);

      await expect(addZeilenAction(undefined, auswahl("v1", ["t1"]))).rejects.toBe(error);
    });
  });
});

describe("createWalkInAction", () => {
  const walkIn = { veranstaltungId: "v1", name: "Gustav Neu", typ: "person", mitglied: "on" };

  it("should_createTeilnehmerAndAddZeile_when_inputValid", async () => {
    const result = await createWalkInAction(undefined, form(walkIn));

    expect(result).toEqual({ ok: true });
    expect(createTeilnehmerMitZeileMock).toHaveBeenCalledWith(
      "v1",
      expect.objectContaining({ name: "Gustav Neu", typ: "person", mitglied: true }),
    );
  });

  it("should_returnError_when_nameEmpty", async () => {
    const result = await createWalkInAction(undefined, form({ ...walkIn, name: "   " }));

    expect(result.error).toBe("Anzeigename ist erforderlich.");
    expect(createTeilnehmerMitZeileMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_nameTooLong", async () => {
    const result = await createWalkInAction(undefined, form({ ...walkIn, name: "x".repeat(201) }));

    expect(result.error).toBe("Anzeigename ist zu lang.");
    expect(createTeilnehmerMitZeileMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_veranstaltungClosed", async () => {
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });

    const result = await createWalkInAction(undefined, form(walkIn));

    expect(result.error).toBeDefined();
    expect(createTeilnehmerMitZeileMock).not.toHaveBeenCalled();
  });

  it("should_returnNotFound_when_veranstaltungUnknown", async () => {
    // Guard-Branch (Codify #51): ohne diesen Test bliebe das Anlegen für eine gelöschte
    // Veranstaltung ungeprüft – der Teilnehmer dürfte dann nicht entstehen.
    getVeranstaltungMock.mockResolvedValue(undefined);

    const result = await createWalkInAction(undefined, form(walkIn));

    expect(result.error).toBe("Veranstaltung nicht gefunden.");
    expect(createTeilnehmerMitZeileMock).not.toHaveBeenCalled();
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));

    await expect(createWalkInAction(undefined, form(walkIn))).rejects.toThrow(ForbiddenError);
    expect(createTeilnehmerMitZeileMock).not.toHaveBeenCalled();
  });

  it("should_warnWithoutPersisting_when_activeTeilnehmerWithSameNameExists", async () => {
    // spec-404 AK4.3: dieselbe überstimmbare Duplikat-Warnung wie in der Verwaltung (ADR-022).
    findActiveByNameMock.mockResolvedValue(person);

    const result = await createWalkInAction(undefined, form(walkIn));

    expect(result).toEqual({ duplikatName: "Gustav Neu" });
    expect(findActiveByNameMock).toHaveBeenCalledWith("Gustav Neu");
    expect(createTeilnehmerMitZeileMock).not.toHaveBeenCalled();
  });

  // Die Bestätigung gilt nur für den gewarnten Namen (spec-416, ADR-022 Nachtrag #416).
  it.each([
    ["gleicher Name", "Gustav Neu"],
    ["Leerzeichen am Rand des Namens (AK2)", "  Gustav Neu "],
  ])("should_createAndAddDespiteDuplicate_when_warnedNameConfirmed: %s", async (_fall, name) => {
    // spec-404 AK4.3: erst der bestätigte Zweitversuch legt an und fügt hinzu.
    findActiveByNameMock.mockResolvedValue(person);

    const result = await createWalkInAction(
      undefined,
      form({ ...walkIn, name, confirmDuplicate: "Gustav Neu" }),
    );

    expect(result).toEqual({ ok: true });
    expect(createTeilnehmerMitZeileMock).toHaveBeenCalledWith(
      "v1",
      expect.objectContaining({ name: "Gustav Neu" }),
    );
  });

  it.each([
    ["Name nach der Warnung geändert (AK1)", "Anna Beispiel"],
    ["pauschales true (FS1)", "true"],
    ["andere Schreibweise (FS1)", "gustav neu"],
    ["leer (FS1)", ""],
  ])("should_warnWithoutPersisting_when_confirmationIsForeign: %s", async (_fall, bestaetigung) => {
    findActiveByNameMock.mockResolvedValue(person);

    const result = await createWalkInAction(
      undefined,
      form({ ...walkIn, confirmDuplicate: bestaetigung }),
    );

    expect(result).toEqual({ duplikatName: "Gustav Neu" });
    expect(createTeilnehmerMitZeileMock).not.toHaveBeenCalled();
  });

  it("should_createWithoutWarning_when_nameChangedToUnusedAfterWarning", async () => {
    // spec-416 AK3
    findActiveByNameMock.mockResolvedValue(undefined);

    const result = await createWalkInAction(
      undefined,
      form({ ...walkIn, confirmDuplicate: "Anna Beispiel" }),
    );

    expect(result).toEqual({ ok: true });
    expect(findActiveByNameMock).toHaveBeenCalledWith("Gustav Neu");
    expect(createTeilnehmerMitZeileMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    ["leer", "  ", "Anzeigename ist erforderlich."],
    ["zu lang", "x".repeat(TEILNEHMER_NAME_MAX + 1), "Anzeigename ist zu lang."],
  ])(
    "should_returnValidationError_when_nameInvalidAfterWarning: %s",
    async (_fall, name, meldung) => {
      // spec-416 FS2
      const result = await createWalkInAction(
        undefined,
        form({ ...walkIn, name, confirmDuplicate: "Gustav Neu" }),
      );

      expect(result).toEqual({ error: meldung });
      expect(createTeilnehmerMitZeileMock).not.toHaveBeenCalled();
    },
  );

  it("should_notWarn_when_veranstaltungClosedAndNameDuplicate", async () => {
    // spec-404 AK4.4: eine nicht offene Veranstaltung lehnt ab, bevor die Warnung greift – sonst
    // führte „Trotzdem anlegen" nur in die nächste Ablehnung.
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });
    findActiveByNameMock.mockResolvedValue(person);

    const result = await createWalkInAction(undefined, form(walkIn));

    expect(result).toEqual({ error: "Die Veranstaltung ist abgeschlossen und schreibgeschützt." });
    expect(createTeilnehmerMitZeileMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_veranstaltungIdMissing", async () => {
    const { veranstaltungId, ...withoutId } = walkIn;
    void veranstaltungId;
    const result = await createWalkInAction(undefined, form(withoutId));

    expect(result.error).toBeDefined();
    expect(createTeilnehmerMitZeileMock).not.toHaveBeenCalled();
  });
});

// Seit #369 mit Rückgabe-State: die Bestätigung zeigt eine Ablehnung im Dialog an (AK20).
describe("removeZeileAction", () => {
  const entfernen = form({ veranstaltungId: "v1", zeileId: "z1" });

  it("should_removeZeileBoundToVeranstaltung_when_veranstaltungOpen", async () => {
    const result = await removeZeileAction(undefined, entfernen);

    expect(result).toEqual({ ok: true });
    expect(removeZeileMock).toHaveBeenCalledWith("z1", "v1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1");
  });

  it("should_returnErrorAndNotRemove_when_veranstaltungClosed", async () => {
    // AK20: z. B. auf einem anderen Gerät abgeschlossen – die Meldung erreicht den Dialog.
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });

    const result = await removeZeileAction(undefined, entfernen);

    expect(result.error).toBe("Die Veranstaltung ist abgeschlossen und schreibgeschützt.");
    expect(removeZeileMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_veranstaltungNotFound", async () => {
    getVeranstaltungMock.mockResolvedValue(undefined);

    const result = await removeZeileAction(undefined, entfernen);

    expect(result.error).toBe("Veranstaltung nicht gefunden.");
    expect(removeZeileMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_zeileNotInVeranstaltung", async () => {
    // Der an die veranstaltungId gebundene DELETE trifft nichts (fremde oder schon entfernte
    // Zeile) – ein Fehler, kein stiller Erfolg (Kern-Kurzregel „guarded UPDATE/DELETE").
    removeZeileMock.mockResolvedValue(undefined);

    const result = await removeZeileAction(undefined, entfernen);

    expect(result.error).toBe("Teilnehmerzeile nicht gefunden.");
    // Neu rendern, damit eine auf einem anderen Gerät schon entfernte Zeile aus der Liste fällt.
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1");
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));

    await expect(removeZeileAction(undefined, entfernen)).rejects.toThrow(ForbiddenError);
    expect(removeZeileMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_idsMissing", async () => {
    const result = await removeZeileAction(undefined, form({}));

    expect(result.error).toBe("Teilnehmerzeile nicht gefunden.");
    expect(removeZeileMock).not.toHaveBeenCalled();
  });

  // ── spec-423: Fachdaten sperren das Entfernen (AK7/AK8) ─────────────────────────────────────
  const verzehrPosition = (zeileId: string, menge: number) => ({
    zeileId,
    catalogItemId: "c1",
    menge,
    name: "Cola",
    size: "",
    priceCents: 250,
    category: "getraenk" as const,
    active: true,
  });
  const auslageVon = (teilnehmerId: string) => ({
    id: "a1",
    teilnehmerId,
    anzeigename: "Anna Beispiel",
    kategorie: "sonstiges" as const,
    betragCents: 550,
    zweck: null,
    status: "erstattet" as const,
  });

  it("should_loadZeileBoundToVeranstaltung_when_checkingSperren", async () => {
    // IDOR-Bindung (Codify #51): Name und Kassiert-Stand kommen aus der Zeile DIESER Veranstaltung.
    await removeZeileAction(undefined, entfernen);

    expect(getZeileMock).toHaveBeenCalledWith("z1", "v1");
    expect(listPositionenMock).toHaveBeenCalledWith("v1");
    // AK9: nur Auslagen dieser Veranstaltung zählen.
    expect(listAuslagenMock).toHaveBeenCalledWith("v1");
  });

  it("should_rejectAndNotRemove_when_verzehrErfasst", async () => {
    // AK7: auch ein manipulierter Request oder eine veraltete Seite läuft in die Sperre.
    listPositionenMock.mockResolvedValue([verzehrPosition("z1", 1)]);

    const result = await removeZeileAction(undefined, entfernen);

    expect(result.error).toBe(
      "Entfernen nicht möglich: für „Anna Beispiel“ ist bereits Verzehr erfasst.",
    );
    expect(removeZeileMock).not.toHaveBeenCalled();
  });

  it("should_remove_when_verzehrOnlyWithMengeZero", async () => {
    // AK5: eine auf 0 zurückgezählte Position ist kein Verzehr.
    listPositionenMock.mockResolvedValue([verzehrPosition("z1", 0)]);

    const result = await removeZeileAction(undefined, entfernen);

    expect(result).toEqual({ ok: true });
    expect(removeZeileMock).toHaveBeenCalledWith("z1", "v1");
  });

  it("should_remove_when_verzehrBelongsToOtherZeile", async () => {
    listPositionenMock.mockResolvedValue([verzehrPosition("z2", 4)]);

    const result = await removeZeileAction(undefined, entfernen);

    expect(result).toEqual({ ok: true });
  });

  it("should_rejectAndNotRemove_when_kassiertBetragIsZero", async () => {
    // AK2: auch 0 € erhalten ist kassiert.
    getZeileMock.mockResolvedValue({ ...zeile, erhaltenCents: 0 });

    const result = await removeZeileAction(undefined, entfernen);

    expect(result.error).toBe(
      "Entfernen nicht möglich: für „Anna Beispiel“ ist bereits Geld kassiert.",
    );
    expect(removeZeileMock).not.toHaveBeenCalled();
  });

  it("should_rejectAndNotRemove_when_auslageOfTeilnehmerErfasst", async () => {
    // AK3: eine Auslage sperrt unabhängig von ihrem Status.
    listAuslagenMock.mockResolvedValue([auslageVon("t1")]);

    const result = await removeZeileAction(undefined, entfernen);

    expect(result.error).toBe(
      "Entfernen nicht möglich: für „Anna Beispiel“ ist bereits eine Auslage erstattet oder erfasst.",
    );
    expect(removeZeileMock).not.toHaveBeenCalled();
  });

  it("should_remove_when_auslageBelongsToOtherTeilnehmer", async () => {
    listAuslagenMock.mockResolvedValue([auslageVon("t2")]);

    const result = await removeZeileAction(undefined, entfernen);

    expect(result).toEqual({ ok: true });
  });

  it("should_nameAllReasonsInOrder_when_allSperrenApply", async () => {
    // AK4/AK8: die Ablehnung nennt alle Gründe in der Reihenfolge Verzehr → Kassiert → Auslage.
    getZeileMock.mockResolvedValue({ ...zeile, erhaltenCents: 1200 });
    listPositionenMock.mockResolvedValue([verzehrPosition("z1", 2)]);
    listAuslagenMock.mockResolvedValue([auslageVon("t1")]);

    const result = await removeZeileAction(undefined, entfernen);

    expect(result.error).toBe(
      "Entfernen nicht möglich: für „Anna Beispiel“ ist bereits Verzehr erfasst, bereits Geld kassiert und bereits eine Auslage erstattet oder erfasst.",
    );
    expect(removeZeileMock).not.toHaveBeenCalled();
  });

  it("should_notRevalidate_when_sperreRejects", async () => {
    // AK8: der Dialog bleibt mit der Meldung offen – ein Neurendern tauschte ihn unter dem
    // Nutzer gegen den Sperrhinweis aus.
    listPositionenMock.mockResolvedValue([verzehrPosition("z1", 1)]);

    await removeZeileAction(undefined, entfernen);

    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("should_returnNotFoundAndRevalidate_when_zeileAlreadyRemoved", async () => {
    // FS3: auf einem anderen Gerät schon entfernt – bisherige Meldung, Liste neu laden (#369).
    getZeileMock.mockResolvedValue(undefined);

    const result = await removeZeileAction(undefined, entfernen);

    expect(result.error).toBe("Teilnehmerzeile nicht gefunden.");
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1");
    expect(removeZeileMock).not.toHaveBeenCalled();
  });

  it("should_rejectWithClosedMessage_when_closedAndSperreApplies", async () => {
    // FS2: der Abschluss wiegt vor den Fachsperren – bisherige Meldung.
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });
    listPositionenMock.mockResolvedValue([verzehrPosition("z1", 1)]);

    const result = await removeZeileAction(undefined, entfernen);

    expect(result.error).toBe("Die Veranstaltung ist abgeschlossen und schreibgeschützt.");
  });
});

describe("setStatusAction", () => {
  it("should_closeVeranstaltung_when_allLinesPaid", async () => {
    // Keine Zeilen → keine offene Zeile → abschließbar.
    const result = await setStatusAction(undefined, form({ id: "v1", status: "abgeschlossen" }));
    expect(result).toEqual({ ok: true });
    expect(abschliessenMock).toHaveBeenCalledWith("v1", {
      userId: "u1",
      name: "Vera Veranstalter",
    });
  });

  it("should_normalizeEmptyActorIdAndMissingName_when_sessionUserIncomplete", async () => {
    // `session.user.id || null` und `session.user.name ?? null` (ADR-033 D4/D7): ein leerer
    // String bzw. fehlender Name (theoretisch nicht authentifiziert, aber FK ist
    // nullable/onDelete set null) werden zu `null` normalisiert, nicht als leerer
    // String/`undefined` an den Protokoll-Snapshot übergeben.
    authMock.mockResolvedValue({
      user: { id: "", roles: ["veranstalter"] },
      expires: "2099-01-01T00:00:00.000Z",
    } as unknown as Session);

    const result = await setStatusAction(undefined, form({ id: "v1", status: "abgeschlossen" }));

    expect(result).toEqual({ ok: true });
    expect(abschliessenMock).toHaveBeenCalledWith("v1", { userId: null, name: null });
  });

  it("should_rejectClose_when_atLeastOneLineOpen", async () => {
    // Eine Zeile mit Verzehr 250 (1× Cola) und ohne Erhalten → offen.
    listZeilenMock.mockResolvedValue([{ ...zeile, erhaltenCents: null }]);
    listPositionenMock.mockResolvedValue([
      {
        zeileId: "z1",
        catalogItemId: "c1",
        menge: 1,
        name: "Cola",
        size: "",
        priceCents: 250,
        category: "getraenk",
        active: true,
      },
    ]);

    const result = await setStatusAction(undefined, form({ id: "v1", status: "abgeschlossen" }));

    expect(result.error).toContain("1 Zeile(n) noch offen");
    expect(abschliessenMock).not.toHaveBeenCalled();
  });

  it("should_reopenVeranstaltung_when_statusOffen", async () => {
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });
    const result = await setStatusAction(undefined, form({ id: "v1", status: "offen" }));
    expect(result).toEqual({ ok: true });
    expect(wiedereroeffnenMock).toHaveBeenCalledWith("v1", {
      userId: "u1",
      name: "Vera Veranstalter",
    });
  });

  it("should_notCloseTheke_when_typTheke", async () => {
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, typ: "theke", datum: null });
    const result = await setStatusAction(undefined, form({ id: "v1", status: "abgeschlossen" }));
    expect(result.error).toBeDefined();
    expect(abschliessenMock).not.toHaveBeenCalled();
  });

  it("should_rejectInvalidStatus_when_notInEnum", async () => {
    const result = await setStatusAction(undefined, form({ id: "v1", status: "erledigt" }));
    expect(result.error).toBe("Ungültiger Status.");
    expect(abschliessenMock).not.toHaveBeenCalled();
  });

  it("should_rejectInvalidStatus_when_statusFieldMissing", async () => {
    // formData.get("status") liefert null, wenn das Feld komplett fehlt (nicht nur ein
    // ungültiger Wert) – eigener Branch (`?? ""`-Fallback) neben dem Enum-Test oben.
    const result = await setStatusAction(undefined, form({ id: "v1" }));
    expect(result.error).toBe("Ungültiger Status.");
    expect(abschliessenMock).not.toHaveBeenCalled();
  });

  it("should_rejectClose_when_alreadyClosed", async () => {
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });
    const result = await setStatusAction(undefined, form({ id: "v1", status: "abgeschlossen" }));
    expect(result.error).toBeDefined();
    expect(abschliessenMock).not.toHaveBeenCalled();
  });

  it("should_rejectReopen_when_alreadyOpen", async () => {
    const result = await setStatusAction(undefined, form({ id: "v1", status: "offen" }));
    expect(result.error).toBeDefined();
    expect(wiedereroeffnenMock).not.toHaveBeenCalled();
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));
    await expect(
      setStatusAction(undefined, form({ id: "v1", status: "abgeschlossen" })),
    ).rejects.toThrow(ForbiddenError);
    expect(abschliessenMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_idMissing", async () => {
    const result = await setStatusAction(undefined, form({ status: "abgeschlossen" }));
    expect(result.error).toBeDefined();
    expect(abschliessenMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_veranstaltungNotFound", async () => {
    getVeranstaltungMock.mockResolvedValue(undefined);
    const result = await setStatusAction(undefined, form({ id: "v1", status: "abgeschlossen" }));
    expect(result.error).toBe("Veranstaltung nicht gefunden.");
    expect(abschliessenMock).not.toHaveBeenCalled();
  });

  // Review-Finding W1 (#55): passiert der Vor-Check, hat aber eine nebenläufige Anfrage den Stand
  // geändert, liefert die Data-Layer `undefined`. Die Action darf dann nicht `{ ok: true }` melden,
  // sondern liest neu und nennt die Ursache: bereits abgeschlossen oder Zeilen wieder offen
  // (ADR-066 D6).
  it("should_returnError_when_otherDeviceClosedMeanwhile", async () => {
    getVeranstaltungMock
      .mockResolvedValueOnce(offeneVeranstaltung)
      .mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });
    abschliessenMock.mockResolvedValue(undefined);
    const result = await setStatusAction(undefined, form({ id: "v1", status: "abgeschlossen" }));
    expect(result).toEqual({ error: "Die Veranstaltung ist bereits abgeschlossen." });
  });

  it("should_reportRecountedOffeneZeilen_when_zeilenOpenedMeanwhile", async () => {
    // spec-387 AK7: beim Vor-Check war alles bezahlt, beim Schreiben sind zwei Zeilen offen.
    const strich = {
      zeileId: "z1",
      catalogItemId: "c1",
      menge: 1,
      name: "Cola",
      size: "",
      priceCents: 250,
      category: "getraenk" as const,
      active: true,
    };
    listPositionenMock
      .mockResolvedValueOnce([])
      .mockResolvedValue([strich, { ...strich, zeileId: "z2" }]);
    listZeilenMock.mockResolvedValue([zeile, { ...zeile, id: "z2" }]);
    abschliessenMock.mockResolvedValue(undefined);

    const result = await setStatusAction(undefined, form({ id: "v1", status: "abgeschlossen" }));

    expect(result).toEqual({ error: "Abschluss nicht möglich: 2 Zeile(n) noch offen." });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("should_reportOneOffeneZeile_when_paidAgainBeforeRecount", async () => {
    // Beim Schreiben war eine Zeile offen, beim Nachzählen schon wieder keine: nie „0 Zeile(n)".
    abschliessenMock.mockResolvedValue(undefined);

    const result = await setStatusAction(undefined, form({ id: "v1", status: "abgeschlossen" }));

    expect(result).toEqual({ error: "Abschluss nicht möglich: 1 Zeile(n) noch offen." });
  });

  it("should_returnNotFound_when_veranstaltungDeletedDuringAbschluss", async () => {
    getVeranstaltungMock.mockResolvedValueOnce(offeneVeranstaltung).mockResolvedValue(undefined);
    abschliessenMock.mockResolvedValue(undefined);

    const result = await setStatusAction(undefined, form({ id: "v1", status: "abgeschlossen" }));

    expect(result).toEqual({ error: "Veranstaltung nicht gefunden." });
  });

  it("should_returnError_when_wiedereroeffnenReturnsUndefined", async () => {
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });
    wiedereroeffnenMock.mockResolvedValue(undefined);
    const result = await setStatusAction(undefined, form({ id: "v1", status: "offen" }));
    expect(result.error).toBe("Die Veranstaltung ist bereits offen.");
    expect(result.ok).toBeUndefined();
  });
});

describe("kassiereZeileAction", () => {
  // Ohne Angabe geht das Gerät von „nicht kassiert" aus (bekannter Betrag leer, ADR-069 D2).
  const bound = (fields: Record<string, string>) =>
    kassiereZeileAction("v1", undefined, form({ bekannt: "", ...fields }));

  it("should_persistErhalten_when_validAmount", async () => {
    const result = await bound({ zeileId: "z1", erhalten: "12,50" });
    // spec-371 AK12, ADR-055 D2: die Antwort trägt den gespeicherten Betrag für die Rückmeldung.
    expect(result).toEqual({ ok: true, erhaltenCents: 1250 });
    expect(setErhaltenMock).toHaveBeenCalledWith("z1", "v1", 1250, null);
  });

  it("should_passBekanntenBetrag_when_correctingAmount", async () => {
    // spec-502 AK8: Korrektur von 5,00 € auf 8,00 €.
    await bound({ zeileId: "z1", erhalten: "8", bekannt: "500" });
    expect(setErhaltenMock).toHaveBeenCalledWith("z1", "v1", 800, 500);
  });

  it("should_returnErrorAndNotPersist_when_bekanntMissing", async () => {
    // spec-502 F3: ein fehlender bekannter Betrag ist nicht „nicht kassiert".
    const result = await kassiereZeileAction(
      "v1",
      undefined,
      form({ zeileId: "z1", erhalten: "5" }),
    );
    expect(result).toEqual({ error: "Kassieren nicht möglich: bitte die Seite neu laden." });
    expect(setErhaltenMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_bekanntInvalid", async () => {
    // spec-502 F3: ein ungültiger bekannter Betrag erreicht die Data-Layer nicht.
    const result = await bound({ zeileId: "z1", erhalten: "5", bekannt: "5,00" });

    expect(result).toEqual({ error: "Kassieren nicht möglich: bitte die Seite neu laden." });
    expect(setErhaltenMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it.each<[string, number | null, string]>([
    ["geändert", 500, "Kassieren nicht möglich: Der Betrag wurde inzwischen auf 5,00 € geändert."],
    ["entfernt", null, "Kassieren nicht möglich: Der Betrag wurde inzwischen entfernt."],
  ])("should_reportKonflikt_when_betragInzwischen_%s", async (_name, aktuellCents, error) => {
    // spec-502 AK3–AK5, ADR-069 D3: der frisch gelesene Betrag, nicht der des Vor-Checks.
    getZeileMock.mockResolvedValueOnce({ ...zeile, erhaltenCents: 300 });
    getZeileMock.mockResolvedValue({ ...zeile, erhaltenCents: aktuellCents });
    setErhaltenMock.mockResolvedValue(undefined);

    const result = await bound({ zeileId: "z1", erhalten: "8", bekannt: "300" });

    expect(result).toEqual({ error, konflikt: { aktuellCents } });
    // Badge und Summen sollen zum Hinweis passen.
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1/kassieren");
  });

  it("should_resetErhaltenToNull_when_amountEmpty", async () => {
    const result = await bound({ zeileId: "z1", erhalten: "", bekannt: "500" });
    // Geleert = Kassieren zurückgenommen → `null` meldet „Betrag entfernt" (spec-371 AK12).
    expect(result).toEqual({ ok: true, erhaltenCents: null });
    expect(setErhaltenMock).toHaveBeenCalledWith("z1", "v1", null, 500);
  });

  it("should_resetErhaltenToNull_when_amountFieldMissing", async () => {
    // formData.get("erhalten") liefert null, wenn das Feld komplett fehlt (nicht nur leer) –
    // eigener Branch (`?? ""`-Fallback) neben dem Leerstring-Fall oben.
    const result = await bound({ zeileId: "z1" });
    expect(result).toEqual({ ok: true, erhaltenCents: null });
    expect(setErhaltenMock).toHaveBeenCalledWith("z1", "v1", null, null);
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));
    await expect(bound({ zeileId: "z1", erhalten: "5" })).rejects.toThrow(ForbiddenError);
    expect(setErhaltenMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_zeileIdMissing", async () => {
    const result = await bound({ erhalten: "5" });
    expect(result.error).toBeDefined();
    expect(setErhaltenMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_amountInvalid", async () => {
    const result = await bound({ zeileId: "z1", erhalten: "-5" });
    expect(result.error).toBeDefined();
    expect(setErhaltenMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_veranstaltungNotFound", async () => {
    // Guard-Branch NOT_FOUND (Codify #51): ohne diesen Test schlüge das Entfernen des
    // `!ziel`-Guards keinen Test fehl (Smell-Test) – analog den übrigen mutierenden Actions.
    getVeranstaltungMock.mockResolvedValue(undefined);
    const result = await bound({ zeileId: "z1", erhalten: "5" });
    expect(result.error).toBe("Veranstaltung nicht gefunden.");
    expect(setErhaltenMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_veranstaltungNotOffen", async () => {
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });
    const result = await bound({ zeileId: "z1", erhalten: "5" });
    expect(result.error).toBe("Die Veranstaltung ist abgeschlossen und schreibgeschützt.");
    expect(setErhaltenMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_zeileNotInVeranstaltung", async () => {
    // IDOR-Bindung: fremde/unbekannte Zeile → getZeile liefert undefined (Codify #51).
    getZeileMock.mockResolvedValue(undefined);
    const result = await bound({ zeileId: "z1", erhalten: "5" });
    expect(result.error).toBe("Teilnehmerzeile nicht gefunden.");
    expect(setErhaltenMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

describe("ensureThekeAction", () => {
  it("should_provisionTheke_when_kasseValid", async () => {
    const result = await ensureThekeAction(undefined, form({ kasse: "vereinskasse" }));
    expect(result).toEqual({ ok: true });
    expect(ensureThekeMock).toHaveBeenCalledWith("vereinskasse");
  });

  it("should_revalidateThekenAnsicht_when_thekeProvisioned", async () => {
    // spec-181 AK12: Link, QR-Code und „Drucken" erscheinen ohne manuelles Neuladen.
    await ensureThekeAction(undefined, form({ kasse: "vereinskasse" }));
    expect(revalidatePathMock).toHaveBeenCalledWith("/verwaltung/theke");
  });

  it("should_allowVerwalter_when_provisioningTheke", async () => {
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));
    const result = await ensureThekeAction(undefined, form({ kasse: "montagsrunde" }));
    expect(result).toEqual({ ok: true });
    expect(ensureThekeMock).toHaveBeenCalledWith("montagsrunde");
  });

  it("should_returnError_when_kasseInvalid", async () => {
    const result = await ensureThekeAction(undefined, form({ kasse: "sparkasse" }));
    expect(result.error).toBeDefined();
    expect(ensureThekeMock).not.toHaveBeenCalled();
  });

  it("should_reject_when_userHasNeitherRole", async () => {
    authMock.mockResolvedValue(sessionWithRoles([]));
    await expect(ensureThekeAction(undefined, form({ kasse: "montagsrunde" }))).rejects.toThrow(
      ForbiddenError,
    );
    expect(ensureThekeMock).not.toHaveBeenCalled();
  });

  describe.each(DB_FEHLER_FORMEN)("DB-Fehler $form", ({ dbFehler }) => {
    it("should_reportOk_when_thekeAlreadyExistsRace", async () => {
      ensureThekeMock.mockRejectedValue(dbFehler("23505"));
      const result = await ensureThekeAction(undefined, form({ kasse: "montagsrunde" }));
      expect(result).toEqual({ ok: true });
    });

    it("should_rethrow_when_thekeFailsWithOtherSqlState", async () => {
      const error = dbFehler("23503");
      ensureThekeMock.mockRejectedValue(error);
      await expect(ensureThekeAction(undefined, form({ kasse: "montagsrunde" }))).rejects.toBe(
        error,
      );
    });
  });

  it("should_rethrow_when_nonUniqueErrorOccurs", async () => {
    ensureThekeMock.mockRejectedValue(new Error("Connection lost"));
    await expect(ensureThekeAction(undefined, form({ kasse: "montagsrunde" }))).rejects.toThrow(
      "Connection lost",
    );
  });
});

describe("adjustVerzehrAction", () => {
  const boundAction = (fields: Record<string, string>) =>
    adjustVerzehrAction("v1", undefined, form(fields));
  const validAdjust = { zeileId: "z1", catalogItemId: "c1", delta: "1" };

  it("should_adjustAndReturnAuthoritativeMenge_when_inputValid", async () => {
    const result = await boundAction(validAdjust);

    expect(result).toEqual({ ok: true, menge: 1 });
    expect(adjustMengeMock).toHaveBeenCalledWith("z1", "v1", "c1", 1);
  });

  it("should_passNegativeDelta_when_deltaMinusOne", async () => {
    await boundAction({ ...validAdjust, delta: "-1" });
    expect(adjustMengeMock).toHaveBeenCalledWith("z1", "v1", "c1", -1);
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));
    await expect(boundAction(validAdjust)).rejects.toThrow(ForbiddenError);
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_deltaOutOfRange", async () => {
    const result = await boundAction({ ...validAdjust, delta: "2" });
    expect(result.error).toBeDefined();
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_catalogItemIdMissing", async () => {
    const result = await boundAction({ zeileId: "z1", delta: "1" });
    expect(result.error).toBeDefined();
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_zeileIdMissing", async () => {
    const result = await boundAction({ catalogItemId: "c1", delta: "1" });
    expect(result.error).toBeDefined();
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_veranstaltungClosed", async () => {
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });
    const result = await boundAction(validAdjust);
    expect(result.error).toBeDefined();
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_veranstaltungNotFound", async () => {
    getVeranstaltungMock.mockResolvedValue(undefined);
    const result = await boundAction(validAdjust);
    expect(result.error).toBeDefined();
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_zeileNotInVeranstaltung", async () => {
    getZeileMock.mockResolvedValue(undefined);
    const result = await boundAction(validAdjust);
    expect(result.error).toBeDefined();
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  it("should_resolveItemInCatalogOfVeranstaltung_when_verzehrAdjusted", async () => {
    // #346 AK2/FS3 (ADR-050-Nachtrag zu D3): die Verzehr-Grenze löst den Artikel im Katalog
    // DIESER Veranstaltung auf, nicht mehr über die Konstante. Der Fixture-Katalog ist bewusst
    // nicht 'standard' – sonst wäre die Assertion vor wie nach der Umstellung grün.
    await boundAction(validAdjust);

    expect(getCatalogItemMock).toHaveBeenCalledWith("c1", KATALOG_B_ID);
    expect(getCatalogItemMock).not.toHaveBeenCalledWith("c1", STANDARD_CATALOG_ID);
  });

  it("should_returnErrorAndNotPersist_when_catalogItemMissing", async () => {
    // Deckt beide FS2-Hälften ab: ein gar nicht existierender UND ein im angefragten Katalog
    // fremder Artikel kommen an dieser Grenze identisch als `undefined` an (db/catalog.test.ts
    // belegt das katalog-gebundene `undefined`). Die Meldung wird als Literal geprüft, nicht nur
    // auf „irgendein Fehler" – FS2 verlangt die bestehende Meldung, keinen Crash.
    getCatalogItemMock.mockResolvedValue(undefined);
    const result = await boundAction(validAdjust);
    expect(result.error).toBe("Artikel nicht gefunden.");
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_catalogItemInactiveAndNoExistingPosition", async () => {
    // FS1/AC5: soft-gelöschter Artikel ohne bereits erfasste Position → keine Neu-Erfassung.
    getCatalogItemMock.mockResolvedValue({ ...cola, active: false });
    getPositionMock.mockResolvedValue(undefined);
    const result = await boundAction(validAdjust);
    expect(result.error).toBeDefined();
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  it("should_allowIncrement_when_catalogItemInactiveButPositionExists", async () => {
    // AC4/ADR-026 D2: bestehende Position auf inaktivem Artikel bleibt korrigierbar (+1).
    getCatalogItemMock.mockResolvedValue({ ...cola, active: false });
    getPositionMock.mockResolvedValue({
      id: "p1",
      zeileId: "z1",
      catalogItemId: "c1",
      menge: 2,
      einzelpreisCents: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const result = await boundAction(validAdjust);

    expect(result).toEqual({ ok: true, menge: 1 });
    expect(adjustMengeMock).toHaveBeenCalledWith("z1", "v1", "c1", 1);
  });

  it("should_allowDecrement_when_catalogItemInactiveButPositionExists", async () => {
    // AC3/ADR-026 D2: bestehende Position auf inaktivem Artikel bleibt korrigierbar (−1).
    getCatalogItemMock.mockResolvedValue({ ...cola, active: false });
    getPositionMock.mockResolvedValue({
      id: "p1",
      zeileId: "z1",
      catalogItemId: "c1",
      menge: 2,
      einzelpreisCents: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    await boundAction({ ...validAdjust, delta: "-1" });

    expect(adjustMengeMock).toHaveBeenCalledWith("z1", "v1", "c1", -1);
  });

  it("should_processNormally_when_selfServiceRateLimitExhausted", async () => {
    // AK-6 (#182): das Rate-Limit gilt ausschließlich für den token-scoped Pfad. Der
    // authentifizierte F5-Pfad konsultiert den Limiter nicht und läuft auch dann durch,
    // wenn dieser jede Anfrage ablehnen würde.
    tryAcquireMock.mockReturnValue(false);

    const result = await boundAction(validAdjust);

    expect(result).toEqual({ ok: true, menge: 1 });
    expect(adjustMengeMock).toHaveBeenCalledWith("z1", "v1", "c1", 1);
    expect(tryAcquireMock).not.toHaveBeenCalled();
  });
});

describe("adjustVerzehrByTokenAction", () => {
  const boundAction = (fields: Record<string, string>) =>
    adjustVerzehrByTokenAction("tok", undefined, form(fields));
  const validAdjust = { zeileId: "z1", catalogItemId: "c1", delta: "1" };

  it("should_adjustAndReturnAuthoritativeMenge_when_tokenValidAndOpen", async () => {
    const result = await boundAction(validAdjust);

    expect(result).toEqual({ ok: true, menge: 1 });
    expect(getVeranstaltungByTokenMock).toHaveBeenCalledWith("tok");
    expect(adjustMengeMock).toHaveBeenCalledWith("z1", "v1", "c1", 1);
    // AK-1 (#182): unterhalb des Rate-Limit-Schwellwerts (beforeEach: tryAcquire → true) bleibt
    // der Pfad inklusive Revalidierung unverändert.
    expect(revalidatePathMock).toHaveBeenCalledWith("/theke/tok");
  });

  it("should_authorizeWithoutRole_when_tokenValid", async () => {
    // Kein requireRole (capability-based, ADR-034 D3): auch ohne jede Rolle erfolgreich.
    authMock.mockResolvedValue(null as never);
    const result = await boundAction(validAdjust);

    expect(result).toEqual({ ok: true, menge: 1 });
    expect(adjustMengeMock).toHaveBeenCalledWith("z1", "v1", "c1", 1);
  });

  it("should_returnNeutralErrorAndNotPersist_when_tokenUnknown", async () => {
    getVeranstaltungByTokenMock.mockResolvedValue(undefined);
    const result = await boundAction(validAdjust);

    expect(result.error).toBeDefined();
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  it("should_resolveItemInStandardCatalog_when_thekeAdjusted", async () => {
    // #346 AK7: die Theke bekommt keine eigene Auswahl und trägt den Spalten-Default – die
    // gemeinsame Verzehr-Grenze löst für sie deshalb weiter im Standard-Katalog auf. Die
    // Umstellung auf `veranstaltung.catalogId` ändert das Theken-Verhalten nicht.
    getVeranstaltungByTokenMock.mockResolvedValue({
      ...offeneVeranstaltung,
      typ: "theke",
      datum: null,
      catalogId: STANDARD_CATALOG_ID,
    });

    await boundAction(validAdjust);

    expect(getCatalogItemMock).toHaveBeenCalledWith("c1", STANDARD_CATALOG_ID);
  });

  it("should_rejectAndNotPersist_when_veranstaltungClosed", async () => {
    getVeranstaltungByTokenMock.mockResolvedValue({
      ...offeneVeranstaltung,
      status: "abgeschlossen",
    });
    const result = await boundAction(validAdjust);

    expect(result.error).toBeDefined();
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  it("should_rejectAndNotPersist_when_zeileBelongsToAnotherVeranstaltung", async () => {
    // IDOR (Codify #51): eine fremde zeileId wird über die veranstaltungId-Bindung (aus dem
    // Token abgeleitet) nicht gefunden → ZEILE_NOT_FOUND, kein Schreibzugriff auf die fremde Zeile.
    getZeileMock.mockResolvedValue(undefined);
    const result = await boundAction(validAdjust);

    expect(result.error).toBeDefined();
    expect(getZeileMock).toHaveBeenCalledWith("z1", "v1");
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_deltaOutOfRange", async () => {
    const result = await boundAction({ ...validAdjust, delta: "2" });

    expect(result.error).toBeDefined();
    expect(adjustMengeMock).not.toHaveBeenCalled();
  });

  // Rate-Limit der öffentlichen Schreib-Grenze (#182, ADR-044 D3).
  it("should_returnTooManyRequestsAndSkipEveryDbCall_when_rateLimited", async () => {
    // AK-2/AK-5/FS-3: gedrosselt wird rein in-memory – kein Token-Lookup, kein Zeilen-/
    // Artikel-Read, kein Write, kein revalidatePath, kein `ok`/`menge` im State.
    tryAcquireMock.mockReturnValue(false);

    const result = await boundAction(validAdjust);

    expect(result).toEqual({ error: "Zu viele Anfragen – bitte kurz warten." });
    expect(getVeranstaltungByTokenMock).not.toHaveBeenCalled();
    expect(getZeileMock).not.toHaveBeenCalled();
    expect(getCatalogItemMock).not.toHaveBeenCalled();
    expect(adjustMengeMock).not.toHaveBeenCalled();
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("should_passRawTokenAsRateLimitKey_when_differentTokensUsed", async () => {
    // AK-3/FS-2: Zähl-Dimension ist der rohe Token – die Isolation zwischen Veranstaltungen
    // entsteht genau dadurch (Fenster-Trennung selbst: lib/rate-limit.test.ts).
    await adjustVerzehrByTokenAction("tok-a", undefined, form(validAdjust));
    await adjustVerzehrByTokenAction("tok-b", undefined, form(validAdjust));

    expect(tryAcquireMock).toHaveBeenNthCalledWith(1, "tok-a");
    expect(tryAcquireMock).toHaveBeenNthCalledWith(2, "tok-b");
  });
});

describe("createAuslageAction", () => {
  const boundAction = (fields: Record<string, string>) =>
    createAuslageAction("v1", undefined, form(fields));

  it("should_createAuslage_when_inputValid", async () => {
    const result = await boundAction(validAuslage);

    expect(result).toEqual({ ok: true });
    expect(createAuslageMock).toHaveBeenCalledWith({
      veranstaltungId: "v1",
      teilnehmerId: "t1",
      kategorie: "sonstiges",
      betragCents: 550,
      zweck: "Grillfleisch",
    });
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));

    await expect(boundAction(validAuslage)).rejects.toThrow(ForbiddenError);
    expect(createAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_zodInvalid", async () => {
    const result = await boundAction({ ...validAuslage, betrag: "0" });

    expect(result.error).toBeDefined();
    expect(createAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_veranstaltungNotFound", async () => {
    getVeranstaltungMock.mockResolvedValue(undefined);

    const result = await boundAction(validAuslage);

    expect(result.error).toBeDefined();
    expect(createAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_veranstaltungClosed", async () => {
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });

    const result = await boundAction(validAuslage);

    expect(result.error).toBeDefined();
    expect(createAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_teilnehmerNotInVeranstaltung", async () => {
    getZeileByTeilnehmerMock.mockResolvedValue(undefined);

    const result = await boundAction(validAuslage);

    expect(result.error).toBeDefined();
    expect(createAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_teilnehmerInactive", async () => {
    getTeilnehmerMock.mockResolvedValue({ ...person, active: false });

    const result = await boundAction(validAuslage);

    expect(result.error).toBeDefined();
    expect(createAuslageMock).not.toHaveBeenCalled();
  });
});

describe("updateAuslageAction", () => {
  const boundAction = (fields: Record<string, string>) =>
    updateAuslageAction("v1", "a1", undefined, form(fields));

  it("should_updateAuslage_when_inputValid", async () => {
    const result = await boundAction(validAuslage);

    expect(result).toEqual({ ok: true });
    expect(updateAuslageMock).toHaveBeenCalledWith("a1", "v1", {
      teilnehmerId: "t1",
      kategorie: "sonstiges",
      betragCents: 550,
      zweck: "Grillfleisch",
    });
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));

    await expect(boundAction(validAuslage)).rejects.toThrow(ForbiddenError);
    expect(updateAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_zodInvalid", async () => {
    const result = await boundAction({ ...validAuslage, kategorie: "unbekannt" });

    expect(result.error).toBeDefined();
    expect(updateAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_veranstaltungNotFound", async () => {
    getVeranstaltungMock.mockResolvedValue(undefined);

    const result = await boundAction(validAuslage);

    expect(result.error).toBeDefined();
    expect(updateAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_veranstaltungClosed", async () => {
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });

    const result = await boundAction(validAuslage);

    expect(result.error).toBeDefined();
    expect(updateAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_teilnehmerNotInVeranstaltung", async () => {
    getZeileByTeilnehmerMock.mockResolvedValue(undefined);

    const result = await boundAction(validAuslage);

    expect(result.error).toBeDefined();
    expect(updateAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_teilnehmerInactive", async () => {
    getTeilnehmerMock.mockResolvedValue({ ...person, active: false });

    const result = await boundAction(validAuslage);

    expect(result.error).toBeDefined();
    expect(updateAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnError_when_updateReturnsUndefined", async () => {
    updateAuslageMock.mockResolvedValue(undefined);

    const result = await boundAction(validAuslage);

    expect(result.error).toBeDefined();
  });
});

// Beide Actions melden seit spec-372 einen Zustand (ADR-058 D2): eine Ablehnung war vorher stumm
// (FS1/FS2), jetzt steht sie im Dialog bzw. an der Zeile.
describe("setAuslageStatusAction", () => {
  const umschalten = (fields: Record<string, string>) =>
    setAuslageStatusAction(undefined, form(fields));

  it("should_setStatusErstattetAndReturnOk_when_inputValid", async () => {
    const result = await umschalten({ veranstaltungId: "v1", id: "a1", status: "erstattet" });

    expect(result).toEqual({ ok: true });
    expect(setAuslageStatusMock).toHaveBeenCalledWith("a1", "v1", "erstattet");
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1/auslagen");
  });

  it("should_setStatusOffen_when_reopening", async () => {
    await umschalten({ veranstaltungId: "v1", id: "a1", status: "offen" });
    expect(setAuslageStatusMock).toHaveBeenCalledWith("a1", "v1", "offen");
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));
    await expect(
      umschalten({ veranstaltungId: "v1", id: "a1", status: "erstattet" }),
    ).rejects.toThrow(ForbiddenError);
    expect(setAuslageStatusMock).not.toHaveBeenCalled();
  });

  it("should_returnNotOffen_when_veranstaltungClosed", async () => {
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });

    const result = await umschalten({ veranstaltungId: "v1", id: "a1", status: "erstattet" });

    expect(result.error).toBe("Die Veranstaltung ist abgeschlossen und schreibgeschützt.");
    expect(setAuslageStatusMock).not.toHaveBeenCalled();
  });

  it("should_returnNotFound_when_veranstaltungNotFound", async () => {
    getVeranstaltungMock.mockResolvedValue(undefined);

    const result = await umschalten({ veranstaltungId: "v1", id: "a1", status: "erstattet" });

    expect(result.error).toBe("Veranstaltung nicht gefunden.");
    expect(setAuslageStatusMock).not.toHaveBeenCalled();
  });

  it("should_returnAuslageNotFound_when_idsMissing", async () => {
    const result = await umschalten({ status: "erstattet" });

    expect(result.error).toBe("Auslage nicht gefunden.");
    expect(setAuslageStatusMock).not.toHaveBeenCalled();
  });

  it("should_returnErrorAndNotPersist_when_statusInvalid", async () => {
    const result = await umschalten({ veranstaltungId: "v1", id: "a1", status: "storniert" });

    expect(result.error).toBeDefined();
    expect(result.ok).toBeUndefined();
    expect(setAuslageStatusMock).not.toHaveBeenCalled();
  });

  it("should_returnAuslageNotFound_when_guardedUpdateMatchedNoRow", async () => {
    // FS1: auf einem anderen Gerät gelöscht – kein Erfolg für eine Änderung, die nie stattfand.
    setAuslageStatusMock.mockResolvedValue(undefined);

    const result = await umschalten({ veranstaltungId: "v1", id: "a1", status: "erstattet" });

    expect(result.error).toBe("Auslage nicht gefunden.");
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

describe("removeAuslageAction", () => {
  const loeschen = (fields: Record<string, string>) => removeAuslageAction(undefined, form(fields));

  it("should_removeAuslageAndReturnOk_when_veranstaltungOpen", async () => {
    const result = await loeschen({ veranstaltungId: "v1", id: "a1" });

    expect(result).toEqual({ ok: true });
    expect(removeAuslageMock).toHaveBeenCalledWith("a1", "v1");
    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1/auslagen");
  });

  it("should_rejectAndNotPersist_when_userLacksVeranstalterRole", async () => {
    authMock.mockResolvedValue(sessionWithRoles(["verwalter"]));
    await expect(loeschen({ veranstaltungId: "v1", id: "a1" })).rejects.toThrow(ForbiddenError);
    expect(removeAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnNotOffen_when_veranstaltungClosed", async () => {
    // FS2: inzwischen abgeschlossen – die Ablehnung erscheint im Dialog.
    getVeranstaltungMock.mockResolvedValue({ ...offeneVeranstaltung, status: "abgeschlossen" });

    const result = await loeschen({ veranstaltungId: "v1", id: "a1" });

    expect(result.error).toBe("Die Veranstaltung ist abgeschlossen und schreibgeschützt.");
    expect(removeAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnNotFound_when_veranstaltungNotFound", async () => {
    getVeranstaltungMock.mockResolvedValue(undefined);

    const result = await loeschen({ veranstaltungId: "v1", id: "a1" });

    expect(result.error).toBe("Veranstaltung nicht gefunden.");
    expect(removeAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnAuslageNotFound_when_idsMissing", async () => {
    const result = await loeschen({});

    expect(result.error).toBe("Auslage nicht gefunden.");
    expect(removeAuslageMock).not.toHaveBeenCalled();
  });

  it("should_returnAuslageNotFound_when_alreadyRemoved", async () => {
    // FS1: die Auslage ist auf einem anderen Gerät schon gelöscht – kein Erfolgs-Toast.
    removeAuslageMock.mockResolvedValue(undefined);

    const result = await loeschen({ veranstaltungId: "v1", id: "a1" });

    expect(result.error).toBe("Auslage nicht gefunden.");
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });
});

// spec-387: Der Vor-Check sah eine offene Veranstaltung, das Schreiben traf trotzdem nichts. Die
// Action liest den Stand neu und meldet die Ursache (ADR-066 D6) – nie einen Erfolg (FS2).
describe("Schreibvorgang trifft nichts", () => {
  const abgeschlossen: Veranstaltung = { ...offeneVeranstaltung, status: "abgeschlossen" };
  const ABGESCHLOSSEN = "Die Veranstaltung ist abgeschlossen und schreibgeschützt.";
  const strich = form({ zeileId: "z1", catalogItemId: "c1", delta: "1" });
  const auslageIds = { veranstaltungId: "v1", id: "a1" };

  const kassieren = {
    schreibenTrifftNichts: () => setErhaltenMock.mockResolvedValue(undefined),
    aufruf: () =>
      kassiereZeileAction("v1", undefined, form({ zeileId: "z1", erhalten: "5", bekannt: "" })),
  };
  const verzehr = {
    schreibenTrifftNichts: () => adjustMengeMock.mockResolvedValue(undefined),
    aufruf: () => adjustVerzehrAction("v1", undefined, strich),
  };
  const verzehrPerToken = {
    schreibenTrifftNichts: () => adjustMengeMock.mockResolvedValue(undefined),
    aufruf: () => adjustVerzehrByTokenAction("tok", undefined, strich),
  };
  const zeileEntfernen = {
    schreibenTrifftNichts: () => removeZeileMock.mockResolvedValue(undefined),
    aufruf: () => removeZeileAction(undefined, form({ veranstaltungId: "v1", zeileId: "z1" })),
  };
  const auslageAendern = {
    schreibenTrifftNichts: () => updateAuslageMock.mockResolvedValue(undefined),
    aufruf: () => updateAuslageAction("v1", "a1", undefined, form(validAuslage)),
  };
  const auslageErstatten = {
    schreibenTrifftNichts: () => setAuslageStatusMock.mockResolvedValue(undefined),
    aufruf: () => setAuslageStatusAction(undefined, form({ ...auslageIds, status: "erstattet" })),
  };
  const auslageLoeschen = {
    schreibenTrifftNichts: () => removeAuslageMock.mockResolvedValue(undefined),
    aufruf: () => removeAuslageAction(undefined, form(auslageIds)),
  };
  // Die drei Anlagen hängen allein am Status: treffen sie nichts, war die Veranstaltung nicht offen.
  const hinzufuegen = {
    schreibenTrifftNichts: () => addZeilenMock.mockResolvedValue([]),
    aufruf: () => addZeilenAction(undefined, form({ veranstaltungId: "v1", teilnehmerId: "t1" })),
  };
  const neuAnlegen = {
    schreibenTrifftNichts: () => createTeilnehmerMitZeileMock.mockResolvedValue(undefined),
    aufruf: () =>
      createWalkInAction(
        undefined,
        form({ veranstaltungId: "v1", name: "Gustav Neu", typ: "person" }),
      ),
  };
  const auslageAnlegen = {
    schreibenTrifftNichts: () => createAuslageMock.mockResolvedValue(undefined),
    aufruf: () => createAuslageAction("v1", undefined, form(validAuslage)),
  };

  // Der Token-Weg lädt die Veranstaltung über den Token vor, liest den Stand aber per Id neu.
  function standNachVorCheck(stand: Veranstaltung | undefined, vorCheckPerId: boolean) {
    if (vorCheckPerId) getVeranstaltungMock.mockResolvedValueOnce(offeneVeranstaltung);
    getVeranstaltungMock.mockResolvedValue(stand);
  }

  describe.each([
    ["addZeilenAction", hinzufuegen],
    ["createWalkInAction", neuAnlegen],
    ["removeZeileAction", zeileEntfernen],
    ["adjustVerzehrAction", verzehr],
    ["adjustVerzehrByTokenAction", verzehrPerToken],
    ["kassiereZeileAction", kassieren],
    ["createAuslageAction", auslageAnlegen],
    ["updateAuslageAction", auslageAendern],
    ["setAuslageStatusAction", auslageErstatten],
    ["removeAuslageAction", auslageLoeschen],
  ])("%s", (_name, action) => {
    it("should_reportClosed_when_closedMeanwhile", async () => {
      // AK1–AK6. Ohne Neurendern: es tauschte den offenen Dialog samt Meldung aus.
      standNachVorCheck(abgeschlossen, action !== verzehrPerToken);
      action.schreibenTrifftNichts();

      expect(await action.aufruf()).toEqual({ error: ABGESCHLOSSEN });
      expect(revalidatePathMock).not.toHaveBeenCalled();
    });

    it("should_reportNotFound_when_veranstaltungDeletedMeanwhile", async () => {
      standNachVorCheck(undefined, action !== verzehrPerToken);
      action.schreibenTrifftNichts();

      expect(await action.aufruf()).toEqual({ error: "Veranstaltung nicht gefunden." });
    });
  });

  it.each([
    ["removeZeileAction", zeileEntfernen, "Teilnehmerzeile nicht gefunden."],
    ["adjustVerzehrAction", verzehr, "Teilnehmerzeile nicht gefunden."],
    ["adjustVerzehrByTokenAction", verzehrPerToken, "Teilnehmerzeile nicht gefunden."],
    ["updateAuslageAction", auslageAendern, "Auslage nicht gefunden."],
    ["setAuslageStatusAction", auslageErstatten, "Auslage nicht gefunden."],
    ["removeAuslageAction", auslageLoeschen, "Auslage nicht gefunden."],
  ])(
    "should_reportMissingTarget_when_%sFindsVeranstaltungOffen",
    async (_name, action, meldung) => {
      // FS1: „abgeschlossen" erscheint nur, wenn die Veranstaltung wirklich abgeschlossen ist.
      action.schreibenTrifftNichts();

      expect(await action.aufruf()).toEqual({ error: meldung });
    },
  );

  it("should_reportMissingZeile_when_kassiereZeileActionFindsZeileRemoved", async () => {
    // spec-502 F2: Steht die Zeile noch da, ist es dagegen ein Konflikt (siehe kassiereZeileAction).
    getZeileMock.mockResolvedValueOnce(zeile);
    getZeileMock.mockResolvedValue(undefined);
    kassieren.schreibenTrifftNichts();

    expect(await kassieren.aufruf()).toEqual({ error: "Teilnehmerzeile nicht gefunden." });
    expect(revalidatePathMock).not.toHaveBeenCalled();
  });

  it("should_revalidateDetail_when_zeileRemovedMeanwhileByOtherDevice", async () => {
    // spec-369 FS3: die schon entfernte Zeile fällt aus der Liste.
    zeileEntfernen.schreibenTrifftNichts();

    await zeileEntfernen.aufruf();

    expect(revalidatePathMock).toHaveBeenCalledWith("/veranstaltung/v1");
  });

  it.each([
    ["addZeilenAction", hinzufuegen],
    ["createWalkInAction", neuAnlegen],
    ["createAuslageAction", auslageAnlegen],
  ])("should_reportClosed_when_%sRejectedAndReopenedMeanwhile", async (_name, action) => {
    // Beim Schreiben war sie abgeschlossen, beim Nachlesen schon wieder offen.
    action.schreibenTrifftNichts();

    expect(await action.aufruf()).toEqual({ error: ABGESCHLOSSEN });
  });
});
