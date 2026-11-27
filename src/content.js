/*
 * LoadBoard Sentinel content script for Gmail.
 *
 * Conservative by design:
 * - It only reads visible page text, looking for USDOT numbers,
 *   MC numbers and email addresses.
 * - It injects one small badge next to the first USDOT or MC match.
 * - Clicking the badge saves the found identifiers to
 *   chrome.storage.local and opens the side panel, where the user
 *   vets the carrier by hand.
 * - Nothing is sent anywhere. No page data leaves the machine.
 */
(function () {
  "use strict";

  if (window.__loadboardSentinelInjected) return;
  window.__loadboardSentinelInjected = true;

  var USDOT_RE = /\bUSDOT[:#\s]*([0-9]{5,8})\b/i;
  var MC_RE = /\bMC[:#\s-]*([0-9]{5,7})\b/i;
  var EMAIL_RE = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/;

  function findIdentifiers() {
    var text = "";
    try {
      text = document.body ? document.body.innerText || "" : "";
    } catch (e) {
      text = "";
    }
    var found = {};
    var usdot = USDOT_RE.exec(text);
    if (usdot) found.usdot = usdot[1];
    var mc = MC_RE.exec(text);
    if (mc) found.mcNumber = mc[1];
    var email = EMAIL_RE.exec(text);
    if (email) found.email = email[0];
    return found;
  }

  function findAnchorNode() {
    if (!document.body) return null;
    var walker;
    try {
      walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
        acceptNode: function (node) {
          if (!node.nodeValue) return NodeFilter.FILTER_REJECT;
          var parent = node.parentElement;
          if (!parent) return NodeFilter.FILTER_REJECT;
          var tag = parent.tagName;
          if (tag === "SCRIPT" || tag === "STYLE" || tag === "TEXTAREA") {
            return NodeFilter.FILTER_REJECT;
          }
          if (parent.closest && parent.closest("[data-lbs-badge]")) {
            return NodeFilter.FILTER_REJECT;
          }
          return (USDOT_RE.test(node.nodeValue) || MC_RE.test(node.nodeValue))
            ? NodeFilter.FILTER_ACCEPT
            : NodeFilter.FILTER_REJECT;
        }
      });
    } catch (e) {
      return null;
    }
    return walker.nextNode();
  }

  function openSidePanel() {
    try {
      if (chrome.sidePanel && chrome.sidePanel.open && chrome.windows && chrome.windows.getCurrent) {
        chrome.windows.getCurrent(function (win) {
          if (win && typeof win.id === "number") {
            var promise = chrome.sidePanel.open({ windowId: win.id });
            if (promise && promise.catch) promise.catch(function () { /* user can open it from the toolbar */ });
          }
        });
      }
    } catch (e) {
      /* The badge click is the gesture; if the API is unavailable the
         user can still open the panel from the toolbar icon. */
    }
  }

  function injectBadge(anchorNode) {
    if (!anchorNode || !anchorNode.parentNode) return;
    if (document.querySelector("[data-lbs-badge]")) return;
    var badge = document.createElement("button");
    badge.type = "button";
    badge.setAttribute("data-lbs-badge", "1");
    badge.textContent = "Vet with LoadBoard Sentinel";
    badge.title = "Save the USDOT, MC and email found on this page and open LoadBoard Sentinel";
    badge.style.cssText = [
      "margin-left:8px",
      "padding:2px 8px",
      "background:#0b1f3a",
      "color:#ffffff",
      "border:1px solid #d4a72c",
      "border-radius:999px",
      "font-size:11px",
      "font-weight:600",
      "cursor:pointer",
      "vertical-align:middle",
      "white-space:nowrap"
    ].join(";");
    badge.addEventListener("click", function (event) {
      event.preventDefault();
      event.stopPropagation();
      var found = findIdentifiers();
      found.source = "gmail";
      found.savedAt = new Date().toISOString();
      try {
        chrome.storage.local.set({ lbs_prefill: found }, function () {
          openSidePanel();
        });
      } catch (e) {
        openSidePanel();
      }
    });
    anchorNode.parentNode.insertBefore(badge, anchorNode.nextSibling);
  }

  function scan() {
    var anchor = findAnchorNode();
    if (anchor) injectBadge(anchor);
  }

  var scheduled = false;
  function scheduleScan() {
    if (scheduled) return;
    scheduled = true;
    setTimeout(function () {
      scheduled = false;
      scan();
    }, 800);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", scan);
  } else {
    scan();
  }

  try {
    var observer = new MutationObserver(scheduleScan);
    observer.observe(document.documentElement, { childList: true, subtree: true });
  } catch (e) {
    /* Gmail works without the observer; the initial scan still ran. */
  }
})();
