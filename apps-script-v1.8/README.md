# SIM MUI KEPRI V1.8 — Direct Apps Script

This release removes the iframe Bridge/READY/PING protocol. The application is served by Apps Script HTML Service and calls `apiDispatch()` directly through `google.script.run`.

Source files in this release: `Code.gs`, `Index.html`, `Styles.html`, and `App.html`.

Deploy the Apps Script project as a new version, keep the existing `MUI_DB_ID` Script Property, and open the existing `/exec` Web App URL. `Bridge.html` is no longer required.

GitHub Pages cannot execute `google.script.run` directly. The Apps Script Web App is the runtime; this repository stores the source and release bundle.