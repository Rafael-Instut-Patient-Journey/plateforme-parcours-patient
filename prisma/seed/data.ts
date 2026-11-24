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
