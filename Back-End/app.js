// app.js 
const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');
const serverError = require('./utils/serverError');

// Select an environment file explicitly so local development never has to
// overwrite the O2switch .env file.
const envFile = process.env.ENV_FILE || '.env';
dotenv.config({ path: path.resolve(__dirname, envFile), debug: false });

const app = express();

// Chemin du Front-End
const frontendPath = path.join(__dirname, '../Front-End');

console.log(`[INFO] Frontend path: ${frontendPath}`);
console.log(`[INFO] Répertoire courant: ${__dirname}`);

// Vérifier les variables d'environnement
const requiredEnvs = ['JWT_SECRET', 'DB_HOST', 'DB_USER', 'DB_NAME'];
const missing = requiredEnvs.filter(k => !process.env[k]);
if (missing.length) {
  console.error('[ERROR] Variables d\'environnement manquantes :', missing.join(', '));
  process.exit(1);
}

console.log('[INFO] ENV variables loaded. DB:', process.env.DB_NAME);

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Route pour servir les fichiers avec token
app.use(require('./routes/uploads'));

// Serve static files for Front-End
app.use(express.static(frontendPath, {
  setHeaders: (res, filePath) => {
    if (filePath.endsWith('.js')) {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    } else if (filePath.endsWith('.css')) {
      res.setHeader('Content-Type', 'text/css; charset=utf-8');
    } else if (filePath.endsWith('.html')) {
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
    }
  }
}));

// Routes (chemins simples car on est déjà dans Back-End)
app.use('/api/auth', require('./routes/auth'));
app.use('/api/cours', require('./routes/cours'));
app.use('/api/chapitres', require('./routes/chapitres'));
app.use('/api/modules', require('./routes/modules'));
app.use('/api/sommaire', require('./routes/sommaire'));
app.use('/api/eleves', require('./routes/eleves'));
app.use('/api/inscriptions', require('./routes/inscriptions'));
app.use('/api/lecons', require('./routes/lecons'));
app.use('/api/notes', require('./routes/notes'));
app.use('/api/quiz', require('./routes/quiz'));
app.use('/api/certificats', require('./routes/certificats'));
app.use('/api/ressources', require('./routes/ressourcesRoutes'));
app.use('/api/faq', require('./routes/chatbot'));
app.use('/api/formations', require('./routes/cours'));
app.use('/api/fichiers', require('./routes/fichiers'));

// Test route
app.get('/', (req, res) => {
  res.json({ message: 'Learning Academy API fonctionne !' });
});

app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const messages = {
    400: 'Requête invalide',
    404: 'Ressource introuvable',
    413: 'Requête ou fichier trop volumineux',
    415: 'Format de fichier non autorisé ou contenu invalide',
    416: 'Plage de lecture invalide'
  };
  const status = err.status || err.statusCode;
  if (Object.hasOwn(messages, status)) return res.status(status).json({ message: messages[status] });
  return serverError(res, err);
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Serveur démarré sur le port ${PORT}`);
});

module.exports = app;
