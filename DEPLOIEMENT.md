# Déploiement de Learning Academy sur o2switch

GitHub Actions teste les propositions de changement vers `main`. Après un push sur `main`, il démarre Express sous Node.js 22, vérifie le chargement de la page de gestion des fichiers et le refus d’un accès anonyme à l’API. Si ces contrôles réussissent, le workflow avance la branche `o2switch-ready`. Un cron sur o2switch récupère cette branche avec une clé GitHub en lecture seule.

## Première installation

1. Publier le workflow et le dossier `deploy/` sur GitHub. Vérifier dans **Actions → Validation et livraison o2switch** que les deux tâches réussissent sur `main`. Le dépôt doit autoriser le workflow à écrire dans `o2switch-ready`.
2. Dans le terminal cPanel, configurer une clé SSH de déploiement en lecture seule pour le dépôt `ronan077msi/learning_academy_la_reunion`. Vérifier l’empreinte SSH de GitHub lors de la première connexion et tester `git ls-remote git@github.com:ronan077msi/learning_academy_la_reunion.git refs/heads/o2switch-ready`. [Accès Git sur o2switch](https://faq.o2switch.fr/cpanel/fichiers/gitweb/)
3. Confirmer dans **Setup Node.js App** l’application Node 22 du domaine `learning-academy.re`, sa racine `~/learning-academy.re/Back-End` et son environnement `~/nodevenv/learning-academy/22`. Le script reprend ces chemins du fichier Apache du projet. Il suppose un dossier `uploads/` persistant à la racine du backend et utilise son fichier `.env` si présent. Les variables définies dans Passenger sont également disponibles à l’application. [Configuration Node.js sur o2switch](https://faq.o2switch.fr/cpanel/logiciels/hebergement-nodejs-multi-version/)
4. Exécuter sur le serveur, avec le compte de l’application, une fois la branche validée disponible.

   ```bash
   set -e
   state="$HOME/learning-academy-deploy"
   app="$HOME/learning-academy.re/Back-End"
   mkdir -p "$state" "$app/uploads"
   chmod 700 "$state"
   git init --bare "$state/repo.git"
   git --git-dir="$state/repo.git" remote add origin git@github.com:ronan077msi/learning_academy_la_reunion.git
   git --git-dir="$state/repo.git" fetch origin refs/heads/o2switch-ready
   git --git-dir="$state/repo.git" show FETCH_HEAD:deploy/o2switch.sh > "$state/o2switch.sh"
   git --git-dir="$state/repo.git" show FETCH_HEAD:deploy/passenger.cjs > "$app/passenger.cjs"
   ```

5. Dans **Setup Node.js App**, choisir `passenger.cjs` comme fichier de démarrage et redémarrer. À ce stade, le lanceur charge le `app.js` existant. Lancer ensuite `bash "$HOME/learning-academy-deploy/o2switch.sh"` et vérifier que la version annoncée correspond à la branche validée.
6. Dans **Tâches cron**, choisir une fréquence de cinq minutes et utiliser la commande suivante.

   ```bash
   /bin/bash "$HOME/learning-academy-deploy/o2switch.sh" >> "$HOME/learning-academy-deploy/deploy.log" 2>&1
   ```

## Exploitation

Chaque révision est préparée dans son propre dossier avec ses dépendances. Le script réutilise les fichiers envoyés par les élèves et la configuration de production. Il bascule le lien `current` après le test local, demande le redémarrage de Passenger et contrôle le numéro de version servi en HTTPS. En cas d’échec du contrôle, il rebascule vers la dernière version confirmée, ou vers l’application initiale au premier déploiement. Le résultat côté serveur figure dans `deploy.log`. Le succès de la tâche GitHub « livrer » confirme uniquement la disponibilité de la version pour le cron.

Pour revenir durablement à une version, annuler le changement concerné sur `main` et laisser le pipeline valider le nouveau commit. Les migrations SQL nécessitent une opération distincte. Surveiller la place des anciennes versions dans `releases/` et conserver la version active ainsi que la version de secours. En cas de modification du script de cron ou du lanceur, réinstaller les deux fichiers depuis la révision validée comme à l’étape 4.
