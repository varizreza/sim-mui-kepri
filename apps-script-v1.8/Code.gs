/**
 * SIM MUI KEPRI — Apps Script backend
 * Direct Apps Script HTML Service frontend; no iframe Bridge
 * Version: 1.8.0
 *
 * Safe schema setup: existing sheets and rows are preserved. Missing columns are
 * appended; no existing data is cleared or replaced by setupDatabase().
 */

const MUI_VERSION = '1.8.0';
const MUI_SESSION_TTL = 21600;
const MUI_SHEETS = {
  Anggota: ['AnggotaID', 'NamaLengkap', 'FotoURL', 'Status', 'Email', 'NoHP', 'CreatedAt', 'UpdatedAt'],
  Jabatan: ['JabatanID', 'NamaJabatan', 'Level', 'Urutan', 'Status'],
  Komisi: ['KomisiID', 'NamaKomisi', 'Keterangan', 'Urutan', 'Status'],
  Penempatan: ['PenempatanID', 'AnggotaID', 'JabatanID', 'KomisiID', 'ParentPlacementID', 'Urutan', 'IsHighlight', 'HighlightLabel', 'Periode', 'Status', 'CreatedAt', 'UpdatedAt'],
  Wilayah: ['WilayahID', 'NamaWilayah', 'Tipe', 'ParentWilayahID', 'Status'],
  Pendidikan: ['PendidikanID', 'AnggotaID', 'Jenjang', 'Institusi', 'Tahun'],
  Users: ['UserID', 'Username', 'PasswordHash', 'PasswordSalt', 'Role', 'Nama', 'Status', 'CreatedAt', 'LastLogin'],
  Koreksi_Data: ['KoreksiID', 'AnggotaID', 'NamaSaatIni', 'NamaUsulan', 'Alasan', 'NamaPengusul', 'KontakPengusul', 'Status', 'CatatanAdmin', 'DiajukanPada', 'DiperiksaOleh', 'DiperiksaPada'],
  Audit_Log: ['LogID', 'UserID', 'Aksi', 'Target', 'Detail', 'Timestamp'],
  Settings: ['Key', 'Value']
};

// Header aliases allow the backend to work with common column names from older sheets.
const MUI_ALIASES = {
  AnggotaID: ['AnggotaID', 'IDAnggota', 'MemberID', 'ID'],
  NamaLengkap: ['NamaLengkap', 'NamaAnggota', 'Nama', 'Name'],
  FotoURL: ['FotoURL', 'URLFoto', 'PhotoURL', 'Foto', 'FotoProfil'],
  Status: ['Status', 'StatusData', 'Aktif'],
  JabatanID: ['JabatanID', 'IDJabatan', 'PositionID'],
  NamaJabatan: ['NamaJabatan', 'Jabatan', 'NamaPosisi', 'Posisi'],
  KomisiID: ['KomisiID', 'IDKomisi', 'CommitteeID'],
  NamaKomisi: ['NamaKomisi', 'Komisi', 'Bidang'],
  PenempatanID: ['PenempatanID', 'IDPenempatan', 'PlacementID', 'ID'],
  ParentPlacementID: ['ParentPlacementID', 'AtasanPlacementID', 'IDAtasan', 'AtasanID', 'ParentID'],
  Urutan: ['Urutan', 'Order', 'SortOrder'],
  IsHighlight: ['IsHighlight', 'Highlight', 'ProfilUnggulan', 'TampilkanUnggulan'],
  HighlightLabel: ['HighlightLabel', 'LabelUnggulan', 'LabelProfil'],
  Periode: ['Periode', 'PeriodeKepengurusan', 'TahunPeriode'],
  Username: ['Username', 'UserName', 'Email', 'NamaPengguna'],
  PasswordHash: ['PasswordHash', 'Password_SHA256', 'HashPassword'],
  PasswordSalt: ['PasswordSalt', 'Salt'],
  Password: ['Password', 'KataSandi'],
  Role: ['Role', 'Peran', 'HakAkses'],
  Nama: ['Nama', 'NamaLengkap', 'NamaPengguna'],
  UserID: ['UserID', 'IDUser', 'ID'],
  KoreksiID: ['KoreksiID', 'IDKoreksi', 'CorrectionID', 'ID'],
  NamaSaatIni: ['NamaSaatIni', 'NamaLama', 'NamaTercatat'],
  NamaUsulan: ['NamaUsulan', 'NamaBaru', 'NamaKoreksi'],
  Alasan: ['Alasan', 'DasarKoreksi', 'Keterangan'],
  NamaPengusul: ['NamaPengusul', 'Pengusul'],
  KontakPengusul: ['KontakPengusul', 'Kontak', 'EmailPengusul'],
  DiajukanPada: ['DiajukanPada', 'CreatedAt', 'TanggalUsulan'],
  DiperiksaPada: ['DiperiksaPada', 'ReviewedAt', 'TanggalPemeriksaan'],
  PenempatanIDRef: ['PenempatanID', 'IDPenempatan', 'PlacementID'],
  AnggotaIDRef: ['AnggotaID', 'IDAnggota', 'MemberID'],
  ParentPlacementIDRef: ['ParentPlacementID', 'AtasanPlacementID', 'IDAtasan', 'AtasanID', 'ParentID'],
  ID: ['ID', 'AnggotaID', 'PenempatanID', 'KoreksiID', 'UserID']
};

function doGet() {
  const template = HtmlService.createTemplateFromFile('Index');
  return template.evaluate()
    .setTitle('SIM MUI KEPRI')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1, viewport-fit=cover')
    .setXFrameOptionsMode(HtmlService.XFrameOptionsMode.ALLOWALL);
}

function include(filename) {
  return HtmlService.createHtmlOutputFromFile(filename).getContent();
}

/** Direct RPC entry point from the page via google.script.run. */

function apiDispatch(action, payload, token) {
  payload = payload || {};
  action = String(action || '');
  try {
    switch (action) {
      case 'health': return health_();
      case 'publicOrganization': return publicOrganization_();
      case 'publicMembers': return publicMembers_();
      case 'submitCorrection': return submitCorrection_(payload);
      case 'login': return login_(payload);
      case 'logout': return logout_(token);
      case 'me': return { user: requireSession_(token) };
      case 'adminCorrections': requireAdmin_(token); return adminCorrections_();
      case 'reviewCorrection': return reviewCorrection_(payload, requireAdmin_(token));
      case 'adminOrganizationConfig': requireAdmin_(token); return adminOrganizationConfig_();
      case 'saveOrganizationConfig': return saveOrganizationConfig_(payload, requireAdmin_(token));
      default: throw new Error('Aksi API tidak dikenal: ' + action);
    }
  } catch (err) {
    console.error('apiDispatch[' + action + ']: ' + (err && err.stack ? err.stack : err));
    throw new Error(err && err.message ? err.message : 'Terjadi kesalahan pada server.');
  }
}

function setupDatabase() {
  const ss = getDatabase_();
  Object.keys(MUI_SHEETS).forEach(name => ensureSheet_(ss, name));
  PropertiesService.getScriptProperties().setProperty('MUI_DB_ID', ss.getId());
  return 'Database SIM MUI KEPRI siap: ' + ss.getName() + ' (' + ss.getId() + '). Data lama dipertahankan.';
}

/** Create the first administrator from Script Properties, without overwriting an existing user. */
function setupInitialAdmin() {
  const props = PropertiesService.getScriptProperties();
  const username = String(props.getProperty('MUI_ADMIN_USERNAME') || '').trim();
  const password = String(props.getProperty('MUI_ADMIN_PASSWORD') || '');
  if (!username || password.length < 12) throw new Error('Atur Script Properties MUI_ADMIN_USERNAME dan MUI_ADMIN_PASSWORD (minimal 12 karakter) terlebih dahulu.');
  const ss = getDatabase_(); ensureSheet_(ss, 'Users');
  const sheet = ss.getSheetByName('Users');
  const found = findByValue_(sheet, 'Username', username);
  if (found) throw new Error('Username admin sudah ada. Tidak ada akun yang diubah.');
  const salt = Utilities.getUuid().replace(/-/g, '');
  appendRecord_(sheet, { UserID: Utilities.getUuid(), Username: username, PasswordHash: hashPassword_(password, salt), PasswordSalt: salt, Role: 'admin', Nama: 'Administrator', Status: 'Aktif', CreatedAt: new Date() });
  audit_('SYSTEM', 'CREATE_ADMIN', username, 'Admin awal dibuat dari Script Properties.');
  return 'Admin awal berhasil dibuat. Simpan password secara aman dan hapus Script Properties password bila kebijakan keamanan Anda mengharuskan.';
}

function health_() {
  const ss = getDatabase_();
  if (!ss) throw new Error('Spreadsheet database belum tersedia. Jalankan setupDatabase() pada project Apps Script ini.');
  return { ok: true, version: MUI_VERSION, database: 'ready', spreadsheet: ss.getName() };
}

function login_(payload) {
  const username = String(payload.username || '').trim();
  const password = String(payload.password || '');
  if (!username || !password) throw new Error('Username dan password wajib diisi.');
  const ss = getDatabase_();
  const sheet = ss.getSheetByName('Users');
  if (!sheet) throw new Error('Sheet Users belum tersedia. Jalankan setupDatabase().');
  const record = findByValue_(sheet, 'Username', username);
  if (!record || !isActive_(record.data.Status)) throw new Error('Username atau password tidak sesuai.');
  const salt = String(record.data.PasswordSalt || '');
  let valid = false;
  if (record.data.PasswordHash) valid = safeEqual_(String(record.data.PasswordHash), hashPassword_(password, salt));
  else if (record.data.Password !== '' && record.data.Password != null) valid = safeEqual_(String(record.data.Password), password);
  if (!valid) throw new Error('Username atau password tidak sesuai.');
  const user = { id: String(record.data.UserID || record.row), username: username, nama: String(record.data.Nama || username), role: String(record.data.Role || 'admin') };
  const token = Utilities.getUuid().replace(/-/g, '') + Utilities.getUuid().replace(/-/g, '');
  CacheService.getScriptCache().put('mui-session-' + token, JSON.stringify(user), MUI_SESSION_TTL);
  setCell_(sheet, record.row, 'LastLogin', new Date());
  audit_(user.id, 'LOGIN', username, 'Login berhasil.');
  return { token: token, user: user };
}

function logout_(token) {
  if (token) {
    const user = getSession_(token);
    CacheService.getScriptCache().remove('mui-session-' + token);
    if (user) audit_(user.id, 'LOGOUT', user.username, 'Logout.');
  }
  return { ok: true };
}

function publicMembers_() {
  const sheet = getDatabase_().getSheetByName('Anggota');
  if (!sheet) return [];
  return readRecords_(sheet).filter(r => isActive_(r.data.Status)).map(r => ({ id: String(r.data.AnggotaID || r.row), nama: String(r.data.NamaLengkap || '') })).filter(x => x.nama).sort((a,b) => a.nama.localeCompare(b.nama, 'id'));
}

function publicOrganization_() {
  const ss = getDatabase_();
  const members = indexById_(readRecords_(ss.getSheetByName('Anggota')), 'AnggotaID');
  const positions = indexById_(readRecords_(ss.getSheetByName('Jabatan')), 'JabatanID');
  const committees = indexById_(readRecords_(ss.getSheetByName('Komisi')), 'KomisiID');
  const placements = readRecords_(ss.getSheetByName('Penempatan')).filter(r => isActive_(r.data.Status));
  const nodes = placements.map(r => {
    const p = r.data;
    const member = members[String(p.AnggotaID || '')] || {};
    const position = positions[String(p.JabatanID || '')] || {};
    const committee = committees[String(p.KomisiID || '')] || {};
    return {
      id: String(p.PenempatanID || r.row),
      anggotaId: String(p.AnggotaID || ''),
      nama: String(member.NamaLengkap || p.NamaLengkap || p.Nama || ''),
      fotoUrl: String(member.FotoURL || ''),
      jabatan: String(position.NamaJabatan || p.NamaJabatan || p.Jabatan || 'Pengurus'),
      komisi: String(committee.NamaKomisi || p.NamaKomisi || p.Komisi || ''),
      parentPlacementId: String(p.ParentPlacementID || ''),
      urutan: Number(p.Urutan || 0),
      highlight: truthy_(p.IsHighlight),
      highlightLabel: String(p.HighlightLabel || '')
    };
  }).filter(n => n.nama);
  const featured = nodes.filter(n => n.highlight).sort((a,b) => a.urutan - b.urutan);
  const settings = readRecords_(ss.getSheetByName('Settings'));
  const periodRow = settings.find(r => String(r.data.Key || '').toLowerCase() === 'periode');
  return { nodes: nodes, featured: featured, periode: periodRow ? String(periodRow.data.Value || '') : 'Periode aktif' };
}

function submitCorrection_(payload) {
  const memberId = String(payload.anggotaId || '').trim();
  const proposed = tidyName_(payload.namaUsulan);
  const reason = String(payload.alasan || '').trim();
  if (!memberId || !proposed || !reason) throw new Error('Pilih anggota, isi nama usulan, dan tuliskan alasan koreksi.');
  if (proposed.length > 200 || reason.length > 500) throw new Error('Nama maksimal 200 karakter dan alasan maksimal 500 karakter.');
  const ss = getDatabase_();
  const member = findByValue_(ss.getSheetByName('Anggota'), 'AnggotaID', memberId);
  if (!member) throw new Error('Anggota yang dipilih tidak ditemukan. Muat ulang direktori anggota.');
  const oldName = String(member.data.NamaLengkap || '');
  if (oldName.toLocaleLowerCase('id') === proposed.toLocaleLowerCase('id')) throw new Error('Nama usulan sama dengan nama yang tercatat.');
  const sheet = ensureSheet_(ss, 'Koreksi_Data');
  appendRecord_(sheet, {
    KoreksiID: Utilities.getUuid(), AnggotaID: memberId, NamaSaatIni: oldName, NamaUsulan: proposed,
    Alasan: reason, NamaPengusul: String(payload.namaPengusul || '').trim().slice(0,120),
    KontakPengusul: String(payload.kontakPengusul || '').trim().slice(0,120), Status: 'Menunggu',
    DiajukanPada: new Date(), CatatanAdmin: '', DiperiksaOleh: '', DiperiksaPada: ''
  });
  audit_('PUBLIC', 'SUBMIT_CORRECTION', memberId, 'Usulan koreksi nama dikirim.');
  return { ok: true, message: 'Usulan koreksi berhasil dikirim dan menunggu persetujuan admin.' };
}

function adminCorrections_() {
  const sheet = getDatabase_().getSheetByName('Koreksi_Data');
  if (!sheet) return [];
  return readRecords_(sheet).filter(r => /^(menunggu|pending|diajukan)$/i.test(String(r.data.Status || ''))).map(r => ({
    id: String(r.data.KoreksiID || r.row), anggotaId: String(r.data.AnggotaID || ''),
    namaSaatIni: String(r.data.NamaSaatIni || ''), namaUsulan: String(r.data.NamaUsulan || ''),
    alasan: String(r.data.Alasan || ''), namaPengusul: String(r.data.NamaPengusul || ''),
    kontakPengusul: String(r.data.KontakPengusul || ''), createdAt: toIso_(r.data.DiajukanPada)
  })).sort((a,b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

function reviewCorrection_(payload, user) {
  const id = String(payload.id || '').trim();
  const decision = String(payload.keputusan || '').toLowerCase();
  if (!id || !['setujui','tolak'].includes(decision)) throw new Error('Permintaan persetujuan tidak valid.');
  const ss = getDatabase_();
  const correctionSheet = ss.getSheetByName('Koreksi_Data');
  const correction = findByValue_(correctionSheet, 'KoreksiID', id);
  if (!correction) throw new Error('Usulan koreksi tidak ditemukan.');
  if (!/^(menunggu|pending|diajukan)$/i.test(String(correction.data.Status || ''))) throw new Error('Usulan ini sudah pernah diproses.');
  if (decision === 'setujui') {
    const memberSheet = ss.getSheetByName('Anggota');
    const member = findByValue_(memberSheet, 'AnggotaID', correction.data.AnggotaID);
    if (!member) throw new Error('Data anggota tidak ditemukan; koreksi tidak diterapkan.');
    setCell_(memberSheet, member.row, 'NamaLengkap', tidyName_(correction.data.NamaUsulan));
    setCell_(memberSheet, member.row, 'UpdatedAt', new Date());
  }
  setCell_(correctionSheet, correction.row, 'Status', decision === 'setujui' ? 'Disetujui' : 'Ditolak');
  setCell_(correctionSheet, correction.row, 'CatatanAdmin', String(payload.catatanAdmin || '').trim());
  setCell_(correctionSheet, correction.row, 'DiperiksaOleh', user.username);
  setCell_(correctionSheet, correction.row, 'DiperiksaPada', new Date());
  audit_(user.id, decision === 'setujui' ? 'APPROVE_CORRECTION' : 'REJECT_CORRECTION', id, 'Keputusan: ' + decision);
  return { ok: true };
}

function adminOrganizationConfig_() {
  const ss = getDatabase_();
  const members = indexById_(readRecords_(ss.getSheetByName('Anggota')), 'AnggotaID');
  const positions = indexById_(readRecords_(ss.getSheetByName('Jabatan')), 'JabatanID');
  const committees = indexById_(readRecords_(ss.getSheetByName('Komisi')), 'KomisiID');
  return readRecords_(ss.getSheetByName('Penempatan')).filter(r => isActive_(r.data.Status)).map(r => {
    const p = r.data, member = members[String(p.AnggotaID || '')] || {}, position = positions[String(p.JabatanID || '')] || {}, committee = committees[String(p.KomisiID || '')] || {};
    return { id: String(p.PenempatanID || r.row), anggotaId: String(p.AnggotaID || ''), nama: String(member.NamaLengkap || p.NamaLengkap || p.Nama || ''), jabatan: String(position.NamaJabatan || p.NamaJabatan || p.Jabatan || 'Pengurus'), komisi: String(committee.NamaKomisi || p.NamaKomisi || p.Komisi || ''), parentPlacementId: String(p.ParentPlacementID || ''), urutan: Number(p.Urutan || 0), highlight: truthy_(p.IsHighlight), highlightLabel: String(p.HighlightLabel || '') };
  });
}

function saveOrganizationConfig_(payload, user) {
  const items = Array.isArray(payload.items) ? payload.items : [];
  if (!items.length) throw new Error('Tidak ada pengaturan struktur yang dikirim.');
  if (items.length > 1000) throw new Error('Jumlah posisi melebihi batas aman.');
  const ss = getDatabase_(), sheet = ss.getSheetByName('Penempatan');
  const records = readRecords_(sheet);
  const byId = {};
  records.forEach(r => { byId[String(r.data.PenempatanID || r.row)] = r; });
  const requested = {};
  items.forEach(item => {
    const id = String(item.id || '');
    if (!byId[id]) throw new Error('Posisi tidak ditemukan: ' + id);
    requested[id] = String(item.parentPlacementId || '');
  });
  Object.keys(requested).forEach(id => {
    let cursor = requested[id], seen = new Set([id]);
    while (cursor) {
      if (seen.has(cursor)) throw new Error('Hubungan atasan-bawahan membentuk siklus. Periksa posisi ' + id + '.');
      seen.add(cursor);
      if (Object.prototype.hasOwnProperty.call(requested, cursor)) cursor = requested[cursor];
      else if (byId[cursor]) cursor = String(byId[cursor].data.ParentPlacementID || '');
      else throw new Error('Atasan yang dipilih tidak ditemukan: ' + cursor);
    }
  });
  items.forEach(item => {
    const record = byId[String(item.id)];
    setCell_(sheet, record.row, 'ParentPlacementID', String(item.parentPlacementId || ''));
    setCell_(sheet, record.row, 'Urutan', Math.max(0, Math.min(9999, Number(item.urutan) || 0)));
    setCell_(sheet, record.row, 'IsHighlight', item.highlight ? true : false);
    setCell_(sheet, record.row, 'HighlightLabel', String(item.highlightLabel || '').trim().slice(0,80));
    setCell_(sheet, record.row, 'UpdatedAt', new Date());
  });
  audit_(user.id, 'SAVE_ORGANIZATION_CONFIG', 'Penempatan', items.length + ' posisi diperbarui.');
  return { ok: true, updated: items.length };
}

// ---------- Session and access control ----------
function getSession_(token) {
  if (!token) return null;
  const raw = CacheService.getScriptCache().get('mui-session-' + token);
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (_) { return null; }
}
function requireSession_(token) {
  const user = getSession_(token);
  if (!user) throw new Error('Sesi admin berakhir. Silakan masuk kembali.');
  return user;
}
function requireAdmin_(token) {
  const user = requireSession_(token);
  if (!['admin','superadmin','administrator'].includes(String(user.role || '').toLowerCase())) throw new Error('Akses khusus administrator.');
  return user;
}

// ---------- Spreadsheet utilities ----------
function getDatabase_() {
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('MUI_DB_ID');
  if (id) {
    try { return SpreadsheetApp.openById(id); }
    catch (err) { throw new Error('Spreadsheet pada MUI_DB_ID tidak dapat dibuka. Pastikan ID benar dan akun pemilik Apps Script memiliki akses.'); }
  }
  const active = SpreadsheetApp.getActiveSpreadsheet();
  if (active) { props.setProperty('MUI_DB_ID', active.getId()); return active; }
  throw new Error('Database belum dikonfigurasi. Atur Script Property MUI_DB_ID ke ID Spreadsheet, kemudian jalankan setupDatabase().');
}
function ensureSheet_(ss, name) {
  let sheet = ss.getSheetByName(name);
  if (!sheet) sheet = ss.insertSheet(name);
  const required = MUI_SHEETS[name] || [];
  if (sheet.getLastRow() === 0 || sheet.getLastColumn() === 0) {
    sheet.getRange(1,1,1,required.length).setValues([required]);
    sheet.setFrozenRows(1);
    return sheet;
  }
  let headers = sheet.getRange(1,1,1,Math.max(sheet.getLastColumn(),1)).getValues()[0].map(String);
  required.forEach(header => {
    const aliases = MUI_ALIASES[header] || [header];
    if (!findHeaderIndex_(headers, aliases)) {
      sheet.getRange(1, headers.length + 1).setValue(header);
      headers.push(header);
    }
  });
  sheet.setFrozenRows(1);
  return sheet;
}
function readRecords_(sheet) {
  if (!sheet || sheet.getLastRow() < 2) return [];
  const values = sheet.getDataRange().getValues();
  const headers = values[0].map(String);
  const keys = Object.keys(MUI_ALIASES);
  const out = [];
  for (let r=1; r<values.length; r++) {
    if (values[r].every(v => v === '' || v === null)) continue;
    const data = {};
    headers.forEach((h,i) => { if (h) data[h] = values[r][i]; });
    keys.forEach(key => { const i = findHeaderIndex_(headers, MUI_ALIASES[key]); if (i) data[key] = values[r][i-1]; });
    out.push({ row: r+1, data: data });
  }
  return out;
}
function findHeaderIndex_(headers, candidates) {
  const normalized = headers.map(normalizeHeader_);
  for (let i=0;i<candidates.length;i++) {
    const found = normalized.indexOf(normalizeHeader_(candidates[i]));
    if (found >= 0) return found + 1;
  }
  return 0;
}
function normalizeHeader_(value) { return String(value || '').toLowerCase().replace(/[^a-z0-9]/g,''); }
function getColumn_(sheet, key) {
  const headers = sheet.getRange(1,1,1,Math.max(sheet.getLastColumn(),1)).getValues()[0].map(String);
  return findHeaderIndex_(headers, MUI_ALIASES[key] || [key]);
}
function setCell_(sheet, row, key, value) {
  let col = getColumn_(sheet, key);
  if (!col) { col = sheet.getLastColumn()+1; sheet.getRange(1,col).setValue(key); }
  sheet.getRange(row,col).setValue(value);
}
function appendRecord_(sheet, record) {
  const row = sheet.getLastRow()+1;
  Object.keys(record).forEach(key => setCell_(sheet, row, key, record[key]));
}
function findByValue_(sheet, key, value) {
  if (!sheet) return null;
  const records = readRecords_(sheet), target = String(value || '');
  for (let i=0;i<records.length;i++) if (String(records[i].data[key] || '') === target) return records[i];
  return null;
}
function indexById_(records, key) {
  const out = {};
  records.forEach(r => { const id = String(r.data[key] || r.row); out[id] = r.data; });
  return out;
}
function isActive_(value) { const s = String(value == null ? '' : value).trim().toLowerCase(); return !['nonaktif','tidak aktif','inactive','deleted','hapus','false','0'].includes(s); }
function truthy_(value) { return value === true || ['true','1','ya','yes','aktif','unggulan'].includes(String(value || '').trim().toLowerCase()); }
function tidyName_(value) { return String(value || '').normalize('NFC').replace(/\s+/g,' ').replace(/\s+\./g,'.').replace(/\s*,\s*/g,', ').trim().slice(0,200); }
function toIso_(value) { if (!value) return ''; const d = value instanceof Date ? value : new Date(value); return isNaN(d.getTime()) ? String(value) : d.toISOString(); }
function hashPassword_(password, salt) { const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(salt) + ':' + String(password), Utilities.Charset.UTF_8); return bytes.map(b => ('0' + ((b+256)%256).toString(16)).slice(-2)).join(''); }
function safeEqual_(a,b) { if (a.length !== b.length) return false; let diff=0; for(let i=0;i<a.length;i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i); return diff===0; }
function audit_(userId, action, target, detail) {
  try {
    const ss = getDatabase_(), sheet = ensureSheet_(ss, 'Audit_Log');
    appendRecord_(sheet, { LogID: Utilities.getUuid(), UserID: String(userId || ''), Aksi: String(action || ''), Target: String(target || ''), Detail: String(detail || ''), Timestamp: new Date() });
  } catch (err) { console.warn('Audit log gagal ditulis: ' + err.message); }
}
function escapeHtml_(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }