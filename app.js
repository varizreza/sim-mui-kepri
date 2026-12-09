"use strict";
(function () {
  const APP_URL = "https://script.google.com/macros/s/AKfycbzIJN-CJ9NG7uVZAc6ZEAEV2j7GNnnTeI_ltHc6U-qbPHvffJaWcX9fNfGsUny5g2lT/exec";
  const frame = document.getElementById("appFrame");
  const loading = document.getElementById("loading");
  const loadingText = document.getElementById("loadingText");
  const spinner = document.getElementById("spinner");
  const fallback = document.getElementById("fallback");
  const retryBtn = document.getElementById("retryBtn");
  const openBtn = document.getElementById("openBtn");
  const installBtn = document.getElementById("installBtn");
  const loadNotice = document.getElementById("loadNotice");
  const retryNoticeBtn = document.getElementById("retryNoticeBtn");
  const openNoticeBtn = document.getElementById("openNoticeBtn");
  let loadTimer = 0;
  let deferredInstallPrompt = null;

  function showLoading(message) {
    loading.classList.remove("hidden");
    loadingText.textContent = message || "Membuka aplikasi organisasi…";
    spinner.style.display = "block";
    fallback.classList.remove("show");
    window.clearTimeout(loadTimer);
    loadTimer = window.setTimeout(function () {
      spinner.style.display = "none";
      loadingText.textContent = "Aplikasi belum selesai dimuat";
      fallback.classList.add("show");

      // Jangan biarkan layar pemuatan menutupi aplikasi selamanya.
      // Setelah batas waktu, lepaskan overlay dan tampilkan notifikasi non-blocking.
      loading.classList.add("hidden");
      if (loadNotice) loadNotice.classList.add("show");
    }, 20000);
  }

  function loadApp() {
    showLoading("Menghubungkan ke aplikasi SIM MUI KEPRI…");
    const separator = APP_URL.indexOf("?") >= 0 ? "&" : "?";
    frame.src = APP_URL + separator + "pwa=1&v=1.9.1&t=" + Date.now();
  }

  frame.addEventListener("load", function () {
    window.clearTimeout(loadTimer);
    loadingText.textContent = "Aplikasi siap";
    spinner.style.display = "none";
    fallback.classList.remove("show");
    if (loadNotice) loadNotice.classList.remove("show");
    window.setTimeout(function () { loading.classList.add("hidden"); }, 250);
  });

  retryBtn.addEventListener("click", loadApp);
  if (retryNoticeBtn) retryNoticeBtn.addEventListener("click", loadApp);
  if (openNoticeBtn) openNoticeBtn.addEventListener("click", function () {
    window.open(APP_URL, "_blank", "noopener,noreferrer");
  });
  openBtn.addEventListener("click", function () {
    window.open(APP_URL, "_blank", "noopener,noreferrer");
  });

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

  loadApp();
})();