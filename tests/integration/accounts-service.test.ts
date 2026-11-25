import { beforeAll, describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { db } from "@/lib/db";
import { BusinessError, NotFoundError } from "@/lib/errors";
import { createUser, listPatientsWithoutAccount, listUsers } from "@/modules/auth/accounts";
import { AccessDeniedError } from "@/modules/auth/errors";
import { verifyCredentials } from "@/modules/auth/service";
import { doctorMorel, patientCamille, secretary } from "../support/users";
import { resetDatabase } from "./helpers";

const doctorInput = {
  role: "SOIGNANT" as const,
  discipline: "ONCOLOGIE" as const,
  name: "Dr Anne Exemple",
  email: "anne.exemple@demo.test",
  specialty: "Cardiologie",
  patientId: null,
  password: "provisoire-2026",
};

beforeAll(resetDatabase);

describe("accounts — listing", () => {
  it("lists every account for the secretariat", async () => {
    const accounts = await listUsers(secretary);
    // 11 staff accounts and 5 patient accounts (the demo patient and 4 messaging patients).
    expect(accounts).toHaveLength(16);
    expect(accounts.some((a) => "passwordHash" in a)).toBe(false);
  });

  it("is refused to doctors and patients", async () => {
    await expect(listUsers(doctorMorel)).rejects.toThrow(AccessDeniedError);
    await expect(listUsers(patientCamille)).rejects.toThrow(AccessDeniedError);
    await expect(listPatientsWithoutAccount(doctorMorel)).rejects.toThrow(AccessDeniedError);
  });

  it("only offers active patients without an account", async () => {
    const candidates = await listPatientsWithoutAccount(secretary);
    expect(candidates.some((p) => p.id === "pat_001")).toBe(false);
    const archived = await db.patient.findMany({
      where: { archivedAt: { not: null } },
      select: { id: true },
    });
    expect(candidates.some((p) => archived.some((a) => a.id === p.id))).toBe(false);
    expect(candidates).toHaveLength(42 - 5);
  });
});

describe("accounts — creation", () => {
  it("creates a doctor account that can sign in, with a hashed password, and logs it", async () => {
    const { id } = await createUser(secretary, doctorInput);
    const stored = await db.user.findUniqueOrThrow({ where: { id } });
    expect(stored).toMatchObject({
      role: "SOIGNANT",
      discipline: "ONCOLOGIE",
      specialty: "Cardiologie",
      patientId: null,
    });
    expect(stored.passwordHash).not.toContain(doctorInput.password);
    expect((await verifyCredentials(doctorInput.email, doctorInput.password))?.id).toBe(id);

    const audit = await db.auditLog.findFirstOrThrow({ where: { action: "USER_CREATE" } });
    expect([audit.userId, audit.entityType, audit.entityId]).toEqual([secretary.id, "User", id]);
  });

  it("links a patient account to the record and names it after the patient", async () => {
    const [candidate] = await listPatientsWithoutAccount(secretary);
    const { id } = await createUser(secretary, {
      ...doctorInput,
      role: "PATIENT",
      name: "",
      specialty: "Ignorée",
      email: "nouveau.patient@patient.example",
      patientId: candidate.id,
    });
    const stored = await db.user.findUniqueOrThrow({ where: { id } });
    expect(stored).toMatchObject({
      role: "PATIENT",
      patientId: candidate.id,
      specialty: null,
      name: `${candidate.firstName} ${candidate.lastName}`,
    });
    expect((await listPatientsWithoutAccount(secretary)).some((p) => p.id === candidate.id)).toBe(
      false,
    );
  });

  it("refuses a duplicate e-mail and a second account for the same patient", async () => {
    await expect(createUser(secretary, doctorInput)).rejects.toThrow(
      "Cette adresse e-mail est déjà utilisée par un autre compte.",
    );
    await expect(
      createUser(secretary, {
        ...doctorInput,
        role: "PATIENT",
        email: "autre@patient.example",
        patientId: "pat_001",
      }),
    ).rejects.toThrow("Ce patient a déjà un compte.");
  });

  it("refuses an archived or unknown patient record", async () => {
    const archived = await db.patient.findFirstOrThrow({ where: { archivedAt: { not: null } } });
    const asPatient = { ...doctorInput, role: "PATIENT" as const, email: "x@patient.example" };
    await expect(createUser(secretary, { ...asPatient, patientId: archived.id })).rejects.toThrow(
      BusinessError,
    );
    await expect(createUser(secretary, { ...asPatient, patientId: "inconnu" })).rejects.toThrow(
      NotFoundError,
    );
  });

  it("validates input on the server", async () => {
    await expect(createUser(secretary, { ...doctorInput, password: "court" })).rejects.toThrow(
      ZodError,
    );
  });

  it("is refused to doctors and patients", async () => {
    const input = { ...doctorInput, email: "intrus@demo.test" };
    await expect(createUser(doctorMorel, input)).rejects.toThrow(AccessDeniedError);
    await expect(createUser(patientCamille, input)).rejects.toThrow(AccessDeniedError);
    expect(await db.user.count({ where: { email: "intrus@demo.test" } })).toBe(0);
  });
});
