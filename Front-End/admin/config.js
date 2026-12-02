// Configuration API pour tous les fichiers admin
const isLocalHost = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
const API_URL = window.LEARNING_API_URL || (isLocalHost
  ? `${window.location.protocol}//${window.location.hostname}:3000`
  : window.location.origin);

async function protectedUploadUrl(filename) {
  const encoded = encodeURIComponent(filename);
  const response = await fetchAPI(API_URL + '/api/uploads/' + encoded + '/grant', { method: 'POST' });
  if (!response.ok) throw new Error('Fichier indisponible');
  const { grant } = await response.json();
  return API_URL + '/secure-uploads/' + encoded + '?' + new URLSearchParams({ grant });
}

function resourceUrl(url) {
  if (url.startsWith('/uploads/')) {
    return API_URL + '/secure-uploads/' + encodeURIComponent(url.split('/').pop());
  }
  try {
    const link = new URL(url);
    return ['https:', 'http:'].includes(link.protocol) ? link.href.replaceAll('"', '%22') : '';
  } catch {
    return '';
  }
}

document.addEventListener('click', async event => {
  const link = event.target.closest?.('a[href]');
  const privatePrefix = API_URL + '/secure-uploads/';
  if (!link?.href.startsWith(privatePrefix)) return;
  event.preventDefault();
  const popup = link.target === '_blank' ? window.open('about:blank', '_blank') : null;
  if (popup) popup.opener = null;
  try {
    const filename = decodeURIComponent(new URL(link.href).pathname.split('/').pop());
    const url = await protectedUploadUrl(filename);
    if (popup) popup.location.replace(url);
    else window.location.assign(url);
  } catch {
    popup?.close();
    alert('Impossible d’ouvrir ce fichier.');
  }
});

// Vérifier que l'utilisateur a le bon rôle pour la page
function checkRole(expectedRole) {
  const user = JSON.parse(localStorage.getItem('user') || '{}');
  const token = localStorage.getItem('token');
  
  if (!token) {
    window.location.href = '../login.html';
    return false;
  }
  
  if (user.role !== expectedRole) {
    // Mauvaise session, nettoyer et rediriger
    localStorage.clear();
    if (expectedRole === 'admin') {
      window.location.href = '../admin/login.html';
    } else {
      window.location.href = '../login.html';
    }
    return false;
  }
  
  return true;
}

// Fonction fetch avec gestion automatique de l'expiration
async function fetchAPI(url, options = {}) {
  const token = localStorage.getItem('token');
  
  if (!token) {
    // Pas de token, rediriger vers login
    window.location.href = '../login.html';
    throw new Error('Non authentifié');
  }
  
  const res = await fetch(url, {
    ...options,
    headers: {
      ...options.headers,
      'Authorization': 'Bearer ' + token,
      'Content-Type': 'application/json'
    }
  });
  
  // Gestion des erreurs d'authentification
  if (res.status === 401) {
    const data = await res.json().catch(() => ({}));
    localStorage.clear();
    
    if (data.expired) {
      alert('Session expirée. Veuillez vous reconnecter.');
    } else {
      alert('Session invalide. Veuillez vous reconnecter.');
    }
    
    window.location.href = '../login.html';
    throw new Error(data.message || 'Non authentifié');
  }
  
  return res;
}

// Fonction fetch pour FormData (upload de fichiers)
async function fetchAPIFormData(url, options = {}) {
  const token = localStorage.getItem('token');
  
  if (!token) {
    window.location.href = '../login.html';
    throw new Error('Non authentifié');
  }
  
  const res = await fetch(url, {
    ...options,
    headers: {
      'Authorization': 'Bearer ' + token
      // Pas de Content-Type pour FormData
    }
  });
  
  if (res.status === 401) {
    const data = await res.json().catch(() => ({}));
    localStorage.clear();
    
    if (data.expired) {
      alert('Session expirée. Veuillez vous reconnecter.');
    } else {
      alert('Session invalide. Veuillez vous reconnecter.');
    }
    
    window.location.href = '../login.html';
    throw new Error(data.message || 'Non authentifié');
  }
  
  return res;
}
