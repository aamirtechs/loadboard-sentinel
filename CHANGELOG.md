# Changelog

## 1.0.0, 2026-11-26

First public release.

- Pure JavaScript rule engine in src/rules.js, shared by the extension, the web demo and the Node tests. Twelve checks covering authority status and age, BIPD insurance amount and expiry, email domain mismatch and free providers, phone and state mismatch, legal name mismatch and recent contact changes.
- Red, amber and green verdicts with a one-line summary and a plain-language findings list.
- MV3 Chrome extension with a navy and gold side panel: carrier claim and FMCSA record field groups, Vet button, verdict banner, SAFER and Licensing and Insurance deep links, and a Download evidence CSV export.
- Gmail content script that spots USDOT numbers, MC numbers and email addresses, injects a "Vet with LoadBoard Sentinel" badge, and pre-fills the panel from chrome.storage.local on click.
- Toolbar popup that explains the tool and opens the side panel.
- Web demo in index.html with clean and fraud-pattern samples that return the same verdicts as the Node tests.
- Zero dependencies, no build step, no backend, no accounts and no network calls.
