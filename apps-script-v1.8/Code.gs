/**
 * SIM MUI KEPRI — Apps Script backend
 * Direct Apps Script HTML Service frontend; no iframe Bridge
 * Version: 1.9.0
 *
 * Safe schema setup: existing sheets and rows are preserved. Missing columns are
 * appended; no existing data is cleared or replaced by setupDatabase().
 */

const MUI_VERSION = '1.12.0';
const MUI_SESSION_TTL = 21600;
const MUI_SHEETS = {
  Anggota: ['AnggotaID', 'NamaLengkap', 'FotoURL', 'Biografi', 'Status', 'Email', 'NoHP', 'CreatedAt', 'UpdatedAt'],
  Jabatan: ['JabatanID', 'NamaJabatan', 'Level', 'Urutan', 'Status'],
  Komisi: ['KomisiID', 'NamaKomisi', 'Keterangan', 'Urutan', 'Status'],
  Penempatan: ['PenempatanID', 'AnggotaID', 'JabatanID', 'KomisiID', 'ParentPlacementID', 'Urutan', 'IsHighlight', 'HighlightLabel', 'Periode', 'Status', 'CreatedAt', 'UpdatedAt'],
  Wilayah: ['WilayahID', 'NamaWilayah', 'Tipe', 'ParentWilayahID', 'Status'],
  Pendidikan: ['PendidikanID', 'AnggotaID', 'Jenjang', 'Institusi', 'Tahun'],
  Users: ['UserID', 'Username', 'PasswordHash', 'PasswordSalt', 'Role', 'Nama', 'Status', 'CreatedAt', 'LastLogin'],
  Koreksi_Data: ['KoreksiID', 'AnggotaID', 'NamaSaatIni', 'NamaUsulan', 'Alasan', 'NamaPengusul', 'KontakPengusul', 'Status', 'CatatanAdmin', 'DiajukanPada', 'DiperiksaOleh', 'DiperiksaPada'],
  Audit_Log: ['LogID', 'UserID', 'Aksi', 'Target', 'Detail', 'Timestamp'],
  Settings: ['Key', 'Value'],
  Dokumen: ['DokumenID', 'NomorDokumen', 'Judul', 'Kategori', 'TanggalTerbit', 'Keterangan', 'NamaFile', 'MimeType', 'DriveFileID', 'FileURL', 'StatusPublikasi', 'CreatedAt', 'UpdatedAt', 'PublishedAt']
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
      case 'publicDirectoryData': return publicOrganization_(true);
      case 'publicMembers': return publicMembers_();
      case 'publicDocuments': return publicDocuments_();
      case 'adminDocuments': requireAdmin_(token); return adminDocuments_();
      case 'saveDocument': return saveDocument_(payload, requireAdmin_(token));
      case 'setDocumentStatus': return setDocumentStatus_(payload, requireAdmin_(token));
      case 'submitCorrection': return submitCorrection_(payload);
      case 'login': return login_(payload);
      case 'logout': return logout_(token);
      case 'me': return { user: requireSession_(token) };
      case 'adminCorrections': requireAdmin_(token); return adminCorrections_();
      case 'reviewCorrection': return reviewCorrection_(payload, requireAdmin_(token));
      case 'adminOrganizationConfig': requireAdmin_(token); return adminOrganizationConfig_();
      case 'saveOrganizationConfig': return saveOrganizationConfig_(payload, requireAdmin_(token));
      case 'adminMembers': requireAdmin_(token); return adminMembers_();
      case 'adminDirectoryData': requireAdmin_(token); return buildAdminDirectoryData_();
      case 'saveMember': return saveMember_(payload, requireAdmin_(token));
      case 'bulkCreateMembers': return bulkCreateMembers_(payload, requireAdmin_(token));
      case 'deleteMember': return deleteMember_(payload, requireAdmin_(token));
      case 'adminCommissions': requireAdmin_(token); return adminCommissions_();
      case 'adminCommissionCatalog': requireAdmin_(token); return adminCommissionCatalog_();
      case 'applyEydCorrections': return applyEydCorrections_(payload, requireAdmin_(token));
      case 'saveCommission': return saveCommission_(payload, requireAdmin_(token));
      case 'saveCommissionAssignments': return saveCommissionAssignments_(payload, requireAdmin_(token));
      case 'deleteCommission': return deleteCommission_(payload, requireAdmin_(token));
      case 'saveMemberGroupOrder': return saveMemberGroupOrder_(payload, requireAdmin_(token));
      case 'saveCommissionOrder': return saveCommissionOrder_(payload, requireAdmin_(token));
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


/**
 * Reset the existing superadmin password using Apps Script Script Properties.
 * Run manually from the Apps Script Editor as the project owner.
 *
 * Required property: MUI_SUPERADMIN_NEW_PASSWORD (minimum 12 characters)
 * Optional property: MUI_SUPERADMIN_USERNAME (required only when multiple superadmins exist)
 *
 * The helper only updates an existing active superadmin. It does not create,
 * promote, delete, or reactivate users. Successful reset clears the password
 * property and increments the auth epoch to invalidate all existing sessions.
 */
function resetSuperadminPasswordFromProperties() {
  const props=PropertiesService.getScriptProperties();
  const newPassword=String(props.getProperty('MUI_SUPERADMIN_NEW_PASSWORD')||'');
  const requestedUsername=String(props.getProperty('MUI_SUPERADMIN_USERNAME')||'').trim();
  if(newPassword.length<12)throw new Error('Atur Script Property MUI_SUPERADMIN_NEW_PASSWORD dengan password baru minimal 12 karakter.');
  const ss=getDatabase_(),sheet=ss.getSheetByName('Users');
  if(!sheet)throw new Error('Sheet Users tidak ditemukan.');
  const records=readRecords_(sheet);
  const activeSuperadmins=records.filter(r=>{
    const role=String(r.data.Role||'').toLowerCase().replace(/[ _-]/g,'');
    return role==='superadmin'&&isActive_(r.data.Status);
  });
  let target=null;
  if(requestedUsername){
    target=activeSuperadmins.find(r=>String(r.data.Username||'').trim().toLowerCase()===requestedUsername.toLowerCase())||null;
    if(!target)throw new Error('Akun "'+requestedUsername+'" tidak ditemukan sebagai superadmin aktif. Tidak ada data yang diubah.');
  }else{
    if(activeSuperadmins.length!==1)throw new Error(activeSuperadmins.length
      ? 'Ada lebih dari satu superadmin aktif. Isi Script Property MUI_SUPERADMIN_USERNAME dengan username yang akan direset.'
      : 'Tidak ditemukan akun superadmin aktif pada sheet Users.');
    target=activeSuperadmins[0];
  }
  const username=String(target.data.Username||'').trim();
  if(!username)throw new Error('Username superadmin pada sheet Users kosong.');
  const salt=Utilities.getUuid().replace(/-/g,'');
  const passwordFields={
    PasswordHash:hashPassword_(newPassword,salt),
    PasswordSalt:salt,
    LastLogin:''
  };
  // Clear a legacy plaintext column only when that column already exists.
  if(getColumn_(sheet,'Password'))passwordFields.Password='';
  batchSetFields_(sheet,[{row:target.row,fields:passwordFields}]);
  const nextEpoch=Number(props.getProperty('MUI_AUTH_EPOCH')||0)+1;
  props.setProperty('MUI_AUTH_EPOCH',String(nextEpoch));
  props.deleteProperty('MUI_SUPERADMIN_NEW_PASSWORD');
  audit_('SYSTEM','RESET_SUPERADMIN_PASSWORD',username,'Password superadmin direset melalui Apps Script Editor; semua sesi lama dibatalkan.');
  return 'Password superadmin "'+username+'" berhasil direset. Semua sesi login lama telah dibatalkan. Silakan login dengan password baru.';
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
  const sessionUser=Object.assign({},user,{_authEpoch:Number(PropertiesService.getScriptProperties().getProperty('MUI_AUTH_EPOCH')||0)});
  CacheService.getScriptCache().put('mui-session-' + token, JSON.stringify(sessionUser), MUI_SESSION_TTL);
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

function publicOrganization_(includeMembers) {
  const ss = getDatabase_();
  const memberRows=readRecords_(ss.getSheetByName('Anggota'));
  const members=indexById_(memberRows,'AnggotaID');
  const educationByMember={};
  readRecords_(ss.getSheetByName('Pendidikan')).forEach(r=>{
    const memberId=String(r.data.AnggotaID||'');
    if(!memberId)return;
    const item={
      jenjang:String(r.data.Jenjang||'').trim(),
      institusi:String(r.data.Institusi||'').trim(),
      tahun:String(r.data.Tahun||'').trim()
    };
    if(!item.jenjang&&!item.institusi&&!item.tahun)return;
    if(!educationByMember[memberId])educationByMember[memberId]=[];
    educationByMember[memberId].push(item);
  });
  Object.keys(educationByMember).forEach(id=>educationByMember[id].sort((a,b)=>String(b.tahun).localeCompare(String(a.tahun),'id')));
  const positions=indexById_(readRecords_(ss.getSheetByName('Jabatan')),'JabatanID');
  const committeeRows=readRecords_(ss.getSheetByName('Komisi'));
  const committees=indexById_(committeeRows,'KomisiID');
  const placements=readRecords_(ss.getSheetByName('Penempatan')).filter(r=>isActive_(r.data.Status));
  const placementsByCommission={};
  placements.forEach(p=>{const id=String(p.data.KomisiID||'');if(id){if(!placementsByCommission[id])placementsByCommission[id]=[];placementsByCommission[id].push(p);}});
  function profileFromPlacement_(r) {
    const p = r.data, member = members[String(p.AnggotaID || '')] || {};
    if (member.Status !== undefined && !isActive_(member.Status)) return null;
    const position = positions[String(p.JabatanID || '')] || {};
    const committee = p.KomisiID ? committees[String(p.KomisiID)] : null;
    const name = String(member.NamaLengkap || p.NamaLengkap || p.Nama || '');
    if (!name) return null;
    return {
      id:String(p.PenempatanID || r.row), anggotaId:String(p.AnggotaID || ''), nama:name,
      fotoUrl:String(member.FotoURL || ''),
      biografi:truthy_(p.IsHighlight)?String(member.Biografi||'').trim():'',
      jabatan:String(position.NamaJabatan || p.NamaJabatan || p.Jabatan || 'Pengurus'),
      komisi:committee ? String(committee.NamaKomisi || '') : '',
      pendidikan:truthy_(p.IsHighlight)?(educationByMember[String(p.AnggotaID||'')]||[]):[],
      parentPlacementId:String(p.ParentPlacementID || ''), urutan:Number(p.Urutan || 0),
      highlight:truthy_(p.IsHighlight), highlightLabel:String(p.HighlightLabel || '')
    };
  }
  const nodes=placements.filter(r=>!String(r.data.KomisiID || '').trim()).map(profileFromPlacement_).filter(Boolean);
  const featured=nodes.filter(n=>n.highlight).sort((a,b)=>a.urutan-b.urutan);
  const commissions=committeeRows.filter(r=>isActive_(r.data.Status)).map(r=>{
    const id=String(r.data.KomisiID || r.row);
    const assigned=(placementsByCommission[id]||[]).map(profileFromPlacement_).filter(Boolean)
      .sort((a,b)=>a.urutan-b.urutan || a.nama.localeCompare(b.nama,'id'));
    const ketua=assigned.find(p=>/ketua/i.test(p.jabatan)&&!/sekretaris/i.test(p.jabatan))||null;
    const sekretaris=assigned.find(p=>/sekretaris/i.test(p.jabatan))||null;
    const anggota=assigned.filter(p=>p.id!==(ketua&&ketua.id)&&p.id!==(sekretaris&&sekretaris.id));
    return {id:id,nama:String(r.data.NamaKomisi || ''),keterangan:String(r.data.Keterangan || ''),
      urutan:Number(r.data.Urutan || 0),ketua:ketua,sekretaris:sekretaris,anggota:anggota};
  }).filter(c=>c.nama).sort((a,b)=>a.urutan-b.urutan||a.nama.localeCompare(b.nama,'id'));
  const settings=readRecords_(ss.getSheetByName('Settings'));
  const periodRow=settings.find(r=>String(r.data.Key || '').toLowerCase()==='periode');
  const result={nodes:nodes,featured:featured,commissions:commissions,periode:periodRow?String(periodRow.data.Value || ''):'Periode aktif'};
  if(includeMembers)result.members=memberRows.filter(r=>isActive_(r.data.Status)).map(r=>({id:String(r.data.AnggotaID||r.row),nama:String(r.data.NamaLengkap||'')})).filter(x=>x.nama).sort((a,b)=>a.nama.localeCompare(b.nama,'id'));
  return result;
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
  const now=new Date();
  if (decision === 'setujui') {
    const memberSheet=ss.getSheetByName('Anggota');
    const member=findByValue_(memberSheet,'AnggotaID',correction.data.AnggotaID);
    if(!member)throw new Error('Data anggota tidak ditemukan; koreksi tidak diterapkan.');
    batchSetFields_(memberSheet,[{row:member.row,fields:{NamaLengkap:tidyName_(correction.data.NamaUsulan),UpdatedAt:now}}]);
  }
  batchSetFields_(correctionSheet,[{row:correction.row,fields:{
    Status:decision==='setujui'?'Disetujui':'Ditolak',
    CatatanAdmin:String(payload.catatanAdmin||'').trim(),
    DiperiksaOleh:user.username,
    DiperiksaPada:now
  }}]);
  audit_(user.id, decision === 'setujui' ? 'APPROVE_CORRECTION' : 'REJECT_CORRECTION', id, 'Keputusan: ' + decision);
  return { ok: true };
}

function adminOrganizationConfig_() {
  const ss = getDatabase_();
  const members = indexById_(readRecords_(ss.getSheetByName('Anggota')), 'AnggotaID');
  const positions = indexById_(readRecords_(ss.getSheetByName('Jabatan')), 'JabatanID');
  const committees = indexById_(readRecords_(ss.getSheetByName('Komisi')), 'KomisiID');
  return readRecords_(ss.getSheetByName('Penempatan')).filter(r => isActive_(r.data.Status) && !String(r.data.KomisiID || '').trim()).map(r => {
    const p = r.data, member = members[String(p.AnggotaID || '')] || {}, position = positions[String(p.JabatanID || '')] || {}, committee = committees[String(p.KomisiID || '')] || {};
    return { id: String(p.PenempatanID || r.row), anggotaId: String(p.AnggotaID || ''), nama: String(member.NamaLengkap || p.NamaLengkap || p.Nama || ''), jabatan: String(position.NamaJabatan || p.NamaJabatan || p.Jabatan || 'Pengurus'), komisi: String(committee.NamaKomisi || p.NamaKomisi || p.Komisi || ''), parentPlacementId: String(p.ParentPlacementID || ''), urutan: Number(p.Urutan || 0), highlight: truthy_(p.IsHighlight), highlightLabel: String(p.HighlightLabel || '') };
  }).sort((a,b) => Number(a.urutan || 0) - Number(b.urutan || 0) || a.nama.localeCompare(b.nama, 'id'));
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
  const now=new Date();
  batchSetFields_(sheet,items.map(item=>({row:byId[String(item.id)].row,fields:{
    ParentPlacementID:String(item.parentPlacementId||''),
    Urutan:Math.max(0,Math.min(9999,Number(item.urutan)||0)),
    IsHighlight:item.highlight?true:false,
    HighlightLabel:String(item.highlightLabel||'').trim().slice(0,80),
    UpdatedAt:now
  }})));
  audit_(user.id, 'SAVE_ORGANIZATION_CONFIG', 'Penempatan', items.length + ' posisi diperbarui.');
  return { ok: true, updated: items.length };
}

// ---------- CRUD anggota dan pengelolaan komisi ----------
function buildAdminDirectoryData_() {
  const ss=getDatabase_();
  const memberRows=readRecords_(ss.getSheetByName('Anggota'));
  const activeMembers=memberRows.filter(r=>isActive_(r.data.Status));
  const memberMap=indexById_(activeMembers,'AnggotaID');
  const positionMap=indexById_(readRecords_(ss.getSheetByName('Jabatan')),'JabatanID');
  const commissionRows=readRecords_(ss.getSheetByName('Komisi'));
  const commissionMap=indexById_(commissionRows,'KomisiID');
  const placements=readRecords_(ss.getSheetByName('Penempatan')).filter(r=>isActive_(r.data.Status));
  const placementsByMember={},placementsByCommission={};
  placements.forEach(p=>{
    const memberId=String(p.data.AnggotaID||'');
    const commissionId=String(p.data.KomisiID||'');
    if(memberId){if(!placementsByMember[memberId])placementsByMember[memberId]=[];placementsByMember[memberId].push(p);}
    if(commissionId){if(!placementsByCommission[commissionId])placementsByCommission[commissionId]=[];placementsByCommission[commissionId].push(p);}
  });
  const members=memberRows.map(r=>{
    const id=String(r.data.AnggotaID||r.row),memberPlacements=placementsByMember[id]||[];
    const titles=memberPlacements.map(p=>{
      const title=positionMap[String(p.data.JabatanID||'')]||{},commission=commissionMap[String(p.data.KomisiID||'')]||{};
      const role=String(title.NamaJabatan||p.data.NamaJabatan||p.data.Jabatan||'');
      return role?role+(commission.NamaKomisi?' · '+commission.NamaKomisi:''):'';
    }).filter(Boolean);
    const main=memberPlacements.find(p=>!String(p.data.KomisiID||'').trim());
    const mainPosition=main?(positionMap[String(main.data.JabatanID||'')]||{}):{};
    return {id:id,nama:String(r.data.NamaLengkap||''),fotoUrl:String(r.data.FotoURL||''),biografi:String(r.data.Biografi||''),
      status:String(r.data.Status||'Aktif'),jabatan:titles.join(' • '),
      jabatanUtama:String(mainPosition.NamaJabatan||(main&&(main.data.NamaJabatan||main.data.Jabatan))||''),
      urutanUtama:main?Number(main.data.Urutan||0):9999,
      createdAt:toIso_(r.data.CreatedAt),updatedAt:toIso_(r.data.UpdatedAt)};
  }).filter(x=>x.nama).sort((a,b)=>a.nama.localeCompare(b.nama,'id'));
  const items=commissionRows.map(r=>{
    const id=String(r.data.KomisiID||r.row);
    const assigned=(placementsByCommission[id]||[]).map(p=>{
      const person=memberMap[String(p.data.AnggotaID||'')]||{},pos=positionMap[String(p.data.JabatanID||'')]||{};
      return {id:String(p.data.AnggotaID||''),nama:String(person.NamaLengkap||''),jabatan:String(pos.NamaJabatan||''),urutan:Number(p.data.Urutan||0)};
    }).filter(x=>x.id&&x.nama).sort((a,b)=>a.urutan-b.urutan);
    const chairman=assigned.find(x=>/ketua/i.test(x.jabatan)&&!/sekretaris/i.test(x.jabatan));
    const secretary=assigned.find(x=>/sekretaris/i.test(x.jabatan));
    return {id:id,nama:String(r.data.NamaKomisi||''),keterangan:String(r.data.Keterangan||''),urutan:Number(r.data.Urutan||0),
      status:String(r.data.Status||'Aktif'),ketuaId:chairman?chairman.id:'',sekretarisId:secretary?secretary.id:'',
      memberIds:assigned.filter(x=>x.id!==(chairman&&chairman.id)&&x.id!==(secretary&&secretary.id)).map(x=>x.id),memberOrderIds:assigned.map(x=>x.id)};
  }).filter(x=>x.nama).sort((a,b)=>a.urutan-b.urutan||a.nama.localeCompare(b.nama,'id'));
  return {members:members,commissions:{items:items,members:activeMembers.map(r=>({id:String(r.data.AnggotaID||r.row),nama:String(r.data.NamaLengkap||'')}))
    .filter(x=>x.nama).sort((a,b)=>a.nama.localeCompare(b.nama,'id'))}};
}
function adminMembers_() { return buildAdminDirectoryData_().members; }

function getOrCreatePosition_(ss,name,level) {
  const title=String(name||'').trim().slice(0,120);if(!title)return '';
  const sheet=ensureSheet_(ss,'Jabatan'),records=readRecords_(sheet);
  const found=records.find(r=>String(r.data.NamaJabatan||'').trim().toLocaleLowerCase('id')===title.toLocaleLowerCase('id'));
  if(found){
    if(!isActive_(found.data.Status))batchSetFields_(sheet,[{row:found.row,fields:{Status:'Aktif'}}]);
    return String(found.data.JabatanID||found.row);
  }
  const nextOrder=records.reduce((m,r)=>Math.max(m,Number(r.data.Urutan)||0),0)+1,id=Utilities.getUuid();
  appendRecord_(sheet,{JabatanID:id,NamaJabatan:title,Level:String(level||'Pengurus'),Urutan:nextOrder,Status:'Aktif'});
  return id;
}
function appendMemberPlacement_(ss,memberId,positionId,commissionId,order) {
  const sheet=ensureSheet_(ss,'Penempatan'),now=new Date(),id=Utilities.getUuid();
  appendRecord_(sheet,{PenempatanID:id,AnggotaID:String(memberId),JabatanID:String(positionId),
    KomisiID:String(commissionId||''),ParentPlacementID:'',Urutan:Number(order)||0,
    IsHighlight:false,HighlightLabel:'',Periode:'',Status:'Aktif',CreatedAt:now,UpdatedAt:now});
  return id;
}
function saveMember_(payload,user) {
  const name=tidyName_(payload.nama),id=String(payload.id||'').trim();
  const roleName=String(payload.jabatan||'').trim().slice(0,120),fotoUrl=String(payload.fotoUrl||'').trim().slice(0,1000);
  const biography=String(payload.biografi||'').trim().slice(0,1200);
  if(!name)throw new Error('Nama anggota wajib diisi.');
  const ss=getDatabase_(),sheet=ensureSheet_(ss,'Anggota'),records=readRecords_(sheet);
  const duplicate=records.find(r=>String(r.data.NamaLengkap||'').trim().toLocaleLowerCase('id')===name.toLocaleLowerCase('id')&&
    String(r.data.AnggotaID||r.row)!==id&&isActive_(r.data.Status));
  if(duplicate)throw new Error('Nama tersebut sudah tercatat sebagai anggota aktif.');
  let memberId,record=null;
  if(id){
    record=records.find(r=>String(r.data.AnggotaID||r.row)===id);
    if(!record)throw new Error('Data anggota yang akan diubah tidak ditemukan.');
    memberId=String(record.data.AnggotaID||record.row);
    const fields={NamaLengkap:name,UpdatedAt:new Date()};
    if(Object.prototype.hasOwnProperty.call(payload,'status'))fields.Status=String(payload.status||'Aktif');
    if(Object.prototype.hasOwnProperty.call(payload,'fotoUrl'))fields.FotoURL=fotoUrl;
    if(Object.prototype.hasOwnProperty.call(payload,'biografi'))fields.Biografi=biography;
    batchSetFields_(sheet,[{row:record.row,fields:fields}]);
  }else{
    memberId=Utilities.getUuid();
    appendRecord_(sheet,{AnggotaID:memberId,NamaLengkap:name,FotoURL:fotoUrl,Biografi:biography,Status:'Aktif',Email:'',NoHP:'',CreatedAt:new Date(),UpdatedAt:new Date()});
  }
  if(roleName){
    const positionId=getOrCreatePosition_(ss,roleName,'Pengurus'),placementSheet=ensureSheet_(ss,'Penempatan');
    const placementRows=readRecords_(placementSheet);
    const current=placementRows.find(p=>String(p.data.AnggotaID||'')===memberId&&!String(p.data.KomisiID||'').trim()&&isActive_(p.data.Status));
    if(current)batchSetFields_(placementSheet,[{row:current.row,fields:{JabatanID:positionId,UpdatedAt:new Date()}}]);
    else appendMemberPlacement_(ss,memberId,positionId,'',0);
  }
  audit_(user.id,id?'UPDATE_MEMBER':'CREATE_MEMBER',memberId,'Data anggota disimpan.');
  return {ok:true,id:memberId,message:id?'Data anggota berhasil diperbarui.':'Anggota berhasil ditambahkan.'};
}
function bulkCreateMembers_(payload,user) {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000))throw new Error('Sistem sedang memproses data lain. Silakan coba kembali.');
  try {
    const names=String(payload.names||'').split(/\r?\n/).map(tidyName_).filter(Boolean);
    if(!names.length)throw new Error('Masukkan minimal satu nama, satu nama per baris.');
    if(names.length>500)throw new Error('Sekali proses maksimal 500 nama anggota.');
    const unique=[],seen=new Set();
    names.forEach(name=>{const key=name.toLocaleLowerCase('id');if(!seen.has(key)){seen.add(key);unique.push(name);}});
    const ss=getDatabase_(),sheet=ensureSheet_(ss,'Anggota');
    const existing=new Set(readRecords_(sheet).filter(r=>isActive_(r.data.Status)).map(r=>String(r.data.NamaLengkap||'').trim().toLocaleLowerCase('id')));
    const create=unique.filter(name=>!existing.has(name.toLocaleLowerCase('id')));
    const skipped=unique.length-create.length+(names.length-unique.length);
    if(!create.length)return {ok:true,created:0,skipped:skipped,message:'Tidak ada anggota baru. Semua nama sudah tercatat atau duplikat dalam daftar.'};

    const roleName=String(payload.jabatan||'').trim().slice(0,120);
    const positionId=roleName?getOrCreatePosition_(ss,roleName,'Pengurus'):'';
    const now=new Date();
    const memberRows=create.map(name=>({
      AnggotaID:Utilities.getUuid(),NamaLengkap:name,FotoURL:'',Status:'Aktif',
      Email:'',NoHP:'',CreatedAt:now,UpdatedAt:now
    }));
    appendRecordsBatch_(sheet,memberRows);

    if(positionId){
      const placementSheet=ensureSheet_(ss,'Penempatan');
      const placementRows=memberRows.map((member,index)=>({
        PenempatanID:Utilities.getUuid(),AnggotaID:member.AnggotaID,JabatanID:positionId,
        KomisiID:'',ParentPlacementID:'',Urutan:index,IsHighlight:false,
        HighlightLabel:'',Periode:'',Status:'Aktif',CreatedAt:now,UpdatedAt:now
      }));
      appendRecordsBatch_(placementSheet,placementRows);
    }
    audit_(user.id,'BULK_CREATE_MEMBERS','Anggota',create.length+' anggota ditambahkan; '+skipped+' dilewati.');
    return {ok:true,created:create.length,skipped:skipped,message:create.length+' anggota ditambahkan'+(skipped?'; '+skipped+' nama duplikat dilewati.':'.')};
  } finally {
    lock.releaseLock();
  }
}
function deleteMember_(payload,user) {
  const id=String(payload.id||'').trim();if(!id)throw new Error('ID anggota tidak valid.');
  const ss=getDatabase_(),sheet=ss.getSheetByName('Anggota'),member=findByValue_(sheet,'AnggotaID',id);
  if(!member)throw new Error('Data anggota tidak ditemukan.');
  batchSetFields_(sheet,[{row:member.row,fields:{Status:'Nonaktif',UpdatedAt:new Date()}}]);
  // Penempatan tetap disimpan aktif agar riwayat struktur pulih otomatis
  // ketika anggota diaktifkan kembali. Public API menyaring anggota nonaktif.
  audit_(user.id,'DEACTIVATE_MEMBER',id,'Anggota dinonaktifkan; data penempatan dipertahankan.');
  return {ok:true};
}
function adminCommissions_() { return buildAdminDirectoryData_().commissions; }
function adminCommissionCatalog_() {
  const items=readRecords_(getDatabase_().getSheetByName('Komisi')).map(r=>({
    id:String(r.data.KomisiID||r.row),nama:String(r.data.NamaKomisi||''),
    keterangan:String(r.data.Keterangan||''),urutan:Number(r.data.Urutan||0),
    status:String(r.data.Status||'Aktif')
  })).filter(x=>x.nama).sort((a,b)=>a.urutan-b.urutan||a.nama.localeCompare(b.nama,'id'));
  return {items:items};
}

/** Apply reviewed EYD suggestions to commission descriptions in one batch. */
function applyEydCorrections_(payload,user) {
  const items=Array.isArray(payload.items)?payload.items:[];
  if(!items.length)throw new Error('Pilih sedikitnya satu uraian komisi.');
  if(items.length>300)throw new Error('Maksimal 300 uraian dapat diperbarui dalam satu proses.');
  const ids=items.map(x=>String(x&&x.id||'').trim());
  if(ids.some(x=>!x))throw new Error('Ada ID komisi yang tidak valid.');
  if(new Set(ids).size!==ids.length)throw new Error('Daftar berisi komisi yang sama lebih dari satu kali.');
  const sheet=getDatabase_().getSheetByName('Komisi');
  if(!sheet)throw new Error('Sheet Komisi belum tersedia.');
  const records=readRecords_(sheet),byId={};
  records.forEach(r=>{byId[String(r.data.KomisiID||r.row)]=r;});
  const updates=items.map((item,index)=>{
    const record=byId[ids[index]];
    if(!record)throw new Error('Komisi tidak ditemukan: '+ids[index]);
    const description=String(item.keterangan==null?'':item.keterangan);
    if(description.length>3000)throw new Error('Uraian komisi maksimal 3.000 karakter.');
    return {row:record.row,fields:{Keterangan:description}};
  });
  batchSetFields_(sheet,updates);
  audit_(user.id,'APPLY_EYD_CORRECTIONS','Komisi',updates.length+' uraian tugas/fungsi diperbarui setelah ditinjau admin.');
  return {ok:true,updated:updates.length};
}


/* ---------- Pusat Dokumen Resmi ---------- */
const MUI_DOCUMENT_MAX_BYTES = 10 * 1024 * 1024;
const MUI_DOCUMENT_MIME_TYPES = {
'application/pdf':'.pdf','application/msword':'.doc',
'application/vnd.openxmlformats-officedocument.wordprocessingml.document':'.docx',
'application/vnd.ms-excel':'.xls','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet':'.xlsx',
'application/vnd.ms-powerpoint':'.ppt','application/vnd.openxmlformats-officedocument.presentationml.presentation':'.pptx',
'image/jpeg':'.jpg','image/png':'.png'};
function documentFolder_(){
 const props=PropertiesService.getScriptProperties(),configured=String(props.getProperty('MUI_DOCUMENTS_FOLDER_ID')||'').trim();
 if(configured){try{return DriveApp.getFolderById(configured);}catch(err){throw new Error('Folder Google Drive pada MUI_DOCUMENTS_FOLDER_ID tidak dapat diakses. Periksa ID dan izin Apps Script.');}}
 const folders=DriveApp.getFoldersByName('SIM MUI KEPRI - Dokumen Resmi'),folder=folders.hasNext()?folders.next():DriveApp.createFolder('SIM MUI KEPRI - Dokumen Resmi');
 props.setProperty('MUI_DOCUMENTS_FOLDER_ID',folder.getId());return folder;
}
/** Run once from Apps Script Editor to authorize Drive access and prepare the document folder. */
function prepareDocumentStorage(){
 const folder=documentFolder_();
 return 'Penyimpanan dokumen siap: '+folder.getName()+' ('+folder.getId()+'). Folder tetap privat; file baru hanya dibuka untuk publik saat statusnya Terbit.';
}
function documentRecord_(r){
 const d=r.data||{};return {id:String(d.DokumenID||r.row),nomor:String(d.NomorDokumen||''),judul:String(d.Judul||''),kategori:String(d.Kategori||'Lainnya'),
 tanggalTerbit:toIso_(d.TanggalTerbit),keterangan:String(d.Keterangan||''),namaFile:String(d.NamaFile||''),mimeType:String(d.MimeType||''),url:String(d.FileURL||''),
 status:String(d.StatusPublikasi||'Draft'),createdAt:toIso_(d.CreatedAt),updatedAt:toIso_(d.UpdatedAt),publishedAt:toIso_(d.PublishedAt)};
}
function publicDocuments_(){
 const sheet=getDatabase_().getSheetByName('Dokumen');if(!sheet)return [];
 return readRecords_(sheet).filter(r=>String(r.data.StatusPublikasi||'').toLowerCase()==='terbit'&&String(r.data.FileURL||'').trim())
 .map(documentRecord_).sort((a,b)=>String(b.tanggalTerbit||b.publishedAt).localeCompare(String(a.tanggalTerbit||a.publishedAt)));
}
function adminDocuments_(){
 return readRecords_(ensureSheet_(getDatabase_(),'Dokumen')).map(documentRecord_)
 .sort((a,b)=>String(b.updatedAt||b.createdAt).localeCompare(String(a.updatedAt||a.createdAt)));
}
function normalizeDocumentStatus_(v){const s=String(v||'Draft').trim().toLowerCase();return s==='terbit'||s==='publish'||s==='published'?'Terbit':(s==='arsip'||s==='archived'?'Arsip':'Draft');}
function applyDocumentSharing_(fileId,status){
 if(!fileId)throw new Error('File dokumen belum tersedia.');const file=DriveApp.getFileById(fileId);
 if(status==='Terbit')file.setSharing(DriveApp.Access.ANYONE_WITH_LINK,DriveApp.Permission.VIEW);
 else file.setSharing(DriveApp.Access.PRIVATE,DriveApp.Permission.VIEW);return file;
}
function saveDocument_(payload,user){
 payload=payload||{};const id=String(payload.id||'').trim(),title=String(payload.judul||'').trim().slice(0,220);
 const number=String(payload.nomor||'').trim().slice(0,120),category=String(payload.kategori||'Lainnya').trim().slice(0,80);
 const description=String(payload.keterangan||'').trim().slice(0,2000),issueDate=String(payload.tanggalTerbit||'').trim(),status=normalizeDocumentStatus_(payload.status);
 if(!title)throw new Error('Judul dokumen wajib diisi.');if(!category)throw new Error('Kategori dokumen wajib dipilih.');
 if(issueDate&&!/^\d{4}-\d{2}-\d{2}$/.test(issueDate))throw new Error('Format tanggal terbit tidak valid.');
 const sheet=ensureSheet_(getDatabase_(),'Dokumen'),records=readRecords_(sheet),existing=id?records.find(r=>String(r.data.DokumenID||r.row)===id):null;
 if(id&&!existing)throw new Error('Dokumen yang akan diubah tidak ditemukan.');
 let fileId=existing?String(existing.data.DriveFileID||''):'',fileName=existing?String(existing.data.NamaFile||''):'',mimeType=existing?String(existing.data.MimeType||''):'';
 if(payload.file&&payload.file.base64){
  const f=payload.file,name=String(f.name||'dokumen').replace(/[\\/:*?"<>|]/g,'_').slice(0,180);mimeType=String(f.mimeType||'').toLowerCase();
  if(!Object.prototype.hasOwnProperty.call(MUI_DOCUMENT_MIME_TYPES,mimeType))throw new Error('Format file tidak didukung. Gunakan PDF, Word, Excel, PowerPoint, JPG, atau PNG.');
  const base64=String(f.base64||'').replace(/^data:[^,]*,/,'');if(base64.length>Math.ceil(MUI_DOCUMENT_MAX_BYTES*4/3)+8)throw new Error('Ukuran file melebihi batas 10 MB.');
  const bytes=Utilities.base64Decode(base64);if(bytes.length>MUI_DOCUMENT_MAX_BYTES)throw new Error('Ukuran file melebihi batas 10 MB.');
  const created=documentFolder_().createFile(Utilities.newBlob(bytes,mimeType,name));fileId=created.getId();fileName=name;
 }
 if(!fileId)throw new Error('Pilih file dokumen terlebih dahulu.');
 const driveFile=applyDocumentSharing_(fileId,status),now=new Date(),docId=existing?String(existing.data.DokumenID||existing.row):Utilities.getUuid();
 const fields={DokumenID:docId,NomorDokumen:number,Judul:title,Kategori:category,TanggalTerbit:issueDate?new Date(issueDate+'T00:00:00'):'',
 Keterangan:description,NamaFile:fileName,MimeType:mimeType,DriveFileID:fileId,FileURL:driveFile.getUrl(),StatusPublikasi:status,UpdatedAt:now,PublishedAt:status==='Terbit'?now:''};
 if(!existing)fields.CreatedAt=now;
 if(existing)batchSetFields_(sheet,[{row:existing.row,fields:fields}]);else appendRecord_(sheet,fields);
 audit_(user.id,existing?'UPDATE_DOCUMENT':'CREATE_DOCUMENT',docId,'Dokumen '+status.toLowerCase()+': '+title);
 return {ok:true,id:docId,status:status,message:'Dokumen berhasil disimpan.'};
}
function setDocumentStatus_(payload,user){
 const id=String(payload.id||'').trim(),status=normalizeDocumentStatus_(payload.status);if(!id)throw new Error('ID dokumen tidak valid.');
 const sheet=ensureSheet_(getDatabase_(),'Dokumen'),row=readRecords_(sheet).find(r=>String(r.data.DokumenID||r.row)===id);
 if(!row)throw new Error('Dokumen tidak ditemukan.');applyDocumentSharing_(String(row.data.DriveFileID||''),status);
 batchSetFields_(sheet,[{row:row.row,fields:{StatusPublikasi:status,UpdatedAt:new Date(),PublishedAt:status==='Terbit'?new Date():''}}]);
 audit_(user.id,'CHANGE_DOCUMENT_STATUS',id,'Status dokumen diubah menjadi '+status+'.');return {ok:true,status:status};
}

function saveCommission_(payload,user) {
  const id=String(payload.id||'').trim(),name=String(payload.nama||'').trim().slice(0,160),description=String(payload.keterangan||'').trim().slice(0,3000);
  if(!name)throw new Error('Nama komisi wajib diisi.');
  const ss=getDatabase_(),sheet=ensureSheet_(ss,'Komisi'),records=readRecords_(sheet);
  const duplicate=records.find(r=>String(r.data.NamaKomisi||'').trim().toLocaleLowerCase('id')===name.toLocaleLowerCase('id')&&
    String(r.data.KomisiID||r.row)!==id&&isActive_(r.data.Status));
  if(duplicate)throw new Error('Nama komisi tersebut sudah tersedia.');
  let commissionId;
  if(id){
    const row=records.find(r=>String(r.data.KomisiID||r.row)===id);if(!row)throw new Error('Komisi yang akan diubah tidak ditemukan.');
    commissionId=String(row.data.KomisiID||row.row);
    const fields={NamaKomisi:name,Keterangan:description,Urutan:Math.max(0,Math.min(9999,Number(payload.urutan)||0))};
    if(Object.prototype.hasOwnProperty.call(payload,'status'))fields.Status=String(payload.status||'Aktif');
    batchSetFields_(sheet,[{row:row.row,fields:fields}]);
  }else{
    commissionId=Utilities.getUuid();
    appendRecord_(sheet,{KomisiID:commissionId,NamaKomisi:name,Keterangan:description,Urutan:Math.max(0,Math.min(9999,Number(payload.urutan)||0)),Status:'Aktif'});
  }
  audit_(user.id,id?'UPDATE_COMMISSION':'CREATE_COMMISSION',commissionId,'Data komisi disimpan.');
  return {ok:true,id:commissionId};
}
function getOrCreatePositionsBulk_(ss,names,level) {
  const sheet=ensureSheet_(ss,'Jabatan'),records=readRecords_(sheet),byName={};
  let nextOrder=records.reduce((max,r)=>Math.max(max,Number(r.data.Urutan)||0),0);
  const updates=[],creates=[],result={};
  names.forEach(rawName=>{
    const name=String(rawName||'').trim().slice(0,120),key=name.toLocaleLowerCase('id');
    if(!name)return;
    let found=records.find(r=>String(r.data.NamaJabatan||'').trim().toLocaleLowerCase('id')===key);
    if(found){
      const id=String(found.data.JabatanID||found.row);
      result[name]=id;
      if(!isActive_(found.data.Status))updates.push({row:found.row,fields:{Status:'Aktif'}});
    }else if(byName[key]){
      result[name]=byName[key];
    }else{
      const id=Utilities.getUuid();byName[key]=id;result[name]=id;
      creates.push({JabatanID:id,NamaJabatan:name,Level:String(level||'Komisi'),Urutan:++nextOrder,Status:'Aktif'});
    }
  });
  if(updates.length)batchSetFields_(sheet,updates);
  if(creates.length)appendRecordsBatch_(sheet,creates);
  return result;
}

function saveCommissionAssignments_(payload,user) {
  const lock=LockService.getScriptLock();
  if(!lock.tryLock(10000))throw new Error('Sistem sedang menyimpan data lain. Silakan coba kembali.');
  try{
    const commissionId=String(payload.komisiId||'').trim();
    const chairmanId=String(payload.ketuaId||'').trim();
    const secretaryId=String(payload.sekretarisId||'').trim();
    const memberIds=Array.isArray(payload.memberIds)?payload.memberIds.map(String).filter(Boolean):[];
    if(!commissionId)throw new Error('Pilih komisi terlebih dahulu.');
    if(!chairmanId||!secretaryId)throw new Error('Setiap komisi wajib memiliki ketua dan sekretaris.');
    if(chairmanId===secretaryId)throw new Error('Ketua dan sekretaris harus orang yang berbeda.');
    if(memberIds.length>500)throw new Error('Anggota komisi maksimal 500 orang.');
    if(new Set(memberIds).size!==memberIds.length)throw new Error('Terdapat anggota yang dipilih lebih dari satu kali.');
    if(memberIds.includes(chairmanId)||memberIds.includes(secretaryId))throw new Error('Ketua atau sekretaris tidak boleh dipilih kembali sebagai anggota biasa.');
    const ss=getDatabase_();
    const commissionRows=readRecords_(ss.getSheetByName('Komisi'));
    const commission=commissionRows.find(r=>String(r.data.KomisiID||r.row)===commissionId);
    if(!commission||!isActive_(commission.data.Status))throw new Error('Komisi tidak ditemukan atau sedang nonaktif.');
    const memberSheet=ss.getSheetByName('Anggota'),memberRows=readRecords_(memberSheet),memberMap={};
    memberRows.forEach(r=>{memberMap[String(r.data.AnggotaID||r.row)]=r;});
    [chairmanId,secretaryId].concat(memberIds).forEach(id=>{
      const member=memberMap[id];
      if(!member||!isActive_(member.data.Status))throw new Error('Ada anggota yang tidak ditemukan atau berstatus nonaktif: '+id);
    });
    const placementSheet=ensureSheet_(ss,'Penempatan');
    const oldPlacements=readRecords_(placementSheet);
    const activeCommissionNames={};
    commissionRows.forEach(r=>{
      if(isActive_(r.data.Status))activeCommissionNames[String(r.data.KomisiID||r.row)]=String(r.data.NamaKomisi||'Komisi');
    });
    const assignedElsewhere={};
    oldPlacements.forEach(p=>{
      const otherCommissionId=String(p.data.KomisiID||''),memberId=String(p.data.AnggotaID||'');
      if(!isActive_(p.data.Status)||!memberId||!otherCommissionId||otherCommissionId===commissionId||!activeCommissionNames[otherCommissionId])return;
      assignedElsewhere[memberId]=activeCommissionNames[otherCommissionId];
    });
    const requestedIds=[chairmanId,secretaryId].concat(memberIds);
    requestedIds.forEach(id=>{
      if(assignedElsewhere[id])throw new Error('Anggota '+id+' sudah tergabung dalam komisi "'+assignedElsewhere[id]+'". Lepaskan dari komisi tersebut terlebih dahulu sebelum memilihnya di komisi ini.');
    });
    const now=new Date();
    const deactivate=oldPlacements.filter(p=>String(p.data.KomisiID||'')===commissionId&&isActive_(p.data.Status))
      .map(p=>({row:p.row,fields:{Status:'Nonaktif',UpdatedAt:now}}));
    if(deactivate.length)batchSetFields_(placementSheet,deactivate);
    const positionIds=getOrCreatePositionsBulk_(ss,['Ketua Komisi','Sekretaris Komisi','Anggota Komisi'],'Komisi');
    const rows=[
      {PenempatanID:Utilities.getUuid(),AnggotaID:chairmanId,JabatanID:positionIds['Ketua Komisi'],KomisiID:commissionId,ParentPlacementID:'',Urutan:0,IsHighlight:false,HighlightLabel:'',Periode:'',Status:'Aktif',CreatedAt:now,UpdatedAt:now},
      {PenempatanID:Utilities.getUuid(),AnggotaID:secretaryId,JabatanID:positionIds['Sekretaris Komisi'],KomisiID:commissionId,ParentPlacementID:'',Urutan:1,IsHighlight:false,HighlightLabel:'',Periode:'',Status:'Aktif',CreatedAt:now,UpdatedAt:now}
    ];
    memberIds.forEach((id,index)=>rows.push({PenempatanID:Utilities.getUuid(),AnggotaID:id,JabatanID:positionIds['Anggota Komisi'],KomisiID:commissionId,ParentPlacementID:'',Urutan:index+2,IsHighlight:false,HighlightLabel:'',Periode:'',Status:'Aktif',CreatedAt:now,UpdatedAt:now}));
    appendRecordsBatch_(placementSheet,rows);
    audit_(user.id,'SAVE_COMMISSION_ASSIGNMENTS',commissionId,'Ketua, sekretaris, dan '+memberIds.length+' anggota komisi diperbarui.');
    return {ok:true,anggota:memberIds.length+2};
  }finally{lock.releaseLock();}
}
function deleteCommission_(payload,user) {
  const id=String(payload.id||'').trim();if(!id)throw new Error('ID komisi tidak valid.');
  const ss=getDatabase_(),sheet=ss.getSheetByName('Komisi'),record=findByValue_(sheet,'KomisiID',id);
  if(!record)throw new Error('Komisi tidak ditemukan.');
  batchSetFields_(sheet,[{row:record.row,fields:{Status:'Nonaktif'}}]);
  // Jangan menonaktifkan Penempatan. Saat komisi diaktifkan kembali,
  // daftar ketua, sekretaris, dan anggotanya tetap utuh.
  audit_(user.id,'DEACTIVATE_COMMISSION',id,'Komisi dinonaktifkan; susunan personel dipertahankan.');
  return {ok:true};
}

/** Simpan urutan anggota dalam satu tabel direktori (kepengurusan utama atau komisi). */
function saveMemberGroupOrder_(payload,user) {
  const groupKey=String(payload.groupKey||'').trim();
  const memberIds=Array.isArray(payload.memberIds)?payload.memberIds.map(String).filter(Boolean):[];
  if(!groupKey||!(groupKey==='main'||groupKey.indexOf('commission-')===0))throw new Error('Kelompok direktori tidak valid.');
  if(!memberIds.length||memberIds.length>500)throw new Error('Urutan anggota tidak valid.');
  if(new Set(memberIds).size!==memberIds.length)throw new Error('Terdapat anggota yang sama lebih dari sekali.');
  const ss=getDatabase_(),placementSheet=ss.getSheetByName('Penempatan');
  let commissionId='';
  if(groupKey!=='main'){
    commissionId=groupKey.slice('commission-'.length);
    const commission=findByValue_(ss.getSheetByName('Komisi'),'KomisiID',commissionId);
    if(!commission||!isActive_(commission.data.Status))throw new Error('Komisi tidak ditemukan atau sedang nonaktif.');
  }
  const placements=readRecords_(placementSheet).filter(r=>isActive_(r.data.Status)&&
    (groupKey==='main'?!String(r.data.KomisiID||'').trim():String(r.data.KomisiID||'')===commissionId));
  const byMember={};
  placements.forEach(r=>{const id=String(r.data.AnggotaID||'');if(id&&!byMember[id])byMember[id]=r;});
  memberIds.forEach(id=>{if(!byMember[id])throw new Error('Penempatan anggota '+id+' tidak ditemukan pada kelompok ini.');});
  batchSetFields_(placementSheet,memberIds.map((id,index)=>({row:byMember[id].row,fields:{Urutan:index}})));
  audit_(user.id,'REORDER_MEMBER_GROUP',groupKey,memberIds.length+' anggota diurutkan ulang.');
  return {ok:true,updated:memberIds.length};
}

/** Simpan urutan tampilan master komisi dari daftar drag-and-drop admin. */
function saveCommissionOrder_(payload,user) {
  const ids=Array.isArray(payload.ids)?payload.ids.map(String).filter(Boolean):[];
  if(!ids.length||ids.length>300)throw new Error('Urutan komisi tidak valid.');
  if(new Set(ids).size!==ids.length)throw new Error('Daftar komisi berisi ID ganda.');
  const sheet=getDatabase_().getSheetByName('Komisi');
  const records=readRecords_(sheet),byId={};
  records.forEach(r=>{byId[String(r.data.KomisiID||r.row)]=r;});
  ids.forEach(id=>{if(!byId[id])throw new Error('Komisi tidak ditemukan: '+id);});
  batchSetFields_(sheet,ids.map((id,index)=>({row:byId[id].row,fields:{Urutan:index}})));
  audit_(user.id,'REORDER_COMMISSIONS','Komisi',ids.length+' komisi diurutkan ulang.');
  return {ok:true,updated:ids.length};
}

// ---------- Session and access control ----------
function getSession_(token) {
  if (!token) return null;
  const raw = CacheService.getScriptCache().get('mui-session-' + token);
  if (!raw) return null;
  try {
    const user=JSON.parse(raw);
    const currentEpoch=Number(PropertiesService.getScriptProperties().getProperty('MUI_AUTH_EPOCH')||0);
    if(Number(user._authEpoch||0)!==currentEpoch)return null;
    return user;
  } catch (_) { return null; }
}
function requireSession_(token) {
  const user = getSession_(token);
  if (!user) throw new Error('Sesi admin berakhir. Silakan masuk kembali.');
  return user;
}
function normalizeRole_(value) {
  return String(value == null ? '' : value).toLowerCase().normalize('NFKC').replace(/[^a-z0-9]/g,'');
}
function isAdminRole_(value) {
  const role=normalizeRole_(value);
  return ['admin','administrator','superadmin','superadministrator'].includes(role);
}
function requireAdmin_(token) {
  const user = requireSession_(token);
  if (!isAdminRole_(user.role)) throw new Error('Akses khusus administrator. Peran akun saat ini: "'+String(user.role||'belum diatur')+'".');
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
  let sheet=ss.getSheetByName(name);
  if(!sheet)sheet=ss.insertSheet(name);
  const required=MUI_SHEETS[name]||[];
  if(sheet.getLastRow()===0||sheet.getLastColumn()===0){
    if(required.length)sheet.getRange(1,1,1,required.length).setValues([required]);
    sheet.setFrozenRows(1);
    return sheet;
  }
  const headers=sheet.getRange(1,1,1,Math.max(sheet.getLastColumn(),1)).getValues()[0].map(String);
  const normalized=new Set(headers.map(normalizeHeader_));
  const missing=required.filter(header=>{
    const aliases=MUI_ALIASES[header]||[header];
    return !aliases.some(alias=>normalized.has(normalizeHeader_(alias)));
  });
  if(missing.length)sheet.getRange(1,headers.length+1,1,missing.length).setValues([missing]);
  return sheet;
}
function readRecords_(sheet) {
  if(!sheet)return [];
  const dataRange=sheet.getDataRange(),values=dataRange.getValues();
  if(values.length<2||!values[0]||!values[0].length)return [];
  const headers=values[0].map(String),normalized=headers.map(normalizeHeader_);
  const aliasIndexes={};
  Object.keys(MUI_ALIASES).forEach(key=>{
    const aliases=MUI_ALIASES[key];
    for(let i=0;i<aliases.length;i++){
      const found=normalized.indexOf(normalizeHeader_(aliases[i]));
      if(found>=0){aliasIndexes[key]=found;break;}
    }
  });
  const out=[];
  for(let r=1;r<values.length;r++){
    const rowValues=values[r];
    let nonEmpty=false;
    for(let c=0;c<rowValues.length;c++){if(rowValues[c]!==''&&rowValues[c]!==null){nonEmpty=true;break;}}
    if(!nonEmpty)continue;
    const data={};
    for(let c=0;c<headers.length;c++){if(headers[c])data[headers[c]]=rowValues[c];}
    Object.keys(aliasIndexes).forEach(key=>{data[key]=rowValues[aliasIndexes[key]];});
    out.push({row:r+1,data:data});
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
  return appendRecordsBatch_(sheet,[record]);
}
/** Update multiple columns/rows with one read and one write to the data range. */
function batchSetFields_(sheet, updates) {
  if(!sheet||!updates||!updates.length)return 0;
  const lastColumn=Math.max(sheet.getLastColumn(),1),lastRow=sheet.getLastRow();
  if(lastRow<2)throw new Error('Sheet '+sheet.getName()+' belum memiliki baris data.');
  const headers=sheet.getRange(1,1,1,lastColumn).getValues()[0].map(String);
  const normalized=headers.map(normalizeHeader_),columns={};
  const requestedKeys=new Set();
  updates.forEach(u=>Object.keys(u.fields||{}).forEach(k=>requestedKeys.add(k)));
  const missing=[];
  requestedKeys.forEach(key=>{
    const aliases=MUI_ALIASES[key]||[key];
    let col=0;
    for(let i=0;i<aliases.length;i++){const p=normalized.indexOf(normalizeHeader_(aliases[i]));if(p>=0){col=p+1;break;}}
    if(!col){missing.push(key);col=lastColumn+missing.length;}
    columns[key]=col;
  });
  if(missing.length)sheet.getRange(1,lastColumn+1,1,missing.length).setValues([missing]);
  const valid=updates.filter(u=>Number(u.row)>=2&&Number(u.row)<=lastRow);
  if(!valid.length)return 0;
  const minRow=Math.min.apply(null,valid.map(u=>Number(u.row)));
  const maxRow=Math.max.apply(null,valid.map(u=>Number(u.row)));
  const width=lastColumn+missing.length;
  const range=sheet.getRange(minRow,1,maxRow-minRow+1,width);
  const values=range.getValues();
  valid.forEach(u=>{
    const target=values[Number(u.row)-minRow];
    Object.keys(u.fields||{}).forEach(key=>{target[columns[key]-1]=u.fields[key];});
  });
  range.setValues(values);
  return valid.length;
}

function appendRecordsBatch_(sheet, records) {
  if(!records||!records.length)return 0;
  const lastColumn=Math.max(sheet.getLastColumn(),1);
  const headers=sheet.getRange(1,1,1,lastColumn).getValues()[0].map(String);
  const normalized=headers.map(normalizeHeader_),columns={},keys=new Set();
  records.forEach(record=>Object.keys(record).forEach(key=>keys.add(key)));
  const missing=[];
  keys.forEach(key=>{
    const aliases=MUI_ALIASES[key]||[key];
    let column=0;
    for(let i=0;i<aliases.length;i++){const found=normalized.indexOf(normalizeHeader_(aliases[i]));if(found>=0){column=found+1;break;}}
    if(!column){missing.push(key);column=lastColumn+missing.length;}
    columns[key]=column;
  });
  if(missing.length)sheet.getRange(1,lastColumn+1,1,missing.length).setValues([missing]);
  const width=lastColumn+missing.length;
  const rows=records.map(record=>{
    const row=Array(width).fill('');
    Object.keys(record).forEach(key=>{row[columns[key]-1]=record[key];});
    return row;
  });
  const startRow=sheet.getLastRow()+1;
  sheet.getRange(startRow,1,rows.length,width).setValues(rows);
  return rows.length;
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
    const ss=getDatabase_(),sheet=ss.getSheetByName('Audit_Log')||ensureSheet_(ss,'Audit_Log');
    appendRecord_(sheet,{LogID:Utilities.getUuid(),UserID:String(userId||''),Aksi:String(action||''),Target:String(target||''),Detail:String(detail||''),Timestamp:new Date()});
  } catch (err) { console.warn('Audit log gagal ditulis: ' + err.message); }
}
function escapeHtml_(value) { return String(value).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); }