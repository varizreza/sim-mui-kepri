"use strict";
(function () {
  const APP_URL = "https://script.google.com/macros/s/AKfycbzIJN-CJ9NG7uVZAc6ZEAEV2j7GNnnTeI_ltHc6U-qbPHvffJaWcX9fNfGsUny5g2lT/exec";
  const frame = document.getElementById("appFrame");
  const notice = document.getElementById("loadNotice");
  const noticeText = document.getElementById("loadNoticeText");
  const retryBtn = document.getElementById("retryBtn");
  const hideNoticeBtn = document.getElementById("hideNoticeBtn");
  const installBtn = document.getElementById("installBtn");
  let loadTimer = 0;
  let deferredInstallPrompt = null;

  if (!frame) return;

  function showNotice(message) {
    if (noticeText) noticeText.textContent = message;
    if (notice) notice.hidden = false;
  }

  function hideNotice() {
    if (notice) notice.hidden = true;
  }

  function loadApp() {
    showNotice("Membuka ulang SIM MUI KEPRI…");
    window.clearTimeout(loadTimer);
    const separator = APP_URL.indexOf("?") >= 0 ? "&" : "?";
    frame.src = APP_URL + separator + "pwa=1&v=1.9.2&t=" + Date.now();
    loadTimer = window.setTimeout(function () {
      showNotice("Aplikasi belum memberi respons. Coba buka langsung di tab baru. Area aplikasi tetap dapat diklik.");
    }, 25000);
  }

  frame.addEventListener("load", function () {
    window.clearTimeout(loadTimer);
    showNotice("Halaman Apps Script sudah merespons. Bila data belum muncul, buka aplikasi di tab baru untuk melihat pesan error aslinya.");
  });

  if (retryBtn) retryBtn.addEventListener("click", loadApp);
  if (hideNoticeBtn) hideNoticeBtn.addEventListener("click", hideNotice);

  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferredInstallPrompt = event;
    installBtn.classList.add("show");
  });

  installBtn.addEventListener("click", async function () {
    if (!deferredInstallPrompt) return;
    deferredInstallPrompt.prompt();
    await deferredInstallPrompt.userChoice;
    deferredInstallPrompt = null;
    installBtn.classList.remove("show");
  });

  window.addEventListener("appinstalled", function () {
    installBtn.classList.remove("show");
  });

  if ("serviceWorker" in navigator) {
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("./sw.js", { scope: "./" }).catch(function (error) {
        console.warn("PWA service worker registration:", error);
      });
    });
  }
})();
