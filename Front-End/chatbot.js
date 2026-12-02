let faqData = [];

// Default FAQ
const defaultFAQ = [
  { mots: ['bonjour', 'salut', 'hello', 'bonsoir'], reponse: '👋 Bonjour ! Je suis votre assistant Learning Academy. Comment puis-je vous aider ?' },
  { mots: ['cours', 'formation', 'formations'], reponse: '📚 Vous avez accès à nos formations. Rendez-vous dans "Mes formations" depuis votre dashboard.' },
  { mots: ['quiz', 'test', 'questionnaire'], reponse: '✅ Les quiz se trouvent à la fin de chaque module. Un score minimum de 70% est requis pour continuer.' },
  { mots: ['certificat', 'diplome', 'attestation'], reponse: '🏆 Votre certificat est généré automatiquement à la fin de chaque formation réussie.' },
  { mots: ['pin', 'mot de passe', 'password', 'connexion'], reponse: '🔑 Contactez votre administrateur pour modifier votre PIN de connexion.' },
  { mots: ['progression', 'avancement', 'progress'], reponse: '📊 Votre progression est visible sur votre dashboard dans la section "Mes formations".' },
  { mots: ['pdf', 'document', 'télécharger', 'ressource'], reponse: '📄 Les ressources sont disponibles dans chaque formation.' },
  { mots: ['note', 'notes'], reponse: '📝 Vous pouvez prendre des notes dans chaque leçon. Elles sont sauvegardées automatiquement.' },
  { mots: ['aide', 'help', 'probleme', 'problème'], reponse: '🆘 Pour tout problème, contactez votre administrateur.' },
  { mots: ['merci', 'thanks'], reponse: '😊 Avec plaisir ! N\'hésitez pas si vous avez d\'autres questions.' },
];

async function loadFAQsFromAPI() {
  try {
    const token = localStorage.getItem('token');
    if (!token) {
      faqData = defaultFAQ;
      return;
    }
    
    const headers = { 'Authorization': 'Bearer ' + token };
    const apiBase = window.LEARNING_API_URL || (['localhost', '127.0.0.1', '::1'].includes(location.hostname)
      ? `${location.protocol}//${location.hostname}:3000`
      : location.origin);
    const response = await fetch(`${apiBase}/api/faq`, { headers });
    
    if (response.ok) {
      const data = await response.json();
      if (Array.isArray(data) && data.length > 0) {
        faqData = data.map(item => ({
          mots: (item.question || '').toLowerCase().split(/[\s,]+/).filter(w => w.length > 2),
          reponse: item.reponse || item.answer || item.response || 'Pas de réponse disponible'
        }));
        console.log('✓ FAQs chargées depuis l\'API:', faqData.length);
      } else {
        faqData = defaultFAQ;
      }
    } else {
      faqData = defaultFAQ;
    }
  } catch (err) {
    console.warn('FAQ API non disponible, utilisation des FAQs par défaut:', err.message);
    faqData = defaultFAQ;
  }
}

function chatbotReponse(message) {
  const msg = message.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  
  // Use API FAQs if available
  const faqList = faqData.length > 0 ? faqData : defaultFAQ;
  
  for (const item of faqList) {
    if (item.mots && item.mots.some(mot => msg.includes(mot))) {
      return item.reponse;
    }
  }
  return "🤔 Je n'ai pas compris votre question. Contactez un administrateur pour plus d'aide.";
}

function initChatbot() {
  const html = `
    <div id="chatbot-btn" onclick="toggleChatbot()" title="Assistant">
      <i class="bi bi-chat-dots-fill"></i>
    </div>
    <div id="chatbot-box">
      <div id="chatbot-header">
        <div style="display:flex;align-items:center;gap:10px">
          <div style="width:32px;height:32px;border-radius:50%;background:rgba(255,255,255,0.2);display:flex;align-items:center;justify-content:center">
            <i class="bi bi-robot"></i>
          </div>
          <div>
            <div style="font-weight:600;font-size:0.9rem">Assistant Learning</div>
            <div style="font-size:0.7rem;opacity:0.8">● En ligne</div>
          </div>
        </div>
        <button onclick="toggleChatbot()" style="background:none;border:none;color:white;font-size:1.2rem;cursor:pointer">✕</button>
      </div>
      <div id="chatbot-messages">
        <div class="msg bot">👋 Bonjour ! Je suis votre assistant. Comment puis-je vous aider ?</div>
      </div>
      <div id="chatbot-input-area">
        <input type="text" id="chatbot-input" placeholder="Posez votre question..." onkeypress="if(event.key==='Enter') sendMsg()">
        <button onclick="sendMsg()"><i class="bi bi-send-fill"></i></button>
      </div>
    </div>
  `;

  const styles = `
    <style>
      #chatbot-btn {
        position: fixed;
        bottom: 28px; right: 28px;
        width: 56px; height: 56px;
        background: linear-gradient(135deg, #1a3a6b, #0d2144);
        border-radius: 50%;
        display: flex; align-items: center; justify-content: center;
        color: white; font-size: 1.4rem;
        cursor: pointer;
        box-shadow: 0 4px 20px rgba(26,58,107,0.4);
        z-index: 9999;
        transition: transform 0.2s;
      }
      #chatbot-btn:hover { transform: scale(1.1); }

      #chatbot-box {
        position: fixed;
        bottom: 96px; right: 28px;
        width: 320px;
        background: white;
        border-radius: 16px;
        box-shadow: 0 8px 40px rgba(0,0,0,0.15);
        z-index: 9998;
        display: none;
        flex-direction: column;
        overflow: hidden;
        animation: slideUp 0.3s ease;
      }

      @keyframes slideUp {
        from { opacity: 0; transform: translateY(20px); }
        to { opacity: 1; transform: translateY(0); }
      }

      #chatbot-header {
        background: linear-gradient(135deg, #1a3a6b, #0d2144);
        color: white;
        padding: 14px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
      }

      #chatbot-messages {
        height: 280px;
        overflow-y: auto;
        padding: 16px;
        display: flex;
        flex-direction: column;
        gap: 10px;
        background: #f8f9fc;
      }

      .msg {
        max-width: 85%;
        padding: 10px 14px;
        border-radius: 12px;
        font-size: 0.85rem;
        line-height: 1.5;
      }

      .msg.bot {
        background: white;
        border: 1px solid #e8ecf4;
        align-self: flex-start;
        border-radius: 4px 12px 12px 12px;
        color: #333;
      }

      .msg.user {
        background: linear-gradient(135deg, #1a3a6b, #0d2144);
        color: white;
        align-self: flex-end;
        border-radius: 12px 12px 4px 12px;
      }

      #chatbot-input-area {
        display: flex;
        gap: 8px;
        padding: 12px;
        border-top: 1px solid #eee;
        background: white;
      }

      #chatbot-input {
        flex: 1;
        border: 1.5px solid #e0e0e0;
        border-radius: 8px;
        padding: 8px 12px;
        font-size: 0.85rem;
        outline: none;
        font-family: 'DM Sans', sans-serif;
      }

      #chatbot-input:focus { border-color: #1a3a6b; }

      #chatbot-input-area button {
        background: linear-gradient(135deg, #1a3a6b, #0d2144);
        color: white;
        border: none;
        border-radius: 8px;
        width: 36px; height: 36px;
        cursor: pointer;
        display: flex; align-items: center; justify-content: center;
        transition: transform 0.2s;
      }

      #chatbot-input-area button:hover { transform: scale(1.05); }
    </style>
  `;

  document.head.insertAdjacentHTML('beforeend', styles);
  document.body.insertAdjacentHTML('beforeend', html);
}

function toggleChatbot() {
  const box = document.getElementById('chatbot-box');
  box.style.display = box.style.display === 'flex' ? 'none' : 'flex';
  if (box.style.display === 'flex') {
    document.getElementById('chatbot-input').focus();
  }
}

function sendMsg() {
  const input = document.getElementById('chatbot-input');
  const msg = input.value.trim();
  if (!msg) return;

  const messages = document.getElementById('chatbot-messages');


  const userMessage = document.createElement('div');
  userMessage.className = 'msg user';
  userMessage.textContent = msg;
  messages.appendChild(userMessage);
  input.value = '';

  const typingId = 'typing-' + Date.now();
  messages.innerHTML += `<div class="msg bot" id="${typingId}">⏳ En train d'écrire...</div>`;
  messages.scrollTop = messages.scrollHeight;


  setTimeout(() => {
    const typing = document.getElementById(typingId);
    if (typing) typing.textContent = chatbotReponse(msg);
    messages.scrollTop = messages.scrollHeight;
  }, 600);
}


document.addEventListener('DOMContentLoaded', () => {
  loadFAQsFromAPI();
  initChatbot();
});
