const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const auth = require('../middleware/auth');
const adminCheck = require('../middleware/adminCheck');

router.post('/login', require('../middleware/loginLimit').byIp, authController.login);
router.post('/change-pin', auth, authController.changePin);

// ── ROUTES SÉCURITÉ ADMIN ──
router.get('/admins', auth, adminCheck, authController.listAdmins);
router.put('/admin/:id/pin', auth, adminCheck, authController.updateAdminPin);
router.put('/admin/:id/identifiant', auth, adminCheck, authController.updateAdminIdentifiant);
router.put('/admin/:id/email', auth, adminCheck, authController.updateAdminEmail);

module.exports = router;
