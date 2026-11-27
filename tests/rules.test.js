/*
 * Zero-dependency tests for the LoadBoard Sentinel rule engine.
 * Run with: node tests/rules.test.js
 * Prints pass and fail counts and exits non-zero on any failure.
 */
"use strict";

var assert = require("assert");
var sentinel = require("../src/rules.js");

var passed = 0;
var failed = 0;

function test(name, fn) {
  try {
    fn();
    passed += 1;
    console.log("ok   " + name);
  } catch (err) {
    failed += 1;
    console.log("FAIL " + name + ": " + err.message);
  }
}

function rules(result) {
  return result.findings.map(function (f) { return f.rule; });
}

function hasRule(result, rule) {
  return rules(result).indexOf(rule) !== -1;
}

function severityOf(result, rule) {
  var found = result.findings.filter(function (f) { return f.rule === rule; });
  return found.length ? found[0].severity : null;
}

// A complete, consistent carrier. Individual tests mutate copies.
function cleanClaimed() {
  return {
    legalName: "Prairie Line Trucking Inc",
    dbaName: "Prairie Line Trucking",
    usdot: "1234567",
    mcNumber: "765432",
    email: "dispatch@prairieline.com",
    phone: "+1 (555) 010-2030",
    state: "KS"
  };
}

function cleanRecord() {
  return {
    legalName: "Prairie Line Trucking Inc",
    dbaName: "Prairie Line Trucking",
    usdot: "1234567",
    mcNumber: "765432",
    email: "safety@prairieline.com",
    phone: "5550102030",
    state: "KS",
    authorityStatus: "authorized",
    authorityAgeDays: 1400,
    insuranceBipd: 1000000,
    insuranceExpiryDays: 210,
    contactChangedDays: 400
  };
}

function fraudClaimed() {
  return {
    legalName: "Fast Haul Logistics LLC",
    usdot: "3987654",
    mcNumber: "1122334",
    email: "fasthaul@gmail.com",
    phone: "555-111-2222",
    state: "TX"
  };
}

function fraudRecord() {
  return {
    legalName: "Fast Haul Logistics LLC",
    usdot: "3987654",
    mcNumber: "1122334",
    email: "dispatch@fasthaullogistics.com",
    phone: "555-999-8888",
    state: "OK",
    authorityStatus: "authorized",
    authorityAgeDays: 45,
    insuranceBipd: 100000,
    insuranceExpiryDays: 10,
    contactChangedDays: 5
  };
}

test("clean carrier is GREEN with no findings", function () {
  var result = sentinel.evaluate(cleanClaimed(), cleanRecord());
  assert.strictEqual(result.verdict, "GREEN");
  assert.strictEqual(result.findings.length, 0);
  assert.ok(result.summary.indexOf("GREEN") === 0);
});

test("fraud pattern carrier is RED with the expected rules", function () {
  var result = sentinel.evaluate(fraudClaimed(), fraudRecord());
  assert.strictEqual(result.verdict, "RED");
  assert.ok(hasRule(result, "authority-age"));
  assert.ok(hasRule(result, "insurance-low"));
  assert.ok(hasRule(result, "insurance-expiring"));
  assert.ok(hasRule(result, "email-domain-mismatch"));
  assert.ok(hasRule(result, "email-free-provider"));
  assert.ok(hasRule(result, "phone-mismatch"));
  assert.ok(hasRule(result, "state-mismatch"));
  assert.ok(hasRule(result, "contact-recently-changed"));
});

test("authority-not-authorized is a fail and forces RED", function () {
  var record = cleanRecord();
  record.authorityStatus = "not-authorized";
  var result = sentinel.evaluate(cleanClaimed(), record);
  assert.ok(hasRule(result, "authority-not-authorized"));
  assert.strictEqual(severityOf(result, "authority-not-authorized"), "fail");
  assert.strictEqual(result.verdict, "RED");
});

test("authority age under 90 days is a fail", function () {
  var record = cleanRecord();
  record.authorityAgeDays = 89;
  var result = sentinel.evaluate(cleanClaimed(), record);
  assert.strictEqual(severityOf(result, "authority-age"), "fail");
  assert.strictEqual(result.verdict, "RED");
});

test("authority age 90 to 364 days is a warning and gives AMBER", function () {
  var record = cleanRecord();
  record.authorityAgeDays = 200;
  var result = sentinel.evaluate(cleanClaimed(), record);
  assert.strictEqual(severityOf(result, "authority-age"), "warn");
  assert.strictEqual(result.verdict, "AMBER");
});

test("authority age of exactly 90 days warns, 365 days is clean", function () {
  var record = cleanRecord();
  record.authorityAgeDays = 90;
  assert.strictEqual(severityOf(sentinel.evaluate(cleanClaimed(), record), "authority-age"), "warn");
  record.authorityAgeDays = 365;
  assert.ok(!hasRule(sentinel.evaluate(cleanClaimed(), record), "authority-age"));
});

test("missing insurance is a fail", function () {
  var record = cleanRecord();
  delete record.insuranceBipd;
  var result = sentinel.evaluate(cleanClaimed(), record);
  assert.strictEqual(severityOf(result, "insurance-missing"), "fail");
  assert.strictEqual(result.verdict, "RED");
});

test("zero insurance counts as missing, not low", function () {
  var record = cleanRecord();
  record.insuranceBipd = 0;
  var result = sentinel.evaluate(cleanClaimed(), record);
  assert.ok(hasRule(result, "insurance-missing"));
  assert.ok(!hasRule(result, "insurance-low"));
});

test("insurance under 750000 is a fail, exactly 750000 is clean", function () {
  var record = cleanRecord();
  record.insuranceBipd = 500000;
  assert.strictEqual(severityOf(sentinel.evaluate(cleanClaimed(), record), "insurance-low"), "fail");
  record.insuranceBipd = 750000;
  assert.ok(!hasRule(sentinel.evaluate(cleanClaimed(), record), "insurance-low"));
});

test("insurance expiring within 30 days warns, 31 days is clean", function () {
  var record = cleanRecord();
  record.insuranceExpiryDays = 30;
  var result = sentinel.evaluate(cleanClaimed(), record);
  assert.strictEqual(severityOf(result, "insurance-expiring"), "warn");
  assert.strictEqual(result.verdict, "AMBER");
  record.insuranceExpiryDays = 31;
  assert.ok(!hasRule(sentinel.evaluate(cleanClaimed(), record), "insurance-expiring"));
});

test("email domain mismatch is a fail", function () {
  var claimed = cleanClaimed();
  claimed.email = "dispatch@othercompany.com";
  var result = sentinel.evaluate(claimed, cleanRecord());
  assert.strictEqual(severityOf(result, "email-domain-mismatch"), "fail");
  assert.strictEqual(result.verdict, "RED");
});

test("same domain with a different mailbox is not a mismatch", function () {
  var claimed = cleanClaimed();
  claimed.email = "anyone@prairieline.com";
  var result = sentinel.evaluate(claimed, cleanRecord());
  assert.ok(!hasRule(result, "email-domain-mismatch"));
});

test("free email providers warn", function () {
  var providers = ["gmail.com", "yahoo.com", "hotmail.com", "outlook.com", "aol.com", "proton.me", "protonmail.com", "icloud.com"];
  providers.forEach(function (domain) {
    var claimed = cleanClaimed();
    claimed.email = "driver@" + domain;
    var result = sentinel.evaluate(claimed, cleanRecord());
    assert.strictEqual(severityOf(result, "email-free-provider"), "warn", domain);
  });
});

test("company domain email does not trigger the free provider warning", function () {
  var result = sentinel.evaluate(cleanClaimed(), cleanRecord());
  assert.ok(!hasRule(result, "email-free-provider"));
});

test("phone mismatch warns", function () {
  var claimed = cleanClaimed();
  claimed.phone = "555-111-2222";
  var result = sentinel.evaluate(claimed, cleanRecord());
  assert.strictEqual(severityOf(result, "phone-mismatch"), "warn");
  assert.strictEqual(result.verdict, "AMBER");
});

test("phone normalization ignores formatting and a leading 1", function () {
  assert.strictEqual(sentinel.normalizePhone("+1 (555) 010-2030"), "5550102030");
  assert.strictEqual(sentinel.normalizePhone("555.010.2030"), "5550102030");
  assert.strictEqual(sentinel.normalizePhone("1-555-010-2030"), "5550102030");
  var claimed = cleanClaimed();
  claimed.phone = "1 (555) 010-2030";
  var result = sentinel.evaluate(claimed, cleanRecord());
  assert.ok(!hasRule(result, "phone-mismatch"));
});

test("state mismatch warns and case differences do not", function () {
  var claimed = cleanClaimed();
  claimed.state = "ks";
  assert.ok(!hasRule(sentinel.evaluate(claimed, cleanRecord()), "state-mismatch"));
  claimed.state = "OK";
  assert.strictEqual(severityOf(sentinel.evaluate(claimed, cleanRecord()), "state-mismatch"), "warn");
});

test("name normalization strips suffixes, case and punctuation", function () {
  assert.strictEqual(sentinel.normalizeName("Acme Trucking, Inc."), "ACME TRUCKING");
  assert.strictEqual(sentinel.normalizeName("ACME TRUCKING LLC"), "ACME TRUCKING");
  assert.strictEqual(sentinel.normalizeName("Delta Freight Corporation"), "DELTA FREIGHT");
  assert.strictEqual(sentinel.normalizeName("Delta Freight Co"), "DELTA FREIGHT");
});

test("matching names after normalization do not warn", function () {
  var claimed = cleanClaimed();
  claimed.legalName = "Prairie Line Trucking, LLC";
  var record = cleanRecord();
  record.legalName = "PRAIRIE LINE TRUCKING INC";
  assert.ok(!hasRule(sentinel.evaluate(claimed, record), "name-mismatch"));
});

test("a contained name does not warn", function () {
  var claimed = cleanClaimed();
  claimed.legalName = "Prairie Line";
  assert.ok(!hasRule(sentinel.evaluate(claimed, cleanRecord()), "name-mismatch"));
});

test("different legal names warn", function () {
  var claimed = cleanClaimed();
  claimed.legalName = "Sunset Carriers LLC";
  var result = sentinel.evaluate(claimed, cleanRecord());
  assert.strictEqual(severityOf(result, "name-mismatch"), "warn");
});

test("contact changed within 90 days warns, 91 days is clean", function () {
  var record = cleanRecord();
  record.contactChangedDays = 90;
  assert.strictEqual(severityOf(sentinel.evaluate(cleanClaimed(), record), "contact-recently-changed"), "warn");
  record.contactChangedDays = 91;
  assert.ok(!hasRule(sentinel.evaluate(cleanClaimed(), record), "contact-recently-changed"));
});

test("warnings alone give AMBER, one fail among warnings gives RED", function () {
  var record = cleanRecord();
  record.contactChangedDays = 10;
  assert.strictEqual(sentinel.evaluate(cleanClaimed(), record).verdict, "AMBER");
  record.authorityAgeDays = 10;
  assert.strictEqual(sentinel.evaluate(cleanClaimed(), record).verdict, "RED");
});

test("empty inputs only flag the missing insurance", function () {
  var result = sentinel.evaluate({}, {});
  assert.deepStrictEqual(rules(result), ["insurance-missing"]);
  assert.strictEqual(result.verdict, "RED");
});

test("emailDomain extracts and lowercases the domain", function () {
  assert.strictEqual(sentinel.emailDomain("Dispatch@PrairieLine.COM"), "prairieline.com");
  assert.strictEqual(sentinel.emailDomain("not-an-email"), "");
  assert.strictEqual(sentinel.emailDomain(""), "");
});

test("toCsv has the header, field rows, finding rows and a verdict row", function () {
  var claimed = fraudClaimed();
  var record = fraudRecord();
  var result = sentinel.evaluate(claimed, record);
  var csv = sentinel.toCsv(claimed, record, result);
  var lines = csv.trim().split("\n");
  assert.strictEqual(lines[0], "field,claimed,record");
  assert.ok(csv.indexOf("legalName,Fast Haul Logistics LLC,Fast Haul Logistics LLC") !== -1);
  assert.ok(csv.indexOf("insuranceBipd,,100000") !== -1);
  var findingLines = lines.filter(function (l) { return l.indexOf("finding:") === 0; });
  assert.strictEqual(findingLines.length, result.findings.length);
  var last = lines[lines.length - 1];
  assert.ok(last.indexOf("verdict,RED,") === 0);
});

test("toCsv quotes values that contain commas or quotes", function () {
  var claimed = cleanClaimed();
  claimed.legalName = "Prairie, Line \"Trucking\" Inc";
  var record = cleanRecord();
  var csv = sentinel.toCsv(claimed, record, sentinel.evaluate(claimed, record));
  assert.ok(csv.indexOf("\"Prairie, Line \"\"Trucking\"\" Inc\"") !== -1);
});

test("toCsv can build its own result when none is passed", function () {
  var csv = sentinel.toCsv(cleanClaimed(), cleanRecord());
  assert.ok(csv.indexOf("verdict,GREEN,") !== -1);
});

console.log("");
console.log(passed + " passed, " + failed + " failed");
process.exit(failed > 0 ? 1 : 0);
