const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');

const current = path.join(os.homedir(), 'learning-academy-deploy/current/Back-End/app.js');
require(fs.existsSync(current) ? current : './app.js');
