# Défauts relevés dans le code

**Projet :** Learning Academy  
**Périmètre :** inscription, accès aux formations, progression, quiz et certificats  
**Référence détaillée :** `ANALYSE_PROCESSUS_FORMATION.md`

Les défauts ci-dessous proviennent de la lecture du code et, lorsque précisé, d’un parcours exécuté sur la base locale `learning_academy_dev`. Les essais temporaires ont été nettoyés. Aucun de ces constats ne signifie que des données de production ont été testées.

## Défauts critiques — accès et intégrité des évaluations

- **Les réponses correctes des quiz sont renvoyées aux élèves.** `GET /api/quiz/:id` et `GET /api/quiz/questions/:id` utilisent des requêtes qui incluent `bonne_reponse`. Un élève connecté peut consulter la correction avant de répondre. **Confirmé par appel API.**
- **Un élève peut soumettre un résultat au nom d’un autre.** `POST /api/quiz/submit` accepte `eleve_id` depuis le navigateur sans le comparer à `req.user.id`. Le résultat est enregistré dans l’historique de l’identifiant fourni. **Confirmé par appel API.**
- **Un élève peut demander un certificat pour un autre compte.** `POST /api/certificats/check-eligibility` accepte `eleve_id` et `force_generate` depuis le corps de la requête. La route exige une authentification, mais pas le rôle admin pour forcer l’émission. **Confirmé par appel API : HTTP 201 pour un élève non inscrit.**

## Défauts élevés — contrôle d’accès aux formations

- **La lecture du détail d’une leçon ne requiert pas de connexion.** `GET /api/lecons/:id` n’a pas le middleware `auth`. **Confirmé par appel API sans jeton : HTTP 200.**
- **Le sommaire ne vérifie pas l’inscription à la formation.** `GET /api/sommaire/:formation_id` vérifie le jeton, mais pas l’inscription. **Confirmé par appel API avec un élève non inscrit : HTTP 200.**
- **La progression peut être modifiée sans inscription.** `POST /api/inscriptions/complete-lesson` vérifie que la leçon existe, mais pas que l’élève est inscrit ni que son rôle est celui d’un élève. **Confirmé par appel API : HTTP 200 pour un élève non inscrit.**
- **Plusieurs lectures de données personnelles utilisent un identifiant fourni dans l’URL sans contrôle propriétaire uniforme.** Exemples : progression et leçons terminées (`/api/eleves/:id/...`), certificats (`/api/certificats/eleve/:eleve_id`) et vérification d’un quiz (`/api/quiz/check/:quiz_id/:eleve_id`). Il faut confirmer pour chaque contrôleur que seul le propriétaire ou un administrateur peut consulter ces données.

## Défauts élevés — progression et fin de formation

- **Le calcul de progression varie selon le rattachement du module.** Certaines requêtes suivent `modules.formation_id`; la fin de leçon passe par `modules → chapitres → formations`. Les modules rattachés directement à une formation sont donc traités différemment. **Confirmé : l’API affichait 50 %, tandis que la colonne stockée affichait 0 %.**
- **Le statut de l’inscription ne passe pas à `terminee`.** Après avoir marqué toutes les leçons de la formation comme terminées, la progression stockée atteint 100 %, mais le statut demeure `en_cours`. **Confirmé par lecture de la base locale après le parcours.**
- **La règle de fin de formation n’est pas unique.** Un contrôleur déclenche la fin à partir de toutes les leçons terminées; la route d’éligibilité au certificat considère un quiz réussi, ou le paramètre `force_generate`. Les deux mécanismes peuvent produire des résultats différents.
- **Le certificat automatique dépend de la branche d’envoi email.** Dans `completeLesson`, la création du certificat se trouve dans le bloc exécuté lorsqu’une adresse email est présente. Un élève sans email peut donc terminer les leçons sans suivre cette génération automatique.
- **Le marqueur `fin_notifie` mélange notification et progression métier.** Il sert de garde à la logique de fin; l’absence d’email ou un échec d’envoi peut empêcher ou désynchroniser la suite du traitement.

## Défauts moyens — évaluations et règles métier

- **Le seuil configuré du quiz n’est pas appliqué à la soumission.** `score_minimum` est enregistré, mais `quizController.submit` calcule et stocke un pourcentage sans déterminer la réussite par rapport à ce seuil. Des écrans et le mécanisme de certificat utilisent plutôt 70 % en dur.
- **Les prérequis pédagogiques sont surtout contrôlés dans le navigateur.** Le parcours affiche une évaluation initiale et une évaluation finale, mais les routes de lecture et de progression ne garantissent pas côté serveur que ces étapes sont réussies avant de continuer.
- **La demande d’inscription n’inscrit pas l’élève.** `POST /api/inscriptions/request` envoie des emails; l’inscription effective dépend ensuite d’une action manuelle de l’administration. `POST /api/inscriptions/enroll` existe aussi et crée directement l’inscription. Il faut clarifier lequel est le flux métier attendu.
- **La création d’un élève sans email peut laisser la requête sans réponse.** Dans `elevesController.create`, l’insertion est faite avant la condition `if (email)`, mais la réponse HTTP 201 apparaît dans cette condition. Le cas sans email semble donc créer le compte sans terminer la réponse.
- **Le flag `certificat_actif` n’est pas appliqué uniformément.** Il est exposé dans l’interface, mais les différents mécanismes d’émission examinés ne le vérifient pas tous avant d’ajouter un certificat.

## Défauts de robustesse à vérifier

- **Plusieurs contrôleurs renvoient `err.message` au client.** Cela peut révéler des détails internes de la base ou du serveur. Les réponses d’erreur devraient rester génériques et les détails être consignés côté serveur.
- **Les opérations de fin de formation ne sont pas atomiques.** Progression, statut, email et certificat sont modifiés/envoyés en plusieurs étapes. Une panne intermédiaire peut laisser un état partiellement mis à jour ou provoquer des notifications répétées.
- **Le parcours d’inscription dépend des emails et d’une action manuelle sans état de demande persistant identifié.** Le code envoie des emails, mais le schéma observé ne contient pas de table dédiée aux demandes, à leur statut, au paiement ou à leur historique.

## Vérifications exécutées

Les cas suivants ont été exécutés contre le serveur Node local :

1. lecture d’une leçon sans jeton;
2. lecture du sommaire par un élève non inscrit;
3. marquage d’une leçon terminée par un élève non inscrit;
4. comparaison du pourcentage de progression API et de la valeur stockée;
5. lecture de la bonne réponse d’un quiz par un élève;
6. génération forcée d’un certificat pour un autre élève non inscrit;
7. soumission d’un quiz avec l’identifiant d’un autre élève;
8. vérification du statut après complétion de toutes les leçons.

Les comptes et contenus créés pour ces essais ont été supprimés de la base locale après exécution.

## Ordre de correction recommandé

1. Retirer `bonne_reponse` des réponses destinées aux élèves.
2. Utiliser `req.user.id` pour toutes les soumissions et vérifier les droits sur les données ciblées.
3. Ajouter un contrôle serveur de l’inscription pour les leçons, ressources, quiz et écritures de progression.
4. Unifier la règle de complétion, le calcul de progression et l’éligibilité au certificat.
5. Corriger les modules directs ou imposer un rattachement obligatoire à un chapitre.
6. Appliquer `score_minimum` côté serveur et contrôler les prérequis pédagogiques.
7. Séparer l’émission du certificat, la notification email et le statut d’inscription.
8. Corriger la réponse de création d’élève sans email et valider les messages d’erreur.
