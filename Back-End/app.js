const express = require('express');
const cors = require('cors');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config();

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));
app.use(express.static(path.join(__dirname, '../Front-End')));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/cours', require('./routes/cours'));
app.use('/api/eleves', require('./routes/eleves'));
app.use('/api/quiz', require('./routes/quiz'));
app.use('/api/certificats', require('./routes/certificats'));
app.use('/api/ressources', require('./routes/ressources'));

// Test route
app.get('/', (req, res) => {
  res.json({ message: 'Learning Academy API fonctionne !' });
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Serveur démarré sur le port ${PORT}`);
});

module.exports = app;