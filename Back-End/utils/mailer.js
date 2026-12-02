const nodemailer = require('nodemailer');

const transporter = nodemailer.createTransport({
  host: process.env.MAIL_HOST,
  port: parseInt(process.env.MAIL_PORT),
  secure: true,
  auth: {
    user: process.env.MAIL_USER,
    pass: process.env.MAIL_PASS
  },
  tls: {
    rejectUnauthorized: false  
  }
});

exports.sendMail = async ({ to, subject, html }) => {
  try {
    const info = await transporter.sendMail({
      from: `"Learning Academy" <${process.env.MAIL_FROM}>`,
      to,
      subject,
      html
    });
    console.log(`[MAIL] Envoyé à ${to} - Message ID: ${info.messageId}`);
    return true;
  } catch (err) {
    console.error('[MAIL] Erreur:', err.message);
    return false;
  }
};