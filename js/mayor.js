/**
 * 【市長専用画面モジュール】（選挙・条例・マップ削除対応版）
 * 職員任命・アカウント強制PWリセット / 選挙立ち上げ・開票集計 / 条例・マップ発行＆削除
 */

function renderMayorAccounts() {
  return `
    <div class="card">
      <h2>👑 職員任命・アカウント権限管理</h2>
      <p style="font-size:0.88rem; color:var(--muted);">市民を「職員（staff）」に任命したり、パスワードを忘れたユーザーのパスワードを強制リセットできます。</p>
      <div class="table-wrap">
        <table>
          <thead><tr><th>ユーザーID</th><th>表示名</th><th>現在の権限</th><th>登録日</th><th>最終ログイン</th><th>権限変更</th><th>PW救済</th></tr></thead>
          <tbody>
            ${DB_CACHE.accounts.map(acc => `
              <tr>
                <td><strong>${esc(acc.userId)}</strong></td>
                <td>${esc(acc.displayName)}</td>
                <td>${statusPill(acc.role)}</td>
                <td>${esc(acc.regDate)}</td>
                <td>${esc(acc.lastLogin)}</td>
                <td>
                  <select onchange="changeUserRole('${esc(acc.userId)}', this.value)" style="min-height:36px; padding:4px 8px;">
                    <option value="citizen" ${acc.role === 'citizen' ? 'selected' : ''}>市民 (citizen)</option>
                    <option value="staff" ${acc.role === 'staff' ? 'selected' : ''}>職員 (staff)</option>
                    <option value="mayor" ${acc.role === 'mayor' ? 'selected' : ''}>市長 (mayor)</option>
                  </select>
                </td>
                <td>
                  <button class="btn btn-warn btn-sm" onclick="forceResetUserPw('${esc(acc.userId)}')">PW再設定</button>
                </td>
              </tr>
            `).join('')}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function changeUserRole(targetUserId, newRole) {
  if (!confirm(`${targetUserId} の権限を「${newRole}」に変更しますか？`)) {
    renderCurrentTab();
    return;
  }
  try {
    const res = await callApi('UPDATE_USER_ROLE', { targetUserId, newRole });
    alert(res.message);
    await reloadAllData();
  } catch (err) { alert(err.message); }
}

async function forceResetUserPw(targetUserId) {
  const tempPassword = prompt(`${targetUserId} に設定する新しい仮パスワードを入力してください（4文字以上）：`);
  if (!tempPassword || tempPassword.length < 4) return;
  try {
    const res = await callApi('ADMIN_RESET_PW', { targetUserId, tempPassword });
    alert(res.message);
  } catch (err) { alert(err.message); }
}

function renderMayorPolicy() {
  const elections = DB_CACHE.electionsRules.filter(x => x['区分'] === '選挙募集');
  const votes = DB_CACHE.electionsRules.filter(x => x['区分'] === '投票');
  const publishedItems = DB_CACHE.electionsRules.filter(x => x['区分'] !== '投票');

  return `
    <div class="card">
      <h2>📜 選挙・住民投票・条例・マップの新規発行</h2>
      <form onsubmit="submitMayorPolicy(event)">
        <div class="grid-2">
          <div class="form-group">
            <label>発行区分</label>
            <select name="category" id="policyCategory" onchange="togglePolicyPlaceholder()">
              <option value="選挙募集">選挙・住民投票の立ち上げ</option>
              <option value="条例">新しい条例の制定</option>
              <option value="マップ">ハザードマップ・全体地図URL登録</option>
            </select>
          </div>
          <div class="form-group">
            <label>タイトル・選挙名・条例名</label>
            <input type="text" name="title" placeholder="例: 第2回 市長選挙" required />
          </div>
        </div>
        <div class="form-group">
          <label id="policyContentLabel">投票選択肢（カンマ区切りで入力）</label>
          <input type="text" name="content" id="policyContentInput" placeholder="例: 候補者A, 候補者B, 信任しない" required />
        </div>
        <button type="submit" class="btn btn-primary btn-block">市民ポータルへ公開する</button>
      </form>
    </div>

    <div class="card">
      <h2>📊 選挙・住民投票 リアルタイム開票集計</h2>
      ${elections.length ? elections.map(el => {
        const title = el['タイトル_対象'];
        const targetVotes = votes.filter(v => v['タイトル_対象'] === title);
        const counts = {};
        targetVotes.forEach(v => {
          const c = v['内容_投票先'];
          counts[c] = (counts[c] || 0) + 1;
        });
        return `
          <div style="border:1px solid var(--border); padding:14px; border-radius:8px; margin-bottom:12px;">
            <strong>${esc(title)}</strong>（総投票数: ${targetVotes.length}票）
            <ul style="margin:8px 0 0;">
              ${Object.entries(counts).map(([k, v]) => `<li>${esc(k)}: <strong>${v} 票</strong></li>`).join('') || '<li>まだ投票はありません</li>'}
            </ul>
          </div>
        `;
      }).join('') : '<p>立ち上げ済みの選挙はありません。</p>'}
    </div>

    <div class="card">
      <h2>🗂️ 公開中の選挙・条例・マップ一覧（削除管理）</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>区分</th><th>タイトル</th><th>内容 / 選択肢</th><th>公開日時</th><th>操作</th></tr></thead>
          <tbody>
            ${publishedItems.map(item => `
              <tr>
                <td>${esc(item['レコードID'])}</td>
                <td>${statusPill(item['区分'])}</td>
                <td><strong>${esc(item['タイトル_対象'])}</strong></td>
                <td>${esc(item['内容_投票先'])}</td>
                <td>${esc(item['日時'])}</td>
                <td>
                  <button type="button" class="btn btn-danger btn-sm" onclick="deleteRecordItem('選挙_条例', '${esc(item['レコードID'])}', '${esc(item['タイトル_対象'])}')">削除</button>
                </td>
              </tr>
            `).join('') || '<tr><td colspan="6">公開中の項目はありません。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function togglePolicyPlaceholder() {
  const cat = document.getElementById('policyCategory').value;
  const label = document.getElementById('policyContentLabel');
  const input = document.getElementById('policyContentInput');
  if (cat === '選挙募集') {
    label.textContent = '投票選択肢（カンマ区切りで入力）';
    input.placeholder = '例: 候補者A, 候補者B, 賛成, 反対';
  } else if (cat === '条例') {
    label.textContent = '条例の本文';
    input.placeholder = '例: 中央区での建築物は高さ30ブロック以下とする。';
  } else {
    label.textContent = 'マップURL（BlueMap / Dynmap / 画像リンク）';
    input.placeholder = 'https://...';
  }
}

async function submitMayorPolicy(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    const res = await callApi('CREATE_ELECTION_OR_RULE', {
      category: fd.get('category'),
      title: fd.get('title'),
      content: fd.get('content'),
      userId: CURRENT_USER.userId
    });
    alert(res.message);
    await reloadAllData();
  } catch (err) { alert(err.message); }
}