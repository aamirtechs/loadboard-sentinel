/*
 * LoadBoard Sentinel popup. One job: open the side panel.
 * The click on the button is the user gesture chrome.sidePanel.open
 * needs.
 */
(function () {
  "use strict";

  document.getElementById("open-panel").addEventListener("click", function () {
    try {
      chrome.windows.getCurrent(function (win) {
        if (win && typeof win.id === "number" && chrome.sidePanel && chrome.sidePanel.open) {
          var promise = chrome.sidePanel.open({ windowId: win.id });
          if (promise && promise.then) {
            promise.then(function () { window.close(); }, function () { /* panel may already be open */ });
          } else {
            window.close();
          }
        }
      });
    } catch (e) {
      /* Leave the popup open; the toolbar icon still toggles the panel
         in browsers where the API differs. */
    }
  });
})();
