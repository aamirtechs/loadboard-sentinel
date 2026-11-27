/*
 * LoadBoard Sentinel side panel.
 *
 * Builds the two field groups (carrier claim, FMCSA record), runs the
 * shared rule engine from rules.js, renders the verdict and findings,
 * and exports the vetting evidence as a CSV download. All local.
 */
(function () {
  "use strict";

  var FIELDS = [
    { key: "legalName", label: "Legal name", type: "text" },
    { key: "dbaName", label: "DBA name", type: "text" },
    { key: "usdot", label: "USDOT number", type: "text" },
    { key: "mcNumber", label: "MC number", type: "text" },
    { key: "email", label: "Email", type: "text" },
    { key: "phone", label: "Phone", type: "text" },
    { key: "state", label: "State", type: "text" },
    { key: "authorityStatus", label: "Authority status", type: "select", recordOnly: true },
    { key: "authorityAgeDays", label: "Authority age (days)", type: "number", recordOnly: true },
    { key: "insuranceBipd", label: "BIPD insurance (USD)", type: "number", recordOnly: true },
    { key: "insuranceExpiryDays", label: "Insurance expiry (days from now)", type: "number", recordOnly: true },
    { key: "contactChangedDays", label: "Contact details last changed (days ago)", type: "number", recordOnly: true }
  ];

  function buildGroup(containerId, prefix, recordGroup) {
    var container = document.getElementById(containerId);
    FIELDS.forEach(function (field) {
      if (field.recordOnly && !recordGroup) return;
      var label = document.createElement("label");
      label.htmlFor = prefix + "-" + field.key;
      label.textContent = field.label;
      var input;
      if (field.type === "select") {
        input = document.createElement("select");
        [["", "Not checked"], ["authorized", "Authorized"], ["not-authorized", "Not authorized"], ["unknown", "Unknown"]]
          .forEach(function (pair) {
            var option = document.createElement("option");
            option.value = pair[0];
            option.textContent = pair[1];
            input.appendChild(option);
          });
      } else {
        input = document.createElement("input");
        input.type = field.type === "number" ? "number" : "text";
        if (field.type === "number") input.step = "any";
      }
      input.id = prefix + "-" + field.key;
      container.appendChild(label);
      container.appendChild(input);
    });
  }

  function collect(prefix) {
    var out = {};
    FIELDS.forEach(function (field) {
      var el = document.getElementById(prefix + "-" + field.key);
      if (!el) return;
      var value = el.value;
      if (value === undefined || value === null || String(value).trim() === "") return;
      out[field.key] = field.type === "number" ? Number(value) : String(value).trim();
    });
    return out;
  }

  function setField(prefix, key, value) {
    var el = document.getElementById(prefix + "-" + key);
    if (el && value !== undefined && value !== null && value !== "") {
      el.value = value;
    }
  }

  var lastClaimed = null;
  var lastRecord = null;
  var lastResult = null;

  function vet() {
    lastClaimed = collect("claimed");
    lastRecord = collect("record");
    lastResult = window.LoadBoardSentinel.evaluate(lastClaimed, lastRecord);

    var resultBox = document.getElementById("result");
    var banner = document.getElementById("banner");
    var list = document.getElementById("findings");
    var clean = document.getElementById("clean-note");

    resultBox.style.display = "block";
    banner.className = "banner " + lastResult.verdict;
    banner.textContent = "Verdict: " + lastResult.verdict;
    var small = document.createElement("small");
    small.textContent = lastResult.summary;
    banner.appendChild(small);

    list.innerHTML = "";
    lastResult.findings.forEach(function (finding) {
      var li = document.createElement("li");
      if (finding.severity === "fail") li.className = "fail";
      var sev = document.createElement("span");
      sev.className = "sev";
      sev.textContent = finding.severity + " · " + finding.rule;
      li.appendChild(sev);
      li.appendChild(document.createTextNode(finding.message));
      list.appendChild(li);
    });
    clean.style.display = lastResult.findings.length === 0 ? "block" : "none";
  }

  function downloadCsv() {
    if (!lastResult) vet();
    var csv = window.LoadBoardSentinel.toCsv(lastClaimed, lastRecord, lastResult);
    var blob = new Blob([csv], { type: "text/csv" });
    var url = URL.createObjectURL(blob);
    var a = document.createElement("a");
    a.href = url;
    var stamp = new Date().toISOString().slice(0, 10);
    a.download = "loadboard-sentinel-vetting-" + stamp + ".csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  function prefill() {
    try {
      chrome.storage.local.get("lbs_prefill", function (items) {
        var found = items && items.lbs_prefill;
        if (!found) return;
        var used = [];
        ["usdot", "mcNumber", "email"].forEach(function (key) {
          if (found[key]) {
            setField("claimed", key, found[key]);
            used.push(key);
          }
        });
        if (used.length) {
          var note = document.getElementById("prefill-note");
          note.style.display = "block";
          note.textContent = "Prefilled from the page you clicked: " +
            used.map(function (key) { return key + " " + found[key]; }).join(", ") +
            ". Check the values, then pull the FMCSA record from SAFER or L&I.";
        }
      });
    } catch (e) {
      /* No storage access (for example the panel opened outside the
         extension). The form still works fully by hand. */
    }
  }

  buildGroup("claimed-fields", "claimed", false);
  buildGroup("record-fields", "record", true);
  document.getElementById("vet").addEventListener("click", vet);
  document.getElementById("download").addEventListener("click", downloadCsv);
  prefill();
})();
