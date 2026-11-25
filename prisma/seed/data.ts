// Données de référence 100 % fictives pour la démonstration.
// Téléphones : plage 06 39 98 xx xx réservée par l'ARCEP aux œuvres de fiction.
// E-mails : domaines réservés (.test, example) qui ne peuvent appartenir à personne.

import type { Dimension, Discipline, QuestionType } from "../../src/generated/prisma/enums";

export const DOCTORS = [
  {
    id: "usr_doc_morel",
    name: "Dr Claire Morel",
    email: "medecin@demo.test",
    discipline: "ONCOLOGIE" as Discipline,
    specialty: "Oncologie médicale",
    motives: ["Consultation de suivi", "Bilan trimestriel", "Point sur le traitement"],
  },
  {
    id: "usr_doc_besson",
    name: "Dr Julien Besson",
    email: "julien.besson@demo.test",
    discipline: "MEDECINE_GENERALE" as Discipline,
    specialty: "Médecine générale — soins de support",
    motives: ["Consultation soins de support", "Bilan de fatigue", "Consultation de suivi"],
  },
  {
    id: "usr_doc_haddad",
    name: "Dr Sarah Haddad",
    email: "sarah.haddad@demo.test",
    discipline: "NUTRITION" as Discipline,
    specialty: "Nutrition",
    motives: ["Consultation nutrition", "Suivi nutritionnel"],
  },
  {
    id: "usr_doc_lefevre",
    name: "Dr Thomas Lefèvre",
    email: "thomas.lefevre@demo.test",
    discipline: "DOULEUR" as Discipline,
    specialty: "Médecine de la douleur",
    motives: ["Consultation douleur", "Suivi douleur"],
  },
] as const;

/** Soignants of the other disciplines (V2: the care team is transdisciplinary). */
export const OTHER_SOIGNANTS = [
  {
    id: "usr_soi_petit",
    name: "Marion Petit",
    email: "marion.petit@demo.test",
    discipline: "PSYCHOLOGIE" as Discipline,
    specialty: "Psychologue clinicienne",
    motives: ["Entretien psychologique", "Suivi psychologique"],
    notes: [
      "Anxiété en diminution depuis le début du parcours. Poursuite des entretiens mensuels.",
      "Évoque des difficultés de sommeil ; exercices de respiration proposés.",
      "Moral plus stable, reprise de projets personnels.",
    ],
  },
  {
    id: "usr_soi_mercier",
    name: "Antoine Mercier",
    email: "antoine.mercier@demo.test",
    discipline: "ACTIVITE_PHYSIQUE" as Discipline,
    specialty: "Enseignant en activité physique adaptée",
    motives: ["Séance d'activité physique adaptée", "Bilan de condition physique"],
    notes: [
      "Séance bien tolérée. Progression sur l'endurance, à poursuivre deux fois par semaine.",
      "Fatigue en fin de séance : intensité réduite pour la semaine prochaine.",
      "Test de marche amélioré par rapport au bilan initial.",
    ],
  },
  {
    id: "usr_soi_roux",
    name: "Nadège Roux",
    email: "nadege.roux@demo.test",
    discipline: "SOPHROLOGIE" as Discipline,
    specialty: "Sophrologue",
    motives: ["Séance de sophrologie"],
    notes: [
      "Séance centrée sur la gestion de l'anxiété avant les examens.",
      "Bonne appropriation des exercices de relaxation à domicile.",
    ],
  },
] as const;

/** Coordinators of the care pathway (référentes du patient). */
export const COORDINATORS = [
  { id: "usr_coo_garnier", name: "Élise Garnier", email: "coordination@demo.test" },
  { id: "usr_coo_marchand", name: "Sophie Marchand", email: "sophie.marchand@demo.test" },
] as const;

/** Relatives to contact (fictitious). */
export const RELATIVES = [
  ["Conjoint", "Conjointe"],
  ["Fils", "Fille"],
  ["Frère", "Sœur"],
  ["Ami", "Amie"],
] as const;

export const SECRETARIES = [
  { id: "usr_sec_benali", name: "Nadia Benali", email: "secretariat@demo.test" },
  { id: "usr_sec_fontaine", name: "Lucas Fontaine", email: "lucas.fontaine@demo.test" },
] as const;

export const DEMO_PATIENT = {
  id: "pat_001",
  userId: "usr_pat_durand",
  firstName: "Camille",
  lastName: "Durand",
  email: "patient@demo.test",
  birthDate: "1974-05-14",
} as const;

export const FIRST_NAMES = [
  "Isabelle",
  "Philippe",
  "Nathalie",
  "Laurent",
  "Sophie",
  "Olivier",
  "Valérie",
  "Pascal",
  "Sandrine",
  "Christophe",
  "Catherine",
  "Stéphane",
  "Martine",
  "Thierry",
  "Véronique",
  "Éric",
  "Hélène",
  "François",
  "Brigitte",
  "Patrick",
  "Agnès",
  "Bruno",
  "Corinne",
  "Didier",
  "Florence",
  "Gilles",
  "Karine",
  "Marc",
  "Anne",
  "Jérôme",
  "Claire",
  "Nicolas",
  "Élodie",
  "Sébastien",
  "Aurélie",
  "Yannick",
  "Mireille",
  "Hervé",
  "Chantal",
  "Alain",
  "Inès",
  "Karim",
  "Léa",
  "Mathieu",
  "Fatima",
  "Rémi",
] as const;

export const LAST_NAMES = [
  "Bernard",
  "Petit",
  "Robert",
  "Richard",
  "Moreau",
  "Simon",
  "Laurent",
  "Michel",
  "Garcia",
  "David",
  "Bertrand",
  "Roux",
  "Vincent",
  "Fournier",
  "Girard",
  "Bonnet",
  "Dupont",
  "Lambert",
  "Fontaine",
  "Rousseau",
  "Blanc",
  "Guerin",
  "Muller",
  "Henry",
  "Roussel",
  "Nicolas",
  "Perrin",
  "Mathieu",
  "Clement",
  "Gauthier",
  "Dumont",
  "Lopez",
  "Mercier",
  "Leclerc",
  "Chevalier",
  "Brunet",
  "Meunier",
  "Barbier",
  "Arnaud",
  "Renard",
  "Benoit",
  "Colin",
  "Marchand",
  "Picard",
  "Caron",
  "Aubert",
] as const;

export type QuestionSeed = {
  label: string;
  type: QuestionType;
  dimension?: Dimension;
  options?: string[];
  required?: boolean;
};

export const SATISFACTION = {
  id: "qst_satisfaction",
  title: "Satisfaction après consultation",
  description:
    "Quelques questions sur votre dernière consultation. Vos réponses nous aident à améliorer l'accueil et l'accompagnement.",
  questions: [
    {
      label: "Comment évaluez-vous l'accueil reçu à votre arrivée ?",
      type: "LIKERT_5",
      dimension: "WELCOME",
    },
    {
      label: "Comment jugez-vous le temps d'attente avant votre consultation ?",
      type: "LIKERT_5",
      dimension: "WAITING",
    },
    {
      label: "Avez-vous eu le sentiment d'être écouté pendant la consultation ?",
      type: "LIKERT_5",
      dimension: "LISTENING",
    },
    {
      label: "Les informations qui vous ont été données étaient-elles claires ?",
      type: "LIKERT_5",
      dimension: "INFORMATION",
    },
    {
      label: "Quelle est la probabilité que vous recommandiez l'institut à un proche ?",
      type: "NPS_0_10",
    },
    {
      label: "Souhaitez-vous ajouter un commentaire ?",
      type: "FREE_TEXT",
      required: false,
    },
  ] satisfies QuestionSeed[],
};

export const SUPPORT_OPTIONS = [
  "Consultations médicales",
  "Nutrition",
  "Activité physique adaptée",
  "Soutien psychologique",
  "Ateliers bien-être",
];

export const CONTACT_OPTIONS = ["Téléphone", "E-mail", "SMS"];

export const JOURNEY = {
  id: "qst_journey",
  title: "Expérience du parcours de soins",
  description:
    "Votre regard sur l'ensemble de votre parcours : coordination, accessibilité et soutien.",
  questions: [
    {
      label:
        "La coordination entre les professionnels qui vous suivent vous paraît-elle satisfaisante ?",
      type: "LIKERT_5",
      dimension: "COORDINATION",
    },
    {
      label: "Est-il facile d'obtenir un rendez-vous ou de joindre l'équipe ?",
      type: "LIKERT_5",
      dimension: "ACCESSIBILITY",
    },
    {
      label: "Vous sentez-vous soutenu dans votre parcours ?",
      type: "LIKERT_5",
      dimension: "SUPPORT",
    },
    {
      label: "Quels accompagnements vous ont été les plus utiles ?",
      type: "MULTI_CHOICE",
      options: SUPPORT_OPTIONS,
      required: false,
    },
    {
      label: "Par quel moyen préférez-vous être contacté ?",
      type: "SINGLE_CHOICE",
      options: CONTACT_OPTIONS,
    },
    {
      label: "Un commentaire sur votre parcours ?",
      type: "FREE_TEXT",
      required: false,
    },
  ] satisfies QuestionSeed[],
};

export const WORKSHOPS_DRAFT = {
  id: "qst_workshops",
  title: "Évaluation des ateliers bien-être",
  description: "Brouillon en préparation pour les ateliers du trimestre prochain.",
  questions: [
    {
      label: "À quel atelier avez-vous participé ?",
      type: "SINGLE_CHOICE",
      options: ["Sophrologie", "Yoga doux", "Art-thérapie", "Cuisine santé"],
    },
    { label: "L'atelier a-t-il répondu à vos attentes ?", type: "LIKERT_5", dimension: "SUPPORT" },
    { label: "Qu'aimeriez-vous améliorer ?", type: "FREE_TEXT", required: false },
  ] satisfies QuestionSeed[],
};

export const COMMENTS = {
  positive: [
    "Accueil chaleureux et équipe très attentive.",
    "Le médecin a pris le temps de répondre à toutes mes questions.",
    "Je me suis senti écouté, merci à toute l'équipe.",
    "Explications claires sur la suite de mon parcours.",
    "Très bonne prise en charge, ponctualité appréciée.",
    "Un lieu apaisant, on s'y sent bien accueilli.",
    "Consultation rassurante et bienveillante.",
    "Secrétariat disponible et souriant.",
  ],
  neutral: [
    "Bonne consultation dans l'ensemble, un peu d'attente.",
    "Informations utiles, j'aurais aimé un document écrit pour m'en souvenir.",
    "Correct, mais la salle d'attente était très pleine.",
    "Consultation un peu rapide à mon goût.",
    "L'accès au bâtiment pourrait être mieux indiqué.",
  ],
  negative: [
    "Attente trop longue sans information sur le retard.",
    "Près d'une heure d'attente, personne ne nous a prévenus.",
    "J'ai eu du mal à obtenir des réponses à mes questions.",
    "Rendez-vous décalé au dernier moment, c'était compliqué pour moi.",
    "Manque d'information sur les prochaines étapes.",
  ],
  journey: [
    "La coordination entre les différents intervenants est très fluide.",
    "Les séances d'activité physique adaptée m'aident beaucoup.",
    "J'aimerais un interlocuteur unique pour mes questions.",
    "Difficile de joindre l'équipe par téléphone certains jours.",
    "Le soutien psychologique a été précieux.",
    "Je me sens accompagné à chaque étape.",
    "Les informations circulent parfois mal entre les deux instituts.",
  ],
};

export const NOTES = [
  "Bonne tolérance globale. Poursuite de l'activité physique adaptée deux fois par semaine.",
  "Fatigue en légère diminution. Conseils de fractionnement des activités de la journée.",
  "Douleurs bien contrôlées. Pas de modification du traitement.",
  "Point nutritionnel : apports satisfaisants, poids stable.",
  "Projet de reprise progressive de l'activité professionnelle évoqué.",
  "Sommeil perturbé, proposition de l'atelier de sophrologie.",
  "Tension stable. Prochain bilan dans trois mois.",
  "Échange sur les objectifs du parcours, questionnaire de suivi à transmettre.",
];

export const FAQ: {
  name: string;
  items: { question: string; answer: string; published?: boolean }[];
}[] = [
  {
    name: "Venir à l'institut",
    items: [
      {
        question: "Quels sont les horaires d'ouverture ?",
        answer:
          "Les instituts vous accueillent du lundi au vendredi, de 8 h 30 à 18 h. Le secrétariat répond au téléphone aux mêmes horaires.",
      },
      {
        question: "Que dois-je apporter lors de ma première consultation ?",
        answer:
          "Merci de vous munir de votre carte Vitale, d'une pièce d'identité, de vos derniers comptes rendus et de la liste de vos traitements en cours.",
      },
      {
        question: "Comment signaler mon arrivée ?",
        answer:
          "Présentez-vous à l'accueil : le secrétariat enregistre votre arrivée et vous indique la salle d'attente. Le médecin vous appellera dès qu'il sera disponible.",
      },
    ],
  },
  {
    name: "Rendez-vous",
    items: [
      {
        question: "Comment prendre ou déplacer un rendez-vous ?",
        answer:
          "Contactez le secrétariat par téléphone ou lors de votre passage. Votre prochain rendez-vous s'affiche ensuite sur la page d'accueil de votre espace.",
      },
      {
        question: "Que faire si je suis en retard ?",
        answer:
          "Prévenez le secrétariat dès que possible. Nous ferons notre possible pour vous recevoir, éventuellement après les patients déjà présents.",
      },
      {
        question: "Puis-je venir accompagné ?",
        answer: "Oui, un proche peut vous accompagner en consultation si vous le souhaitez.",
      },
    ],
  },
  {
    name: "Mon accompagnement",
    items: [
      {
        question: "Quels soins de support sont proposés ?",
        answer:
          "Selon vos besoins : nutrition, activité physique adaptée, prise en charge de la douleur, soutien psychologique et ateliers bien-être. Parlez-en avec votre médecin.",
      },
      {
        question: "À quoi servent les mesures de suivi ?",
        answer:
          "Poids, tension, fatigue, douleur ou activité physique : ces repères aident l'équipe à adapter votre accompagnement. Vous les retrouvez dans « Mon suivi ».",
      },
    ],
  },
  {
    name: "Questionnaires et données",
    items: [
      {
        question: "Pourquoi reçois-je des questionnaires ?",
        answer:
          "Ils mesurent votre satisfaction et votre expérience. Les réponses sont analysées de façon globale pour améliorer l'accueil et l'organisation.",
      },
      {
        question: "Mes réponses sont-elles confidentielles ?",
        answer:
          "Les tableaux de bord n'affichent que des résultats agrégés, jamais votre nom. Seuls le secrétariat et vos médecins peuvent consulter vos réponses individuelles.",
      },
      {
        question: "Puis-je interrompre un questionnaire ?",
        answer:
          "Oui. Vos réponses sont enregistrées au fur et à mesure : vous reprendrez là où vous vous êtes arrêté.",
      },
      {
        question: "Comment accéder à mon dossier médical ?",
        answer: "Réponse en cours de rédaction avec la direction médicale.",
        published: false,
      },
    ],
  },
];

// ─── V2 : parcours (phase 9) ─────────────────────────────────────────────────

const FEELING = ["Très mal", "Plutôt mal", "Moyennement", "Plutôt bien", "Très bien"];
const FREQUENCY = ["Jamais", "Rarement", "Parfois", "Souvent", "Toujours"];

/** Quality-of-life scale (own wording, fictitious; higher is better). */
export const QUALITY_OF_LIFE = {
  id: "qst_qualite_vie",
  title: "Qualité de vie",
  description:
    "Huit questions sur votre quotidien au cours de la dernière semaine. Rempli au début du parcours, à chaque bilan et à la fin.",
  questions: [
    "Cette semaine, comment s'est passé votre quotidien ?",
    "Comment avez-vous dormi ?",
    "Comment vous sentez-vous physiquement ?",
    "Comment se passent vos repas et votre appétit ?",
    "Comment arrivez-vous à faire vos activités habituelles ?",
    "Comment vivez-vous la douleur ou l'inconfort au quotidien ?",
    "Comment se passent vos relations avec vos proches ?",
    "Dans l'ensemble, comment vous sentez-vous ?",
  ].map((label) => ({ label, type: "LIKERT_5" as QuestionType, options: FEELING })),
};

/** Psychological well-being scale (own wording, fictitious; higher is better). */
export const WELL_BEING = {
  id: "qst_bien_etre",
  title: "Bien-être psychologique",
  description:
    "Six affirmations sur la semaine écoulée : indiquez à quelle fréquence elles vous correspondent.",
  questions: [
    "Cette semaine, j'ai pu me détendre.",
    "J'ai réussi à gérer mes inquiétudes.",
    "J'ai pris plaisir aux choses que j'aime.",
    "J'ai gardé confiance en l'avenir.",
    "J'ai pu parler de ce que je ressens à quelqu'un.",
    "Mes pensées m'ont laissé trouver le sommeil.",
  ].map((label) => ({ label, type: "LIKERT_5" as QuestionType, options: FREQUENCY })),
};

export const REFERRERS = {
  FONDATEUR: [
    { name: "Dr Hélène Vasseur", organisation: "Institut Rafaël" },
    { name: "Dr Marc Lemoine", organisation: "Institut Rafaël" },
  ],
  MEDECIN_PARTENAIRE: [
    { name: "Dr Anne Collin", organisation: "Hôpital franco-britannique" },
    { name: "Dr Paul Renard", organisation: "Hôpital franco-britannique" },
  ],
  SITE_WEB: [{ name: "Formulaire du site web", organisation: null }],
} as const;

/** Objective proposed for each need (co-built with the patient). */
export const OBJECTIVES_BY_NEED = {
  ANXIETE: "Mieux gérer l'anxiété liée aux traitements",
  TABAC: "Arrêter le tabac avant la chirurgie",
  DOULEUR: "Réduire la douleur au quotidien",
  DENUTRITION: "Retrouver un poids stable et une alimentation suffisante",
  PERTE_MUSCULAIRE: "Reprendre de la force musculaire",
  FATIGUE: "Reprendre une activité physique régulière malgré la fatigue",
  AUTRE: "Améliorer le sommeil",
} as const;

export const REVIEW_TEXTS = {
  INITIAL: [
    "Bilan d'entrée réalisé en hôpital de jour. Évaluations nutrition, activité physique et psychologie concordantes. Objectifs fixés avec le patient, soins proposés et acceptés.",
    "Premier bilan : fatigue importante et appétit diminué. Le patient souhaite commencer par l'activité physique adaptée et la nutrition. Charte signée.",
  ],
  SUIVI: [
    "Situation stable. Le patient est satisfait de son suivi en nutrition ; l'activité physique est maintenue deux fois par semaine.",
    "Fatigue en baisse depuis le dernier bilan. Ajustement du rythme des séances d'activité physique.",
    "Moral meilleur, sommeil encore perturbé : proposition d'un accompagnement en sophrologie.",
    "Difficultés à venir aux rendez-vous en raison des traitements : on maintient les soins en espaçant les séances.",
  ],
  FINAL: [
    "Bilan final : objectifs atteints pour l'essentiel. Le patient se sent autonome et poursuivra l'activité physique en club.",
    "Fin de parcours. Amélioration nette de la qualité de vie ; orientation vers une association de patients pour la suite.",
  ],
  FEEDBACK: [
    "Apprécie beaucoup l'activité physique adaptée ; les horaires des séances sont parfois difficiles.",
    "Les consultations de nutrition sont d'une grande aide ; souhaite continuer.",
    "Apprécie de pouvoir parler à la psychologue, demande un rythme mensuel.",
    "Parcours jugé rassurant ; souhaiterait des rendez-vous regroupés le même jour.",
  ],
  INTERRUPTED: ["Déménagement hors de la région", "Hospitalisation prolongée"],
} as const;

/** People who asked to join recently (fictitious) — referrals still open. */
export const NEW_REFERRALS = [
  {
    firstName: "Bernard",
    lastName: "Aubert",
    channel: "FONDATEUR",
    status: "A_TRAITER",
    urgent: true,
    needs: ["TABAC", "ANXIETE"],
    days: 1,
  },
  {
    firstName: "Lucie",
    lastName: "Morin",
    channel: "MEDECIN_PARTENAIRE",
    status: "A_TRAITER",
    urgent: false,
    needs: ["DENUTRITION", "FATIGUE"],
    days: 3,
  },
  {
    firstName: "Yannick",
    lastName: "Perrot",
    channel: "MEDECIN_PARTENAIRE",
    status: "A_TRAITER",
    urgent: false,
    needs: ["PERTE_MUSCULAIRE"],
    days: 5,
  },
  {
    firstName: "Agnès",
    lastName: "Faure",
    channel: "SITE_WEB",
    status: "EN_COMMISSION",
    urgent: false,
    needs: ["ANXIETE"],
    days: 8,
  },
  {
    firstName: "Damien",
    lastName: "Guillot",
    channel: "SITE_WEB",
    status: "EN_COMMISSION",
    urgent: false,
    needs: ["DOULEUR", "FATIGUE"],
    days: 12,
  },
  {
    firstName: "Chantal",
    lastName: "Rolland",
    channel: "SITE_WEB",
    status: "EN_COMMISSION",
    urgent: false,
    needs: ["AUTRE"],
    days: 15,
  },
  {
    firstName: "Rémi",
    lastName: "Carpentier",
    channel: "SITE_WEB",
    status: "REFUSEE",
    urgent: false,
    needs: ["AUTRE"],
    days: 30,
  },
] as const;

/** Accepted recently: pathway open, day-hospital assessment to come (new patient records). */
export const HDJ_PENDING = [
  {
    id: "pat_041",
    firstName: "Sylvie",
    lastName: "Barbier",
    institute: "RAFAEL",
    needs: ["FATIGUE", "DENUTRITION"],
    session: 0,
    convoked: true,
    urgent: false,
  },
  {
    id: "pat_042",
    firstName: "Gérard",
    lastName: "Leclerc",
    institute: "HARTMANN",
    needs: ["DOULEUR"],
    session: 1,
    convoked: false,
    urgent: false,
  },
  {
    id: "pat_043",
    firstName: "Mireille",
    lastName: "Adam",
    institute: "SHAPTAL",
    needs: ["ANXIETE", "TABAC"],
    session: null,
    convoked: false,
    urgent: true,
  },
  {
    id: "pat_044",
    firstName: "Thomas",
    lastName: "Royer",
    institute: "RAFAEL",
    needs: ["PERTE_MUSCULAIRE"],
    session: null,
    convoked: false,
    urgent: false,
  },
] as const;

/** Discipline reports entered with their normed scores (phase 11), fictional. */
export const DISCIPLINE_REPORTS: Record<Discipline, { initial: string; followUp: string }> = {
  ONCOLOGIE: {
    initial:
      "Évaluation de l'état général en début de parcours. Tolérance des traitements correcte, fatigue au premier plan.",
    followUp:
      "État général stable, reprise progressive des activités du quotidien. Poursuite des soins de support.",
  },
  MEDECINE_GENERALE: {
    initial:
      "Point global en début de parcours : comorbidités suivies, traitements habituels revus avec le patient.",
    followUp:
      "Évolution favorable, pas d'événement intercurrent. Coordination avec l'équipe maintenue.",
  },
  NUTRITION: {
    initial:
      "Évaluation nutritionnelle initiale : apports insuffisants depuis les traitements. Conseils d'enrichissement remis.",
    followUp:
      "Appétit en amélioration, poids stabilisé. Poursuite des conseils et du suivi mensuel.",
  },
  PSYCHOLOGIE: {
    initial:
      "Premier entretien psychologique : anxiété liée aux traitements, sommeil perturbé. Ressources personnelles identifiées.",
    followUp:
      "Anxiété en baisse, meilleure gestion des moments difficiles. Poursuite des entretiens espacés.",
  },
  ACTIVITE_PHYSIQUE: {
    initial:
      "Évaluation de la condition physique : endurance et force diminuées. Programme progressif de deux séances par semaine.",
    followUp:
      "Progression nette de l'endurance, séances bien tolérées. Autonomie encouragée entre les séances.",
  },
  DOULEUR: {
    initial:
      "Consultation douleur : douleurs aux extrémités, composante neuropathique à surveiller. Adaptation du traitement.",
    followUp: "Douleurs mieux contrôlées, sommeil amélioré. Réévaluation dans deux mois.",
  },
  SOPHROLOGIE: {
    initial:
      "Première séance : stress important, difficultés d'endormissement. Exercices de respiration proposés.",
    followUp:
      "Exercices pratiqués à domicile, stress perçu en baisse. Poursuite des séances de groupe.",
  },
};

/** Messages written by patients to their care team (phase 12), fictional. */
export const PATIENT_MESSAGES = [
  "Bonjour, je ressens des fourmillements dans les mains depuis quelques jours. Dois-je en parler avant ma prochaine séance ?",
  "Bonjour, je n'ai pas pu venir à mon rendez-vous de mardi. Pouvez-vous m'en proposer un autre ?",
  "Bonjour, l'appétit revient doucement. Puis-je reprendre les compléments que l'on m'avait conseillés ?",
  "Bonjour, est-il possible de participer à l'atelier de sophrologie le jeudi plutôt que le mardi ?",
  "Bonjour, j'ai bien reçu le questionnaire, je le remplirai ce soir. Merci pour votre suivi.",
  "Bonjour, je dors mal depuis la reprise du traitement. Avez-vous des conseils en attendant mon rendez-vous ?",
];

export const STAFF_REPLIES = [
  "Bonjour, merci pour votre message. Nous en parlerons lors de votre prochaine consultation ; d'ici là, n'hésitez pas à nous écrire si cela s'aggrave.",
  "Bonjour, c'est noté. Le secrétariat va vous recontacter pour fixer un nouveau rendez-vous.",
  "Bonjour, oui, vous pouvez les reprendre comme indiqué lors de la consultation. Bonne continuation.",
  "Bonjour, je transmets votre demande à l'équipe et reviens vers vous rapidement.",
];

export const THANKS = "Merci beaucoup pour votre réponse.";

/** Questions brought to the weekly multidisciplinary meeting, and decisions. */
export const RCT_REASONS = [
  "Adapter le programme d'activité physique à la reprise de la chimiothérapie ?",
  "Perte de poids persistante malgré les conseils : renforcer le suivi nutritionnel ?",
  "Anxiété importante avant les examens : proposer un suivi psychologique plus rapproché ?",
  "Douleurs neuropathiques en hausse : avis sur l'adaptation du traitement et des soins de support.",
  "Fatigue majeure : faut-il alléger le programme de soins pendant un mois ?",
  "Fin de parcours prévue : préparer le bilan final et le relais en ville.",
];

export const RCT_DECISIONS = [
  "Programme d'activité physique allégé pendant quatre semaines, puis réévaluation.",
  "Consultation diététique toutes les deux semaines et compléments nutritionnels oraux.",
  "Entretiens psychologiques hebdomadaires pendant un mois ; ateliers de sophrologie proposés.",
  "Avis du médecin de la douleur sous quinze jours ; poursuite de l'activité physique adaptée.",
  "Maintien des soins actuels, point avec la coordinatrice au prochain bilan.",
  "Bilan final programmé ; courrier de relais au médecin traitant.",
];
