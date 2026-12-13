/**
 * 【市民画面モジュール】
 * 住民票 / 建築届 / 土地登記 / 開業・税務 / インフラ要望 / 選挙・条例（本人削除対応版）
 */

async function deleteRecordItem(sheetName, id, label = '') {
  if (!confirm(`${label ? `「${label}」` : `ID: ${id}`} を本当に削除しますか？\n（この操作は取り消せません）`)) {
    return;
  }
  try {
    const res = await callApi('DELETE_RECORD', {
      sheetName,
      idColValue: id,
      requestUserId: CURRENT_USER.userId,
      requestRole: CURRENT_USER.role
    });
    alert(res.message);
    await reloadAllData();
  } catch (err) {
    alert('削除エラー: ' + err.message);
  }
}

// ① 住民票
function renderCitizenResident() {
  const myRes = DB_CACHE.residents.find(r => String(r['ユーザーID']).toLowerCase() === CURRENT_USER.userId.toLowerCase()) || {};
  return `
    <div class="card">
      <h2>🪪 マイ住民票（登録・住所変更）</h2>
      <form onsubmit="submitCitizenResident(event)">
        <div class="grid-2">
          <div class="form-group">
            <label>ユーザーID（自動入力）</label>
            <input type="text" value="${esc(CURRENT_USER.userId)}" readonly style="background:#f1f5f9;" />
          </div>
          <div class="form-group">
            <label>氏名（住民票表示名）</label>
            <input type="text" name="name" value="${esc(myRes['名前'] || CURRENT_USER.displayName)}" required />
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>所属地区</label>
            <select name="district">
              ${['中央区', '北区', '南区', '東区', '臨海区'].map(d => 
                `<option value="${d}" ${myRes['所属地区'] === d ? 'selected' : ''}>${d}</option>`
              ).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>居住地座標（X, Z）</label>
            <input type="text" name="coords" value="${esc(myRes['居住地座標'] || '')}" placeholder="例: 120, -340" required />
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>現在の役職・職業</label>
            <input type="text" name="job" value="${esc(myRes['役職'] || '市民')}" required />
          </div>
          <div class="form-group">
            <label>在籍ステータス</label>
            <select name="status">
              <option value="居住中" ${myRes['在籍状況'] === '居住中' ? 'selected' : ''}>居住中</option>
              <option value="休止中" ${myRes['在籍状況'] === '休止中' ? 'selected' : ''}>休止中</option>
            </select>
          </div>
        </div>
        <p style="font-size:0.85rem; color:var(--muted);">
          登録日: ${esc(myRes['登録日'] || '未登録')} ／ 最終更新日: ${esc(myRes['更新日'] || '-')} ／ 登録者: ${esc(myRes['登録者'] || '-')}
        </p>
        <button type="submit" class="btn btn-primary btn-block">住民票を登録・更新する</button>
      </form>
    </div>
  `;
}

async function submitCitizenResident(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    const res = await callApi('UPSERT_RESIDENT', {
      userId: CURRENT_USER.userId,
      name: fd.get('name'),
      district: fd.get('district'),
      coords: fd.get('coords'),
      job: fd.get('job'),
      status: fd.get('status'),
      registrar: CURRENT_USER.userId
    });
    alert(res.message);
    await reloadAllData();
  } catch (err) { alert(err.message); }
}

// ② 建築届
function renderCitizenBuilding() {
  const myList = DB_CACHE.buildings.filter(b => String(b['登録者']).toLowerCase() === CURRENT_USER.userId.toLowerCase());
  return `
    <div class="card">
      <h2>🏗️ 建築届 提出フォーム</h2>
      <form onsubmit="submitCitizenBuilding(event)">
        <div class="grid-2">
          <div class="form-group">
            <label>建築責任者</label>
            <input type="text" name="manager" value="${esc(CURRENT_USER.userId)}" required />
          </div>
          <div class="form-group">
            <label>建築区分</label>
            <select name="category" required>
              <option value="住宅">住宅</option>
              <option value="公共設備">公共設備</option>
              <option value="大規模建築">大規模建築</option>
              <option value="店舗等営利目的建築">店舗等営利目的建築</option>
            </select>
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>建築範囲（x, z ～ x, z）</label>
            <input type="text" name="range" placeholder="例: 100, 200 ~ 130, 230" required />
          </div>
          <div class="form-group">
            <label>建築期間（予定）</label>
            <input type="text" name="period" placeholder="例: 2026/05/01 ～ 2026/05/15" required />
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>予定高さ上限（Y座標または階数）</label>
            <input type="text" name="maxHeight" placeholder="例: Y=95（地上3階建て）" required />
          </div>
          <div class="form-group">
            <label>予定地画像（周囲の建物が含まれたスクショ）</label>
            <input type="file" id="buildingImageInput" accept="image/*" required />
          </div>
        </div>
        <button type="submit" class="btn btn-accent btn-block">建築届を提出する</button>
      </form>
    </div>

    <div class="card">
      <h2>自分の建築届 申請履歴</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>ID</th><th>区分</th><th>範囲</th><th>期間</th><th>予定地画像</th><th>状態</th><th>審査コメント</th><th>操作</th></tr></thead>
          <tbody>
            ${myList.length ? myList.map(b => `
              <tr>
                <td>${esc(b['申請ID'])}</td>
                <td>${esc(b['建築区分'])}</td>
                <td>${esc(b['建築範囲'])}</td>
                <td>${esc(b['建築期間'])}</td>
                <td>${b['予定地画像URL']?.startsWith('http') ? `<a href="${esc(b['予定地画像URL'])}" target="_blank">画像を開く</a>` : '-'}</td>
                <td>${statusPill(b['ステータス'])}</td>
                <td>${esc(b['審査コメント'] || '-')}</td>
                <td>
                  <button type="button" class="btn btn-danger btn-sm" onclick="deleteRecordItem('建築届', '${esc(b['申請ID'])}', '${esc(b['建築区分'])}')">削除</button>
                </td>
              </tr>
            `).join('') : '<tr><td colspan="8">申請履歴はありません。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function submitCitizenBuilding(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const file = document.getElementById('buildingImageInput').files[0];
  try {
    const compressedBase64 = await compressImageFile(file);
    const res = await callApi('CREATE_BUILDING', {
      manager: fd.get('manager'),
      category: fd.get('category'),
      range: fd.get('range'),
      maxHeight: fd.get('maxHeight'),
      period: fd.get('period'),
      imageBase64: compressedBase64,
      registrar: CURRENT_USER.userId
    });
    alert(res.message);
    await reloadAllData();
  } catch (err) { alert('送信エラー: ' + err.message); }
}

// ③ 土地登記・所有権移転
function renderCitizenLand() {
  return `
    <div class="card">
      <h2>🗺️ 土地登記・所有権移転届（売買・譲渡）</h2>
      <form onsubmit="submitCitizenLand(event)">
        <div class="grid-2">
          <div class="form-group">
            <label>物件・土地名称</label>
            <input type="text" name="landName" placeholder="例: 中央区駅前 2番地" required />
          </div>
          <div class="form-group">
            <label>対象座標範囲（x, z ～ x, z）</label>
            <input type="text" name="range" placeholder="例: 50, 50 ~ 80, 80" required />
          </div>
        </div>
        <div class="grid-2">
          <div class="form-group">
            <label>現所有者（新規登記の場合は「公有地」等）</label>
            <input type="text" name="currentOwner" value="${esc(CURRENT_USER.userId)}" required />
          </div>
          <div class="form-group">
            <label>新所有者（買主・譲受人ID）</label>
            <input type="text" name="newOwner" placeholder="例: Alex_JP" required />
          </div>
        </div>
        <div class="form-group">
          <label>取引金額（G）</label>
          <input type="number" inputmode="numeric" name="price" value="0" required />
        </div>
        <button type="submit" class="btn btn-primary btn-block">登記・移転申請を提出する</button>
      </form>
    </div>

    <div class="card">
      <h2>登記簿一覧</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>土地ID</th><th>物件名称</th><th>現所有者</th><th>新所有者</th><th>座標範囲</th><th>状態</th><th>操作</th></tr></thead>
          <tbody>
            ${DB_CACHE.lands.map(l => {
              const isMine = String(l['登録者']).toLowerCase() === CURRENT_USER.userId.toLowerCase();
              return `
                <tr>
                  <td>${esc(l['土地ID'])}</td>
                  <td>${esc(l['物件名称'])}</td>
                  <td>${esc(l['現所有者'])}</td>
                  <td>${esc(l['新所有者'])}</td>
                  <td>${esc(l['対象座標範囲'])}</td>
                  <td>${statusPill(l['ステータス'])}</td>
                  <td>${isMine ? `<button type="button" class="btn btn-danger btn-sm" onclick="deleteRecordItem('土地登記簿', '${esc(l['土地ID'])}', '${esc(l['物件名称'])}')">削除</button>` : '-'}</td>
                </tr>
              `;
            }).join('') || '<tr><td colspan="7">登記データがありません。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function submitCitizenLand(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    const res = await callApi('CREATE_LAND', {
      landName: fd.get('landName'),
      currentOwner: fd.get('currentOwner'),
      newOwner: fd.get('newOwner'),
      range: fd.get('range'),
      price: fd.get('price'),
      registrar: CURRENT_USER.userId
    });
    alert(res.message);
    await reloadAllData();
  } catch (err) { alert(err.message); }
}

// ④ 開業届・店舗一覧・納税/補助金
function renderCitizenCommerceTax() {
  const openShops = DB_CACHE.shops.filter(s => s['営業ステータス'] === '営業中');
  const myShops = DB_CACHE.shops.filter(s => String(s['代表者ID']).toLowerCase() === CURRENT_USER.userId.toLowerCase());
  const myTaxes = DB_CACHE.taxes.filter(t => String(t['対象ユーザーID']).toLowerCase() === CURRENT_USER.userId.toLowerCase());

  return `
    <div class="grid-2">
      <div class="card">
        <h2>🏪 開業届（店舗・企業登録）</h2>
        <form onsubmit="submitCitizenShop(event)">
          <div class="form-group">
            <label>屋号（店舗・企業名）</label>
            <input type="text" name="shopName" placeholder="例: ダイヤ資材堂" required />
          </div>
          <div class="grid-2">
            <div class="form-group">
              <label>店舗座標（X, Z）</label>
              <input type="text" name="coords" placeholder="例: 140, -120" required />
            </div>
            <div class="form-group">
              <label>業種</label>
              <select name="industry">
                <option value="資材・建材">資材・建材</option>
                <option value="食料・ポーション">食料・ポーション</option>
                <option value="装備・エンチャント">装備・エンチャント</option>
                <option value="建築代行・サービス">建築代行・サービス</option>
              </select>
            </div>
          </div>
          <div class="form-group">
            <label>PR文・取扱商品</label>
            <input type="text" name="pr" placeholder="例: 修繕本とクォーツを格安販売中！" required />
          </div>
          <button type="submit" class="btn btn-primary btn-block">開業届を提出する</button>
        </form>
      </div>

      <div class="card">
        <h2>💰 納税申告・補助金申請</h2>
        <form onsubmit="submitCitizenTaxSubsidy(event)">
          <div class="form-group">
            <label>申請区分</label>
            <select name="type">
              <option value="納税">納税申告（住民税・固定資産税等）</option>
              <option value="補助金">補助金申請（公共建築・イベント支援）</option>
            </select>
          </div>
          <div class="form-group">
            <label>項目名・理由</label>
            <input type="text" name="itemName" placeholder="例: 今期住民税 / 駅前広場整備補助金" required />
          </div>
          <div class="form-group">
            <label>金額（G）</label>
            <input type="number" inputmode="numeric" name="amount" placeholder="例: 1000" required />
          </div>
          <button type="submit" class="btn btn-accent btn-block">申告・申請を送信する</button>
        </form>
      </div>
    </div>

    <div class="card">
      <h2>自分の登録店舗・納税/補助金履歴</h2>
      <div class="table-wrap" style="margin-bottom:14px;">
        <table>
          <thead><tr><th>種別</th><th>名称・項目</th><th>詳細・金額</th><th>状態</th><th>操作</th></tr></thead>
          <tbody>
            ${myShops.map(s => `
              <tr>
                <td>店舗</td>
                <td>${esc(s['屋号'])}</td>
                <td>${esc(s['業種'])} (${esc(s['店舗座標'])})</td>
                <td>${statusPill(s['営業ステータス'])}</td>
                <td><button type="button" class="btn btn-danger btn-sm" onclick="deleteRecordItem('商業_開業届', '${esc(s['店舗ID'])}', '${esc(s['屋号'])}')">廃業・削除</button></td>
              </tr>
            `).join('')}
            ${myTaxes.map(t => `
              <tr>
                <td>${esc(t['種別'])}</td>
                <td>${esc(t['項目名'])}</td>
                <td>${esc(t['金額'])}G</td>
                <td>${statusPill(t['ステータス'])}</td>
                <td><button type="button" class="btn btn-danger btn-sm" onclick="deleteRecordItem('税務_補助金', '${esc(t['記録ID'])}', '${esc(t['項目名'])}')">削除</button></td>
              </tr>
            `).join('')}
            ${(!myShops.length && !myTaxes.length) ? '<tr><td colspan="5">自分の履歴はありません。</td></tr>' : ''}
          </tbody>
        </table>
      </div>

      <h2>商店街・公認店舗一覧</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>屋号</th><th>代表者</th><th>業種</th><th>座標</th><th>PR文</th></tr></thead>
          <tbody>
            ${openShops.map(s => `
              <tr>
                <td><strong>${esc(s['屋号'])}</strong></td>
                <td>${esc(s['代表者ID'])}</td>
                <td>${esc(s['業種'])}</td>
                <td>${esc(s['店舗座標'])}</td>
                <td>${esc(s['PR文'])}</td>
              </tr>
            `).join('') || '<tr><td colspan="5">現在公開中の店舗はありません。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function submitCitizenShop(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    const res = await callApi('CREATE_SHOP', {
      shopName: fd.get('shopName'),
      ownerId: CURRENT_USER.userId,
      coords: fd.get('coords'),
      industry: fd.get('industry'),
      pr: fd.get('pr')
    });
    alert(res.message);
    await reloadAllData();
  } catch (err) { alert(err.message); }
}

async function submitCitizenTaxSubsidy(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  try {
    const res = await callApi('CREATE_TAX_SUBSIDY', {
      type: fd.get('type'),
      userId: CURRENT_USER.userId,
      itemName: fd.get('itemName'),
      amount: fd.get('amount')
    });
    alert(res.message);
    await reloadAllData();
  } catch (err) { alert(err.message); }
}

// ⑤ インフラ要望・空き家通報
function renderCitizenInfra() {
  const myInfras = DB_CACHE.infras.filter(inf => String(inf['依頼者']).toLowerCase() === CURRENT_USER.userId.toLowerCase());
  return `
    <div class="card">
      <h2>🚧 インフラ整備要望・空き家報告（目安箱）</h2>
      <form onsubmit="submitCitizenInfra(event)">
        <div class="grid-2">
          <div class="form-group">
            <label>依頼・報告種別</label>
            <select name="type">
              <option value="道路・鉄道整備">道路・鉄道整備依頼</option>
              <option value="湧き潰し・街灯設置">湧き潰し・街灯設置依頼</option>
              <option value="ネザーゲート接続">ネザーゲート接続依頼</option>
              <option value="空き家・放置建築物報告">空き家・放置建築物の報告</option>
            </select>
          </div>
          <div class="form-group">
            <label>対象場所の座標（X, Z）</label>
            <input type="text" name="coords" placeholder="例: -250, 410" required />
          </div>
        </div>
        <div class="form-group">
          <label>詳細内容</label>
          <textarea name="detail" rows="3" placeholder="具体的な要望や状況を入力してください" required></textarea>
        </div>
        <div class="form-group">
          <label>現場スクリーンショット（任意）</label>
          <input type="file" id="infraImageInput" accept="image/*" />
        </div>
        <button type="submit" class="btn btn-primary btn-block">要望・報告を送信する</button>
      </form>
    </div>

    <div class="card">
      <h2>自分が送信したインフラ要望・報告履歴</h2>
      <div class="table-wrap">
        <table>
          <thead><tr><th>案件ID</th><th>種別</th><th>座標</th><th>詳細内容</th><th>状態</th><th>操作</th></tr></thead>
          <tbody>
            ${myInfras.length ? myInfras.map(inf => `
              <tr>
                <td>${esc(inf['案件ID'])}</td>
                <td>${esc(inf['種別'])}</td>
                <td>${esc(inf['対象座標'])}</td>
                <td>${esc(inf['詳細内容'])}</td>
                <td>${statusPill(inf['ステータス'])}</td>
                <td><button type="button" class="btn btn-danger btn-sm" onclick="deleteRecordItem('インフラ_目安箱', '${esc(inf['案件ID'])}', '${esc(inf['種別'])}')">削除</button></td>
              </tr>
            `).join('') : '<tr><td colspan="6">送信履歴はありません。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function submitCitizenInfra(e) {
  e.preventDefault();
  const fd = new FormData(e.target);
  const file = document.getElementById('infraImageInput').files[0];
  try {
    const compressedBase64 = await compressImageFile(file);
    const res = await callApi('CREATE_INFRA', {
      type: fd.get('type'),
      coords: fd.get('coords'),
      detail: fd.get('detail'),
      imageBase64: compressedBase64,
      registrar: CURRENT_USER.userId
    });
    alert(res.message);
    await reloadAllData();
  } catch (err) { alert(err.message); }
}

// ⑥ 選挙投票・条例/マップ閲覧
function renderCitizenElectionRules() {
  const elections = DB_CACHE.electionsRules.filter(x => x['区分'] === '選挙募集');
  const rules = DB_CACHE.electionsRules.filter(x => x['区分'] === '条例');
  const maps = DB_CACHE.electionsRules.filter(x => x['区分'] === 'マップ');

  return `
    <div class="card">
      <h2>🗳️ 実施中の市長選挙・住民投票</h2>
      ${elections.length ? elections.map(el => {
        const options = String(el['内容_投票先']).split(',').map(s => s.trim()).filter(Boolean);
        return `
          <div style="border:1px solid var(--border); padding:14px; border-radius:8px; margin-bottom:12px;">
            <strong>${esc(el['タイトル_対象'])}</strong>
            <div style="display:flex; gap:8px; flex-wrap:wrap; margin-top:10px;">
              ${options.map(opt => `
                <button type="button" class="btn btn-primary btn-sm" onclick="castVote('${esc(el['タイトル_対象'])}', '${esc(opt)}')">
                  「${esc(opt)}」に投票する
                </button>
              `).join('')}
            </div>
          </div>
        `;
      }).join('') : '<p>現在実施中の選挙・住民投票はありません。</p>'}
    </div>

    <div class="card">
      <h2>📜 現行条例・ハザードマップ一覧</h2>
      ${maps.map(m => `
        <p>🗺️ <strong>${esc(m['タイトル_対象'])}:</strong> <a href="${esc(m['内容_投票先'])}" target="_blank">${esc(m['内容_投票先'])}</a></p>
      `).join('')}
      <div class="table-wrap">
        <table>
          <thead><tr><th>条例名</th><th>内容</th><th>制定日</th></tr></thead>
          <tbody>
            ${rules.map(r => `
              <tr>
                <td><strong>${esc(r['タイトル_対象'])}</strong></td>
                <td>${esc(r['内容_投票先'])}</td>
                <td>${esc(r['日時'])}</td>
              </tr>
            `).join('') || '<tr><td colspan="3">登録された条例はありません。</td></tr>'}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

async function castVote(targetTitle, choice) {
  if (!confirm(`「${targetTitle}」において「${choice}」に投票しますか？（1人1票・やり直し不可）`)) return;
  try {
    const res = await callApi('VOTE_ELECTION', {
      targetTitle,
      choice,
      userId: CURRENT_USER.userId
    });
    alert(res.message);
    await reloadAllData();
  } catch (err) { alert(err.message); }
}