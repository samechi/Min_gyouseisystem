(function () {
  const SESSION_KEY = 'examSession';
  const EXAM_KEY = 'generalExam1000';
  const EXAM_MS = 150 * 60 * 1000;
  const BREAK_MS = 60 * 60 * 1000;

  function readSession() {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch (error) {
      return null;
    }
  }

  function saveSession(session) {
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  }

  function formatTime(totalSeconds) {
    const seconds = Math.max(0, Math.ceil(totalSeconds));
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  }

  function start(candidateName) {
    const now = Date.now();
    saveSession({
      candidateName,
      examEndsAt: now + EXAM_MS,
      breakUsed: 0,
      breakActive: false,
      breakStartedAt: null,
      breakEndsAt: null,
      interrupted: false,
      expired: false
    });
  }

  function ensureSession() {
    let session = readSession();
    if (!session) {
      session = {
        candidateName: '',
        examEndsAt: Date.now() + EXAM_MS,
        breakUsed: 0,
        breakActive: false,
        breakStartedAt: null,
        breakEndsAt: null,
        interrupted: false,
        expired: false
      };
      saveSession(session);
    }
    return session;
  }

  function getResultUrl() {
    const inKamokus = /\/kamokus\/[^/]+\.html(?:[?#].*)?$/.test(location.pathname);
    return inKamokus ? 'result.html' : 'kamokus/result.html';
  }

  function interrupt() {
    if (!confirm('試験を中断しますか？現在の回答結果は破棄されます。')) return;
    const session = ensureSession();
    session.interrupted = true;
    saveSession(session);
    localStorage.removeItem(EXAM_KEY);
    window.location.href = '../index.html';
  }

  function resumeFromBreak(session) {
    if (!session.breakActive) return session;
    const elapsed = Math.min(BREAK_MS, Math.max(0, Date.now() - session.breakStartedAt));
    session.examEndsAt += elapsed;
    session.breakActive = false;
    session.breakStartedAt = null;
    session.breakEndsAt = null;
    saveSession(session);
    return session;
  }

  function injectInterface() {
    const style = document.createElement('style');
    style.textContent = `
      .exam-session-bar { position: sticky; top: 0; z-index: 1000; display: flex; align-items: center; justify-content: center; gap: 12px; padding: 8px 12px; background: #0f172a; color: #fff; box-shadow: 0 2px 8px rgba(15,23,42,.25); }
      .exam-session-bar .exam-timer { min-width: 78px; font-size: 18px; font-weight: 800; color: #fde68a; font-variant-numeric: tabular-nums; }
      .exam-session-bar button { border: 1px solid #94a3b8; background: #334155; color: #fff; padding: 7px 10px; border-radius: 5px; cursor: pointer; }
      .exam-session-bar button:disabled { opacity: .45; cursor: not-allowed; }
      .break-overlay { display: none; position: fixed; inset: 0; z-index: 2000; align-items: center; justify-content: center; background: rgba(15,23,42,.92); color: #fff; }
      .break-overlay.active { display: flex; }
      .break-card { width: min(420px, calc(100% - 40px)); text-align: center; background: #1e293b; border-radius: 10px; padding: 30px; }
      .break-card .break-timer { font-size: 36px; font-weight: 800; color: #fde68a; margin: 16px 0; font-variant-numeric: tabular-nums; }
      .break-card button { background: #2563eb; color: #fff; border: none; border-radius: 6px; padding: 12px 20px; font-weight: bold; cursor: pointer; }
    `;
    document.head.appendChild(style);

    const bar = document.createElement('div');
    bar.className = 'exam-session-bar';
    bar.innerHTML = `
      <span>制限時間</span>
      <span class="exam-timer" id="exam-timer">02:30:00</span>
      <button type="button" id="break-btn">休憩開始（残り2回）</button>
      <button type="button" id="interrupt-btn">試験を中断</button>
    `;
    document.body.insertBefore(bar, document.body.firstChild);

    const overlay = document.createElement('div');
    overlay.className = 'break-overlay';
    overlay.id = 'break-overlay';
    overlay.innerHTML = `
      <div class="break-card">
        <h2>休憩中</h2>
        <p>試験時間は停止しています。</p>
        <div class="break-timer" id="break-timer">01:00:00</div>
        <button type="button" id="resume-break-btn">休憩を終了して試験を再開</button>
      </div>
    `;
    document.body.appendChild(overlay);

    document.getElementById('interrupt-btn').addEventListener('click', interrupt);

    document.getElementById('break-btn').addEventListener('click', function () {
      let session = ensureSession();
      if (session.breakUsed >= 2) return;
      if (!confirm('休憩を開始しますか？休憩時間は60分間です。')) return;
      const now = Date.now();
      session.breakUsed += 1;
      session.breakActive = true;
      session.breakStartedAt = now;
      session.breakEndsAt = now + BREAK_MS;
      saveSession(session);
      updateInterface();
    });

    document.getElementById('resume-break-btn').addEventListener('click', function () {
      resumeFromBreak(ensureSession());
      updateInterface();
    });
  }

  let expiredRedirectDone = false;

  function updateInterface() {
    let session = ensureSession();
    const timer = document.getElementById('exam-timer');
    const breakBtn = document.getElementById('break-btn');
    const overlay = document.getElementById('break-overlay');
    if (!timer || !breakBtn || !overlay) return;

    const now = Date.now();
    if (session.breakActive) {
      if (now >= session.breakEndsAt) session = resumeFromBreak(session);
    }

    if (session.breakActive) {
      timer.textContent = '休憩中';
      breakBtn.disabled = true;
      overlay.classList.add('active');
      document.getElementById('break-timer').textContent = formatTime((session.breakEndsAt - now) / 1000);
      return;
    }

    overlay.classList.remove('active');
    const remainingMs = session.examEndsAt - now;
    timer.textContent = formatTime(remainingMs / 1000);
    breakBtn.disabled = session.breakUsed >= 2;
    breakBtn.textContent = `休憩開始（残り${2 - session.breakUsed}回）`;

    if (remainingMs <= 0 && !expiredRedirectDone) {
      expiredRedirectDone = true;
      session.expired = true;
      saveSession(session);
      alert('試験制限時間が終了しました。試験結果画面へ移動します。');
      window.location.href = getResultUrl();
    }
  }

  window.ExamSession = {
    start,
    interrupt,
    read: readSession,
    getResultUrl
  };

  if (!document.documentElement) return;
  document.addEventListener('DOMContentLoaded', function () {
    injectInterface();
    ensureSession();
    updateInterface();
    setInterval(updateInterface, 1000);
  });
})();
