/**
 * 共通設定・API通信・セッション管理モジュール
 */
const CONFIG = {
  // ★ここにGASをウェブアプリとしてデプロイした際のURLを貼り付けてください
  GAS_API_URL: 'https://script.google.com/macros/s/AKfycbwufkyTfcvrxOODOXTpzNncRqLOBMFgqkNod3wwP29SFWUPgztJSgjm9CxFS5K3buQM/exec',
  SESSION_KEY: 'mc_gov_session_v1'
};

// GASへPOST送信する共通関数（CORS回避のため text/plain で送信）
async function callApi(action, payload = {}) {
  setLoading(true);
  try {
    const res = await fetch(CONFIG.GAS_API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, payload })
    });
    const json = await res.json();
    if (!json.ok) {
      throw new Error(json.message || 'サーバーエラーが発生しました');
    }
    return json.data;
  } finally {
    setLoading(false);
  }
}

// ローディング表示切り替え
function setLoading(isLoading) {
  const el = document.getElementById('loadingOverlay');
  if (!el) return;
  if (isLoading) el.classList.add('show');
  else el.classList.remove('show');
}

// セッション保存・取得・破棄
function saveSession(userObj) {
  sessionStorage.setItem(CONFIG.SESSION_KEY, JSON.stringify(userObj));
}

function getSession() {
  const raw = sessionStorage.getItem(CONFIG.SESSION_KEY);
  return raw ? JSON.parse(raw) : null;
}

function logout() {
  sessionStorage.removeItem(CONFIG.SESSION_KEY);
  location.href = 'index.html';
}

// iPadの重いスクリーンショットを送信前に自動リサイズ＆JPEG圧縮する関数
function compressImageFile(file, maxWidth = 1280, quality = 0.8) {
  return new Promise((resolve, reject) => {
    if (!file) return resolve('');
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        if (w > maxWidth) {
          h = Math.round((h * maxWidth) / w);
          w = maxWidth;
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = e.target.result;
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

// XSS対策用HTMLエスケープ
function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}