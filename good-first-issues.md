# Good first issues

Seeded issues for new contributors. File each one on GitHub with
the `good first issue` and `help wanted` labels.

## 1. Add a DAT One content script

Title: Spot carriers on DAT One carrier cards

Description: The Gmail scanner finds USDOT and MC numbers in free
text. DAT One shows carrier results as structured cards, so add a
content script for app.dat.com that reads the USDOT, MC, name and
location straight from each carrier card's DOM, adds the same
"Vet with LoadBoard Sentinel" badge to the card, and pre-fills the
side panel on click, exactly like the Gmail flow. Selectors must be
defensive: if the card markup does not match, the script should do
nothing rather than guess. The origin stays behind the existing
optional host permission, so nothing runs until the user grants it.

Difficulty: Medium

Acceptance criteria: on a saved DAT One results page fixture, each
carrier card with a USDOT gets one badge; clicking it stores the
card's USDOT, MC, legal name and state under lbs_prefill; a card
with changed markup gets no badge and no console errors; the Gmail
script is untouched and its behaviour is unchanged.

## 2. Add a factoring-company payment check rule

Title: Flag carriers whose record email belongs to a factoring company

Description: Scammers sometimes route paperwork through a factoring
company's domain so the money trail looks legitimate while the
carrier on the record never sees it. Add a rule to src/rules.js:
when the claimed contact matches the record, but a new optional
field, factoringEmail, is present and its domain differs from the
record email domain, emit a warn finding named
factoring-domain-mismatch explaining that payment instructions
should be confirmed with the carrier at the phone number on the
FMCSA record. Ship the rule with a small built-in list of signals
only where the data supports it; the field comparison is the core
of the rule, not a hard-coded blocklist.

Difficulty: Easy

Acceptance criteria: the new rule fires as a warn when
factoringEmail is present and its domain differs from the record
domain; it stays silent when the field is absent or the domains
match; new tests cover both cases and the full suite passes; the
README rule table gains a row for the rule; the demo and side
panel gain the optional factoringEmail field.

## 3. Document the Firefox port

Title: Firefox compatibility notes and manifest audit

Description: Firefox supports most of MV3 but the side panel API,
host permission prompts and chrome namespace handling differ.
Audit the codebase and write docs/firefox.md: which APIs used here
(sidePanel, storage, scripting, windows) work as-is, which need a
browser.* promise wrapper or a sidebar_action fallback, and what
manifest changes a port would need, all without adding the
webextension-polyfill dependency. Prototype notes are the
deliverable; a working port is a stretch goal, not a requirement.

Difficulty: Easy

Acceptance criteria: docs/firefox.md lists every chrome.* call in
src/ with its Firefox status and the recommended shim approach;
the manifest differences are listed field by field; the doc states
plainly what was tested and what is unverified; no production code
changes are required for the issue to close.

## 4. Add a local watchlist of vetted carriers

Title: Save vetted carriers and flag repeats

Description: Dispatchers vet the same carriers again and again.
Add a watchlist stored in chrome.storage.local: after a vet, the
panel offers "Save to watchlist", storing the USDOT, legal name,
verdict, date and the findings count. When a later vet or a Gmail
badge click matches a saved USDOT, the panel shows a banner with
the previous verdict and date before the new vet runs, so a
carrier whose story changed stands out. Everything stays local,
with a one-click clear in the panel footer.

Difficulty: Medium

Acceptance criteria: saving a vetted carrier writes one record per
USDOT to chrome.storage.local and re-saving updates it instead of
duplicating; pre-filling a saved USDOT shows the previous verdict
and date banner; clearing the watchlist empties the storage key;
no network calls are added; tests or a documented manual test
cover the save, match and clear paths.
