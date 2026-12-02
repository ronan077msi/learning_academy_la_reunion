const bcrypt = require('bcryptjs');

bcrypt.hash('1234', 10, (err, hash) => {
  if (err) {
    console.error('Erreur:', err);
  } else {
    console.log('Hash pour PIN 1234:');
    console.log(hash);
  }
});
