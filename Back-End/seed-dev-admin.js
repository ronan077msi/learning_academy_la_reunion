const path = require('path');
const dotenv = require('dotenv');

const envFile = process.env.ENV_FILE || '.env.local';
dotenv.config({ path: path.resolve(__dirname, envFile) });

if (process.env.NODE_ENV !== 'development' || process.env.DB_NAME !== 'learning_academy_dev') {
  console.error('Refusing to seed: this script only runs against learning_academy_dev in development mode.');
  process.exit(1);
}

const db = require('./models/db');
const bcrypt = require('bcryptjs');

async function seedDevAdmin() {
  const identifiant = process.env.DEV_ADMIN_ID || 'admin1';
  const pin = process.env.DEV_ADMIN_PIN;
  if (!pin) throw new Error('DEV_ADMIN_PIN is required in the local environment file.');

  const [existing] = await db.query(
    'SELECT id FROM utilisateurs WHERE identifiant = ?',
    [identifiant]
  );

  if (existing.length) {
    console.log(`Local admin already exists (id ${existing[0].id}); no changes made.`);
    return;
  }

  const pinHash = await bcrypt.hash(pin, 10);
  const [result] = await db.query(
    'INSERT INTO utilisateurs (identifiant, nom, email, pin, role, actif) VALUES (?, ?, NULL, ?, ?, 1)',
    [identifiant, 'Admin local', pinHash, 'admin']
  );
  console.log(`Created local admin ${identifiant} (id ${result.insertId}).`);
}

seedDevAdmin()
  .catch((err) => {
    console.error('Could not create local admin:', err.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.end();
  });
