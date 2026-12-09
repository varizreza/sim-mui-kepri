/* SIM MUI KEPRI - frontend bridge client */
const API_URL = "https://script.google.com/macros/s/AKfycbzIJN-CJ9NG7uVZAc6ZEAEV2j7GNnnTeI_ltHc6U-qbPHvffJaWcX9fNfGsUny5g2lT/exec";
const $ = (s) => document.querySelector(s);
let sessionToken = sessionStorage.getItem("mui_session") || "";
let bridgeReady = false, bridgeError = "", requestSeq = 0, currentPage = "dashboard";
const pending = new Map(), bridgeWaiters = [];
let bridgeRpcReady = false, bridgeLoaded = false, bridgeNonce = "";
const bridge = $("#gasBridge");
const dashboardMarkup = $("#appContent").innerHTML;
const apiConfigured = /^https:\/\/script\.google\.com\/macros\/s\/[^/]+\/(exec|dev)(\?.*)?$/.test(API_URL);
let bridgeWatchdog = null, bridgePingTimer = null;

function settleBridge(error) {
  if (error) { bridgeError = error; bridgeReady = false; }
  else { bridgeReady = true; bridgeError = ""; }
  while (bridgeWaiters.length) {
    const w = bridgeWaiters.shift(); clearTimeout(w.timer);
    error ? w.reject(new Error(error)) : w.resolve();
  }
}
function makeBridgeNonce() {
  const bytes = new Uint8Array(24);
  if (window.crypto && window.crypto.getRandomValues) window.crypto.getRandomValues(bytes);
  else for (let i = 0; i < bytes.length; i++) bytes[i] = Math.floor(Math.random() * 256);
  return Array.from(bytes, b => b.toString(16).padStart(2, "0")).join("");
}
function bridgeUrl() {
  const base = API_URL + (API_URL.includes("?") ? "&" : "?");
  return base + "bridge=1&v=17&nonce=" + encodeURIComponent(bridgeNonce);
}
function pingBridge() {
  try { if (bridge && bridge.contentWindow) bridge.contentWindow.postMessage({ channel: "SIM_MUI", type: "PING", version: "1.7", nonce: bridgeNonce }, "*"); }
  catch (err) {}
}
function stopBridgePings() { if (bridgePingTimer) clearInterval(bridgePingTimer); bridgePingTimer = null; }
function startBridge(forceReload=false) {
  if (!apiConfigured) {
    bridgeError = "URL Apps Script belum diatur dengan benar. Gunakan URL Web App yang berakhiran /exec.";
    return;
  }
  bridgeReady = false; bridgeRpcReady = false; bridgeLoaded = false; bridgeError = "";
  bridgeNonce = makeBridgeNonce();
  clearTimeout(bridgeWatchdog); stopBridgePings();
  bridgeWatchdog = setTimeout(() => {
    if (!bridgeReady) {
      const msg = bridgeLoaded
        ? "Halaman Apps Script terbuka, tetapi dokumen Bridge tidak menjawab PING. Pastikan deployment /exec memakai New version yang memuat doGet() dan file HTML Bridge pada project yang sama."
        : "Iframe Apps Script tidak selesai dimuat. Periksa URL Web App /exec, izin deployment Anyone, dan apakah Google meminta login.";
      settleBridge(msg);
    }
  }, 25000);
  bridge.src = bridgeUrl() + (forceReload ? "&reload=" + Date.now() : "");
}
bridge.addEventListener("load", () => {
  bridgeLoaded = true;
  pingBridge();
  stopBridgePings();
  let attempts = 0;
  bridgePingTimer = setInterval(() => {
    if (bridgeReady) { stopBridgePings(); return; }
    pingBridge();
    attempts += 1;
    if (attempts >= 40) stopBridgePings();
  }, 500);
});
function waitForBridge() {
  if (!apiConfigured) return Promise.reject(new Error("URL Apps Script belum diatur. Periksa konstanta API_URL di frontend/app.js."));
  if (bridgeReady) return Promise.resolve();
  if (bridgeError) return Promise.reject(new Error(bridgeError));
  return new Promise((resolve,reject)=>{
    const waiter={resolve,reject,timer:setTimeout(()=>{
      const i=bridgeWaiters.indexOf(waiter); if(i>=0) bridgeWaiters.splice(i,1);
      reject(new Error("Bridge Apps Script belum menjawab. Klik Periksa koneksi server untuk memuat ulang dan mencoba PING."));
    },25000)};
    bridgeWaiters.push(waiter);
  });
}
// Listener dipasang sebelum iframe diarahkan ke Web App.
window.addEventListener("message", (event) => {
  // Jangan hanya mengandalkan event.source === iframe.contentWindow:
  // HtmlService kadang meneruskan dokumen melalui wrapper/redirect Google.
  // Nonce acak per pemuatan memastikan pesan berasal dari Bridge sesi ini.
  if (!event.data || event.data.channel !== "SIM_MUI" || !bridgeNonce || event.data.nonce !== bridgeNonce) return;
  if (event.data.type === "READY") {
    clearTimeout(bridgeWatchdog); settleBridge(); stopBridgePings(); return;
  }
  if (event.data.type === "RPC_READY") { bridgeRpcReady = true; return; }
  if (event.data.type === "BRIDGE_ERROR") {
    clearTimeout(bridgeWatchdog);
    const message = event.data.error || "Bridge Apps Script gagal diinisialisasi.";
    settleBridge(message);
    for (const [id, request] of pending.entries()) { clearTimeout(request.timer); pending.delete(id); request.reject(new Error(message)); }
    return;
  }
  if (event.data.type !== "RESPONSE") return;
  const p = pending.get(event.data.id); if (!p) return;
  clearTimeout(p.timer); pending.delete(event.data.id);
  event.data.error ? p.reject(new Error(event.data.error)) : p.resolve(event.data.result);
});
bridge.addEventListener("error",()=>settleBridge("Browser gagal memuat iframe Apps Script. Periksa deployment Web App dan izin akses Anyone."));
async function api(action, payload={}) {
  await waitForBridge();
  return new Promise((resolve,reject) => {
    const id = ++requestSeq;
    const timer=setTimeout(()=>{
      if(pending.has(id)){
        pending.delete(id);
        reject(new Error("Waktu respons Apps Script habis. Bridge sudah terbuka tetapi fungsi backend belum membalas. Periksa Apps Script Executions dan deploy versi terbaru."));
      }
    },35000);
    pending.set(id,{resolve,reject,timer});
    try { bridge.contentWindow.postMessage({channel:"SIM_MUI",nonce:bridgeNonce,id,action,payload,token:sessionToken},"*"); }
    catch(err){clearTimeout(timer);pending.delete(id);reject(err);}
  });
}
async function checkServerConnection(reload=true) {
  if (reload || bridgeError) startBridge(true);
  await waitForBridge();
  return api("health");
}
function toast(msg){const t=$("#toast");t.textContent=msg;t.classList.add("show");setTimeout(()=>t.classList.remove("show"),3000);}
function setStats(d={}){$("#totalAnggota").textContent=d.totalAnggota??"0";$("#totalPengurus").textContent=d.totalPengurus??"0";$("#totalKomisi").textContent=d.totalKomisi??"0";$("#totalWilayah").textContent=d.totalWilayah??"0";$("#periodLabel").textContent=d.periode||"Belum diatur";}
function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));}
function formatNamePreview(value){
  let s=String(value||"").normalize("NFC").replace(/\s+/g," ").trim();
  if(!s)return "";
  s=s.replace(/\s+\./g,".").replace(/\s*,\s*/g,", ").replace(/\b([A-Za-z])\.\s+(?=[A-Za-z]\.)/g,"$1.").replace(/\s+/g," ").trim();
  s=s.replace(/^(prof|drs|dra|hj|h|kh|k\.h)\.?\s+/i,(_,t)=>({prof:"Prof.",drs:"Drs.",dra:"Dra.",hj:"Hj.",h:"H.",kh:"K.H."}[t.toLowerCase().replace(/[^a-z]/g,"")]+" "));
  const degrees={SH:"S.H.",SE:"S.E.",SP:"S.P.",SPDI:"S.Pd.I.",SPD:"S.Pd.",SS:"S.S.",SSOS:"S.Sos.",SAG:"S.Ag.",SKOM:"S.Kom.",SIP:"S.I.P.",SKM:"S.K.M.",ST:"S.T.",SI:"S.I.",SKED:"S.Ked.",SFARM:"S.Farm.",SPSI:"S.Psi.",MH:"M.H.",MA:"M.A.",MSI:"M.Si.",MPD:"M.Pd.",MPDI:"M.Pd.I.",MAG:"M.Ag.",MHUM:"M.Hum.",MM:"M.M.",MKOM:"M.Kom.",MT:"M.T.",MKES:"M.Kes.",MBA:"M.B.A.",PHD:"Ph.D.",LC:"Lc."};
  const parts=s.split(/,\s*/);
  for(let i=1;i<parts.length;i++){const key=parts[i].toUpperCase().replace(/[^A-Z]/g,"");if(degrees[key])parts[i]=degrees[key];}
  return parts.join(", ");
}
async function loadDashboard(){
  const tree = $("#orgTree"), featured = $("#featuredProfiles");
  if (!tree || !featured) return;
  tree.innerHTML='<div class="org-loading"><span class="loader-dot"></span> Menghubungkan ke database organisasi…</div>';
  featured.innerHTML='<div class="org-loading">Memuat profil unggulan…</div>';
  try {
    const data = await api("publicOrganization");
    const nodes = data.nodes || [];
    renderFeaturedProfiles(data.featured || []);
    renderOrganizationTree(nodes);
    renderDashboardSummary(nodes, data.featured || []);
    const period = $("#orgPeriod"); if (period) period.textContent = data.periode || "Periode aktif";
    const heroPeriod = $("#heroPeriod"); if (heroPeriod) heroPeriod.textContent = data.periode || "Periode aktif";
  } catch(e) {
    featured.innerHTML='<div class="empty-state">Profil unggulan belum dapat dimuat.</div>';
    tree.innerHTML=`<div class="connection-error"><div class="connection-icon">!</div><div><b>Koneksi database belum tersedia</b><p>${esc(e.message)}</p><small>Bridge memakai handshake READY/PING dengan nonce sesi. Jika dokumen diagnostik bisa dibuka tetapi aplikasi tidak menerima READY, pastikan frontend V1.7 dan backend V1.7 sama-sama sudah dipasang. Jika RPC aktif tetapi database belum siap, periksa kesehatan database.</small><div class="connection-actions"><button class="btn btn-primary btn-small" data-retry-bridge>Uji koneksi lagi</button><button class="btn btn-outline btn-small" data-open-login>Periksa login admin</button></div></div></div>`;
    renderDashboardSummary([], []);
  }
}
function safeImageUrl(value){try{const u=new URL(String(value||""));return ["https:","http:"].includes(u.protocol)?u.href:"";}catch(_){return "";}}
function initials(name){return String(name||"?").trim().split(/\s+/).slice(0,2).map(x=>x[0]||"").join("").toUpperCase();}
function nameEditButton(p){
  if(!p.anggotaId) return "";
  return `<button type="button" class="name-edit-btn" data-edit-name data-member-id="${esc(p.anggotaId)}" data-current-name="${esc(p.nama)}" title="Usulkan koreksi nama ${esc(p.nama)}" aria-label="Usulkan koreksi nama ${esc(p.nama)}"><span aria-hidden="true">✎</span><span>Edit</span></button>`;
}
function profileCard(p, featured=false, depth=0){
  const photo=safeImageUrl(p.fotoUrl), title=p.highlightLabel||p.jabatan||"Pengurus";
  return `<article class="profile-card ${featured?"featured-profile":"tree-profile"} depth-card-${Math.min(depth,5)}"><div class="profile-avatar">${photo?`<img src="${esc(photo)}" alt="Foto ${esc(p.nama)}" loading="lazy" referrerpolicy="no-referrer">`:esc(initials(p.nama))}</div><div class="profile-copy"><span class="profile-title">${esc(title)}</span><div class="profile-name-line"><strong>${esc(p.nama)}</strong>${nameEditButton(p)}</div>${p.komisi?`<small>${esc(p.komisi)}</small>`:""}</div></article>`;
}
function renderDashboardSummary(nodes, featured){
  const el=$("#orgSummary"); if(!el) return;
  const committees=new Set(nodes.map(n=>String(n.komisi||"").trim()).filter(Boolean));
  const roots=nodes.filter(n=>!n.parentPlacementId || !nodes.some(x=>String(x.id)===String(n.parentPlacementId))).length;
  const items=[
    {label:"Pengurus terdata",value:nodes.length,icon:"♙"},
    {label:"Profil unggulan",value:featured.length,icon:"✦"},
    {label:"Bidang / komisi",value:committees.size,icon:"▤"},
    {label:"Posisi pimpinan",value:roots,icon:"◈"}
  ];
  el.innerHTML=items.map((x,i)=>`<article class="summary-tile summary-tile-${i+1}"><span class="summary-symbol">${x.icon}</span><div><strong>${x.value}</strong><small>${x.label}</small></div></article>`).join("");
}
function renderFeaturedProfiles(items){
  const el=$("#featuredProfiles");
  if(!items.length){el.innerHTML='<div class="empty-state">Belum ada profil unggulan yang dipilih. Admin dapat memilih Ketua Umum, Sekretaris Umum, dan pengurus lainnya melalui menu <b>Atur Struktur</b>.</div>';return;}
  el.innerHTML=items.map(p=>profileCard(p,true)).join("");
}
function renderOrganizationTree(nodes){
  const el=$("#orgTree");
  if(!nodes.length){el.innerHTML='<div class="empty-state">Data struktur organisasi belum tersedia. Tambahkan penempatan pada sheet <b>Penempatan</b>, lalu atur hubungan atasan-bawahan melalui menu admin.</div>';return;}
  const byId=new Map(nodes.map(n=>[String(n.id),n])), children=new Map(), roots=[];
  nodes.forEach(n=>{const parent=String(n.parentPlacementId||"");if(parent && byId.has(parent) && parent!==String(n.id)){if(!children.has(parent))children.set(parent,[]);children.get(parent).push(n);}else roots.push(n);});
  const sort=(a,b)=>(Number(a.urutan)||0)-(Number(b.urutan)||0)||String(a.nama).localeCompare(String(b.nama),"id");
  children.forEach(list=>list.sort(sort)); roots.sort(sort);
  const visited=new Set();
  function nodeHtml(n,depth=0,path=new Set()){
    const id=String(n.id); if(path.has(id)||visited.has(id))return "";
    visited.add(id); const nextPath=new Set(path); nextPath.add(id);
    const kids=children.get(id)||[];
    return `<li class="org-node depth-${Math.min(depth,6)}">${profileCard(n,false,depth)}${kids.length?`<ul>${kids.map(x=>nodeHtml(x,depth+1,nextPath)).join("")}</ul>`:""}</li>`;
  }
  let html=roots.map(n=>nodeHtml(n)).join("");
  const unvisited=nodes.filter(n=>!visited.has(String(n.id)));
  if(unvisited.length) html+=unvisited.map(n=>nodeHtml(n)).join("");
  el.innerHTML=`<div class="org-chart"><ul class="org-tree">${html}</ul></div>`;
}

function openLogin(){$("#loginModal").classList.remove("hidden");}
function closeLogin(){$("#loginModal").classList.add("hidden");}
$("#loginBtn").addEventListener("click",openLogin);$ ("[data-close]").addEventListener("click",closeLogin);
$("#loginModal").addEventListener("click",e=>{if(e.target.id==="loginModal")closeLogin();});
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();$("#loginError").textContent="";const f=new FormData(e.currentTarget);try{const r=await api("login",{username:f.get("username"),password:f.get("password")});sessionToken=r.token;sessionStorage.setItem("mui_session",sessionToken);applyAdmin(r.user);closeLogin();toast("Berhasil masuk.");if(currentPage==="persetujuan")await renderAdminCorrections();else if(currentPage==="struktur")await renderOrgSettings();}catch(err){$("#loginError").textContent=err.message;}});
$("#testConnectionBtn").addEventListener("click",async()=>{const b=$("#testConnectionBtn");b.disabled=true;$("#loginError").textContent="Menghubungkan ulang ke Apps Script dan memeriksa database…";try{const r=await checkServerConnection(true);$("#loginError").textContent=`Koneksi berhasil · Database aktif · ${r.version}`;}catch(err){$("#loginError").textContent=err.message;}finally{b.disabled=false;}});
function applyAdmin(user){document.body.classList.add("is-admin");$("#roleChip").textContent=user.role||"Admin";$("#loginBtn").classList.add("hidden");$("#logoutBtn").classList.remove("hidden");}
$("#logoutBtn").addEventListener("click",async()=>{try{await api("logout");}catch(_){}sessionToken="";sessionStorage.removeItem("mui_session");document.body.classList.remove("is-admin");$("#roleChip").textContent="Publik";$("#loginBtn").classList.remove("hidden");$("#logoutBtn").classList.add("hidden");toast("Anda telah keluar.");if(currentPage==="persetujuan"){currentPage="dashboard";$("[data-page=dashboard]").click();}});

function setActiveNav(page){document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.page===page));}
async function renderCorrectionForm(prefill={}){
  $("#pageTitle").textContent="Usulkan Koreksi Data";
  $("#appContent").innerHTML=`<section class="page-intro"><div class="eyebrow">PARTISIPASI PUBLIK</div><h2>Usulkan perbaikan nama dan gelar</h2><p>Temukan nama pengurus/anggota yang perlu diperbaiki, tulis usulan yang benar, lalu jelaskan dasar koreksinya. Usulan tidak langsung mengubah database.</p></section>
    <section class="panel form-panel"><div class="panel-head"><div><h3>Formulir usulan koreksi</h3><p>Setiap usulan akan diperiksa oleh admin SIM MUI KEPRI.</p></div><span class="status-tag pending">Perlu persetujuan</span></div>
    <form id="correctionForm" class="stack-form"><label>Data anggota yang dikoreksi <select name="anggotaId" id="correctionMember" required><option value="">Memuat daftar nama…</option></select></label>
    <label>Nama dan gelar yang diusulkan <input name="namaUsulan" id="proposedName" maxlength="200" required value="${esc(prefill.nama||"")}" placeholder="Contoh: Ahmad Hidayat, S.H., M.Si."></label>
    <div class="preview-box"><span>Pratinjau perapian format</span><strong id="namePreview">—</strong><small>Perapian hanya menyentuh spasi dan format singkatan gelar yang dikenali. Ejaan nama tidak ditebak atau diubah.</small></div>
    <label>Alasan / dasar koreksi <textarea name="alasan" rows="3" maxlength="500" required placeholder="Contoh: Gelar pada SK kepengurusan tertulis S.H., bukan SH."></textarea></label>
    <div class="form-row"><label>Nama pengusul (opsional) <input name="namaPengusul" maxlength="120" placeholder="Nama Anda"></label><label>Kontak pengusul (opsional) <input name="kontakPengusul" maxlength="120" placeholder="Email / nomor WhatsApp"></label></div>
    <div id="correctionError" class="form-error"></div><div class="form-actions"><button type="button" class="btn btn-outline" id="backDashboard">Kembali</button><button class="btn btn-primary" type="submit">Kirim usulan koreksi</button></div></form></section>
    <p class="privacy-note">Jangan masukkan NIK, alamat, atau informasi pribadi lain ke dalam alasan koreksi. Cukup cantumkan dasar penulisan nama/gelar.</p>`;
  $("#backDashboard").addEventListener("click",()=>$("[data-page=dashboard]").click());
  const sel=$("#correctionMember");
  try{const members=await api("publicMembers");sel.innerHTML='<option value="">Pilih nama anggota/pengurus</option>'+(members||[]).map(m=>`<option value="${esc(m.id)}" ${String(m.id)===String(prefill.anggotaId||"")?"selected":""}>${esc(m.nama)}</option>`).join("");if(!members.length)sel.innerHTML='<option value="">Belum ada data anggota</option>';if(prefill.anggotaId && !members.some(m=>String(m.id)===String(prefill.anggotaId)))throw new Error("Data anggota yang dipilih tidak lagi tersedia. Silakan pilih nama dari daftar.");}
  catch(err){sel.innerHTML='<option value="">Daftar nama tidak dapat dimuat</option>';$("#correctionError").textContent=err.message;}
  $("#namePreview").textContent=formatNamePreview($("#proposedName").value)||"—";
  $("#proposedName").addEventListener("input",e=>{$("#namePreview").textContent=formatNamePreview(e.target.value)||"—";});
  $("#correctionForm").addEventListener("submit",async e=>{e.preventDefault();const submit=e.currentTarget.querySelector('[type="submit"]');submit.disabled=true;$("#correctionError").textContent="";const f=new FormData(e.currentTarget);const payload=Object.fromEntries(f.entries());payload.namaUsulan=formatNamePreview(payload.namaUsulan);try{const r=await api("submitCorrection",payload);toast(r.message||"Usulan terkirim.");e.currentTarget.reset();$("#namePreview").textContent="—";}catch(err){$("#correctionError").textContent=err.message;}finally{submit.disabled=false;}});
}
async function renderAdminCorrections(){
  $("#pageTitle").textContent="Persetujuan Koreksi";
  $("#appContent").innerHTML=`<section class="page-intro"><div class="eyebrow">AREA ADMINISTRATOR</div><h2>Antrean usulan koreksi</h2><p>Periksa kesesuaian nama dan gelar dengan dokumen resmi sebelum menyetujui. Database hanya berubah setelah admin memilih Setujui.</p></section><section class="panel table-panel"><div class="panel-head"><div><h3>Usulan menunggu persetujuan</h3><p id="correctionCount">Memuat data…</p></div><button class="btn btn-outline" id="refreshCorrections">Muat ulang</button></div><div class="table-wrap"><table class="correction-table"><thead><tr><th>Nama tercatat</th><th>Usulan nama/gelar</th><th>Alasan</th><th>Pengusul</th><th>Aksi admin</th></tr></thead><tbody id="correctionRows"><tr><td colspan="5" class="empty">Memuat…</td></tr></tbody></table></div></section>`;
  $("#refreshCorrections").addEventListener("click",renderAdminCorrections);
  try{
    const rows=await api("adminCorrections");$("#correctionCount").textContent=`${rows.length} usulan menunggu pemeriksaan`;
    $("#correctionRows").innerHTML=rows.map(r=>`<tr><td><b>${esc(r.namaSaatIni)}</b></td><td><b class="proposed-cell">${esc(r.namaUsulan)}</b><small>${esc(r.createdAt?new Date(r.createdAt).toLocaleString("id-ID"):"")}</small></td><td>${esc(r.alasan)}</td><td>${esc(r.namaPengusul||"Tidak dicantumkan")}<small>${esc(r.kontakPengusul||"")}</small></td><td><div class="review-actions"><button class="btn btn-primary btn-small" data-review="setujui" data-id="${esc(r.id)}">Setujui</button><button class="btn btn-outline btn-small" data-review="tolak" data-id="${esc(r.id)}">Tolak</button></div></td></tr>`).join("")||'<tr><td colspan="5" class="empty">Tidak ada usulan yang menunggu persetujuan.</td></tr>';
  }catch(err){$("#correctionRows").innerHTML=`<tr><td colspan="5" class="empty">${esc(err.message)}</td></tr>`;}
}
$("#appContent").addEventListener("click",async e=>{
  const edit=e.target.closest("[data-edit-name]");
  if(edit){await navigate("koreksi",{anggotaId:edit.dataset.memberId,nama:edit.dataset.currentName||""});return;}
  if(e.target.closest("[data-open-login]")){openLogin();return;}
  if(e.target.closest("[data-open-members]")){await navigate("anggota");return;}
  if(e.target.closest("[data-retry-bridge]")){
    const btn=e.target.closest("[data-retry-bridge]");btn.disabled=true;btn.textContent="Memeriksa…";
    try{const r=await checkServerConnection(true);toast(`Koneksi berhasil · Database aktif · ${r.version}`);await loadDashboard();}
    catch(err){toast(err.message);await loadDashboard();}
    return;
  }
  const b=e.target.closest("[data-review]");if(!b)return;
  const decision=b.dataset.review;
  const note=decision==="tolak"?window.prompt("Catatan penolakan (opsional):")||"":"";
  if(decision==="setujui"&&!window.confirm("Setujui koreksi ini? Nama pada database anggota akan berubah."))return;
  b.disabled=true;
  try{await api("reviewCorrection",{id:b.dataset.id,keputusan:decision,catatanAdmin:note});toast(decision==="setujui"?"Koreksi disetujui dan data anggota diperbarui.":"Usulan koreksi ditolak.");await renderAdminCorrections();}
  catch(err){toast(err.message);b.disabled=false;}
});

async function renderMembersPage(){
  $("#pageTitle").textContent="Data Anggota";
  $("#appContent").innerHTML=`<section class="members-hero"><div><div class="eyebrow light">DIREKTORI ORGANISASI</div><h2>Data Anggota MUI Kepri</h2><p>Temukan nama anggota dan ajukan koreksi penulisan nama atau gelar langsung dari daftar ini.</p></div><div class="members-hero-mark">MUI</div></section><section class="panel members-panel"><div class="panel-head members-panel-head"><div><h3>Direktori nama anggota</h3><p id="memberCount">Memuat daftar nama…</p></div><div class="member-search"><span>⌕</span><input id="memberSearch" type="search" placeholder="Cari nama anggota…" autocomplete="off"></div></div><div id="memberDirectory" class="member-directory"><div class="org-loading">Memuat data anggota…</div></div></section><p class="privacy-note">Direktori publik hanya menampilkan nama anggota. Koreksi yang dikirim tetap menunggu persetujuan admin.</p>`;
  const target=$("#memberDirectory"), search=$("#memberSearch"), count=$("#memberCount");
  try{
    const rows=await api("publicMembers");
    count.textContent=`${rows.length} nama anggota tersedia`;
    function draw(){
      const q=String(search.value||"").trim().toLocaleLowerCase("id-ID");
      const filtered=rows.filter(x=>String(x.nama||"").toLocaleLowerCase("id-ID").includes(q));
      target.innerHTML=filtered.map(x=>`<article class="member-directory-row"><div class="member-initial">${esc(initials(x.nama))}</div><div class="member-directory-name"><strong>${esc(x.nama)}</strong><small>Anggota MUI Provinsi Kepulauan Riau</small></div><button class="name-edit-btn directory-edit" type="button" data-edit-name data-member-id="${esc(x.id)}" data-current-name="${esc(x.nama)}"><span aria-hidden="true">✎</span><span>Edit nama</span></button></article>`).join("")||'<div class="empty-state">Tidak ada nama yang cocok dengan pencarian.</div>';
      count.textContent=`Menampilkan ${filtered.length} dari ${rows.length} anggota`;
    }
    search.addEventListener("input",draw); draw();
  }catch(err){target.innerHTML=`<div class="connection-error"><b>Direktori belum dapat dimuat</b><p>${esc(err.message)}</p></div>`;}
}

async function renderOrgSettings(){
  $("#pageTitle").textContent="Atur Struktur Organisasi";
  $("#appContent").innerHTML=`<section class="page-intro"><div class="eyebrow">PENGATURAN ADMIN</div><h2>Susunan organisasi dan profil unggulan</h2><p>Tentukan posisi atasan-bawahan, urutan tampilan, serta siapa saja yang ditampilkan sebagai profil utama di halaman publik.</p></section><section class="panel table-panel"><div class="panel-head"><div><h3>Pengaturan setiap posisi</h3><p>Profil unggulan akan tampil di bagian atas dashboard publik.</p></div><button class="btn btn-outline" id="refreshOrgConfig">Muat ulang</button></div><div id="orgConfigArea"><div class="org-loading">Memuat data penempatan…</div></div></section><div class="form-actions"><button class="btn btn-primary" id="saveOrgConfig" disabled>Simpan pengaturan struktur</button></div><p class="privacy-note">Data yang ditampilkan ke publik dibatasi pada nama, jabatan, komisi, dan foto. Data kontak serta identitas pribadi tidak disertakan.</p>`;
  const area=$("#orgConfigArea"), save=$("#saveOrgConfig");
  async function load(){
    save.disabled=true; area.innerHTML='<div class="org-loading">Memuat data penempatan…</div>';
    try{
      const items=await api("adminOrganizationConfig");
      if(!items.length){area.innerHTML='<div class="empty-state">Belum ada penempatan pengurus. Isi sheet <b>Penempatan</b> terlebih dahulu. Setiap baris akan mendapat ID posisi otomatis setelah menjalankan setupDatabase().</div>';return;}
      const options=items.map(x=>`<option value="${esc(x.id)}">${esc(x.nama)} — ${esc(x.jabatan)}</option>`).join("");
      area.innerHTML=`<div class="table-wrap"><table class="org-config-table"><thead><tr><th>Nama / Jabatan</th><th>Atasan langsung</th><th>Urutan</th><th>Profil unggulan</th><th>Label tampilan</th></tr></thead><tbody>${items.map(x=>`<tr data-org-config-row="${esc(x.id)}"><td><b>${esc(x.nama)}</b><small>${esc(x.jabatan)}${x.komisi?" · "+esc(x.komisi):""}</small></td><td><select name="parent"><option value="">Tidak memiliki atasan / posisi puncak</option>${items.filter(y=>y.id!==x.id).map(y=>`<option value="${esc(y.id)}" ${y.id===x.parentPlacementId?"selected":""}>${esc(y.nama)} — ${esc(y.jabatan)}</option>`).join("")}</select></td><td><input name="urutan" type="number" min="0" max="9999" value="${Number(x.urutan)||0}"></td><td><label class="highlight-check"><input name="highlight" type="checkbox" ${x.highlight?"checked":""}><span>Tampilkan</span></label></td><td><input name="highlightLabel" maxlength="80" value="${esc(x.highlightLabel||"")}" placeholder="Contoh: Ketua Umum"></td></tr>`).join("")}</tbody></table></div>`;
      save.disabled=false;
    }catch(err){area.innerHTML=`<div class="connection-error"><b>Pengaturan tidak dapat dimuat</b><p>${esc(err.message)}</p></div>`;}
  }
  $("#refreshOrgConfig").addEventListener("click",load);
  save.addEventListener("click",async()=>{
    const rows=Array.from(area.querySelectorAll("[data-org-config-row]"));
    const items=rows.map(row=>({id:row.dataset.orgConfigRow,parentPlacementId:row.querySelector('[name="parent"]').value,urutan:row.querySelector('[name="urutan"]').value,highlight:row.querySelector('[name="highlight"]').checked,highlightLabel:row.querySelector('[name="highlightLabel"]').value}));
    save.disabled=true;
    try{const result=await api("saveOrganizationConfig",{items});toast(`${result.updated} posisi berhasil diperbarui.`);await load();}
    catch(err){toast(err.message);save.disabled=false;}
  });
  await load();
}

async function navigate(page, context={}){
  currentPage=page;setActiveNav(page);$("#sidebar").classList.remove("open");
  if(page==="dashboard"){$("#pageTitle").textContent="Struktur Organisasi";$("#appContent").innerHTML=dashboardMarkup;await loadDashboard();}
  else if(page==="koreksi")await renderCorrectionForm(context);
  else if(page==="anggota")await renderMembersPage();
  else if(page==="persetujuan"){
    if(!sessionToken){toast("Masuk sebagai admin untuk membuka antrean koreksi.");openLogin();return;}
    await renderAdminCorrections();
  } else if(page==="struktur"){
    if(!sessionToken){toast("Masuk sebagai admin untuk mengatur struktur organisasi.");openLogin();return;}
    await renderOrgSettings();
  } else {$("#pageTitle").textContent=document.querySelector(`[data-page="${page}"] span`).textContent;$("#appContent").innerHTML=`<section class="page-intro"><div class="eyebrow">MODUL SIM MUI KEPRI</div><h2>${esc($("#pageTitle").textContent)}</h2><p>Modul ini akan diaktifkan pada tahap pengembangan berikutnya.</p></section>`;}
}
$("#navigation").addEventListener("click",e=>{const b=e.target.closest("[data-page]");if(!b)return;navigate(b.dataset.page);});
$("#menuBtn").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
document.addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(b){const n=document.querySelector(`[data-page="${b.dataset.go}"]`);if(n)n.click();}});
$("#year").textContent=new Date().getFullYear();
startBridge(false);
(async()=>{await loadDashboard();if(sessionToken){try{const u=await api("me");applyAdmin(u.user);}catch(_){sessionToken="";sessionStorage.removeItem("mui_session");}}})();
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
