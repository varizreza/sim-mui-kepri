/* SIM MUI KEPRI - frontend bridge client */
const API_URL = "https://script.google.com/macros/s/AKfycbzIJN-CJ9NG7uVZAc6ZEAEV2j7GNnnTeI_ltHc6U-qbPHvffJaWcX9fNfGsUny5g2lT/exec";
const $ = (s) => document.querySelector(s);
let sessionToken = sessionStorage.getItem("mui_session") || "";
let bridgeReady = false, requestSeq = 0, currentPage = "dashboard";
const pending = new Map();
const bridge = $("#gasBridge");
const dashboardMarkup = $("#appContent").innerHTML;
if (API_URL.startsWith("https://")) bridge.src = API_URL + (API_URL.includes("?") ? "&" : "?") + "bridge=1";
bridge.addEventListener("load", () => { bridgeReady = true; });
window.addEventListener("message", (event) => {
  if (event.source !== bridge.contentWindow || !event.data || event.data.channel !== "SIM_MUI") return;
  const p = pending.get(event.data.id); if (!p) return;
  pending.delete(event.data.id);
  event.data.error ? p.reject(new Error(event.data.error)) : p.resolve(event.data.result);
});
function api(action, payload={}) {
  return new Promise((resolve,reject) => {
    if (!bridgeReady) return reject(new Error("API belum siap. Periksa URL deployment Apps Script."));
    const id = ++requestSeq; pending.set(id,{resolve,reject});
    bridge.contentWindow.postMessage({channel:"SIM_MUI",id,action,payload,token:sessionToken},"*");
    setTimeout(()=>{if(pending.has(id)){pending.delete(id);reject(new Error("Waktu koneksi habis."));}},15000);
  });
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
  try { const d=await api("publicDashboard"); setStats(d.stats); $("#recentRows").innerHTML=(d.recent||[]).map(x=>`<tr><td><b>${esc(x.nama)}</b></td><td>${esc(x.jabatan)}</td><td>${esc(x.komisi)}</td><td>${esc(x.wilayah)}</td></tr>`).join("")||'<tr><td colspan="4" class="empty">Belum ada data yang dapat ditampilkan.</td></tr>'; }
  catch(e){setStats({});$("#recentRows").innerHTML=`<tr><td colspan="4" class="empty">${esc(e.message)}<br>Atur URL Apps Script pada app.js.</td></tr>`;}
}
function openLogin(){$("#loginModal").classList.remove("hidden");}
function closeLogin(){$("#loginModal").classList.add("hidden");}
$("#loginBtn").addEventListener("click",openLogin);$ ("[data-close]").addEventListener("click",closeLogin);
$("#loginModal").addEventListener("click",e=>{if(e.target.id==="loginModal")closeLogin();});
$("#loginForm").addEventListener("submit",async e=>{e.preventDefault();$("#loginError").textContent="";const f=new FormData(e.currentTarget);try{const r=await api("login",{username:f.get("username"),password:f.get("password")});sessionToken=r.token;sessionStorage.setItem("mui_session",sessionToken);applyAdmin(r.user);closeLogin();toast("Berhasil masuk.");if(currentPage==="persetujuan")await renderAdminCorrections();}catch(err){$("#loginError").textContent=err.message;}});
function applyAdmin(user){document.body.classList.add("is-admin");$("#roleChip").textContent=user.role||"Admin";$("#loginBtn").classList.add("hidden");$("#logoutBtn").classList.remove("hidden");}
$("#logoutBtn").addEventListener("click",async()=>{try{await api("logout");}catch(_){}sessionToken="";sessionStorage.removeItem("mui_session");document.body.classList.remove("is-admin");$("#roleChip").textContent="Publik";$("#loginBtn").classList.remove("hidden");$("#logoutBtn").classList.add("hidden");toast("Anda telah keluar.");if(currentPage==="persetujuan"){currentPage="dashboard";$("[data-page=dashboard]").click();}});

function setActiveNav(page){document.querySelectorAll(".nav-item").forEach(x=>x.classList.toggle("active",x.dataset.page===page));}
async function renderCorrectionForm(){
  $("#pageTitle").textContent="Usulkan Koreksi Data";
  $("#appContent").innerHTML=`<section class="page-intro"><div class="eyebrow">PARTISIPASI PUBLIK</div><h2>Usulkan perbaikan nama dan gelar</h2><p>Temukan nama pengurus/anggota yang perlu diperbaiki, tulis usulan yang benar, lalu jelaskan dasar koreksinya. Usulan tidak langsung mengubah database.</p></section>
    <section class="panel form-panel"><div class="panel-head"><div><h3>Formulir usulan koreksi</h3><p>Setiap usulan akan diperiksa oleh admin SIM MUI KEPRI.</p></div><span class="status-tag pending">Perlu persetujuan</span></div>
    <form id="correctionForm" class="stack-form"><label>Data anggota yang dikoreksi <select name="anggotaId" id="correctionMember" required><option value="">Memuat daftar nama…</option></select></label>
    <label>Nama dan gelar yang diusulkan <input name="namaUsulan" id="proposedName" maxlength="200" required placeholder="Contoh: Ahmad Hidayat, S.H., M.Si."></label>
    <div class="preview-box"><span>Pratinjau perapian format</span><strong id="namePreview">—</strong><small>Perapian hanya menyentuh spasi dan format singkatan gelar yang dikenali. Ejaan nama tidak ditebak atau diubah.</small></div>
    <label>Alasan / dasar koreksi <textarea name="alasan" rows="3" maxlength="500" required placeholder="Contoh: Gelar pada SK kepengurusan tertulis S.H., bukan SH."></textarea></label>
    <div class="form-row"><label>Nama pengusul (opsional) <input name="namaPengusul" maxlength="120" placeholder="Nama Anda"></label><label>Kontak pengusul (opsional) <input name="kontakPengusul" maxlength="120" placeholder="Email / nomor WhatsApp"></label></div>
    <div id="correctionError" class="form-error"></div><div class="form-actions"><button type="button" class="btn btn-outline" id="backDashboard">Kembali</button><button class="btn btn-primary" type="submit">Kirim usulan koreksi</button></div></form></section>
    <p class="privacy-note">Jangan masukkan NIK, alamat, atau informasi pribadi lain ke dalam alasan koreksi. Cukup cantumkan dasar penulisan nama/gelar.</p>`;
  $("#backDashboard").addEventListener("click",()=>$("[data-page=dashboard]").click());
  const sel=$("#correctionMember");
  try{const members=await api("publicMembers");sel.innerHTML='<option value="">Pilih nama anggota/pengurus</option>'+(members||[]).map(m=>`<option value="${esc(m.id)}">${esc(m.nama)}</option>`).join("");if(!members.length)sel.innerHTML='<option value="">Belum ada data anggota</option>';}
  catch(err){sel.innerHTML='<option value="">Daftar nama tidak dapat dimuat</option>';$("#correctionError").textContent=err.message;}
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
  const b=e.target.closest("[data-review]");if(!b)return;
  const decision=b.dataset.review;
  const note=decision==="tolak"?window.prompt("Catatan penolakan (opsional):")||"":"";
  if(decision==="setujui"&&!window.confirm("Setujui koreksi ini? Nama pada database anggota akan berubah."))return;
  b.disabled=true;
  try{await api("reviewCorrection",{id:b.dataset.id,keputusan:decision,catatanAdmin:note});toast(decision==="setujui"?"Koreksi disetujui dan data anggota diperbarui.":"Usulan koreksi ditolak.");await renderAdminCorrections();}
  catch(err){toast(err.message);b.disabled=false;}
});

async function navigate(page){
  currentPage=page;setActiveNav(page);$("#sidebar").classList.remove("open");
  if(page==="dashboard"){$("#pageTitle").textContent="Dashboard";$("#appContent").innerHTML=dashboardMarkup;await loadDashboard();}
  else if(page==="koreksi")await renderCorrectionForm();
  else if(page==="persetujuan"){
    if(!sessionToken){toast("Masuk sebagai admin untuk membuka antrean koreksi.");openLogin();return;}
    await renderAdminCorrections();
  } else {$("#pageTitle").textContent=document.querySelector(`[data-page="${page}"] span`).textContent;$("#appContent").innerHTML=`<section class="page-intro"><div class="eyebrow">MODUL SIM MUI KEPRI</div><h2>${esc($("#pageTitle").textContent)}</h2><p>Modul ini akan diaktifkan pada tahap pengembangan berikutnya.</p></section>`;}
}
$("#navigation").addEventListener("click",e=>{const b=e.target.closest("[data-page]");if(!b)return;navigate(b.dataset.page);});
$("#menuBtn").addEventListener("click",()=>$("#sidebar").classList.toggle("open"));
document.addEventListener("click",e=>{const b=e.target.closest("[data-go]");if(b){const n=document.querySelector(`[data-page="${b.dataset.go}"]`);if(n)n.click();}});
$("#year").textContent=new Date().getFullYear();
(async()=>{await loadDashboard();if(sessionToken){try{const u=await api("me");applyAdmin(u.user);}catch(_){sessionToken="";sessionStorage.removeItem("mui_session");}}})();
if("serviceWorker"in navigator)window.addEventListener("load",()=>navigator.serviceWorker.register("./sw.js").catch(()=>{}));
