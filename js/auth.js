/**
 * ログイン・新規登録・パスワード再設定ロジック
 */
window.addEventListener('DOMContentLoaded', () => {
  if (getSession()) {
    location.href = 'dashboard.html';
  }
});

function showAuthBox(mode, btn) {
  document.querySelectorAll('.nav-tab').forEach(t => t.classList.remove('active'));
  btn.classList.add('active');
  ['login', 'register', 'reset'].forEach(k => {
    document.getElementById('box-' + k).style.display = (k === mode) ? 'block' : 'none';
  });
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const userId = document.getElementById('loginUserId').value.trim();
  const password = document.getElementById('loginPassword').value;

  try {
    const user = await callApi('LOGIN', { userId, password });
    saveSession(user);
    location.href = 'dashboard.html';
  } catch (err) {
    alert('ログイン失敗: ' + err.message);
  }
}

async function handleRegisterSubmit(e) {
  e.preventDefault();
  const payload = {
    userId: document.getElementById('regUserId').value.trim(),
    displayName: document.getElementById('regDisplayName').value.trim(),
    password: document.getElementById('regPassword').value,
    secretQuestion: document.getElementById('regQuestion').value,
    secretAnswer: document.getElementById('regAnswer').value.trim()
  };

  try {
    const res = await callApi('REGISTER', payload);
    alert(res.message);
    document.querySelector('.nav-tab').click();
    document.getElementById('loginUserId').value = payload.userId;
  } catch (err) {
    alert('登録エラー: ' + err.message);
  }
}

async function fetchSecretQuestion() {
  const userId = document.getElementById('resetUserId').value.trim();
  if (!userId) return alert('ユーザーIDを入力してください。');

  try {
    const res = await callApi('GET_QUESTION', { userId });
    document.getElementById('displaySecretQuestion').textContent = res.question;
    document.getElementById('resetStep2Form').style.display = 'block';
  } catch (err) {
    alert(err.message);
  }
}

async function handleResetSubmit(e) {
  e.preventDefault();
  const payload = {
    userId: document.getElementById('resetUserId').value.trim(),
    secretAnswer: document.getElementById('resetAnswer').value.trim(),
    newPassword: document.getElementById('resetNewPassword').value
  };

  try {
    const res = await callApi('RESET_PASSWORD', payload);
    alert(res.message);
    document.getElementById('resetStep2Form').style.display = 'none';
    document.querySelector('.nav-tab').click();
  } catch (err) {
    alert('再設定エラー: ' + err.message);
  }
}