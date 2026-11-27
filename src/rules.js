/*
 * LoadBoard Sentinel rule engine.
 *
 * Pure functions, zero dependencies, no network, no storage.
 * Loads in the browser as window.LoadBoardSentinel and in Node via
 * module.exports, so the extension, the demo page and the tests all
 * run exactly the same code.
 *
 * evaluate(claimed, record) compares what a carrier or load posting
 * claims against what the FMCSA record says. Both inputs are plain
 * objects with optional fields:
 *   legalName, dbaName, usdot, mcNumber, email, phone, state,
 *   authorityStatus ("authorized", "not-authorized", "unknown"),
 *   authorityAgeDays, insuranceBipd, insuranceExpiryDays,
 *   contactChangedDays
 * The FMCSA-side fields (authority, insurance, contact changes) are
 * read from the record object.
 */
(function (root, factory) {
  if (typeof module !== "undefined" && module.exports) {
    module.exports = factory();
  } else {
    root.LoadBoardSentinel = factory();
  }
})(typeof self !== "undefined" ? self : this, function () {
  "use strict";

  var FREE_EMAIL_PROVIDERS = [
    "gmail.com",
    "yahoo.com",
    "hotmail.com",
    "outlook.com",
    "aol.com",
    "proton.me",
    "protonmail.com",
    "icloud.com"
  ];

  var NAME_SUFFIXES = {
    INC: true,
    LLC: true,
    CORP: true,
    CORPORATION: true,
    COMPANY: true,
    CO: true,
    LTD: true
  };

  var FIELD_ORDER = [
    "legalName",
    "dbaName",
    "usdot",
    "mcNumber",
    "email",
    "phone",
    "state",
    "authorityStatus",
    "authorityAgeDays",
    "insuranceBipd",
    "insuranceExpiryDays",
    "contactChangedDays"
  ];

  var NUMERIC_FIELDS = {
    authorityAgeDays: true,
    insuranceBipd: true,
    insuranceExpiryDays: true,
    contactChangedDays: true
  };

  function isPresent(value) {
    return value !== undefined && value !== null && String(value).trim() !== "";
  }

  function toNumber(value) {
    if (!isPresent(value)) return undefined;
    var n = Number(value);
    return isNaN(n) ? undefined : n;
  }

  function emailDomain(email) {
    if (!isPresent(email)) return "";
    var text = String(email).trim().toLowerCase();
    var at = text.lastIndexOf("@");
    if (at < 0) return "";
    return text.slice(at + 1).replace(/\.+$/, "");
  }

  function normalizePhone(phone) {
    if (!isPresent(phone)) return "";
    var digits = String(phone).replace(/\D/g, "");
    if (digits.length === 11 && digits.charAt(0) === "1") {
      digits = digits.slice(1);
    }
    return digits;
  }

  function normalizeName(name) {
    if (!isPresent(name)) return "";
    var upper = String(name).toUpperCase().replace(/[^A-Z0-9]+/g, " ");
    var words = upper.split(/\s+/).filter(function (word) {
      return word !== "" && !NAME_SUFFIXES[word];
    });
    return words.join(" ").trim();
  }

  function evaluate(claimed, record) {
    claimed = claimed || {};
    record = record || {};
    var findings = [];

    function add(rule, severity, message) {
      findings.push({ rule: rule, severity: severity, message: message });
    }

    // Authority status, straight from the FMCSA record.
    if (isPresent(record.authorityStatus) && String(record.authorityStatus).trim().toLowerCase() === "not-authorized") {
      add("authority-not-authorized", "fail",
        "FMCSA record shows this carrier's operating authority is not authorized.");
    }

    // Authority age. Brand-new authority is a classic fraud signal.
    var authorityAge = toNumber(record.authorityAgeDays);
    if (authorityAge !== undefined) {
      if (authorityAge < 90) {
        add("authority-age", "fail",
          "Authority is brand new, only " + authorityAge + " days old, under the 90 day minimum.");
      } else if (authorityAge <= 364) {
        add("authority-age", "warn",
          "Authority is only " + authorityAge + " days old, under one year.");
      }
    }

    // BIPD insurance on the FMCSA record.
    var bipd = toNumber(record.insuranceBipd);
    if (bipd === undefined || bipd === 0) {
      add("insurance-missing", "fail",
        "No BIPD insurance amount on the FMCSA record.");
    } else if (bipd < 750000) {
      add("insurance-low", "fail",
        "BIPD insurance is " + bipd + " USD, below the 750000 USD federal minimum for general freight.");
    }

    var expiry = toNumber(record.insuranceExpiryDays);
    if (expiry !== undefined && expiry <= 30) {
      if (expiry < 0) {
        add("insurance-expiring", "warn",
          "Insurance on the FMCSA record expired " + Math.abs(expiry) + " days ago.");
      } else {
        add("insurance-expiring", "warn",
          "Insurance expires in " + expiry + " days, inside the 30 day window.");
      }
    }

    // Email checks.
    var claimedDomain = emailDomain(claimed.email);
    var recordDomain = emailDomain(record.email);
    if (claimedDomain && recordDomain && claimedDomain !== recordDomain) {
      add("email-domain-mismatch", "fail",
        "Claimed email domain " + claimedDomain + " does not match the FMCSA record domain " + recordDomain + ".");
    }
    if (claimedDomain && FREE_EMAIL_PROVIDERS.indexOf(claimedDomain) !== -1) {
      add("email-free-provider", "warn",
        "Claimed email uses the free provider " + claimedDomain + " instead of a company domain.");
    }

    // Phone check, formatting and country code ignored.
    if (isPresent(claimed.phone) && isPresent(record.phone)) {
      var claimedPhone = normalizePhone(claimed.phone);
      var recordPhone = normalizePhone(record.phone);
      if (claimedPhone && recordPhone && claimedPhone !== recordPhone) {
        add("phone-mismatch", "warn",
          "Claimed phone " + claimed.phone + " does not match the phone on the FMCSA record " + record.phone + ".");
      }
    }

    // State check.
    if (isPresent(claimed.state) && isPresent(record.state)) {
      if (String(claimed.state).trim().toUpperCase() !== String(record.state).trim().toUpperCase()) {
        add("state-mismatch", "warn",
          "Claimed state " + String(claimed.state).trim() + " differs from the FMCSA record state " + String(record.state).trim() + ".");
      }
    }

    // Legal name check, suffixes and punctuation ignored.
    if (isPresent(claimed.legalName) && isPresent(record.legalName)) {
      var claimedName = normalizeName(claimed.legalName);
      var recordName = normalizeName(record.legalName);
      if (claimedName && recordName && claimedName.indexOf(recordName) === -1 && recordName.indexOf(claimedName) === -1) {
        add("name-mismatch", "warn",
          "Claimed legal name \"" + String(claimed.legalName).trim() + "\" does not line up with the FMCSA legal name \"" + String(record.legalName).trim() + "\".");
      }
    }

    // Recent contact-detail changes on the record.
    var changed = toNumber(record.contactChangedDays);
    if (changed !== undefined && changed <= 90) {
      add("contact-recently-changed", "warn",
        "Contact details on the FMCSA record changed " + changed + " days ago, inside the 90 day window. Verify by phone using the number on file before booking.");
    }

    var fails = findings.filter(function (f) { return f.severity === "fail"; }).length;
    var warns = findings.length - fails;
    var verdict = fails > 0 ? "RED" : (warns > 0 ? "AMBER" : "GREEN");
    var summary;
    if (verdict === "GREEN") {
      summary = "GREEN: no findings. The claim matches the FMCSA record on every checked field.";
    } else {
      summary = verdict + ": " + fails + " fail" + (fails === 1 ? "" : "s") +
        ", " + warns + " warning" + (warns === 1 ? "" : "s") +
        ". See findings before booking.";
    }
    return { verdict: verdict, findings: findings, summary: summary };
  }

  function csvCell(value) {
    var text = value === undefined || value === null ? "" : String(value);
    if (/[",\n\r]/.test(text)) {
      return "\"" + text.replace(/"/g, "\"\"") + "\"";
    }
    return text;
  }

  function toCsv(claimed, record, result) {
    claimed = claimed || {};
    record = record || {};
    result = result || evaluate(claimed, record);
    var lines = [];
    lines.push(["field", "claimed", "record"].map(csvCell).join(","));
    FIELD_ORDER.forEach(function (field) {
      lines.push([field, claimed[field], record[field]].map(csvCell).join(","));
    });
    (result.findings || []).forEach(function (finding) {
      lines.push(["finding:" + finding.rule, finding.severity, finding.message].map(csvCell).join(","));
    });
    lines.push(["verdict", result.verdict, result.summary].map(csvCell).join(","));
    return lines.join("\n") + "\n";
  }

  return {
    evaluate: evaluate,
    toCsv: toCsv,
    emailDomain: emailDomain,
    normalizePhone: normalizePhone,
    normalizeName: normalizeName,
    FREE_EMAIL_PROVIDERS: FREE_EMAIL_PROVIDERS,
    FIELD_ORDER: FIELD_ORDER,
    NUMERIC_FIELDS: NUMERIC_FIELDS
  };
});
