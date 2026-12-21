// Every page address, defined once. Routes, menus and links all use these, so renaming a page
// is a one-line change that the typecheck follows everywhere.
export const paths = {
  home: "/",
  login: "/connexion",
  faq: "/faq",
  notifications: "/notifications",
  tasks: "/taches",
  patient: {
    home: "/patient",
    appointments: "/patient/rendez-vous",
    pathway: "/patient/parcours",
    questionnaires: "/patient/questionnaires",
    messages: "/patient/messages",
    /** Where the QR code at the entrance leads; the code is in the path so it survives logging in. */
    arrival: (code: string) => `/patient/arrivee/${code}`,
  },
  pro: {
    schedule: "/pro",
    home: "/pro/accueil",
    patients: "/pro/patients",
    patient: (patientId: string) => `/pro/patients/${patientId}`,
    /** The patient's file open on one of its tabs rather than on its summary. */
    patientPart: (patientId: string, part: "parcours" | "rendez-vous" | "messages") =>
      `/pro/patients/${patientId}#${part}`,
    report: (patientId: string) => `/pro/patients/${patientId}/compte-rendu`,
    pathways: "/pro/parcours",
    needs: "/pro/besoins",
    entryRequests: "/pro/demandes",
    lost: "/pro/perdus-de-vue",
    planning: "/pro/planning-partage",
    rooms: "/pro/salles",
    meetings: "/pro/reunions",
    groups: "/pro/seances-collectives",
    dashboard: "/pro/tableau-de-bord",
    concertation: "/pro/concertation",
  },
  reception: {
    board: "/accueil",
    patients: "/accueil/patients",
    callBacks: "/accueil/a-rappeler",
    waitlist: "/accueil/liste-attente",
    kiosk: "/accueil/borne",
    entryRequests: "/accueil/demandes",
    planning: "/accueil/planning",
    rooms: "/accueil/salles",
    meetings: "/accueil/salles/reunions",
    groups: "/accueil/seances-collectives",
    patient: (patientId: string) => `/accueil/patients/${patientId}`,
  },
  admin: {
    accounts: "/admin",
    faq: "/admin/faq",
    rooms: "/admin/salles",
    audit: "/admin/journal",
    dashboard: "/admin/tableau-de-bord",
  },
} as const;

/** Builders called with this give the router's parameter pattern, e.g. "/pro/patients/:patientId". */
export const PATIENT_ID_PARAM = ":patientId";
