# Identifier les patients par leur numéro de sécurité sociale : est-ce possible ?

Note de l'équipe Engagement, 16 décembre 2026. Nous ne sommes pas juristes : à
faire valider par le référent RGPD de l'Institut.

## Réponse courte

- **Pour le dossier du patient, oui.** C'est même la règle dans le secteur de la
  santé, sous une forme précise : l'identité nationale de santé (INS).
- **Pour se connecter ou créer son compte, non.** Nous le déconseillons, et
  l'application ne le fait pas.

## Pourquoi oui, dans le dossier

Les professionnels qui prennent en charge un patient doivent référencer ses
données de santé avec l'INS depuis le 1er janvier 2021 [1]. L'INS contient un
numéro (le NIR, ou un numéro d'attente) et cinq informations : nom de naissance,
prénoms, date de naissance, sexe, lieu de naissance.

Un numéro recopié depuis une carte Vitale ne suffit pas. Il faut [2] :

1. vérifier l'identité du patient avec une pièce fiable (carte d'identité,
   passeport…) ;
2. récupérer ou vérifier l'INS auprès du téléservice officiel INSi.

## Pourquoi non, pour la connexion

- **Le cadre légal est fermé.** En santé, collecter le numéro pour un usage ou
  par un acteur que le décret de 2019 ne prévoit pas est en principe interdit
  [3]. La page de la CNIL ne cite pas la connexion à un espace patient parmi les
  usages prévus.
- **Il n'identifie pas toujours une seule personne.** Le numéro utilisé pour les
  remboursements peut être partagé entre un parent et son enfant [2].
- **Tout le monde n'en a pas**, par exemple les bénéficiaires de l'AME [2].
- **Ce n'est pas un secret.** Il figure sur de nombreux papiers, révèle le sexe,
  le mois et l'année de naissance, et ne se change pas s'il fuite.

## Ce que fait l'application

Le patient crée son compte avec un lien personnel et sa date de naissance. Le
lien ne sert qu'une fois, expire, et se bloque après cinq dates fausses. Aucun
numéro de sécurité sociale n'est demandé ni enregistré.

## Si l'Institut veut l'INS dans le dossier

Le champ appartient à la fiche patient, donc à l'équipe **Agenda**. Il serait
saisi par l'accueil, jamais par le patient, et visible seulement des personnes
qui en ont besoin. Avant cela, il faut :

- un hébergement certifié HDS (Supabase et Vercel ne le sont pas) ;
- une analyse d'impact (AIPD) ;
- un accès au téléservice INSi.

**D'ici là, aucun vrai numéro dans l'application**, même pour un essai.

## Questions à poser à l'Institut

1. L'INS des patients est-elle déjà récupérée dans Instamed ou à l'Hôpital
   franco-britannique ?
2. L'Institut a-t-il accès au téléservice INSi ?
3. Qui est le référent RGPD, et peut-il valider cette note ?

## Sources

1. Agence du numérique en santé, [Référentiel INS](https://esante.gouv.fr/produits-services/referentiel-ins)
2. Agence du numérique en santé, [FAQ INS](https://prod-convergence.esante.gouv.fr/sites/default/files/media_entity/documents/ans_ins_faq-cpam_vf.pdf)
3. CNIL, [Le décret « cadre NIR » dans le champ de la santé](https://www.cnil.fr/fr/tout-savoir-sur-le-decret-cadre-nir-dans-le-champ-de-la-sante)
