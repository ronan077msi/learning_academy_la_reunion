// Générer un hash bcrypt pour le PIN 1234
const bcrypt = require('bcryptjs');

(async () => {
  try {
    const pin = '1234';
    const hash = await bcrypt.hash(pin, 10);
    console.log(`\nPIN: ${pin}`);
    console.log(`Hash: ${hash}\n`);
    console.log('Copie ce hash et mets-le dans la base de données pour l\'utilisateur admin1.\n');
    process.exit(0);
  } catch (err) {
    console.error('Erreur:', err.message);
    process.exit(1);
  }
})();
