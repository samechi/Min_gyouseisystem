/**
 * 【職員画面モジュール】（市長画面からも共通利用・選択削除＆住民台帳編集対応版）
 * 建築届審査 / 住民台帳管理（編集可） / 登記・店舗・税務確認 / インフラ対応
 */

function renderStaffBuilding() {
  return `
    <div class="card">
      <h2>📋 建築届 審査・承認一覧</h2>
      <div class="table-wrap">
        <table>
          <thead>
            <tr><th>ID</th><th>責任者</th><th>区分</th><th>範囲 / 高さ</th><th>予定地スクショ</th><th>状態</th><th>審査・削除操作</th></tr>
          </thead>
          <tbody>
            ${DB_CACHE.buildings.map(b => `
              <tr>
                <td>${esc(b['申請ID'])}</td>
                <td>${esc(b['建築責任者'])}</td>
                <td>${esc(b['建築区分'])}</td>
                <td>${esc(b['建築範囲'])}<br><small>上限: ${esc(b['高さ上限'])}</small></td>
                <td>${b['予定地画像URL']?.startsWith('http') ? `<a href="${esc(b['予定地画像URL'])}" target="_blank">画像確認</a>` : 'なし'}</td>
                <td>${statusPill(b['ステータス'])}</td>
                <td>
                  <div style="display:flex; gap:4px; flex-wrap:wrap;">
                    <button class="btn btn-accent btn-sm" onclick="reviewBuilding('${esc(b['申請ID'])}', '承認済')">承認</button>
                    <button class="btn btn-warn btn-sm" onclick="reviewBuilding('${esc(b['申請ID'])}', '差戻し')">差戻</button>
                    <button class="btn btn-primary btn-sm" onclick="reviewBuilding('${esc(b['申請ID'])}', '完了')">完了</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteRecordItem('建築届', '${esc(b['申請ID'])}', '${esc(b['建築責任者'])}の建築届')">削除</button>
                  </div>
                </td>
              </tr>
            `).join('') || '<tr><td colspan="7">建築届はありません。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function reviewBuilding(id, newStatus) {
  const comment = prompt(`申請ID: ${id} を「${newStatus}」にします。\n審査コメント（任意）を入力してください：`, '');
  if (comment === null) return;
  try {
    const res = await callApi('UPDATE_STATUS', {
      sheetName: '建築届',
      idColValue: id,
      statusColIndex: 8,
      newStatus,
      commentColIndex: 9,
      comment
    });
    alert(res.message);
    await reloadAllData();
  } catch (err) { alert(err.message); }
}

function renderStaffResident() {
  return `
    <div id="residentEditCard" class="card" style="display:none; border:2px solid var(--primary);">
      <h2>✏️ 住民票の代理編集（職員・市長権限）</h2>
      <form onsubmit="submitStaffResidentEdit(event)">
        <input type="hidden" id="editResRegId" name="regId" />
        <div class="grid-2">
          <div class="form-group">
            <label>登録ID / ユーザーID</label>
            <input type="text" id="editResIdDisplay" readonly style="background:#f1f5f9;" />
          </div>
          <div class="form-group">
            <label>氏名（住民票表示名）</label>
            <input type="text" id="editResName" name="name" required />
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>所属地区</label>
            <select id="editResDistrict" name="district">
              <option value="中央区">中央区</option>
              <option value="北区">北区</option>
              <option value="南区">南区</option>
              <option value="東区">東区</option>
              <option value="臨海区">臨海区</option>
            </select>
          </div>
          <div class="form-group">
            <label>居住地座標（X, Z）</label>
            <input type="text" id="editResCoords" name="coords" placeholder="例: 120, -340" required />
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>役職・職業（役職付与など）</label>
            <input type="text" id="editResJob" name="job" required />
          </div>
          <div class="form-group">
            <label>在籍ステータス</label>
            <select id="editResStatus" name="status">
              <option value="居住中">居住中</option>
              <option value="休止中">休止中</option>
              <option value="転出済">転出済</option>
            </select>
          </div>
        </div>
        <div style="display:flex; gap:8px;">
          <button type="submit" class="btn btn-accent" style="flex:1;">変更内容を保存する</button>
          <button type="button" class="btn btn-danger" onclick="closeResidentEditCard()">キャンセル</button>
        </div>
      </form>
    </div>

    <div class="card">
      <h2>👥 全市民 住民基本台帳</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>登録ID</th><th>ユーザーID</th><th>名前</th><th>地区</th><th>居住座標</th><th>役職</th><th>状況</th><th>更新日</th><th>操作</th></tr></thead>
          <tbody>
            ${DB_CACHE.residents.map(r => `
              <tr>
                <td>${esc(r['登録ID'])}</td>
                <td>${esc(r['ユーザーID'])}</td>
                <td><strong>${esc(r['名前'])}</strong></td>
                <td>${esc(r['所属地区'])}</td>
                <td>${esc(r['居住地座標'])}</td>
                <td>${esc(r['役職'])}</td>
                <td>${statusPill(r['在籍状況'])}</td>
                <td>${esc(r['更新日'])}</td>
                <td>
                  <button type="button" class="btn btn-primary btn-sm" onclick="openResidentEditCard('${esc(r['登録ID'])}')">編集</button>
                </td>
              </tr>
            `).join('') || '<tr><td colspan="9">住民データがありません。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function openResidentEditCard(regId) {
  const target = DB_CACHE.residents.find(r => String(r['登録ID']) === String(regId));
  if (!target) return alert('対象の住民データが見つかりません。');

  document.getElementById('editResRegId').value = target['登録ID'];
  document.getElementById('editResIdDisplay').value = `${target['登録ID']} (${target['ユーザーID']})`;
  document.getElementById('editResName').value = target['名前'] || '';
  document.getElementById('editResDistrict').value = target['所属地区'] || '中央区';
  document.getElementById('editResCoords').value = target['居住地座標'] || '';
  document.getElementById('editResJob').value = target['役職'] || '市民';
  document.getElementById('editResStatus').value = target['在籍状況'] || '居住中';

  const card = document.getElementById('residentEditCard');
  card.style.display = 'block';
  card.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function closeResidentEditCard() {
  const card = document.getElementById('residentEditCard');
  if (card) card.style.display = 'none';
}

async function submitStaffResidentEdit(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    const res = await callApi('UPDATE_RESIDENT_ADMIN', {
      regId: fd.get('regId'),
      name: fd.get('name'),
      district: fd.get('district'),
      coords: fd.get('coords'),
      job: fd.get('job'),
      status: fd.get('status'),
      updater: CURRENT_USER.userId
    });
    alert(res.message);
    closeResidentEditCard();
    await reloadAllData();
  } catch (err) {
    alert('更新エラー: ' + err.message);
  }
}

function renderStaffLandTax() {
  return `
    <div class="card">
      <h2>🗺️ 土地登記 審査一覧</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>土地ID</th><th>物件名</th><th>現所有者 → 新所有者</th><th>座標範囲</th><th>金額</th><th>状態</th><th>操作</th></tr></thead>
          <tbody>
            ${DB_CACHE.lands.map(l => `
              <tr>
                <td>${esc(l['土地ID'])}</td>
                <td>${esc(l['物件名称'])}</td>
                <td>${esc(l['現所有者'])} → ${esc(l['新所有者'])}</td>
                <td>${esc(l['対象座標範囲'])}</td>
                <td>${esc(l['取引金額'])}G</td>
                <td>${statusPill(l['ステータス'])}</td>
                <td>
                  <div style="display:flex; gap:4px; flex-wrap:wrap;">
                    <button class="btn btn-accent btn-sm" onclick="simpleUpdateStatus('土地登記簿', '${esc(l['土地ID'])}', 7, '登記完了')">完了</button>
                    <button class="btn btn-warn btn-sm" onclick="simpleUpdateStatus('土地登記簿', '${esc(l['土地ID'])}', 7, '差戻し')">差戻</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteRecordItem('土地登記簿', '${esc(l['土地ID'])}', '${esc(l['物件名称'])}')">削除</button>
                  </div>
                </td>
              </tr>
            `).join('') || '<tr><td colspan="7">登記申請はありません。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h2>🏪 開業届 承認一覧</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>店舗ID</th><th>屋号</th><th>代表者</th><th>業種</th><th>座標</th><th>状態</th><th>操作</th></tr></thead>
          <tbody>
            ${DB_CACHE.shops.map(s => `
              <tr>
                <td>${esc(s['店舗ID'])}</td>
                <td>${esc(s['屋号'])}</td>
                <td>${esc(s['代表者ID'])}</td>
                <td>${esc(s['業種'])}</td>
                <td>${esc(s['店舗座標'])}</td>
                <td>${statusPill(s['営業ステータス'])}</td>
                <td>
                  <div style="display:flex; gap:4px; flex-wrap:wrap;">
                    <button class="btn btn-accent btn-sm" onclick="simpleUpdateStatus('商業_開業届', '${esc(s['店舗ID'])}', 7, '営業中')">営業認可</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteRecordItem('商業_開業届', '${esc(s['店舗ID'])}', '${esc(s['屋号'])}')">削除</button>
                  </div>
                </td>
              </tr>
            `).join('') || '<tr><td colspan="7">開業届はありません。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>

    <div class="card">
      <h2>💰 納税・補助金 確認一覧</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>記録ID</th><th>種別</th><th>対象者</th><th>項目</th><th>金額</th><th>状態</th><th>操作</th></tr></thead>
          <tbody>
            ${DB_CACHE.taxes.map(t => `
              <tr>
                <td>${esc(t['記録ID'])}</td>
                <td>${esc(t['種別'])}</td>
                <td>${esc(t['対象ユーザーID'])}</td>
                <td>${esc(t['項目名'])}</td>
                <td>${esc(t['金額'])}G</td>
                <td>${statusPill(t['ステータス'])}</td>
                <td>
                  <div style="display:flex; gap:4px; flex-wrap:wrap;">
                    <button class="btn btn-accent btn-sm" onclick="approveTax('${esc(t['記録ID'])}', '${esc(t['種別'])}')">
                      ${t['種別'] === '納税' ? '納付確認済' : '交付承認'}
                    </button>
                    <button class="btn btn-danger btn-sm" onclick="deleteRecordItem('税務_補助金', '${esc(t['記録ID'])}', '${esc(t['項目名'])}')">削除</button>
                  </div>
                </td>
              </tr>
            `).join('') || '<tr><td colspan="7">税務・補助金データはありません。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function simpleUpdateStatus(sheetName, id, colIndex, newStatus) {
  try {
    const res = await callApi('UPDATE_STATUS', { sheetName, idColValue: id, statusColIndex: colIndex, newStatus });
    alert(res.message);
    await reloadAllData();
  } catch (err) { alert(err.message); }
}

async function approveTax(id, type) {
  const newStatus = (type === '納税') ? '確認済' : '交付済';
  try {
    const res = await callApi('UPDATE_STATUS', {
      sheetName: '税務_補助金',
      idColValue: id,
      statusColIndex: 6,
      newStatus,
      approverColIndex: 8,
      approver: CURRENT_USER.userId
    });
    alert(res.message);
    await reloadAllData();
  } catch (err) { alert(err.message); }
}

function renderStaffInfra() {
  return `
    <div class="card">
      <h2>🚧 インフラ要望・空き家報告 対応一覧</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>案件ID</th><th>種別</th><th>座標</th><th>詳細内容</th><th>画像</th><th>依頼者</th><th>状態</th><th>操作</th></tr></thead>
          <tbody>
            ${DB_CACHE.infras.map(inf => `
              <tr>
                <td>${esc(inf['案件ID'])}</td>
                <td>${esc(inf['種別'])}</td>
                <td>${esc(inf['対象座標'])}</td>
                <td>${esc(inf['詳細内容'])}</td>
                <td>${inf['添付画像URL']?.startsWith('http') ? `<a href="${esc(inf['添付画像URL'])}" target="_blank">確認</a>` : '-'}</td>
                <td>${esc(inf['依頼者'])}</td>
                <td>${statusPill(inf['ステータス'])}</td>
                <td>
                  <div style="display:flex; gap:4px; flex-wrap:wrap;">
                    <button class="btn btn-warn btn-sm" onclick="simpleUpdateStatus('インフラ_目安箱', '${esc(inf['案件ID'])}', 6, '対応中')">対応中</button>
                    <button class="btn btn-accent btn-sm" onclick="simpleUpdateStatus('インフラ_目安箱', '${esc(inf['案件ID'])}', 6, '完了')">完了</button>
                    <button class="btn btn-danger btn-sm" onclick="deleteRecordItem('インフラ_目安箱', '${esc(inf['案件ID'])}', '${esc(inf['種別'])}')">削除</button>
                  </div>
                </td>
              </tr>
            `).join('') || '<tr><td colspan="8">案件はありません。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}