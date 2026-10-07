/** Integration tests run against a dedicated database, never the demo one. */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  "postgresql://demo:demo@localhost:5432/parcours_patient_test?schema=public";
