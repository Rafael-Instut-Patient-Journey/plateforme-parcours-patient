> Export du Google Doc partagé de l'équipe (état au 2 décembre 2026). Le Google Doc reste la référence ; ce fichier est une copie de travail.

| AI CLINIC × INSTITUT RAFAËL RÉPARTITION DU TRAVAIL Organisation des équipes et tâches par étape du parcours patient 25 NOVEMBRE 2026 · INSTITUT RAFAËL · ÉQUIPE AI CLINIC |
| :---- |

# 01 LES SEPT FONCTIONS

Chaque fonction répond à une question sur les données d'une autre équipe. L'équipe propriétaire des données l'écrit ; les autres se contentent de l'appeler.

| Fonction | Propriétaire | À quoi elle répond | Qui l'appelle, par exemple |
| :---- | :---- | :---- | :---- |
| **is in care team** | Soins | Ce professionnel fait-il partie de l'équipe soignante de ce patient ? Oui ou non. C'est vérifié avant d'afficher toute donnée clinique. | Toutes les équipes, avant d'afficher les données cliniques d'un patient |
| **patient info** | Agenda | Qui est le patient : nom, date de naissance, coordonnées (données administratives uniquement). | Soins (dossier patient), Engagement (page d'accueil du patient) |
| **appointments for patient** | Agenda | Les rendez-vous passés et à venir du patient, avec leur statut (réservé, arrivé, annulé, manqué). | Soins (dossier patient), Engagement (détection des perdus de vue, page d'accueil) |
| **pathway summary** | Soins | Où en est le patient dans son parcours de soins : étape en cours, prochaine revue, coordinateur. | Agenda (panneau des rendez-vous), Engagement (page d'accueil) |
| **scores** | Engagement | Les résultats du patient aux questionnaires et leur évolution dans le temps. | Soins (dossier patient, revues) |
| **has signed charter** | Engagement | Le patient a-t-il signé la charte patient ? Oui ou non. | Agenda (accueil), Soins |
| **send notification** | L'équipe propriétaire des notifications (le binôme d'intégration dans l'option 01\) | Envoie un message à un patient ou à un professionnel. L'appelant indique à qui et quoi ; le propriétaire décide comment le message est délivré. | Agenda (rappels de rendez-vous), Soins (alertes de revue) |

# 02 TROIS ÉQUIPES DE TROIS PLUS UN BINÔME D'INTÉGRATION

Chaque domaine métier est confié à une équipe de trois (responsable, backend, frontend). Une quatrième équipe de deux personnes prend en charge tout ce qui permet aux éléments de s'assembler : données de démo, test du parcours complet, environnement de démo, notifications et tâches planifiées.

 

| Équipe | Personnes | Responsabilités (données, backend, écrans) | Objectifs (partie de la plateforme) | Membres |
| :---- | :---- | :---- | :---- | :---- |
| **Agenda** | 4 | Dossiers patients, rendez-vous avec règles de réservation, statuts, plannings des praticiens et des salles, tableau du jour de l'accueil, arrivées et salle d'attente ; le panneau des rendez-vous sur chaque page | Créer l'espace secrétariat et coordination : inscription des patients, prise de rendez-vous, plannings des praticiens et des salles, accueil le jour du rendez-vous et salle d'attente | Téo Group |
| **Soins** | 4 | Équipe soignante, parcours créé à l'admission, revues, besoins signalés, clôture ; le dossier patient pour les professionnels ; le panneau du parcours sur les pages du patient | Créer l'espace soignant (médecins, praticiens, coordinatrice) : suivi du parcours de soins de l'admission à la clôture, dossier patient et messagerie patients / soignants | Raphael Group |
| **Engagement** | 3 | Moteur de questionnaires (versions, calcul des scores, règles de planification), alertes sur les scores préoccupants, évolution des scores par patient, détection des perdus de vue, accueil du patient et charte, indicateurs et tableau de bord, FAQ, page d'accueil du patient | Créer l'espace patient (page d'accueil, questionnaires, FAQ) et la partie pilotage de l'espace admin : tableau de bord de satisfaction et de qualité de vie, gestion de la FAQ | Chris Group |
| **Intégration et services partagés** |  | Données de démo, test de bout en bout de tout le parcours, environnement de démo, vérification d'intégration hebdomadaire ; notifications (in-app, e-mail, SMS), tâches planifiées, exports | Assembler tous les modules en une seule application : services communs (notifications, tâches planifiées, exports), données et environnement de démo, test du parcours complet | ça sera fait à la fin |

 

## 

## 

## 

## Qui fait quoi

| \# | Équipe | Rôle dans l'équipe | Rôle transverse |
| :---- | :---- | :---- | :---- |
| **1** | Agenda | Responsable du domaine : priorités, partie Agenda de la spécification, revues | Administrateur de base de données |
| **2** | Agenda | Backend : règles de réservation, statuts, plannings | DevOps (CI, déploiement) |
| **3** | Agenda | Frontend : tableau de l'accueil, inscription, réservation | — |
| **4** | Soins | Responsable du domaine : priorités, partie Soins de la spécification, revues | Architecte |
| **5** | Soins | Backend : parcours, revues, besoins, équipe soignante | Sécurité et RGPD |
| **6** | Soins | Frontend : dossier patient, pages coordinateur et praticien | Liaison avec l'Institut |
| **7** | Engagement | Responsable du domaine : priorités, partie Engagement de la spécification, revues | Designer UI/UX |
| **8** | Engagement | Backend : moteur de questionnaires, calcul des scores, alertes, accueil du patient | Coordination (point hebdomadaire) |
| **9** | Engagement | Frontend : portail patient, questionnaires, tableau de bord, FAQ | Démo et documentation |
| **10** | Intégration | Intégration et qualité : données de démo, test du parcours, environnement de démo | Qualité (définition du « terminé ») |
| **11** | Intégration | Services partagés : notifications, tâches planifiées, exports | Accessibilité et traductions |

 

## Dépendances entre équipes

* Les équipes n'accèdent aux données des autres qu'à travers les sept fonctions.  
* Agenda et Soins appellent la fonction d'envoi de notification ; le binôme gère la façon dont les messages sont délivrés.  
* Au sein d'une équipe, backend et frontend se coordonnent chaque jour : c'est normal, ils travaillent côte à côte.

## Points forts

* Le binôme exécute le parcours complet chaque jour dès la semaine 1, ce qui fait apparaître tôt les problèmes d'intégration.  
* Chaque équipe de domaine a la même composition (3 personnes), ce qui est simple à expliquer et équitable.  
* La démo fonctionne toujours : les données de démo et les tests de parcours existent dès le premier jour.

## Points faibles

* Le binôme doit s'en tenir strictement aux éléments partagés, sinon il devient un goulot d'étranglement.  
* La personne 3 n'a pas de rôle transverse ; on peut lui en attribuer un plus tard si besoin (par exemple, appui sur les données de démo).

## Idéal quand

Nous avons une échéance ferme et beaucoup de monde, et le plus grand risque est que les éléments ne s'assemblent pas à la fin.

## Score

| Critère | Score (sur 5\) |
| :---- | :---- |
| **Indépendance entre les équipes** | ●●●●● |
| **Charge de travail équitable** | ●●●●● |
| **Facile à comprendre** | ●●●●○ |
| **Compatible avec le 10 décembre** | ●●●●● |

# 

# 

# 03 RÉPARTITION DES TÂCHES PAR ÉTAPE DU PARCOURS

Pour chaque étape du parcours patient décrite dans les comptes rendus du 19 et du 23 novembre 2026 : l'équipe responsable, l'espace de l'application concerné et les tâches à réaliser. La messagerie commune patients / soignants, demandée par l'Institut, est confiée à l'équipe Soins, avec l'appui du binôme d'intégration pour les notifications.

| Étape du parcours (selon les comptes rendus) | Équipe | Espace de l'app | Tâches à faire |
| :---- | :---- | :---- | :---- |
| **1\. Entrée dans le parcours.** Les demandes arrivent à la secrétaire par trois canaux : les fondateurs, les médecins partenaires de l'Hôpital franco-britannique (HFB), le site web (examiné par une commission) | **Agenda** (dossier patient) | Secrétariat | Créer le formulaire du dossier patient (identité, coordonnées, médecin adresseur, canal d'entrée) Ajouter un statut à la demande : reçue / en commission / acceptée / refusée Permettre de joindre le dossier médical initial envoyé par l'oncologue Développer une barre de recherche de patient (plutôt qu'une longue liste) |
| **2\. Convocation à l'HDJ.** La secrétaire convoque par téléphone et par e-mail. Le planning HDJ est tenu dans un Google Sheet (trois demi-journées par semaine à l'HFB) | **Agenda** (rendez-vous, plannings des salles) \+ **Intégration** (e-mail ou SMS de convocation) | Secrétariat | **Agenda :** Créer les créneaux HDJ récurrents (3 demi-journées/semaine, lieu HFB) Permettre d'inscrire un patient sur un créneau HDJ, en gérant le nombre de places Développer la vue du planning HDJ pour remplacer le Google Sheet **Intégration :** Rédiger le modèle d'e-mail ou de SMS de convocation Automatiser l'envoi au moment de la réservation |
| **3a. Journée HDJ (environ 2 h).** Questionnaire QLQ-C30, aujourd'hui sur Easystat | **Engagement** (moteur de questionnaires, scores) | Patient | Intégrer le QLQ-C30 (version initiale) dans le moteur de questionnaires Programmer le calcul des scores (échelles de 0 à 100\) Permettre au patient de remplir seul, ou avec la secrétaire ou la coordinatrice Afficher le résultat dans le dossier pour la coordinatrice Vérifier la licence EORTC avec l'Institut |
| **3b. Journée HDJ.** Bilans du coach, du nutritionniste et du psy, chacun avec un score. La coordinatrice les recopie ensuite dans son propre compte rendu | **Soins** (dossier partagé : chaque soignant saisit son bilan une seule fois) | Praticien | Récupérer auprès des soignants la structure de leur bilan Créer un formulaire de bilan par spécialité, avec un score et des notes libres Rendre les bilans visibles directement par la coordinatrice, sans recopie Restreindre l'accès aux bilans aux membres de l'équipe soignante |
| **3c. Journée HDJ.** Consultation initiale : objectifs, liste des soins co-construite, bilan d'évaluation | **Soins** (parcours ouvert à l'admission, équipe soignante) | Coordinatrice | Développer l'écran de consultation initiale selon la structure du bilan (civilité, antécédents, activité, profession, enfants, historique de la maladie) Ajouter la saisie des objectifs Créer le catalogue des soins de l'Institut (qui remplace le document Drive) pour choisir la liste avec le patient Générer automatiquement l'équipe soignante à partir des soins choisis |
| **3d. Journée HDJ.** Signature de la charte : consentements pour la recherche anonyme, pour le partage des comptes rendus en RCT, pour l'utilisation des logiciels | **Engagement** (accueil du patient et charte) | Patient | Créer l'écran de charte avec les 3 consentements séparés Enregistrer la date et la version acceptée Lier le consentement « recherche » à l'entrée dans les indicateurs anonymes Ouvrir automatiquement le compte patient à la signature |
| **3e. Journée HDJ.** La coordinatrice pose le rendez-vous de suivi à 2-3 mois | **Soins** appelle une fonction d'**Agenda** | Coordinatrice | **Agenda :** Développer la fonction partagée « créer un rendez-vous » **Soins :** Ajouter un bouton « poser le suivi » sur l'écran de consultation, avec une date proposée à \+2-3 mois |
| **4\. Le lendemain.** La secrétaire reçoit le PDF, l'enregistre dans le logiciel de l'HFB (facturation), le transmet au médecin, puis appelle le patient pour le 1er rendez-vous de chaque soin. Les patients injoignables vont dans le « tableau de l'enfer » | **Agenda** (réservation, vue de plusieurs soignants) \+ **Intégration** (export pour l'HFB, puisqu'il n'y aura pas de connexion avec l'hôpital) | Secrétariat | **Agenda :** Générer automatiquement la liste « soins à planifier » après la consultation Développer un calendrier qui affiche et filtre plusieurs soignants sur un même écran (inspiré d'Instamed) Créer le suivi des appels : appelé / injoignable / à rappeler (pour remplacer le « tableau de l'enfer ») **Intégration :** Développer l'export PDF du dossier HDJ pour l'HFB et pour le médecin |
| **5\. Les séances de soins.** Le soignant et le patient fixent ensemble les séances suivantes. Chaque séance a un statut : venu, annulé en prévenant, absent | **Agenda** (statuts, panneau « rendez-vous » sur chaque page) | Praticien / patient | Permettre au praticien de prendre un rendez-vous depuis son planning Ajouter les statuts : prévu / venu / annulé en prévenant / absent sans prévenir (au lieu de supprimer le rendez-vous) Afficher le panneau « rendez-vous » sur les pages patient et praticien Créer une vue de tous les rendez-vous d'un patient, regroupés par jour Attribuer une couleur par type de rendez-vous (suivi, bilan, sur place, téléphone) |
| Chaque séance donne un compte rendu. La RCT hebdomadaire sert d'échange entre soignants | **Soins** (dossier patient pour les professionnels, besoins signalés) | Praticien → coordinatrice | Créer le formulaire de compte rendu de séance (score normé \+ notes libres) Développer le fil chronologique du dossier patient Ajouter un bouton « signaler un besoin » vers la coordinatrice Créer une vue « patients à discuter en RCT », affichée seulement si le consentement est donné |
| Un patient ne vient plus : aujourd'hui, rien ne le signale | **Engagement** (détection des perdus de vue) \+ **Intégration** (rappel au soignant, tâche planifiée) | Coordinatrice / praticien | **Engagement :** Définir la règle de détection (seuil d'absences à confirmer avec l'Institut) Créer la liste des patients à rappeler, triée par priorité Ajouter le statut « perdu de vue » **Intégration :** Programmer une tâche quotidienne qui applique la règle Envoyer, après une absence, un rappel au soignant pour qu'il confirme en un clic que le patient est toujours dans le parcours |
| **6\. Suivi tous les 2-3 mois (environ 1 h).** On garde, on ajuste ou on recommence. Aujourd'hui, il faut ressaisir des informations depuis le PDF initial | **Soins** (revue, données initiales reprises automatiquement) | Coordinatrice | Développer l'écran de consultation de suivi, pré-rempli avec les données initiales (localisation, traitements…) Permettre de noter l'avis du patient sur chaque soin Ajouter une décision par soin : garder / ajuster / arrêter / ajouter Créer le formulaire de compte rendu de suivi |
| Pendant le suivi : QLQ-C30 de suivi et comparaison avec le début | **Engagement** (évolution des scores) | Coordinatrice | Intégrer la version « suivi » du QLQ-C30, avec les questions ajoutées par l'Institut (poids, activité physique, fatigue, douleur, état psychologique) Créer un graphique d'évolution des scores depuis l'HDJ Déclencher une alerte si un score se dégrade |
| Si de nouveaux soins sont décidés, la coordinatrice pose elle-même les rendez-vous | **Agenda** | Coordinatrice | Permettre de réserver depuis l'écran de suivi, en voyant les disponibilités de plusieurs soignants Ajouter automatiquement le nouveau soignant à l'équipe soignante (fonction partagée avec Soins) |
| **7\. Fin du parcours (6 à 8 mois).** QLQ-C30 final et bilan final, puis clôture | **Engagement** (questionnaire final) \+ **Soins** (bilan final, clôture) | Coordinatrice \+ patient | **Engagement :** Intégrer le QLQ-C30 final et le questionnaire psychologique Créer le questionnaire de satisfaction Afficher la comparaison des scores début / fin **Soins :** Développer l'écran de bilan final (état physique et psychique, vécu, projet de vie) Ajouter un bouton « clôturer le parcours » Définir la règle de conservation des données (durée à confirmer avec l'Institut) |
| **Tout au long du parcours.** Évaluation anonyme pour la recherche, FAQ, page d'accueil du patient | **Engagement** (indicateurs, tableau de bord, FAQ) | Admin \+ patient | Développer le tableau de bord anonymisé (qualité de vie, satisfaction, perdus de vue), limité aux patients ayant donné leur consentement Créer la gestion de la FAQ dans l'espace admin Développer la page d'accueil patient : prochains rendez-vous, questionnaires à remplir, informations sur chaque soin |
| **Tout au long du parcours. Messagerie commune patients / soignants,** demandée par l'Institut (aujourd'hui : messagerie Instamed \+ e-mail, et la messagerie Docadom envoie un message à chaque appui sur Entrée) | **Soins** \+ **Intégration** (notification de nouveau message) | Patient \+ praticien \+ coordinatrice | **Soins :** Développer les conversations patient ↔ équipe soignante, et entre soignants d'un même patient Limiter les échanges à l'équipe soignante (on ne peut écrire qu'aux patients qu'on suit) Faire en sorte qu'Entrée crée un retour à la ligne, et qu'un bouton « Envoyer » envoie le message Rattacher les messages au dossier patient (traçabilité) **Intégration :** Ajouter la notification de nouveau message (in-app, e-mail) Remplacer les deux messageries actuelles par une seule |

Document interne de l'équipe AI Clinic, rédigé à partir des comptes rendus de réunion. Il ne s'agit pas d'un document officiel de l'Institut Rafaël.

| AI CLINIC × INSTITUT RAFAËL SPÉCIFICATION FONCTIONNELLE Cahier des charges et architecture du système VERSION 1 · 25 NOVEMBRE 2026 · ÉQUIPE AI CLINIC |
| :---- |

 

| SOMMAIRE · Cliquer sur une section pour y accéder [00 FICHE D'IDENTITÉ](#00-fiche-d'identité) [01 LE PROJET EN UNE PAGE](#01-le-projet-en-une-page) [Contexte](#contexte) [Le problème](#le-problème) [Objectif](#objectif) [Périmètre](#périmètre) [Contraintes](#contraintes) [Dates clés](#dates-clés) [02 GLOSSAIRE](#02-glossaire) [03 PROFILS UTILISATEURS](#03-profils-utilisateurs) [04 COMMENT ÇA SE PASSE AUJOURD'HUI](#04-comment-ça-se-passe-aujourd'hui) [05 CE QUE LA PLATEFORME DOIT FAIRE](#05-ce-que-la-plateforme-doit-faire) [Accès et administration](#accès-et-administration) [Agenda : patients, rendez-vous, accueil](#agenda-:-patients,-rendez-vous,-accueil) [Coordination des soins](#coordination-des-soins) [Engagement : questionnaires, suivi des absences, indicateurs](#engagement-:-questionnaires,-suivi-des-absences,-indicateurs) [Notifications](#notifications) [Priorités pour le 10 décembre](#priorités-pour-le-10-décembre) [06 ARCHITECTURE DU SYSTÈME](#06-architecture-du-système) [Principes](#principes) [Les modules](#les-modules) [Ce que voit chaque profil, et ce qui se passe à chaque clic](#ce-que-voit-chaque-profil,-et-ce-qui-se-passe-à-chaque-clic) [Choix techniques](#choix-techniques) [07 INFORMATIONS UTILISÉES](#07-informations-utilisées) [08 RÈGLES ET CAS PARTICULIERS](#08-règles-et-cas-particuliers) [Délais](#délais) [Notifications](#notifications-1) [09 EXIGENCES NON FONCTIONNELLES](#09-exigences-non-fonctionnelles) [10 ÉQUIPES ET RESPONSABILITÉS](#10-équipes-et-responsabilités) [11 RISQUES ET DÉPENDANCES](#11-risques-et-dépendances) [12 CRITÈRES DE RÉUSSITE](#12-critères-de-réussite) [13 QUESTIONS OUVERTES](#13-questions-ouvertes) [Ce dont nous avons besoin de l'Institut](#ce-dont-nous-avons-besoin-de-l'institut) [14 SOURCES](#14-sources)  |
| :---- |

 

# **00 FICHE D'IDENTITÉ** {#00-fiche-d'identité}

| Champ | Valeur |
| :---- | :---- |
| **Projet** | Digital Patient Journey and Management Platform (AI Clinic, aivancity, 2026-2027, semestre 1\) |
| **Client** | Institut Rafaël, Levallois-Perret. La plateforme doit aussi servir au centre Chaptal et à la clinique Hartmann |
| **Chef de projet côté Institut** | Alain Toledano |
| **Interlocutrice coordination** | Amandine, coordinatrice de parcours |
| **Rédigé par** | Équipe AI Clinic |
| **Profils concernés** | Patient, accueil et secrétaire de coordination, praticien (soignant), coordinatrice de parcours, administrateur, médecin |
| **Interlocutrice privilégiée à l'Institut** | Victoria Jolivet, joignable par e-mail, réponse sous 24 h ; à mettre en copie des prises de contact |
| **Référents projet** | Murielle Maman, Sandrine Hoffart, Veronica Pollastri, Shéhérazade Boyer-Tami, Alain Toledano |

 

# **01 LE PROJET EN UNE PAGE** {#01-le-projet-en-une-page}

## **Contexte** {#contexte}

Fondé en 2018 à Levallois-Perret, l'Institut Rafaël est un centre de santé intégrative. D'abord centre de soins de l'après-cancer, il accompagne aujourd'hui des personnes atteintes d'un cancer ou d'une maladie chronique en appliquant la santé intégrative : oncologie, activité physique adaptée, nutrition, psychologie, sophrologie, socio-esthétique, accompagnement social. Ses missions sont le soin, la recherche et l'enseignement. Environ **91 soignants** y interviennent, souvent à des jours différents. L'Institut accompagne ainsi le passage d'une médecine centrée sur la maladie à une prise en charge globale, personnalisée et préventive, centrée sur la personne et son projet de vie. 

Chaque patient suit un **parcours en santé** personnalisé, co-construit avec lui et piloté par une coordinatrice, d'une durée de **6 à 8 mois** en général (jusqu'à environ 12 mois pour les maladies chroniques). Environ **95 %** des patients entrent par un bilan en hôpital de jour (**HDJ**) à l'Hôpital franco-britannique. 

**Les sites.**  L'Institut Rafaël accueille les soignants paramédicaux et le parcours patient. Ses médecins sont installés tout près, au **centre Chaptal** : c'est la même association, avec les mêmes intervenants. La **clinique Hartmann** est celle d'où viennent les fondateurs et la plupart des patients. L'**Hôpital franco-britannique** prête ses locaux pour l'HDJ trois fois par semaine et en assure la facturation. Selon l'Institut, Chaptal et Hartmann devraient aussi utiliser la plateforme.

**Les soins.** Ils sont répartis en cinq pôles : nutrition, activité physique (dont la santé corporelle), émotion (psychologie, psycho-corporel, arts-thérapies), bien-être, et retour à l'emploi. Un document du Drive les répertorie ; la coordinatrice s'en sert pendant les consultations pour composer le parcours avec le patient.

**L'évaluation.** L'Institut mesure l'effet du parcours sur la qualité de vie : questionnaires de qualité de vie (QLQ-C30) et psychologique au début, au suivi et au bilan final, saisis aujourd'hui dans EasyMedStat. Les cas cliniques présentés le 18/11 utilisent aussi une échelle « 5 santés », notée de 0 à 3\. 

## **Le problème** {#le-problème}

* **Dispersion** : Instamed, Docadom, EasyMedStat, le logiciel de l'HDJ, des tableaux Google Sheet dans un Google Drive et deux messageries. Les identifiants changent d'un outil à l'autre.  
* **Ressaisie** : les mêmes données sont saisies deux ou trois fois, souvent pendant la consultation. La coordinatrice recopie les bilans des soignants dans son compte rendu, puis ressaisit au suivi les informations du bilan initial.  
* **Plannings** : plusieurs agendas peuvent être cochés mais l'affichage devient illisible, pas de recherche efficace, pas de statut d'annulation (un rendez-vous annulé est supprimé).  
* **Patients perdus de vue** : les patients injoignables sont suivis à la main dans un tableau Drive ; rien ne signale qu'un patient ne vient plus.  
* **Pas de vue par rôle** : tout le monde voit les mêmes pages, dont beaucoup sont inutiles.

## **Objectif** {#objectif}

**Une seule application, intuitive « sans réfléchir »**, qui accompagne tout le parcours, de la demande au bilan final, avec une vue adaptée à chaque profil :

* Les **patients** voient leur parcours, leurs rendez-vous et remplissent leurs questionnaires.  
* L'**accueil et la secrétaire de coordination** inscrivent les patients, posent les premiers rendez-vous, gèrent les arrivées, la salle d'attente et les patients à rappeler.  
* Les **soignants** voient leur planning et leurs patients, saisissent leur bilan **une seule fois** dans un dossier partagé.  
* Les **coordinatrices** suivent chaque parcours, voient tous les plannings sur un même écran, et retrouvent au suivi les données du bilan initial sans les ressaisir.  
* Les réponses aux questionnaires deviennent des **indicateurs anonymisés** sur l'expérience et la qualité de vie des patients.  
* Les **administrateurs** gèrent les comptes, les rôles et la FAQ.

## **Périmètre** {#périmètre}

| Élément | Décision | Source |
| :---- | :---- | :---- |
| **Application web, cinq espaces (patient, accueil, praticien, coordinatrice, administrateur), utilisable sur téléphone** | Inclus | Fiche projet |
| **Planning des soignants, prise de rendez-vous, statut de chaque rendez-vous** | Inclus | Réunion 19/11 |
| **Suivi du parcours : bilan initial, suivis, bilan final, clôture, besoins signalés** | Inclus | Réunions 19/11 et 23/11 |
| **Dossier patient partagé : chaque soignant saisit son bilan une fois** | Inclus | Réunion 23/11 |
| **Questionnaires, indicateurs et tableau de bord anonymisé** | Inclus | Fiche projet |
| **Détection des patients perdus de vue et liste des patients à rappeler** | Inclus | Réunion 19/11 |
| **FAQ administrable, rôles, traçabilité des accès** | Inclus | Fiche projet |
| **Messagerie commune patients / soignants** | Plus tard | Réunion 19/11 (demandée), Hypothèse sur la priorité |
| **Liste d'attente avec SMS pour un créneau libéré** | Plus tard | Réunion 19/11 |
| **Transcription automatique des consultations** | Exclu | Réunion 19/11 (secret médical) |
| **Connexion avec le logiciel de l'Hôpital franco-britannique** | Exclu | Réunion 19/11 |
| **Facturation, paiements, application mobile native** | Exclu | Hypothèse |
| **Vraies données patients, hébergement de production HDS** | Exclu pendant le projet | Hypothèse, à décider avec l'Institut |

## **Contraintes** {#contraintes}

* **RGPD et secret médical** ; hébergement des données de santé chez un hébergeur certifié **HDS** en production.  
* **Charte IA de l'Institut** : aucun nom, date de naissance ou donnée médicale de patient dans un outil d'IA.  
* **Budget limité** (association). **Un semestre**, onze étudiants, données fictives uniquement.  
* Stack en place : React, FastAPI, Postgres sur Supabase, hébergement sur Vercel (raisons de ces choix en section 06).  
* **Une seule application avec le groupe newsletter** : les deux groupes partagent leurs informations pour livrer une application commune.  
* **Secret médical au quotidien** : pas d'enregistrement des consultations, captures d'écran seulement sans données patients, pas de groupe WhatsApp avec les soignants.

## **Dates clés** {#dates-clés}

| Date | Étape |
| :---- | :---- |
| **19 et 23 novembre 2026** | Réunions avec la direction et une coordinatrice de l'Institut |
| **25 novembre 2026** | Cette version 1 de la spécification |
| **Première semaine de décembre 2026** | Rencontre des médecins et des autres référents (à fixer) |
| **10 décembre 2026** | Prototype interne : les fonctionnalités indispensables marchent de bout en bout |
| **16 décembre 2026** | Présentation du premier prototype (contenu et public à confirmer) |
| **À fixer** | Visite d'une journée HDJ à l'Hôpital franco-britannique ; visite de la clinique Hartmann |
| **Fin janvier 2027** | Cahier des charges final et V1 de l'architecture présentée à l'Institut, en anglais |

 

# **02 GLOSSAIRE** {#02-glossaire}

| Terme | Signification |
| :---- | :---- |
| **Parcours en santé** | Programme personnalisé de soins et d'activités, co-construit avec le patient, de 6 à 8 mois en général. Appelé pathway dans le code |
| **HDJ** | Hôpital de jour : demi-journée de bilan à l'Hôpital franco-britannique (trois par semaine). Le parcours commence ce jour-là |
| **Bilan d'évaluation** | Compte rendu rédigé par la coordinatrice à chaque rendez-vous : initial (HDJ), de suivi, final |
| **Coordinatrice** | Référente du patient pendant tout le parcours |
| **Secrétaire de coordination** | Reçoit les demandes, organise l'HDJ, pose le premier rendez-vous de chaque soin. Rôle secretary dans le code, comme l'accueil |
| **Soignant (praticien)** | Professionnel qui reçoit le patient : coach sportif, nutritionniste, psychologue, médecin… |
| **Équipe de soins** | Les soignants et la coordinatrice qui suivent un patient |
| **Besoin signalé** | Un soignant signale à la coordinatrice qu'un patient a besoin de quelque chose |
| **RCT** | Réunion de concertation transdisciplinaire : réunion hebdomadaire où les soignants échangent sur leurs patients, avec leur accord |
| **QLQ-C30** | Questionnaire de qualité de vie, en version initiale, intermédiaire et finale |
| **Charte patient** | Signée à l'HDJ : soins gratuits, honorer ses rendez-vous ou prévenir, consentements (recherche anonyme, partage entre soignants, logiciels de l'Institut) |
| **Perdu de vue** | Patient qui ne vient plus et ne répond pas aux relances |
| **Instamed, Docadom, EasyMedStat** | Outils actuels : dossier patient ; planning développé en interne ; évaluations et questionnaires |
| **Centre Chaptal** | Site tout proche où sont installés les médecins de l'Institut, faute de place ; même association, mêmes intervenants |
| **Clinique Hartmann** | Clinique d'où viennent les fondateurs de l'Institut et la plupart des patients |
| **Hôpital franco-britannique** | Prête ses locaux pour l'HDJ trois fois par semaine ; facture l'HDJ à la Sécurité sociale et en reverse une partie à l'Institut. Pas de connexion prévue avec son logiciel |
| **Pôles de soins** | Les cinq familles de soins de l'Institut : nutrition, activité physique, émotion, bien-être, retour à l'emploi |
| **Échelle « 5 santés »** | Autoévaluation sur cinq dimensions (vie affective, équilibre psychologique, vie sociale, vie sexuelle, santé sportive), notées de 0 à 3, utilisée dans les cas cliniques |
| **K10** | Test de Kessler : questionnaire de détresse psychologique en 10 questions, saisi dans EasyMedStat au même titre que le QLQ-C30 |
| **Aria** | Outil de prise de rendez-vous (planification) utilisé par l’accueil. |
| **AIPD** | Analyse d'impact relative à la protection des données : étude des risques à mener avant de traiter de vraies données de santé |
| **MNA** | Mini Nutritional Assessment : test du bilan nutrition, noté sur 14 (12-14 normal, 8-11 risque de malnutrition, 0-7 malnutrition) |
| **Test de Marshall** | Test du bilan d'activité physique adaptée : niveau d'activité et temps assis par jour, complété par des tests d'équilibre, de souplesse et de force |

 

# **03 PROFILS UTILISATEURS** {#03-profils-utilisateurs}

La règle de la plateforme : **ce que l'on voit dépend de son rôle et du fait de suivre ou non le patient**. Chaque accès aux données d'un patient est enregistré, y compris les tentatives refusées.

| Profil | Qui | Ce qu'il fait | Ce qu'il ne voit pas |
| :---- | :---- | :---- | :---- |
| **Patient** | Personne suivie à l'Institut, souvent fatiguée, parfois âgée ou peu à l'aise avec l'informatique | Voit son parcours et ses rendez-vous, remplit ses questionnaires, lit la FAQ | Les autres patients, les notes du personnel |
| **Accueil / secrétaire de coordination** | Accueil sur place et secrétaire de coordination (Cathy) | Inscrit les patients, organise l'HDJ, pose les premiers rendez-vous, gère les arrivées, la salle d'attente et les patients à rappeler | Les données cliniques : bilans, scores, besoins |
| **Soignant** | 91 professionnels, présents à des jours différents | Voit son planning et ses patients, saisit son bilan, fixe les séances suivantes, signale un besoin | Les données cliniques des patients hors de son équipe de soins |
| **Coordinatrice** | Coordinatrices de parcours | Tout ce que fait un soignant, plus : ouvre le parcours, rédige les bilans initial, de suivi et final, constitue l'équipe de soins, traite les besoins, clôture | Les données cliniques des patients hors de son équipe de soins |
| **Administrateur** | Personne désignée par l'Institut | Crée les comptes, attribue les rôles, gère la FAQ, consulte le tableau de bord anonymisé | Les données cliniques |
| **Médecin** | Médecins de l'Institut, installés au centre Chaptal | Consulte les informations de l'HDJ et le parcours de ses patients ; prend ses rendez-vous autrement que les soignants paramédicaux | À confirmer : les données des patients qu'il ne suit pas |

| À VÉRIFIER · Profils à confirmer Les médecins (centre Chaptal) ont-ils les mêmes droits que les autres soignants ? Tous les soignants doivent-ils voir tous les scores ? |
| :---- |

 

# **04 COMMENT ÇA SE PASSE AUJOURD'HUI** {#04-comment-ça-se-passe-aujourd'hui}

Le parcours actuel, sans la plateforme, tel que décrit les 19 et 23 novembre.

| Étape | Qui | Ce qui est fait | Outil | Difficulté |
| :---- | :---- | :---- | :---- | :---- |
| **1\. Demande** | Secrétaire de coordination | Reçoit les demandes (fondateurs, médecins partenaires, site web via une commission mensuelle) | E-mail, téléphone | Pas de suivi centralisé |
| **2\. Convocation HDJ** | Secrétaire | Convoque le patient par téléphone et e-mail, tient le planning HDJ | Google Sheet | Planning à part |
| **3\. HDJ (≈ 2 h)** | Soignants, coordinatrice | Bilans nutrition, activité physique, psychologie (≈ 30 min chacun) ; QLQ-C30 ; consultation initiale ; choix des soins ; charte signée | EasyMedStat, logiciel HDJ, Instamed | La coordinatrice recopie les bilans des soignants ; PDF envoyé à la secrétaire |
| **4\. Lendemain** | Secrétaire | Enregistre le PDF à l'hôpital, transmet au médecin, appelle le patient pour le premier rendez-vous de chaque soin | Logiciel HDJ, Instamed, Google Sheet | Suivi des appels à la main |
| **5\. Soins** | Soignants, patient | Séances suivantes fixées entre soignant et patient ; compte rendu après chaque soin | Docadom, Instamed | Rendez-vous saisis deux fois ; pas de statut d'annulation |
| **6\. Suivi (2-3 mois)** | Coordinatrice | QLQ-C30 de suivi, point sur chaque soin, ajustement, compte rendu | Instamed, Docadom | Ressaisie depuis le PDF initial |
| **7\. Absences** | Secrétaire, coordinatrice | Appel, message, e-mail ; tableau des patients à rappeler | Google Sheet | Perdus de vue non détectés |
| **8\. Bilan final, clôture** | Coordinatrice | Questionnaires finaux, projet de vie après l'Institut | EasyMedStat, Instamed | Déroulé exact à confirmer |

 

# **05 CE QUE LA PLATEFORME DOIT FAIRE** {#05-ce-que-la-plateforme-doit-faire}

Une ligne par action. **Indispensable** : sans elle, la démonstration ne fonctionne pas. **Important** : prévu si le temps le permet. Statuts : **Fait** (présent dans l'application), **À adapter** (existe, mais ne correspond pas encore à ce que l'Institut a décrit), **À faire** (pas encore commencé). Données fictives uniquement, conformément à la charte IA de l'Institut.

## **Accès et administration** {#accès-et-administration}

| \# | L'utilisateur peut… | Règle ou condition | Priorité | Statut |
| :---- | :---- | :---- | :---- | :---- |
| **A1** | Se connecter et arriver sur l'espace de son rôle | Un rôle par compte ; menus propres au rôle | Indispensable | Fait |
| **A2** | (Administrateur) Créer un compte et attribuer un rôle | Seul l'administrateur crée les comptes du personnel | Indispensable | Fait |
| **A3** | (Administrateur) Gérer la FAQ : catégories et questions | La FAQ est lisible par tous, même sans compte | Important | Fait |
| **A4** | Changer la langue de l'interface (français, anglais) | Français par défaut | Important | Fait |
| **A5** | Se connecter sans adresse e-mail (patients) | Méthode à décider avec l'Institut | Important | À faire |
| **A6** | (Administrateur) Rattacher comptes et patients à un site : Institut Rafaël, centre Chaptal, clinique Hartmann | Chaptal et Hartmann devraient utiliser la plateforme ; données partagées ou séparées à décider | Important | À faire |

## **Agenda : patients, rendez-vous, accueil** {#agenda-:-patients,-rendez-vous,-accueil}

| \# | L'utilisateur peut… | Règle ou condition | Priorité | Statut |
| :---- | :---- | :---- | :---- | :---- |
| **B1** | (Accueil) Inscrire un patient et modifier ses informations administratives | Pas de données cliniques à l'inscription | Indispensable | Fait |
| **B2** | (Accueil) Rechercher un patient par son nom | Recherche plutôt qu'une longue liste | Indispensable | À adapter |
| **B3** | Prendre, déplacer, annuler un rendez-vous | Pas de chevauchement pour un soignant ; motif obligatoire à l'annulation | Indispensable | Fait |
| **B4** | Voir les disponibilités de plusieurs soignants sur un même écran, avec filtres | Inspiré du calendrier Instamed | Indispensable | À faire |
| **B5** | (Accueil) Gérer le tableau du jour : arrivé, en séance, effectué, absent, annulé | Chaque rendez-vous garde un statut ; plus de suppression | Indispensable | Fait |
| **B6** | (Secrétaire) Suivre les patients à appeler après l'HDJ et les patients injoignables | Remplace le tableau Google Drive | Indispensable | À faire |
| **B7** | (Patient) Voir ses rendez-vous à venir et passés | Seulement les siens | Indispensable | Fait |
| **B8** | (Accueil, soignant) Réserver une salle (salles de sport, cuisine) pour une séance ou un atelier | Pas deux réservations sur la même salle au même moment ; statut confirmé / modifié / supprimé, comme dans Docadom aujourd'hui | Indispensable | À faire |

## **Coordination des soins** {#coordination-des-soins}

| \# | L'utilisateur peut… | Règle ou condition | Priorité | Statut |
| :---- | :---- | :---- | :---- | :---- |
| **C1** | (Coordinatrice) Ouvrir un parcours et rédiger le bilan initial | Un seul parcours ouvert par patient | Indispensable | Fait |
| **C2** | (Soignant) Saisir son bilan d'HDJ avec un score, une seule fois | Visible par l'équipe de soins uniquement ; un test par spécialité : Marshall (activité physique), MNA (nutrition), K10 (psychologie) | Indispensable | À faire |
| **C3** | (Coordinatrice) Constituer et modifier l'équipe de soins | Donne accès aux données cliniques du patient | Indispensable | Fait |
| **C4** | (Soignant) Signaler un besoin ; (coordinatrice) le traiter | Seul un membre de l'équipe de soins peut signaler | Indispensable | Fait |
| **C5** | (Coordinatrice) Rédiger le bilan de suivi avec les données du bilan initial reprises | Pas de ressaisie | Indispensable | À adapter |
| **C6** | (Coordinatrice) Rédiger le bilan final et clôturer le parcours | Champ projet de vie | Indispensable | Fait |
| **C7** | Voir les rendez-vous d'un patient avec tous ses soignants, regroupés par jour | Pour l'équipe de soins | Important | À adapter |
| **C8** | (Coordinatrice) Choisir les soins du parcours dans la liste des soins de l'Institut | Cinq pôles de soins ; jusqu'à 5 disciplines et 3 objectifs par parcours, comme dans le questionnaire Instamed actuel ; remplace le document du Drive utilisé en consultation | Important | À faire |
| **C9** | (Médecin) Consulter le bilan d'HDJ et le parcours de ses patients | Espace médecin demandé par la fiche projet ; aujourd'hui, la secrétaire leur transmet le PDF de l'HDJ ; droits à confirmer | Indispensable | À adapter |

## **Engagement : questionnaires, suivi des absences, indicateurs** {#engagement-:-questionnaires,-suivi-des-absences,-indicateurs}

| \# | L'utilisateur peut… | Règle ou condition | Priorité | Statut |
| :---- | :---- | :---- | :---- | :---- |
| **D1** | (Patient) Remplir le QLQ-C30 au début, au suivi et au bilan final | Trois fois par parcours, pas chaque mois | Indispensable | À adapter |
| **D2** | (Équipe de soins) Voir l'évolution des scores d'un patient | Seulement pour ses patients | Indispensable | Fait |
| **D3** | Être alerté des patients à risque de perte de vue | Seuil d'absences à fixer avec l'Institut | Indispensable | À faire |
| **D4** | (Patient) Voir et signer la charte en ligne | Si l'Institut le souhaite | Important | À faire |
| **D5** | (Administrateur, soignant) Consulter les indicateurs anonymisés | Aucun patient identifiable | Important | Fait |
| **D6** | Exporter les résultats pour la recherche et les financeurs | Données anonymisées | Important | À faire |
| **D7** | (Soignant) Après une absence, confirmer en un clic que le patient est toujours dans le parcours | Rappel envoyé au soignant ; sinon, motif : parcours terminé, hospitalisé, décédé… | Important | À faire |
| **D8** | (Patient) Remplir le questionnaire de satisfaction à la fin du parcours | Une fois, à la clôture ; alimente les indicateurs d'expérience patient | Indispensable | Fait |
| **D9** | (Patient) Remplir le questionnaire psychologique aux mêmes étapes que le QLQ-C30 | K10, comme dans EasyMedStat ; résultat visible par l'équipe de soins | indispensable | À faire |
| **D10** | (Patient) Lire la description des soins et activités de son parcours | Contenu tiré de la liste des soins de l'Institut | indispensable | À faire |

## **Notifications** {#notifications}

| \# | L'utilisateur peut… | Règle ou condition | Priorité | Statut |
| :---- | :---- | :---- | :---- | :---- |
| **N1** | (Patient) Recevoir un rappel de rendez-vous et de questionnaire | Canal à choisir (e-mail, SMS) ; un seul message par rendez-vous | Important | À faire |
| **N2** | (Patients et soignants) Échanger des messages | Entrée ne doit pas envoyer le message | indispensable | À faire |

 

## **Priorités pour le 10 décembre** {#priorités-pour-le-10-décembre}

* **Indispensable** : B2, B4, B5, B6, C1 à C6, D1, D2, D3 (ci-dessus).  
* **Important** : D4, N1, A5, B8.  
* **Plus tard** : messagerie, liste d'attente avec SMS, exports. 

# **06 ARCHITECTURE DU SYSTÈME** {#06-architecture-du-système}

Ce que voit chaque profil et ce qui se passe à chaque clic. La version détaillée, en anglais, sera présentée fin janvier 2027\.

## **Principes** {#principes}

* **Une application, des modules** : chaque domaine (comptes, patients, planning, accueil, équipe de soins, parcours, questionnaires, indicateurs, FAQ, notifications) a ses propres données et ses propres règles.  
* **Un module ne modifie jamais les données d'un autre** ; pour les lire, il passe par une des sept fonctions convenues : est dans l'équipe de soins, informations patient, rendez-vous du patient, résumé du parcours, scores, a signé la charte, envoyer une notification.  
* **Les droits sont vérifiés par le serveur**, selon le rôle et l'équipe de soins, jamais par l'écran. **Chaque accès** aux données d'un patient est enregistré, y compris les refus.  
* **Les écrans n'appellent que l'API de la plateforme** ; aucun écran ne parle directement à la base de données. La base est fermée à tout autre accès (sécurité au niveau des lignes activée).

## **Les modules** {#les-modules}

| Module | Rôle | Domaine |
| :---- | :---- | :---- |
| **Comptes et accès** | Connexion, rôles, création des comptes, traçabilité | Plateforme |
| **Patients** | Fiche administrative, recherche | Agenda |
| **Planning** | Rendez-vous, disponibilités, statuts, motifs d'annulation | Agenda |
| **Accueil** | Tableau du jour, arrivées, salle d'attente | Agenda |
| **Équipe de soins** | Qui suit quel patient | Coordination |
| **Parcours** | Bilans initial, de suivi et final, besoins, clôture | Coordination |
| **Questionnaires** | QLQ-C30, satisfaction, scores | Engagement |
| **Indicateurs** | Tableau de bord anonymisé | Engagement |
| **FAQ** | Questions publiques gérées par les administrateurs | Plateforme |
| **Notifications** | Rappels et alertes | À attribuer |

## **Ce que voit chaque profil, et ce qui se passe à chaque clic** {#ce-que-voit-chaque-profil,-et-ce-qui-se-passe-à-chaque-clic}

| Profil | Écran | Ce qu'on y voit | Clic → ce qui se passe |
| :---- | :---- | :---- | :---- |
| **Patient** | Accueil | Prochain rendez-vous, étape du parcours, questionnaires à remplir | « Remplir » → ouvre le questionnaire |
| **Patient** | Mes rendez-vous | Rendez-vous à venir et passés, avec le soignant | — (lecture seule ; prévenir l'Institut en cas d'absence) |
| **Patient** | Mon parcours | Étapes franchies et à venir | — |
| **Patient** | Questionnaires | Questionnaires dus et déjà remplis | « Envoyer » → scores calculés, visibles par l'équipe de soins |
| **Accueil** | Tableau du jour | Rendez-vous du jour, par statut | « Arrivé » → salle d'attente ; « Absent » → statut absent ; « Annuler » → motif demandé |
| **Accueil** | Patients | Recherche, fiches administratives | « Nouveau patient » → formulaire ; « Prendre rendez-vous » → créneaux libres du soignant |
| **Soignant** | Planning | Ses rendez-vous de la semaine, qui attend | « Appeler » → en séance ; « Terminer » → effectué |
| **Soignant** | Mes patients | Patients de son équipe de soins | Clic sur un patient → fiche patient |
| **Soignant / coordinatrice** | Fiche patient | Infos administratives, équipe de soins, parcours, bilans, scores, rendez-vous, besoins | « Signaler un besoin » → envoyé à la coordinatrice ; « Ajouter un bilan » → enregistré dans le parcours |
| **Coordinatrice** | Parcours que je pilote | Ses patients, étape et prochain bilan | « Ouvrir un parcours », « Clôturer » → statut du parcours mis à jour |
| **Coordinatrice** | Besoins | Besoins ouverts de ses patients | « Traité » → besoin fermé, avec la date |
| **Soignant, administrateur** | Tableau de bord | Indicateurs anonymisés | Filtres par période |
| **Administrateur** | Comptes | Liste des comptes et rôles | « Créer un compte » → compte créé, rôle attribué |
| **Administrateur** | FAQ | Catégories et questions | « Ajouter », « Modifier », « Supprimer » |
| **Tous** | FAQ publique, connexion | Questions fréquentes | — |

| À VÉRIFIER · Écrans à créer Planning multi-soignants (B4), liste des patients à appeler (B6), saisie des bilans d'HDJ par les soignants (C2), patients à risque (D3) : ces écrans ne figurent pas encore dans l'application. |
| :---- |

 

## **Choix techniques** {#choix-techniques}

Ces choix sont déjà en place dans l'application (dépôt rafael-patient-journey, état au 24 novembre 2026). La colonne « Pourquoi » donne les raisons proposées par l'équipe ; l'hébergement reste à décider avec l'Institut.

| Élément | Choix | Pourquoi |
| :---- | :---- | :---- |
| **Écrans** | React (Vite), une interface par profil | Bibliothèque très répandue et connue de l'équipe ; permet des écrans propres à chaque rôle, demandés par l'Institut. |
| **Serveur (API)** | Python, FastAPI | Toutes les règles et tous les droits sont vérifiés ici. FastAPI documente l'API automatiquement, ce qui aide les équipes à travailler en parallèle. |
| **Base de données** | PostgreSQL sur Supabase | Base relationnelle adaptée à des données liées (patients, rendez-vous, parcours) ; sécurité au niveau des lignes ; connexion des utilisateurs fournie ; offre gratuite compatible avec le budget. |
| **Hébergement (développement)** | Vercel, région de Francfort, à côté de la base | Mise en ligne automatique à chaque modification ; données hébergées dans l'Union européenne. |
| **Organisation du code** | Un seul dépôt, un dossier par module, sept fonctions d'échange | Plusieurs équipes développent en même temps et tout s'assemble en une seule application. |
| **Qualité** | Tests et contrôles automatiques à chaque modification ; évolutions de la base suivies (Alembic) | Repérer tôt les problèmes d'assemblage entre équipes. |

 

| À VÉRIFIER · Limites avant toute donnée réelle Supabase et Vercel ne sont pas certifiés HDS : ils servent au développement, avec des données fictives. L'offre gratuite de Supabase met la base en pause après une semaine sans activité. L'Institut n'est pas encore HDS (« bientôt HDS »). Avant toute donnée réelle : hébergeur certifié HDS, analyse d'impact (AIPD) et règles d'accès validées par l'Institut. |
| :---- |

# **07 INFORMATIONS UTILISÉES** {#07-informations-utilisées}

| Information | Qui la saisit | Qui la consulte | Obligatoire | Donnée de santé |
| :---- | :---- | :---- | :---- | :---- |
| **Identité, contact, médecin adresseur** | Accueil | Accueil, équipe de soins, patient | Oui | Non |
| **Rendez-vous et statut** | Accueil, soignant, coordinatrice | Accueil, équipe de soins, patient | Oui | Non (le motif peut l'être) |
| **Charte signée (oui / non, date)** | Coordinatrice ou patient | Accueil, équipe de soins | Oui | Non |
| **Bilans d'HDJ et scores des soignants** | Soignants | Équipe de soins | Oui | Oui |
| **Bilans initial, de suivi, final** | Coordinatrice | Équipe de soins | Oui | Oui |
| **Histoire de la maladie, traitements** | Coordinatrice | Équipe de soins | Oui | Oui |
| **Équipe de soins** | Coordinatrice | Équipe de soins, patient | Oui | Non |
| **Besoins signalés** | Soignants | Coordinatrice, équipe de soins | Non | Oui |
| **Réponses aux questionnaires** | Patient | Équipe de soins ; indicateurs anonymisés | Oui | Oui |
| **Journal des accès** | Plateforme | Administrateur (contrôle) | Oui | Non |

 

# **08 RÈGLES ET CAS PARTICULIERS** {#08-règles-et-cas-particuliers}

| Que se passe-t-il si… | Règle proposée | Source |
| :---- | :---- | :---- |
| **Le patient annule en prévenant** | Statut « annulé », motif « demande du patient » ; le créneau est libéré | Réunion 19/11 |
| **Le patient ne vient pas sans prévenir** | Statut « absent sans prévenir » ; compté pour la détection des perdus de vue | Réunion 19/11 |
| **Le soignant est indisponible** | Statut « annulé », motif « soignant indisponible » ; ne compte pas comme absence du patient | Code |
| **Le patient ne répond pas aux relances** | Il reste dans la liste des patients à appeler ; au-delà du seuil, la coordinatrice décide s'il est perdu de vue | Réunion 19/11, seuil à confirmer |
| **Deux rendez-vous se chevauchent pour un soignant** | Refusé par la plateforme, même si deux personnes cliquent en même temps | Code |
| **Le patient est hospitalisé ou en vacances** | Le parcours est prolongé ; pas d'alerte de perte de vue pendant cette période | Réunion 19/11, Hypothèse |
| **Un soignant hors de l'équipe ouvre une fiche** | Accès refusé et enregistré | Code |
| **Le patient demande la suppression de ses données** | Procédure à définir avec le référent RGPD de l'Institut | À confirmer |

## **Délais** {#délais}

* Rendez-vous de suivi avec la coordinatrice : **2 à 3 mois** après l'HDJ.  
* Premier rendez-vous de chaque soin : posé **le lendemain de l'HDJ** par la secrétaire.  
* Séances de **9 h à 18 h** ; les soignants ne sont pas tous présents les mêmes jours.  
* Rappel de rendez-vous : **48 h avant** (Hypothèse, à confirmer).

## **Notifications** {#notifications-1}

* **Un seul message par rendez-vous**, envoyé par la plateforme, pas par le soignant (dans Docadom, chaque créneau envoie un e-mail au patient).  
* Patient : rappel de rendez-vous et de questionnaire ; canal (e-mail, SMS) à choisir avec les patients.  
* Coordinatrice : nouveau besoin signalé, patient à risque. Soignant : confirmation après une absence.

 

# **09 EXIGENCES NON FONCTIONNELLES** {#09-exigences-non-fonctionnelles}

* **Sécurité** : droits selon le rôle et l'équipe de soins, vérifiés par le serveur ; chaque lecture ou écriture de données patient enregistrée, y compris les refus.  
* **Hébergement** : hébergeur certifié HDS en production ; l'environnement actuel (Supabase, Vercel) sert au développement avec des données fictives.  
* **RGPD** : minimisation des données, consentement via la charte, référent protection des données à l'Institut.  
* **Charte IA** : aucune donnée patient réelle dans un outil d'IA, y compris pendant le développement.  
* **Simplicité** : écrans lisibles par des patients âgés ou fatigués ; zones de clic d'au moins 44 px ; aucune page inutile.  
* **Langues** : interface en français et en anglais.  
* **Qualité** : contrôles automatiques et tests à chaque modification ; tests de bout en bout des parcours principaux.  
* **Passation** : guide utilisateur par rôle et documentation technique.  
* **Disponibilité** : application utilisable pendant les heures de soins. En développement, la base gratuite peut se mettre en pause ; un engagement de disponibilité sera à fixer avec l'hébergeur HDS.  
* **Fonctionnement sans wifi** : certains locaux n'ont pas de wifi certains jours. Le besoin exact (consultation seule ou saisie, synchronisation) est à confirmer avec l'Institut.  
* **Accessibilité** : viser le référentiel français RGAA pour l'espace patient (proposition de l'équipe), en plus des règles de simplicité ci-dessus.  
* **Données** : durée de conservation, sauvegardes et restauration à définir avec le référent RGPD ; analyse d'impact (AIPD) avant toute donnée réelle ; captures d'écran seulement sur des écrans sans données patients.

 

# **10 ÉQUIPES ET RESPONSABILITÉS** {#10-équipes-et-responsabilités}

| Équipe | Domaine | Rôle transverse | Responsable |
| :---- | :---- | :---- | :---- |
| **A. Plateforme et accès** | Comptes, FAQ, traçabilité, portail administrateur | Architecte système | Louis |
| **B. Accueil et planning** | Patients, planning, accueil | Administratrice base de données | Victoria |
| **C. Coordination des soins** | Équipe de soins, parcours, écrans praticien et coordinatrice | Produit et coordination | Téo |
| **D. Expérience patient** | Questionnaires, indicateurs, portail patient | Designer | Hugo |

 

# **11 RISQUES ET DÉPENDANCES** {#11-risques-et-dépendances}

| Risque | Impact | Ce que nous faisons |
| :---- | :---- | :---- |
| **Nous construisons sur des hypothèses fausses** | Élevé | Chaque hypothèse est signalée ; validation à chaque réunion avec l'Institut |
| **Pas d'exemple de bilan ni de modèle de document** | Élevé | Relancer Amandine pour un bilan avec un patient fictif ; partir d'une structure simple |
| **Les modules des équipes ne s'assemblent pas** | Élevé | Sept fonctions convenues, données de démonstration dès le premier jour, test du parcours complet chaque jour |
| **Choix d'hébergement HDS non fait** | Moyen | Développement sur données fictives ; décision avant toute utilisation réelle |
| **Vacances et disponibilité de l'Institut** | Moyen | Jalons fixés avant et après les vacances ; questions envoyées par écrit |
| **Rejet d'une application par le personnel** | Élevé | Écrans par rôle, sans page inutile ; tests avec une coordinatrice |
| **Pas d'accès aux outils actuels (Docadom) avant le cahier des charges** | Moyen | Justifier les accès de test dans ce document ; s'appuyer sur les démonstrations écran par écran |
| **Base de développement mise en pause (offre gratuite de Supabase)** | Faible | Surveillance par l'administratrice de la base ; vérifier la base la veille de chaque démonstration |
| **Document jugé « produit par une IA » et non lu par l'Institut** | Élevé | Chaque information est sourcée et relue par l'équipe avant partage |

 

# **12 CRITÈRES DE RÉUSSITE** {#12-critères-de-réussite}

| \# | Le projet est réussi quand… | Vérifié par |
| :---- | :---- | :---- |
| **1** | Une coordinatrice suit un patient fictif de l'HDJ au bilan final sans recopier un bilan | Démonstration avec une coordinatrice |
| **2** | La secrétaire pose les premiers rendez-vous et suit les appels sans tableau Drive | Démonstration |
| **3** | Chaque rendez-vous à un statut ; aucun n'est supprimé | Test automatique |
| **4** | Un soignant hors de l'équipe ne peut pas ouvrir la fiche d'un patient, et la tentative est enregistrée | Test automatique |
| **5** | Les indicateurs ne permettent d'identifier aucun patient | Relecture |
| **6** | Chaque profil ne voit que les pages utiles à son travail | Revue avec l'Institut |

 

# **13 QUESTIONS OUVERTES** {#13-questions-ouvertes}

| Question | À poser à | Statut |
| :---- | :---- | :---- |
| **La plateforme remplace-t-elle Instamed, Docadom et EasyMedStat, ou s'y connecte-t-elle ? Dans quel ordre ?** | Direction | Ouverte |
| **Les bilans de chaque spécialité ont-ils la même structure ? Non : un test par spécialité (Marshall, MNA, K10), regroupés dans un compte rendu commun. Reste à obtenir un exemple avec un patient fictif** | Amandine, soignants | Demandé le 23/11 |
| **Seuil d'absences pour « perdu de vue », et qui décide ?** | Coordinatrices | Ouverte |
| **Qui pose les rendez-vous avec les médecins ?** | Secrétaire, médecins | Ouverte |
| **La secrétaire de coordination fait-elle partie de l'accueil ?** | Direction | Ouverte |
| **Tous les soignants voient-ils tous les scores ?** | Direction | Ouverte |
| **Les données des trois sites sont-elles partagées ?** | Direction | Ouverte |
| **Charte : signée sur papier ou en ligne ? Couvre-t-elle la plateforme ?** | Direction | Ouverte |
| **Comment se déroule le bilan final ? Combien de temps garder les données ?** | Coordinatrices | Ouverte |
| **Hébergement HDS, référent RGPD, qui maintient la plateforme ?** | Direction | Ouverte |
| **Comment les patients sans e-mail se connectent-ils ?** | Direction, patients | Ouverte |
| **Quelle durée de parcours retenir : 6 à 8 mois, ou 3 à 4 mois (les deux chiffres ont été cités) ?** | Coordinatrices | Ouverte |
| **Le questionnaire psychologique est le K10 (vu dans EasyMedStat le 23/11). Qui le fait remplir, et à quelles étapes ?** | Coordinatrices | Ouverte |
| **La plateforme doit-elle fonctionner sans wifi certains jours ? Pour consulter seulement, ou aussi pour saisir ?** | Direction, soignants | Ouverte |
| **Quel outil envoie un e-mail au patient à chaque rendez-vous ? (EasyMedStat est un logiciel externe : réponse vue le 23/11)** | Coordinatrices | Posée le 23/11 |
| **Une licence d'IA sécurisée est-elle prévue ? Pour quels usages, sans données patients ?** | Direction | Ouverte |
| **De quelles informations les médecins ont-ils besoin, et quels droits leur donner (données des patients qu'ils ne suivent pas) ?** | Médecins, direction | Ouverte |
| **Questionnaires : contenu du questionnaire de satisfaction, règles de calcul des scores, et fréquence du QLQ-C30 (3 fois par parcours ou chaque mois) ?** | Coordinatrices | Ouverte |
| **L'échelle « 5 santés » est-elle utilisée en consultation, ou seulement dans les présentations ?** | Coordinatrices | Ouverte |
| **Aria est-il encore utilisé pour les rendez-vous ?** | Secrétariat | Ouverte |
| **Quelle est l'étape 4 du parcours (accueillir, trame de soins, autoévaluation, ?, co-construire) ?** | Coordinatrices | Ouverte |
| **La plateforme doit-elle préparer ou tracer les RCT (temps d'échange entre soignants) ?** | Coordinatrices, soignants | Ouverte |
| **Qui réserve les salles, et lesquelles la plateforme doit-elle gérer ?** | Secrétariat | Ouverte |
| **Rappels de rendez-vous : combien de temps avant (48 h ?), par e-mail ou par SMS ?** | Direction, secrétariat | Ouverte |
| **Patient hospitalisé ou en vacances : le parcours peut-il être prolongé ou mis en pause sans déclencher d'alerte ?** | Coordinatrices | Ouverte |
| **La messagerie (chat patient-soignants) peut-elle venir après décembre ?** | Direction | Ouverte |
| **Exports pour la recherche : qui les reçoit, dans quel format, et anonymisés ou pseudonymisés ?** | Direction | Ouverte |
| **Présentation du 16 décembre : quel public, quel format, quelle durée ?** | Victoria Jolivet | Ouverte |

   
 

## **Ce dont nous avons besoin de l'Institut** {#ce-dont-nous-avons-besoin-de-l'institut}

L'Institut attend nos besoins avec le cahier des charges. Les rencontres avec les référents sont à organiser par e-mail d'ici la première semaine de décembre, en copie de Victoria Jolivet, notre interlocutrice privilégiée à l'Institut.

| Besoin | Pourquoi | Auprès de | Statut |
| :---- | :---- | :---- | :---- |
| **Rencontrer chaque référent projet** | Indispensable pour livrer le cahier des charges | Murielle Maman, Sandrine Hoffart, Veronica Pollastri, Shéhérazade Boyer-Tami, Alain Toledano | À planifier |
| **Rendez-vous avec les médecins (centre Chaptal)** | Ils fonctionnent autrement que les soignants paramédicaux ; le mercredi semble convenir | Victoria Jolivet | À demander |
| **Exemple du bilan de consultation initiale, avec un patient fictif** | Structurer le dossier patient et la reprise au suivi (C2, C5) | Amandine | Demandé le 23/11 |
| **Structure des bilans de chaque spécialité (coach, nutritionniste, psychologue)** | Chaque spécialité a son test (vu le 23/11) ; reste à obtenir le détail des questions et des calculs de score | Soignants, via Amandine | À demander |
| **Échange avec la secrétaire de coordination** | Comprendre la prise des premiers rendez-vous et le suivi des appels (B6) | Cathy, avec l'accord de Victoria Jolivet | À demander |
| **Accès de test avec données fictives aux outils actuels (Docadom, Instamed, EasyMedStat)** | Possible si le cahier des charges le justifie et si la direction valide ; pas d'accès à Docadom avant ce document | Direction | À demander |
| **Exemples de plannings, modèles de documents, liste des soins de l'Institut** | Construire le planning multi-soignants (B4) et la liste des soins (C8) | Coordinatrices, secrétariat | Demandé le 19/11 |
| **Visite d'une journée HDJ ; contacts au centre Chaptal et à la clinique Hartmann** | Voir le parcours sur place ; savoir comment les deux sites utiliseront la plateforme | Victoria Jolivet | À fixer |
| **Questionnaires utilisés et leurs règles de calcul** | Paramétrer le QLQ-C30, le questionnaire psychologique et la satisfaction (D1, D8, D9) | Coordinatrices | À demander |
| **Décisions de la direction : hébergement HDS, référent RGPD, licence d'IA** | Conditions pour passer un jour à des données réelles | Direction | Ouverte |

# **14 SOURCES** {#14-sources}

* Fiche projet, Clinique de l'IA (aivancity).  
* Cahier des charges v0.4, 18 novembre 2026\.  
* Compte rendu de la réunion du 19 novembre 2026 (direction, coordinatrices).  
* Compte rendu de la réunion du 23 novembre 2026 (Amandine, coordinatrice).  
* Onglet « Questions répondues 19/11 », onglet « Ways to split the work ».  
* Application rafael-patient-journey, état au 25 novembre 2026\.  
* Notes de la conférence de l'Institut du 18 novembre 2026 : pôles de soins, cas cliniques, échelle « 5 santés ».  
* E-mail de Victoria Jolivet du 19 novembre 2026 : référents projet, consignes et échéances.  
* Transcriptions (deux enregistrements) et captures d'écran du rendez-vous du 23 novembre 2026 : Instamed, EasyMedStat, Docadom.  
* Brouillon V0 du cahier des charges, établi à partir d'une transcription : HDS, fonctionnement sans wifi, questionnaires.   
* Document « Répartition de travail » : trois équipes de trois et un binôme d'intégration.

| AI CLINIC × INSTITUT RAFAËL COMPTE RENDU DE RÉUNION Le parcours patient et les besoins de la plateforme 19 NOVEMBRE 2026 · INSTITUT RAFAËL · ÉQUIPE AI CLINIC |
| :---- |

| PARTICIPANTS Institut Rafaël : coordinatrices de parcours, directrice générale adjointe, direction commerciale et innovation. Équipe projet : les étudiants du groupe plateforme parcours patient. *Rédigé à partir d'une transcription automatique incomplète. Les points incertains sont signalés « à confirmer » et repris en fin de document.* |
| :---- |

# **01 OBJET DE LA RÉUNION**

Comprendre comment le parcours patient est organisé aujourd'hui à l'Institut (étapes, acteurs, outils, difficultés), pour adapter la plateforme à ses besoins réels. L'Institut a demandé que l'on s'appuie sur ce qui a été dit lors de cette réunion plutôt que sur les spécifications initiales, jugées peu précises.

# **02 LE PARCOURS PATIENT AUJOURD'HUI**

## **Entrée dans le parcours**

Les demandes arrivent par trois canaux et sont toutes adressées à la secrétaire de coordination :

* **Fondateurs de l'Institut** (oncologues, médecins fondateurs) qui identifient un besoin chez un patient qu'ils suivent.  
* **Médecins partenaires**, notamment à l'Hôpital franco-britannique.  
* **Demandes extérieures via le site web**, examinées par une commission (environ une fois par mois, à confirmer) qui évalue l'éligibilité et l'urgence.

Exemples de besoins : anxiété qui gêne la mise en place d'un traitement, arrêt du tabac avant une chirurgie, douleur, dénutrition, perte de masse musculaire qui compromet la tolérance aux traitements.

## **Bilan en hôpital de jour (HDJ)**

* Environ **95 % des patients** entrent par un HDJ à l'Hôpital franco-britannique, trois demi-journées par semaine.  
* La secrétaire convoque les patients par téléphone et par e-mail ; le planning HDJ est tenu dans un tableau Google Drive (Sheet) par elle.  
* Déroulé (environ 2 heures) : questionnaires et enregistrement dans le logiciel de l'HDJ ; évaluations **nutrition, activité physique et psychologie** (environ 30 minutes chacune) ; puis la **coordinatrion**. Tous ces éléments vont constituer le premier bilan d'évaluation.  
* La coordinatrice s'appuie sur ces évaluations, fixe les objectifs avec le patient et lui propose des soins. Le parcours est **co-construit** : rien n'est imposé.  
* La **charte patient** est signée pendant l'HDJ. Le parcours commence le jour de l'HDJ.  
* Avant l'HDJ, la coordinatrice passait 1 h 30 à 2 h avec chaque patient. L'HDJ fait gagner du temps et est remboursé par la Sécurité sociale (forfait par patient) ; une convention avec l'hôpital reverse 60 % de ce forfait à l'Institut.  
* L’HDJ est le premier rdv que la coordinatrice a avec le patient. 

## **La charte patient**

* Soins gratuits et sans obligation, sauf honorer ses rendez-vous ou prévenir le soignant.  
* Consentement à l'évaluation des soins pour la recherche, de façon anonyme.  
* Consentement au partage des comptes rendus entre soignants, notamment en RCT.  
* Consentement à l'utilisation des logiciels de l'Institut ; la charte sert aussi de protection juridique.

## **Rendez-vous de soins**

* Le lendemain de l'HDJ, la secrétaire fixe le **premier rendez-vous avec chaque soignant**.  
* Les rendez-vous suivants sont fixés **directement entre le soignant et le patient**.  
* Les patients injoignables sont listés dans un tableau Google Drive à rappeler (« le tableau de l'enfer ») avec des google sheet.  
* Rendez-vous sur place ou par téléphone ; l'équipe préfère sur place.

## **Suivi et fin du parcours**

* Un parcours dure en général **6 à 8 mois** ; la file d'attente, les vacances et les hospitalisations l'allongent.  
* **Suivi avec la coordinatrice** chaque 2 ou 3 mois après l'HDJ (environ 1 h) : situation détaillée, avis du patient sur chaque soin ; on maintient, on ajuste ou on recommence. A chaque rdv les coordinatrices constituent ce qu’elles appellent un bilan d'évaluation.  
* Si de nouveaux soins sont décidés, la coordinatrice fixe elle-même les rendez-vous.  
* Questionnaires (qualité de vie et psychologique, sur Easystat) remplis **au début, au suivi et au bilan final**.  
* La coordinatrice reste la **référente du patient** pendant tout le parcours.  
* Après le parcours, les données restent dans le logiciel (durée à préciser).

## **Coordination entre soignants**

* Chaque soin donne lieu à un **compte rendu** : évaluations normées (scores) pour la recherche, notes libres pour le suivi.  
* La **transdisciplinarité** est la particularité de l'Institut : ce qu'un patient confie en message peut éclairer la psychologue.  
* Ces échanges sont formalisés en **RCT (réunion de concertation transdisciplinaire)**, une fois par semaine, ouverte à tous les soignants. La RCT est une réunion hebdomadaire où les soignants de différentes disciplines échangent sur leurs patients, avec leur accord, pour mieux les accompagner ensemble.

## **Absences et patients perdus de vue**

* Les patients doivent prévenir, avec une marge de tolérance (ils sont malades, parfois hospitalisés).  
* En cas d'absence : appel, message, e-mail. Sans réponse, le patient finit par être considéré comme perdu de vue.  
* Rien ne signale aujourd'hui qu'un patient n'est plus venu.

## **Les acteurs du parcours**

Les principales parties prenantes du parcours sont :

* **Patient** : participe aux consultations, reçoit les soins et prend les rendez-vous.  
* **Coordinatrice** : examine le dossier, établit la liste des soins, réalise la consultation de suivi et rassemble les bilans des soignants.  
* **Professionnels paramédicaux** (coach sportif, nutritionniste, psychologue) : évaluent le patient pendant la journée HDJ et remplissent leurs bilans.  
* **Médecins** : associés à l'Institut Rafaël et principalement basés au centre Chaptal, ils ont besoin des informations issues du parcours.  
* **Secrétaire de coordination (Cathy)** : reçoit le PDF, transmet le dossier à l'hôpital et organise les premiers rendez-vous des soins prescrits.  
* **Hôpital franco-britannique** : accueille les journées HDJ dans ses locaux et prend en charge le traitement administratif et la facturation.  
* **Structures partenaires** (Institut Rafaël, centre Chaptal, Institut Hartmann) : liées par l'organisation des soins et des professionnels.

**Équipe :** environ 90 soignants (novembre 2026), souvent présents à des jours différents, plus des fonctions non soignantes.

# **03 OUTILS UTILISÉS AUJOURD'HUI**

| Outil | Usage (selon la réunion) |
| :---- | :---- |
| **Instamed** | Dossier patient et suivi de la coordinatrice ; certains soignants y prennent encore leurs rendez-vous. |
| **Docadom** | Planning des soignants et des coordinatrices, réservation des salles (à confirmer). Un outil développé par l’institut. |
| **Easystat** | Évaluations et questionnaires. |
| **Logiciel de l'HDJ** | Enregistrement à l'Hôpital franco-britannique pour sa comptabilité ; l'Institut reçoit un export Excel.  |
| **Google Drive** | Planning HDJ et tableau des patients à rappeler créé à partir de fichiers sheet. |
| **Messageries** | Messagerie interne (instamed) et e-mail : il faut surveiller les deux. |

Identifiants différents d'un outil à l'autre, données ressaisies deux ou trois fois, souvent sur le temps de consultation.

# **04 DIFFICULTÉS EXPRIMÉES**

* **Ressaisie et dispersion** entre trois logiciels, Google Drive et deux messageries.  
* **Pas de vue globale des plannings** : un planning à la fois, pas de recherche efficace, dates parfois incohérentes.  
* **Pas de statut d'annulation** : un rendez-vous annulé doit être supprimé.  
* **Patients injoignables** gérés à la main ; **patients perdus de vue** non détectés.

# **05 BESOINS POUR LA PLATEFORME**

| CE QUE L'INSTITUT VEUT : UNE SEULE APPLICATION Planning des soignants et prise de rendez-vous manuelle Statut de chaque rendez-vous : venu, annulé en prévenant, absent sans prévenir Comptes rendus de soins et évaluations au même endroit Dossier médical initial envoyé par l'oncologue Messagerie commune patients / soignants Intuitive « sans réfléchir », avec un accès pour les patients |
| :---- |

## **Idées évoquées en séance**

* Vue globale des rendez-vous d'un patient, regroupés le même jour.  
* Après une absence, rappel au soignant pour confirmer en un clic que le patient est toujours dans le parcours.  
* Priorisation automatique des patients à rappeler.  
* Liste d'attente avec SMS pour un créneau libéré (plus complexe, pour plus tard).  
* Transcription automatique des consultations : non retenue pour l'instant (secret médical).

## **Contraintes**

* **RGPD et secret médical.**  
* **Charte IA de l'Institut :** aucun nom, date de naissance ou donnée médicale de patient dans un outil d'IA.  
* **Budget limité** (association).  
* **Hébergement :** serveurs et HDS évoqués (à confirmer).  
* **Pas de connexion avec l'hôpital**, dont l'activité est purement médicale.

# **06 ATTENTES DE L'INSTITUT SUR NOTRE MÉTHODE**

* Travailler **en mode agile** : rencontrer les équipes, questionner, partager, puis construire la feuille de route.  
* Chaque groupe rédige **son cahier des charges/feuille de route** (environ 15 pages) avec une **architecture du système** : ce que voit chaque profil, ce qui se passe à chaque clic.  
* **V1 de l'architecture présentée fin janvier 2027**, en anglais.  
* **Partager entre groupes** : document partagé avec l'Institut, communauté inter-groupes ; pas de groupe WhatsApp avec les soignants. Les groupes sur les projets plateforme de gestion du parcours patient et newsletter doivent collaborer ensemble et se partager les informations pour créer une seule app.   
* Les documents produits en quelques secondes par une IA ne seront pas lus.  
* **Accès de test avec données fictives** possibles si le cahier des charges les justifie et si la direction valide.

# **07 ORGANISATION DE NOTRE ÉQUIPE**

* **Accès** : connexion et profils, affichage selon le profil.  
* **Accueil et planification** : plannings et enregistrement des nouveaux patients.  
* **Coordination** : suivi de chaque patient dans son parcours.  
* **Expérience patient** : parcours et évaluations.

# **08 PROCHAINES ÉTAPES**

1. Partager les informations recueillies avec les autres groupes.  
2. Rencontrer médecins et soignants sur leur planification (mercredi semble convenir).  
3. Obtenir des exemples de plannings et des modèles de documents.  
4. Rédiger le cahier des charges et l'architecture ; demander des accès de test.  
5. Préparer la présentation de la V1 pour fin janvier.

# **09 POINTS À CONFIRMER**

| À VALIDER AVEC L'INSTITUT Nom exact et rôle de chaque logiciel (Instamed, Docadom, Easystat, logiciel de l'HDJ). Fréquence de la commission des demandes extérieures. Délai du rendez-vous de suivi et déroulé du bilan final. Qui prend les rendez-vous avec les médecins. Seuil d'absences pour « perdu de vue », et qui décide. Durée de conservation des données ; hébergement prévu. |
| :---- |

Document interne de l'équipe AI Clinic, rédigé à partir de notes de réunion. Il ne s'agit pas d'un document officiel de l'Institut Rafaël.

| AI CLINIC × INSTITUT RAFAËL COMPTE RENDU DE RÉUNION Les outils et le quotidien de la coordination 23 NOVEMBRE 2026 · 14H · INSTITUT RAFAËL · ÉQUIPE AI CLINIC |
| :---- |

| PARTICIPANTS Institut Rafaël : Amandine, coordinatrice de parcours. Équipe projet : les étudiants du groupe plateforme parcours patient. *Rédigé à partir de deux transcriptions automatiques incomplètes. Les points incertains sont signalés « à confirmer » et repris en fin de document.* |
| :---- |

# **01 OBJET DE LA RÉUNION**

Voir en détail, écran par écran, comment une coordinatrice travaille : les étapes du parcours, les documents remplis, les logiciels utilisés (Instamed, Easystat, Docadom), et ce qui fonctionne ou non, pour adapter la plateforme. Les captures d'écran ne sont autorisées que sur des écrans sans données patients.

# **02 LE PARCOURS EN DÉTAIL**

## **Journée d'HDJ et consultation initiale**

* **Bilans des soignants :** pendant l'HDJ (une demi-journée), le coach sportif, le nutritionniste et le psychologue remplissent chacun un bilan avec un score, sur Easystat.  
* **Consultation initiale :** la coordinatrice reçoit le patient pendant la même demi-journée, après les soignants. Elle reprend les comptes rendus de ses collègues et les ajoute dans son propre compte rendu. Les soignants n'ont pas accès à ce compte rendu : c'est elle qui recopie leurs bilans.  
* **Questionnaire QLQ-C30 :** normalement donné par la secrétaire, fait par la coordinatrice en son absence. Il existe en version initiale, intermédiaire et finale ; le résultat est reporté dans le compte rendu.  
* **Bilan de la consultation initiale :** médecin, civilité, nom, adresse, sexe, antécédents, activité, profession, enfants, historique de la maladie.  
* **Liste des soins :** choisie avec le patient (psy, sport, hypnose…) à partir d'un document du Drive qui répertorie tous les soins de l'Institut. La coordinatrice pose aussi le rendez-vous de suivi, deux à trois mois plus tard, et crée le compte Docadom du patient.  
* **Envoi :** un PDF de l'ensemble est envoyé à la secrétaire, Cathy.

## **Après l'HDJ : le rôle de la secrétaire**

* Le lendemain, elle enregistre le PDF dans le logiciel de l'Hôpital franco-britannique, qui facture et se fait rembourser par la Sécurité sociale en prenant un pourcentage.  
* Elle transmet le dossier au médecin (via Instamed, à confirmer), pour qu'il ait les informations recueillies pendant l'HDJ.  
* Elle appelle le patient pour poser le premier rendez-vous de chaque soin prescrit.  
* Elle tient sur le Drive un suivi des appels : nom du patient, rendez-vous pris ou non. La coordinatrice le consulte pour savoir qui rappeler.  
* Les rendez-vous suivants sont posés par les soignants paramédicaux, et ceux de suivi par les coordinatrices. Les médecins fonctionnent autrement.

## **Consultation de suivi (après 2 à 3 mois)**

* Nouveau QLQ-C30 de suivi, plus détaillé : poids, activité physique, fatigue, douleur, état psychologique.  
* Il faut ressaisir des informations depuis le PDF de la consultation initiale (localisation, traitements).  
* On fait le point sur les soins testés : on les garde, on en ajoute ou on les modifie. Un compte rendu clôt la consultation.  
* La structure des questions est la même pour tous les patients.

## **Les sites**

* **Institut Rafaël :** les soignants paramédicaux et le parcours patient.  
* **Centre Chaptal :** les médecins de l'Institut, installés à proximité faute de place. Ce n'est pas un autre institut : l'Institut est une association, avec les mêmes intervenants.  
* **Clinique Hartmann :** d'où viennent les fondateurs et la plupart des patients.  
* **Hôpital franco-britannique :** locaux utilisés trois fois par semaine pour l'HDJ, et facturation.  
* Selon l'Institut, le centre Chaptal et la clinique Hartmann devraient aussi utiliser la plateforme.

# **03 OUTILS : CE QUI A ÉTÉ DIT**

| Outil | Retour de la coordinatrice |
| :---- | :---- |
| **Instamed** | Outil de référence : dossier patient complet, calendrier lisible (nom complet, couleurs par type de consultation, téléphone ou sur place, plusieurs rendez-vous sur un même créneau). Va être abandonné, probablement pour des raisons de coût. En attendant que Docadom fonctionne correctement, la coordinatrice y double encore ses rendez-vous. Page d'accueil avec statistiques et opérations prévues des patients. |
| **Docadom** | Outil développé en interne, en cours d'adoption. Non synchronisé avec Instamed : tout est saisi deux fois. À prendre comme exemple de ce qu'il ne faut pas faire. Pas d'accès pour l'équipe avant le cahier des charges. |
| **Easystat** | Bilans des soignants pendant l'HDJ et questionnaires. |
| **Google Drive** | Liste des soins de l'Institut ; suivi des appels de la secrétaire. |

## **Docadom : ce qui ne fonctionne pas**

* **Calendrier :** impossible de voir plusieurs soignants en même temps (un onglet par soignant), affichage illisible. Chaque rendez-vous envoie un mail au patient, donc la coordinatrice crée un créneau et met le nom du patient en commentaire.  
* **Messagerie :** la touche Entrée envoie le message, ce qui produit jusqu'à 150 messages.  
* **Pages inutiles :** tableau de bord identique pour tout le monde, liste des rendez-vous qui double le calendrier, réservations, tâches, statistiques, convocations. La page « Tous les soignants » sert, mais pourrait être regroupée avec le planning.  
* **Export CSV / Excel :** ne fonctionne pas.  
* **Profils :** pas de vue adaptée à chaque rôle.

# **04 JOURNÉE TYPE D'UNE COORDINATRICE**

* Elle commence par la messagerie.  
* Jour d'HDJ (consultations initiales) : Instamed, puis Easystat, puis Docadom.  
* Jour de consultations de suivi : Instamed et Docadom seulement. Elle ouvre d'abord le dossier du patient sur Instamed pour avoir une vue d'ensemble.

# **05 BESOINS POUR LA PLATEFORME**

| CE QUE LA COORDINATION VEUT Une seule plateforme qui regroupe tout, plutôt qu'une connexion à Docadom. Un calendrier inspiré d'Instamed, avec les disponibilités de plusieurs soignants affichées et filtrées sur un même écran. Un dossier patient partagé où chaque soignant saisit son bilan une seule fois. Les données de la consultation initiale reprises automatiquement au suivi. Des vues propres à chaque rôle, sans pages inutiles. Une recherche de patient simple, plutôt qu'une longue liste. |
| :---- |

# **06 PROCHAINES ÉTAPES**

| Action | Responsable |
| :---- | :---- |
| **Envoyer un PDF d'exemple du bilan de la consultation initiale, avec un patient fictif** | Amandine |
| **Décrire la structure des bilans de chaque spécialité (coach, nutritionniste, psychologue)** | Équipe, avec les soignants |
| **Faire le point avec les autres coordinatrices sur ce qui marche et ce qui ne marche pas** | Amandine |
| **Contacter la secrétaire sur la planification et le suivi des appels** | Équipe |
| **Demander à Victoria Jolivet un rendez-vous avec les médecins** | Équipe |
| **Envoyer les adresses e-mail de l'équipe à la coordinatrice** | Équipe |
| **Contacter le centre Chaptal et la clinique Hartmann sur leur usage de la plateforme** | Équipe |
| **Prévoir une visite pendant une HDJ à l'Hôpital franco-britannique** | Équipe |
| **Présenter un premier prototype en décembre, puis le cahier des charges en janvier** | Équipe |

# **07 POINTS À CONFIRMER**

| À VALIDER AVEC L'INSTITUT Easystat : développé en interne ou acheté ? La plateforme remplace-t-elle Docadom ou s'y connecte-t-elle ? Les bilans de chaque spécialité ont-ils la même structure ? Comment la secrétaire prend les rendez-vous et ce qu'elle transmet au médecin. Le fonctionnement avec l'Hôpital franco-britannique. Quel outil envoie un e-mail au patient à chaque rendez-vous (Docadom ou Instamed). |
| :---- |

| AI CLINIC × INSTITUT RAFAËL COMPTE RENDU DE RÉUNION Coordination inter-groupes (plateforme parcours patient) 30 NOVEMBRE 2026 · 14H27 · VISIO AVEC PARTAGE D'ÉCRAN · COORDINATION INTER-GROUPES |
| :---- |

| PARTICIPANTS Groupes projet : représentants de trois groupes projet, dont Raphaël et Chris. Animateur : le porte-parole du groupe qui a préparé la proposition de répartition (ci-après « l'animateur »). *Rédigé à partir de la transcription automatique de la réunion. Elle comporte de nombreuses erreurs de reconnaissance : les noms propres et passages incertains sont signalés par (?).* |
| :---- |

# **01 OBJET DE LA RÉUNION**

Organisation commune des groupes avant la soutenance du 16 décembre : répartition du travail, documentation partagée, cohérence de la présentation.

| EN BREF L'école (échange avec « BROG » (?)) maintient le système de notation et attend un produit à montrer le 16 décembre, même inachevé, avec une argumentation sur les informations manquantes. Trois piliers communs à consolider avant le 16 : cahier des charges, guide du produit (fonctionnement de l'application) et tableau de répartition entre groupes. Chaque groupe construit un prototype centré sur sa propre partie, pas sur l'ensemble de la plateforme. Un Google Doc partagé unique centralisera comptes rendus, cahier des charges et guide. Prochain point : lundi prochain (7 décembre ?), 16h–17h. |
| :---- |

# **02 RETOURS DU TERRAIN : OUTILS ET PRATIQUES À L'INSTITUT**

L'animateur a partagé ce qu'il a appris lors de ses échanges avec le personnel de l'Institut :

* **Pas de méthode commune :** chaque soignant a sa propre façon de travailler (exemple cité : le coach sportif).  
* **Secrétaire de coordination :** elle utilise des tableurs (Google Sheets) et deux autres outils pour gérer le planning.  
* **Collaborateurs :** selon les personnes, ils passent par Google Drive / Google Sheets, par l'application interne de l'Institut ou par Instamed (transcrit « Instamèdes », orthographe à vérifier).  
* **Consigne de l'Institut :** s'inspirer principalement d'Instamed pour les fonctionnalités.  
* **Application interne (nom oublié) :** une coordinatrice en a fait la démonstration le lundi de la semaine précédente. Elle a été jugée peu pratique : il ne faut pas s'en inspirer pour l'ergonomie, mais elle reste utile pour comprendre ce que l'outil doit faire.

## **Avancement des rencontres avec les référents**

* Moins de la moitié des référents (liste transmise par Victoria) ont été rencontrés. Des mails ont été envoyés, sans réponse à ce jour.  
* **Personnes déjà vues :** la directrice générale et une bonne partie des coordinatrices.  
* **Contacts maintenus :** Amanda (via le groupe), et le numéro de Judith, une directrice.  
* Les comptes rendus de ces rencontres n'ont pas encore été envoyés dans le groupe commun.

# **03 PROPOSITION DE RÉPARTITION ENTRE LES GROUPES**

Présentée à l'écran par l'animateur. Le lien du document figure dans le message envoyé au groupe pour organiser la réunion. Le groupe de l'animateur propose quatre équipes : trois trinômes et un binôme.

| Équipe | Périmètre |
| :---- | :---- |
| **Trinôme 1** | Espace secrétariat et coordination |
| **Trinôme 2** | Espace soignant |
| **Trinôme 3** | Espace patient |
| **Binôme** | Assemblage de tous les modules et tests de la plateforme, pour vérifier qu'elle répond aux besoins de l'Institut |

* La troisième partie du document contient un tableau détaillant chaque tâche, établi à partir des informations disponibles.  
* **Ce tableau est évolutif :** les tâches changeront à mesure que de nouvelles informations seront recueillies.  
* L'animateur précise que cette répartition n'est qu'une première idée et n'est probablement pas optimale. Elle est à retravailler pour le prochain point.

# **04 DOCUMENTATION COMMUNE : UN GOOGLE DOC PARTAGÉ**

* **Objectif :** regrouper dans un seul document partagé les comptes rendus, le cahier des charges, le suivi et le guide de l'application (comment elle est censée fonctionner).  
* **Droits :** édition pour certaines personnes (dont les trois représentants présents), lecture seule pour les autres.  
* **Fiabilité :** ce document devient la référence pour les informations vérifiées.  
* **Idée évoquée par Raphaël :** fournir ce document à Claude pour compléter le cahier des charges au fur et à mesure.  
* **État actuel :** le cahier des charges existant n'a été rédigé qu'avec les quelques informations disponibles. Il reste largement à compléter.

# **05 ÉCHANGE AVEC L'ÉCOLE**

La semaine précédente, l'animateur a eu un point de 20 minutes avec « BROG » (?), côté école :

* **Notation :** la demande de modifier le système de notation a été refusée. Motif avancé : l'équité avec les centaines d'autres projets menés avec des entreprises, et un système qui fonctionne depuis longtemps. Les participants jugent ce point discutable.  
* **Reconnaissance des difficultés :** l'école admet les problèmes de communication et d'organisation propres au projet Institut Rafaël.  
* **Attente pour le 16 décembre :** présenter un produit, même non terminé, en justifiant ce qui manque et pourquoi.  
* **Précision de Chris :** l'école n'attend pas un produit final, seulement un produit à montrer.

# **06 OPTIONS ENVISAGÉES POUR LE 16 DÉCEMBRE**

| Option | Principe | Points soulevés |
| :---- | :---- | :---- |
| **A : produit commun** | Les trois groupes réunis sortent une plateforme unique, non finalisée, en expliquant ce qui manque, ce qui est prévu et pourquoi cela a pris du temps. | Faisabilité avant le 16 mise en doute : les groupes ne sont pas au même niveau d'avancement. |
| **B : prototypes par groupe** | Chaque groupe présente sa plateforme et explique que les groupes collaboreront ensuite pour construire la vraie plateforme. | Raphaël et le groupe de l'animateur ont déjà un prototype. Le groupe de Chris n'a pas encore de produit à démontrer. |

## **Cas du groupe « newsletter »**

Une catégorisation des groupes entre « newsletter » et « plateforme » a été évoquée. Elle est jugée inapplicable : le travail du groupe newsletter est trop flou et on ne sait pas ce qu'il apporte à la plateforme (pas de vidéo de leur part). Conclusion : c'est aux groupes présents de définir une répartition qu'ils jugent équitable, de la proposer, puis de la défendre en soutenance.

## **Orientation retenue**

Une formule hybride. Un socle commun (cahier des charges, guide du produit, répartition) et un prototype par groupe, limité à sa partie (voir section 08).

# **07 COHÉRENCE DE LA SOUTENANCE**

* **Tous les groupes doivent raconter la même histoire :** chacun explique comment les groupes se sont coordonnés et pourquoi cette répartition a été choisie.  
* Un discours incohérent entre groupes fragiliserait chaque soutenance.

## **Structure de présentation proposée (expliquée à Chris)**

| Étape | Contenu |
| :---- | :---- |
| **1\. Introduction commune** | L'organisation mise en place entre les trois groupes, le cahier des charges, ce à quoi l'application doit ressembler (guide du produit), et le tableau de répartition utilisé par tous. |
| **2\. Partie propre au groupe** | Comment le groupe envisage l'organisation de son espace, avec la démonstration de son prototype. |

Chaque groupe aura accès, dans le cahier des charges, aux parties rédigées par les autres.

# **08 DÉCISIONS**

| \# | Décision |
| :---- | :---- |
| **D1** | Consolider avant le 16 décembre un cahier des charges final et un guide du produit (guide d'utilisation), qui servent de base à tous les groupes. |
| **D2** | Se mettre d'accord avant le 16 sur la répartition entre groupes. Avec D1, ce sont les trois éléments d'organisation communs. |
| **D3** | Chaque prototype se concentre sur la partie attribuée au groupe. Refaire toute la plateforme dans chaque groupe serait redondant et trop long. |
| **D4** | Le design des prototypes importe peu à ce stade, mais doit en principe respecter les codes couleur de l'Institut. |
| **D5** | Le regroupement de tout le travail dans un même espace se fera à la fin du projet, et non dans les deux prochaines semaines. |
| **D6** | Mise en place d'un Google Doc partagé unique (voir section 04). |

# **09 PROCHAINES ÉTAPES**

| Action | Responsable | Échéance |
| :---- | :---- | :---- |
| **Créer le Google Doc partagé et définir les droits (édition / lecture)** | Animateur | Avant le prochain point |
| **Y verser les comptes rendus des rencontres et les envoyer dans le groupe commun** | Animateur | Avant le prochain point |
| **Renvoyer le lien du document de répartition** | Animateur | Fait en séance / à confirmer |
| **Envoyer l'invitation pour la prochaine réunion** | Animateur | Cette semaine |
| **Envoyer la photo du tableau** | À préciser | Dès que possible |
| **Réfléchir à la répartition entre groupes en vue du prochain point** | Tous les représentants | Prochain point |
| **Développer le prototype de sa partie** | Chaque groupe | 16 décembre (finalisation visée le 15 ?) |
| **Rédiger sa partie du cahier des charges et du guide du produit** | Chaque groupe | Avant le 16 décembre |

# **10 POINTS À CONFIRMER**

| POINTS OUVERTS Plus de la moitié des référents n'ont pas été rencontrés et les mails sont restés sans réponse : faut-il relancer, et par quel canal ? Rôle et contribution du groupe « newsletter » dans la plateforme : à clarifier. Le groupe de Chris n'a pas encore de prototype : quel accompagnement d'ici le 16 ? Répartition des équipes à finaliser : la proposition actuelle n'est pas jugée optimale. |
| :---- |

# **11 PROCHAINE RÉUNION**

| PROCHAIN POINT Date : lundi prochain, soit a priori le 7 décembre 2026 (à confirmer). Horaire : 16h–17h. Le créneau 11h–12h était aussi possible, mais l'un des participants a cours de 11h à 13h. Le vendredi est exclu. Participants : les trois représentants de groupe. À l'ordre du jour : validation de la répartition, état du Google Doc partagé, avancement des prototypes. |
| :---- |

