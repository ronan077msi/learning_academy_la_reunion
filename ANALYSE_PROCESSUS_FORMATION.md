# Analyse du processus de formation

**Projet :** Learning Academy  
**Périmètre :** parcours élève et logique API de formation, progression, quiz et certificats  
**Base de lecture :** code présent dans `Front-End/eleve`, `Back-End/routes`, `Back-End/controllers` et `Back-End/schema.sql`.

> Cette analyse décrit ce que la version actuelle du code fait. Elle ne confirme pas le fonctionnement de l’ancienne production ni les règles métier qui n’ont pas été enregistrées dans le projet.

## Vue d’ensemble

```mermaid
flowchart TD
    A[Admin crée formation et contenu] --> B[Élève explore le catalogue]
    B --> C[Élève envoie une demande]
    C --> D[Admin traite paiement et inscrit manuellement l'élève]
    D --> E[Élève consulte ses formations]
    E --> F[Leçons et ressources]
    F --> G[Progression enregistrée par leçon]
    F --> H[Quiz et cas pratiques]
    G --> I{Toutes les leçons marquées terminées ?}
    I -->|Oui| J[Email et génération possible du certificat]
    H --> K[Résultat de quiz enregistré]
    K --> L[Autre route peut générer un certificat dès un quiz réussi]
```

Le flux est donc partiellement défini, mais il ne repose pas encore sur une règle unique de complétion. Les écrans affichent un parcours pédagogique, tandis que plusieurs contrôleurs autorisent des opérations sans vérifier toutes les conditions métier associées.

## Parcours actuel

### 1. Création du contenu par l’administration

Les routes d’administration permettent de créer des formations, chapitres, modules, leçons et quiz. La structure visée est :

`Formation → Chapitres → Modules → Leçons`, avec des quiz éventuellement attachés à une leçon, un module, un chapitre ou directement à une formation.

Le modèle autorise aussi des modules rattachés directement à une formation, sans chapitre. Cela crée une différence de comportement dans les calculs de progression et de complétion décrits plus bas.

### 2. Demande et inscription

Dans `Front-End/eleve/formation.html`, l’élève demande une place avec `POST /api/inscriptions/request`. Le contrôleur envoie une demande par email aux administrateurs et un accusé de réception à l’élève.

Cette demande **ne crée pas l’inscription**. Le message indique que l’administration doit confirmer le paiement, puis inscrire l’élève depuis le panneau d’administration (`POST /api/inscriptions`). Il existe également `POST /api/inscriptions/enroll`, qui inscrit directement l’utilisateur connecté, mais le parcours catalogue observé utilise la demande par email.

Il n’y a pas de traitement de paiement automatisé visible dans ce parcours.

### 3. Accès aux formations et aux leçons

Une fois inscrit, l’élève retrouve ses formations via les endpoints de progression/inscriptions et peut afficher le sommaire, les leçons et les ressources.

Les règles d’accès ne sont pas uniformes : certaines routes requièrent un jeton, mais plusieurs ne vérifient pas que l’élève est inscrit à la formation consultée. Par exemple, la route de détail d’une leçon est publique dans `Back-End/routes/lecons.js`, et le sommaire vérifie l’authentification sans vérifier l’inscription. Les ressources ont, elles, une vérification d’inscription dans leur contrôleur.

### 4. Suivi de la progression

La progression est enregistrée dans `progression` par élève et par leçon. `POST /api/inscriptions/complete-lesson` utilise l’identité portée par le jeton, puis marque la leçon comme terminée. Les vues calculent généralement un pourcentage à partir du nombre de leçons terminées divisé par le nombre total de leçons.

À noter : cet endpoint vérifie que la leçon existe, mais ne vérifie ni l’inscription à sa formation ni que l’utilisateur connecté est un élève. Un utilisateur authentifié peut donc marquer comme terminée une leçon d’une formation à laquelle il n’a pas accès.

Les lectures de progression via `GET /api/eleves/:id/progression` et de leçons terminées prennent un identifiant fourni dans l’URL. Les contrôleurs ne vérifient pas systématiquement que cet identifiant correspond à l’utilisateur connecté ou à un administrateur.

### 5. Quiz et évaluations

Les écrans présentent une évaluation initiale, des quiz liés aux contenus, des cas pratiques et une évaluation finale. Le navigateur soumet les réponses à `POST /api/quiz/submit`; le serveur calcule un score et ajoute une ligne à `resultats_quiz`.

Le code ne montre pas de règle générale qui bloque l’accès à la leçon suivante selon le score. L’évaluation initiale semble contrôlée dans l’interface par l’existence d’un résultat, tandis que le serveur ne fait pas respecter cette condition lors de la lecture d’une leçon ou de la soumission d’une progression.

Le seuil affiché dans certaines pages est de 70 %, mais la soumission du quiz enregistre un résultat sans comparer le score au `score_minimum` du quiz pour déterminer une réussite métier.

### 6. Fin de formation et certificats

Deux mécanismes coexistent :

1. Quand toutes les leçons sont terminées, `completeLesson` met à jour le pourcentage de l’inscription. Si le compte possède une adresse email et qu’aucune notification de fin n’a été envoyée, le contrôleur envoie un email et crée un certificat s’il n’en existe pas déjà.
2. `POST /api/certificats/check-eligibility` vérifie une condition différente : au moins un quiz de la formation réussi à 70 %, ou le paramètre `force_generate`. Il ne vérifie pas la complétion de toutes les leçons ni l’inscription de l’utilisateur ciblé.

Les certificats peuvent aussi être créés manuellement par l’administration. La propriété `certificat_actif` de la formation est affichée côté interface, mais les mécanismes examinés ne l’appliquent pas uniformément avant la création d’un certificat.

## Écarts et risques à corriger

### Priorité critique — réponses des quiz accessibles

`GET /api/quiz/:id` et `GET /api/quiz/questions/:id` renvoient les questions depuis la base, dont le champ `bonne_reponse`. Un élève authentifié peut donc récupérer les réponses avant de soumettre son quiz. Le calcul côté serveur ne protège pas l’évaluation si la correction est déjà envoyée au navigateur.

**À faire :** séparer la lecture élève de la lecture admin et ne jamais inclure `bonne_reponse` dans les réponses destinées aux élèves.

### Priorité critique — certificat générable sans contrôle d’identité ni d’éligibilité

`POST /api/certificats/check-eligibility` est seulement protégé par authentification. Le contrôleur accepte `eleve_id`, `formation_id` et `force_generate` depuis le corps de la requête. Il peut donc être appelé pour un autre élève et la présence de `force_generate` contourne le contrôle du quiz réussi.

**À faire :** dériver l’élève de `req.user.id`, réserver l’émission forcée à un administrateur, et appliquer une seule règle d’éligibilité vérifiée côté serveur.

### Priorité élevée — soumission d’un quiz au nom d’un autre élève

`POST /api/quiz/submit` accepte `eleve_id` fourni par le navigateur et ne le compare pas à l’identité du jeton. Le contrôleur peut enregistrer un résultat au nom d’un autre compte. La route ne vérifie pas non plus que l’élève est inscrit à la formation du quiz.

**À faire :** utiliser `req.user.id`, vérifier l’inscription et confirmer que le quiz appartient à la formation autorisée.

### Priorité élevée — progression sans inscription

La route `complete-lesson` valide seulement l’existence de la leçon. Les routes de détail de leçon et de sommaire ne vérifient pas toutes l’inscription. Des contrôles d’accès existent pour les ressources mais ne sont pas appliqués uniformément aux autres contenus.

**À faire :** centraliser un contrôle d’inscription pour toutes les lectures et écritures du parcours élève, avec une exception explicite pour les administrateurs.

### Priorité élevée — risque d’accès aux données d’un autre élève

Plusieurs endpoints acceptent un identifiant d’élève dans le chemin (`/api/eleves/:id/progression`, `/api/eleves/:id/completed-lessons`, `/api/certificats/eleve/:eleve_id`). L’authentification seule ne suffit pas : les contrôleurs doivent vérifier que l’utilisateur consulte ses propres données, sauf rôle administrateur.

### Priorité élevée — progression et certificat divergent selon la structure

Le calcul de progression utilise parfois `modules.formation_id`, ce qui inclut les modules rattachés directement à une formation. La complétion déclenchée dans `completeLesson` rejoint en revanche `modules → chapitres → formations`, ce qui exclut les modules sans chapitre. Une leçon de ce type peut compter dans un écran de progression, mais pas dans le déclenchement de fin et du certificat.

**À faire :** choisir une seule structure hiérarchique et réutiliser la même requête de calcul partout.

### Priorité élevée — statut d’inscription jamais finalisé de façon cohérente

Le contrôleur met à jour `inscriptions.progression`, mais ne passe pas clairement `inscriptions.statut` à `terminee` lorsque la formation est complète. D’autres écrans filtrent les inscriptions avec `statut = 'en_cours'`; ils peuvent donc continuer à afficher une formation terminée comme en cours.

**À faire :** mettre à jour statut et progression dans une opération cohérente, et définir si la fin dépend uniquement des leçons ou aussi des évaluations.

### Priorité moyenne — fin de formation dépend de la présence d’un email

Dans `completeLesson`, la création du certificat se trouve dans le bloc qui envoie l’email. Si le compte n’a pas d’adresse email, le parcours décrit ne crée pas le certificat automatiquement. De plus, `fin_notifie` sert à la fois de marqueur de notification et de garde pour cette logique métier.

**À faire :** découpler l’émission du certificat de l’envoi email et enregistrer séparément l’état de notification.

### Priorité moyenne — seuil configuré non appliqué uniformément

Les quiz ont un champ `score_minimum`, mais la soumission ne l’utilise pas pour déterminer si l’élève a réussi. Le seuil de 70 % est plutôt codé en dur dans certains écrans et dans la logique du certificat.

**À faire :** retourner un résultat `reussi` calculé côté serveur à partir du seuil configuré du quiz.

## Règle métier cible à valider

Avant de corriger le code, il faut décider explicitement des règles suivantes :

1. Une demande d’inscription devient-elle active uniquement après validation manuelle du paiement ?
2. L’élève doit-il terminer toutes les leçons, réussir tous les quiz requis, ou satisfaire les deux conditions pour obtenir un certificat ?
3. Le seuil de réussite est-il propre à chaque quiz ou uniforme ?
4. Les modules sans chapitre sont-ils permis ?
5. Une formation terminée reste-t-elle visible dans « Mes formations » avec le statut terminé ?
6. Une attestation doit-elle être émise lorsque `certificat_actif` est désactivé ?

## Ordre conseillé des corrections

1. Ne plus exposer les bonnes réponses aux élèves.
2. Sécuriser l’identité des soumissions, progressions et lectures de données personnelles.
3. Vérifier l’inscription à la formation dans toutes les routes élève concernées.
4. Unifier le calcul de progression, la condition de fin et l’éligibilité au certificat.
5. Appliquer `score_minimum` et les types d’évaluation côté serveur.
6. Séparer les notifications email de l’émission des certificats et du statut d’inscription.
7. Ajouter ensuite des scénarios de validation métier couvrant inscription, leçons, quiz, fin et certificat.

## Fichiers examinés

- `Front-End/eleve/formation.html`, `formations.html`, `sommaire.html`, `lecon.html`, `quiz.html`, `certificats.html`
- `Back-End/routes/inscriptions.js`, `lecons.js`, `quiz.js`, `certificats.js`, `eleves.js`, `sommaire.js`
- `Back-End/controllers/inscriptionsController.js`, `leconsController.js`, `quizController.js`, `certificatsController.js`, `elevesController.js`, `sommaireController.js`
- `Back-End/schema.sql`

## Résultats du parcours exécuté en local

Le 29 novembre 2026, un scénario temporaire a été exécuté contre l’API locale sur la base `learning_academy_dev`. Il a créé une formation, deux comptes élève sans adresse email, des modules avec et sans chapitre, des leçons et un quiz. Les lignes temporaires ont été supprimées à la fin du scénario.

| Vérification | Résultat observé | Conclusion |
|---|---|---|
| Lire une leçon sans jeton | `GET /api/lecons/:id` → HTTP 200 | La leçon est accessible sans connexion. |
| Lire le sommaire sans inscription | Élève authentifié mais non inscrit → HTTP 200 | Le sommaire ne contrôle pas l’inscription. |
| Marquer une leçon terminée sans inscription | `POST /api/inscriptions/complete-lesson` → HTTP 200 | La progression peut être créée sans inscription. |
| Progression d’un module rattaché directement à la formation | API : 50 %, valeur `inscriptions.progression` : 0 % | Le calcul visible et la valeur persistée divergent. |
| Lire le détail d’un quiz comme élève | La réponse contient `bonne_reponse: "A"` | La correction est exposée au navigateur. |
| Demander un certificat pour un autre élève non inscrit avec `force_generate` | HTTP 201 | Le contrôle permet l’émission forcée pour un autre compte. |
| Soumettre un quiz avec l’identifiant d’un autre élève | HTTP 200; le résultat apparaît dans l’historique de l’autre compte | Le serveur fait confiance à `eleve_id` envoyé par le navigateur. |
| Terminer toutes les leçons | Progression stockée : 100 %; statut : `en_cours` | Le statut d’inscription n’est pas basculé en « terminée ». |

Ces résultats sont des réponses réelles de l’API pendant le scénario local, et non de simples déductions statiques. Aucun email n’a été envoyé : les comptes temporaires n’avaient pas d’adresse email.
