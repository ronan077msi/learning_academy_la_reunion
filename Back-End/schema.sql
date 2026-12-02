-- Learning Academy: reconstructed MariaDB schema for LOCAL DEVELOPMENT.
-- Source: active backend queries plus the partial SQL/JS migrations in the
-- Desktop copy. This creates structure only; it does not restore lost records.
-- Do not import this into production without reviewing it and taking a backup.

CREATE DATABASE IF NOT EXISTS learning_academy_dev
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE learning_academy_dev;

-- Accounts used by the login and student/admin controllers.
CREATE TABLE IF NOT EXISTS utilisateurs (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  identifiant VARCHAR(100) NOT NULL,
  nom VARCHAR(150) NOT NULL,
  prenom VARCHAR(150) NULL,
  email VARCHAR(254) NULL,
  pin VARCHAR(255) NOT NULL,
  role ENUM('admin', 'eleve') NOT NULL DEFAULT 'eleve',
  actif TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_utilisateurs_identifiant (identifiant),
  UNIQUE KEY uq_utilisateurs_email (email),
  KEY idx_utilisateurs_role_actif (role, actif)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Course catalog. `image` remains for older frontend reads; current writes use
-- `image_url`.
CREATE TABLE IF NOT EXISTS formations (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  titre VARCHAR(255) NOT NULL,
  description LONGTEXT NULL,
  image VARCHAR(500) NULL,
  image_url VARCHAR(500) NULL,
  categorie VARCHAR(120) NULL,
  statut VARCHAR(40) NOT NULL DEFAULT 'publie',
  niveau VARCHAR(60) NOT NULL DEFAULT 'debutant',
  duree VARCHAR(100) NULL,
  prix DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  certificat_actif TINYINT(1) NOT NULL DEFAULT 1,
  certificat_mode VARCHAR(40) NOT NULL DEFAULT 'auto',
  certificat_email VARCHAR(254) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_formations_statut (statut),
  KEY idx_formations_created (created_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chapitres (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  formation_id INT UNSIGNED NOT NULL,
  titre VARCHAR(255) NOT NULL,
  description TEXT NULL,
  ordre INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_chapitres_formation_ordre (formation_id, ordre),
  CONSTRAINT fk_chapitres_formation
    FOREIGN KEY (formation_id) REFERENCES formations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS modules (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  formation_id INT UNSIGNED NOT NULL,
  chapitre_id INT UNSIGNED NULL,
  titre VARCHAR(255) NOT NULL,
  ordre INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_modules_formation_ordre (formation_id, ordre),
  KEY idx_modules_chapitre_ordre (chapitre_id, ordre),
  CONSTRAINT fk_modules_formation
    FOREIGN KEY (formation_id) REFERENCES formations(id) ON DELETE CASCADE,
  CONSTRAINT fk_modules_chapitre
    FOREIGN KEY (chapitre_id) REFERENCES chapitres(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS lecons (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  module_id INT UNSIGNED NOT NULL,
  titre VARCHAR(255) NOT NULL,
  contenu LONGTEXT NULL,
  video_url VARCHAR(500) NULL,
  pdf_url VARCHAR(500) NULL,
  video_taille INT UNSIGNED NOT NULL DEFAULT 0,
  ordre INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_lecons_module_ordre (module_id, ordre),
  CONSTRAINT fk_lecons_module
    FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS inscriptions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  utilisateur_id INT UNSIGNED NOT NULL,
  formation_id INT UNSIGNED NOT NULL,
  date_inscription DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  progression TINYINT UNSIGNED NOT NULL DEFAULT 0,
  statut ENUM('en_cours', 'terminee', 'abandonnee') NOT NULL DEFAULT 'en_cours',
  fin_notifie TINYINT(1) NOT NULL DEFAULT 0,
  PRIMARY KEY (id),
  UNIQUE KEY uq_inscriptions_utilisateur_formation (utilisateur_id, formation_id),
  KEY idx_inscriptions_formation (formation_id),
  KEY idx_inscriptions_statut (statut),
  CONSTRAINT fk_inscriptions_utilisateur
    FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE CASCADE,
  CONSTRAINT fk_inscriptions_formation
    FOREIGN KEY (formation_id) REFERENCES formations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- This is the table used by the active API/controllers.
CREATE TABLE IF NOT EXISTS progression (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  eleve_id INT UNSIGNED NOT NULL,
  lecon_id INT UNSIGNED NOT NULL,
  termine TINYINT(1) NOT NULL DEFAULT 0,
  date_completion DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_progression_eleve_lecon (eleve_id, lecon_id),
  KEY idx_progression_lecon_termine (lecon_id, termine),
  CONSTRAINT fk_progression_eleve
    FOREIGN KEY (eleve_id) REFERENCES utilisateurs(id) ON DELETE CASCADE,
  CONSTRAINT fk_progression_lecon
    FOREIGN KEY (lecon_id) REFERENCES lecons(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Legacy table created by the older inscription migration. The current API
-- uses `progression`; retained here for compatibility with older code/data.
CREATE TABLE IF NOT EXISTS progression_lecons (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  utilisateur_id INT UNSIGNED NOT NULL,
  lecon_id INT UNSIGNED NOT NULL,
  completed TINYINT(1) NOT NULL DEFAULT 0,
  date_completion DATETIME NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_progression_lecons_utilisateur (utilisateur_id, lecon_id),
  CONSTRAINT fk_progression_lecons_utilisateur
    FOREIGN KEY (utilisateur_id) REFERENCES utilisateurs(id) ON DELETE CASCADE,
  CONSTRAINT fk_progression_lecons_lecon
    FOREIGN KEY (lecon_id) REFERENCES lecons(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS notes (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  eleve_id INT UNSIGNED NOT NULL,
  lecon_id INT UNSIGNED NOT NULL,
  contenu LONGTEXT NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_notes_eleve_lecon (eleve_id, lecon_id),
  KEY idx_notes_lecon (lecon_id),
  CONSTRAINT fk_notes_eleve
    FOREIGN KEY (eleve_id) REFERENCES utilisateurs(id) ON DELETE CASCADE,
  CONSTRAINT fk_notes_lecon
    FOREIGN KEY (lecon_id) REFERENCES lecons(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS fichiers_lecon (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  lecon_id INT UNSIGNED NOT NULL,
  nom_fichier VARCHAR(255) NOT NULL,
  chemin_fichier VARCHAR(500) NOT NULL,
  type_fichier VARCHAR(50) NOT NULL DEFAULT 'document',
  taille BIGINT UNSIGNED NOT NULL DEFAULT 0,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_fichiers_lecon (lecon_id),
  KEY idx_fichiers_type (type_fichier),
  CONSTRAINT fk_fichiers_lecon_lecon
    FOREIGN KEY (lecon_id) REFERENCES lecons(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS quiz (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  titre VARCHAR(255) NOT NULL,
  type VARCHAR(50) NOT NULL DEFAULT 'module',
  score_minimum TINYINT UNSIGNED NOT NULL DEFAULT 70,
  lecon_id INT UNSIGNED NULL,
  module_id INT UNSIGNED NULL,
  chapitre_id INT UNSIGNED NULL,
  formation_id INT UNSIGNED NULL,
  cas_type VARCHAR(50) NULL,
  sujet_pdf VARCHAR(500) NULL,
  email_rendu VARCHAR(254) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_quiz_lecon (lecon_id),
  KEY idx_quiz_module (module_id),
  KEY idx_quiz_chapitre (chapitre_id),
  KEY idx_quiz_formation (formation_id),
  KEY idx_quiz_type (type),
  CONSTRAINT fk_quiz_lecon
    FOREIGN KEY (lecon_id) REFERENCES lecons(id) ON DELETE CASCADE,
  CONSTRAINT fk_quiz_module
    FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE,
  CONSTRAINT fk_quiz_chapitre
    FOREIGN KEY (chapitre_id) REFERENCES chapitres(id) ON DELETE CASCADE,
  CONSTRAINT fk_quiz_formation
    FOREIGN KEY (formation_id) REFERENCES formations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS questions (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  quiz_id INT UNSIGNED NOT NULL,
  question TEXT NOT NULL,
  -- Both columns are kept because older schema code uses `type_reponse` while
  -- the active quiz controller writes `type_question`.
  type_question VARCHAR(50) NOT NULL DEFAULT 'qcm',
  type_reponse VARCHAR(50) NOT NULL DEFAULT 'multiple_choice',
  option_a VARCHAR(255) NULL,
  option_b VARCHAR(255) NULL,
  option_c VARCHAR(255) NULL,
  option_d VARCHAR(255) NULL,
  bonne_reponse VARCHAR(255) NOT NULL,
  ordre INT NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_questions_quiz_ordre (quiz_id, ordre),
  CONSTRAINT fk_questions_quiz
    FOREIGN KEY (quiz_id) REFERENCES quiz(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS resultats_quiz (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  eleve_id INT UNSIGNED NOT NULL,
  quiz_id INT UNSIGNED NOT NULL,
  score TINYINT UNSIGNED NOT NULL,
  tentatives INT UNSIGNED NOT NULL DEFAULT 1,
  -- `date_submission` comes from the old migration; the active API orders by
  -- `date_passage`. Both are supplied for compatibility.
  date_submission TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  date_passage TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_resultats_eleve_quiz (eleve_id, quiz_id),
  KEY idx_resultats_date_passage (date_passage),
  CONSTRAINT fk_resultats_quiz_eleve
    FOREIGN KEY (eleve_id) REFERENCES utilisateurs(id) ON DELETE CASCADE,
  CONSTRAINT fk_resultats_quiz_quiz
    FOREIGN KEY (quiz_id) REFERENCES quiz(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS progression_quiz (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  eleve_id INT UNSIGNED NOT NULL,
  quiz_id INT UNSIGNED NOT NULL,
  statut VARCHAR(50) NOT NULL DEFAULT 'not_started',
  score_final TINYINT UNSIGNED NULL,
  date_start TIMESTAMP NULL DEFAULT NULL,
  date_completion TIMESTAMP NULL DEFAULT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_progression_quiz_eleve_quiz (eleve_id, quiz_id),
  KEY idx_progression_quiz_statut (statut),
  CONSTRAINT fk_progression_quiz_eleve
    FOREIGN KEY (eleve_id) REFERENCES utilisateurs(id) ON DELETE CASCADE,
  CONSTRAINT fk_progression_quiz_quiz
    FOREIGN KEY (quiz_id) REFERENCES quiz(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS certificats (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  eleve_id INT UNSIGNED NOT NULL,
  formation_id INT UNSIGNED NOT NULL,
  code_unique VARCHAR(100) NOT NULL,
  date_obtention DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_certificats_code (code_unique),
  UNIQUE KEY uq_certificats_eleve_formation (eleve_id, formation_id),
  KEY idx_certificats_formation (formation_id),
  CONSTRAINT fk_certificats_eleve
    FOREIGN KEY (eleve_id) REFERENCES utilisateurs(id) ON DELETE CASCADE,
  CONSTRAINT fk_certificats_formation
    FOREIGN KEY (formation_id) REFERENCES formations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS ressources (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  titre VARCHAR(255) NOT NULL,
  formation_id INT UNSIGNED NOT NULL,
  type VARCHAR(50) NOT NULL DEFAULT 'document',
  fichier_url VARCHAR(500) NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_ressources_formation (formation_id),
  CONSTRAINT fk_ressources_formation
    FOREIGN KEY (formation_id) REFERENCES formations(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE IF NOT EXISTS chatbot_faq (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  question TEXT NOT NULL,
  reponse LONGTEXT NOT NULL,
  actif TINYINT(1) NOT NULL DEFAULT 1,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_chatbot_faq_actif (actif)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
