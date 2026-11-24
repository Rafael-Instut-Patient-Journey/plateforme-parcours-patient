import { describe, expect, it } from "vitest";
import { userInputSchema } from "@/modules/auth/schemas";

const base = {
  role: "SOIGNANT" as const,
  discipline: "ONCOLOGIE" as const,
  name: "Dr Anne Exemple",
  email: "Anne.Exemple@Demo.test ",
  specialty: "Cardiologie",
  patientId: null,
  password: "motdepasse",
};

const firstError = (input: unknown) => {
  const result = userInputSchema.safeParse(input);
  return result.success ? null : result.error.issues[0];
};

describe("account creation schema", () => {
  it("accepts a staff account and normalises the e-mail", () => {
    const parsed = userInputSchema.parse(base);
    expect(parsed.email).toBe("anne.exemple@demo.test");
  });

  it("requires a name for staff accounts", () => {
    expect(firstError({ ...base, name: " " })).toMatchObject({
      path: ["name"],
      message: "Le nom est requis",
    });
  });

  it("requires a patient record, not a name, for patient accounts", () => {
    expect(firstError({ ...base, role: "PATIENT", name: "" })).toMatchObject({
      path: ["patientId"],
      message: "Choisissez le dossier patient",
    });
    expect(
      userInputSchema.safeParse({ ...base, role: "PATIENT", name: "", patientId: "pat_002" })
        .success,
    ).toBe(true);
  });

  it("requires the discipline of a soignant, not of other profiles", () => {
    expect(firstError({ ...base, discipline: null })).toMatchObject({
      path: ["discipline"],
      message: "Choisissez la discipline du soignant",
    });
    expect(
      userInputSchema.safeParse({ ...base, role: "COORDINATION", discipline: null }).success,
    ).toBe(true);
  });

  it("enforces a minimum password length and a valid role", () => {
    expect(firstError({ ...base, password: "court" })?.message).toBe("8 caractères minimum");
    expect(userInputSchema.safeParse({ ...base, role: "ADMIN" }).success).toBe(false);
  });
});
