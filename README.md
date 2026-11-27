[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://github.com/aamirtechs/loadboard-sentinel/blob/main/LICENSE) [![PRs Welcome](https://img.shields.io/badge/PRs-welcome-brightgreen.svg)](https://github.com/aamirtechs/loadboard-sentinel/issues)

# LoadBoard Sentinel

An open-source Chrome extension that vets a carrier before you book the load. It compares what the carrier or the load posting claims against the carrier's FMCSA record and gives a red, amber or green verdict, with every reason spelled out in plain language.

Freight fraud has moved from bolt cutters to identity theft: spoofed emails, fake load-board listings and compromised carrier accounts used to double-broker and redirect cargo. The big vetting platforms are closed enterprise SaaS. LoadBoard Sentinel is the free, local-first tool for the 1 to 10 truck broker, dispatcher and small shipper who cannot buy those platforms.

## What it does

- A side panel with two field groups: the carrier claim (from the posting, the email or the call) and the FMCSA record (copied from SAFER or Licensing and Insurance).
- One Vet button runs a rule engine and shows a verdict banner plus the findings list, worst first.
- A Gmail content script spots USDOT numbers, MC numbers and email addresses in the message you are reading and adds a small "Vet with LoadBoard Sentinel" badge. Clicking it pre-fills the panel.
- Deep links out to the [SAFER Company Snapshot](https://safer.fmcsa.dot.gov/companysnap.aspx) and [Licensing and Insurance](https://li-public.fmcsa.dot.gov/LIVIEW/pkg_menu.prc_menu) so the record is one click away.
- A Download evidence CSV button exports the claim, the record, every finding and the verdict, ready to file with the load paperwork.
- A web demo in [index.html](index.html) runs the same rule engine in a plain page, no extension needed.

## Privacy: local-first, always

- No backend, no accounts, no analytics, no tracking.
- The extension makes zero network calls. The only pages it links to are SAFER and L&I, and only when you click.
- The Gmail content script reads visible text on the page to find identifiers. Nothing is uploaded, logged or sent anywhere. Identifiers you choose to vet are stored only in `chrome.storage.local` on your own machine.
- The verdict logic is a single pure JavaScript file, [src/rules.js](src/rules.js). You can read every rule in a few minutes.

## Why FMCSA data is entered by hand

FMCSA publishes SAFER and L&I for interactive lookups. Their terms do not give third-party tools a free pass to scrape or bulk-query the data, and automated lookups break whenever the sites change. So LoadBoard Sentinel does not scrape, cache or proxy FMCSA data at all. You open the official snapshot, copy the handful of fields that matter, and the rules run locally against what you pasted. The deep links put the official record one click away, and the CSV export keeps the evidence with your load file.

## Install from source

1. Download or clone this repository.
2. Open `chrome://extensions` in Chrome or Edge.
3. Turn on Developer mode (top right).
4. Click "Load unpacked" and select the repository folder.
5. Pin LoadBoard Sentinel to the toolbar, then click it and choose "Open the vetting panel". On Gmail, look for the badge next to a USDOT or MC number.

There is no build step and there are no dependencies to install.

## How vetting works

The engine compares two objects, the claim and the record, and produces findings. Each finding is a `fail` or a `warn` with a plain-language message.

- Any fail means **RED**: do not book until it is resolved.
- Warnings only means **AMBER**: bookable, but check the flagged items first, ideally by phone using the number on the FMCSA record.
- No findings means **GREEN**: every checked field lines up.

### Rule table

| Rule | Severity | Triggers when |
| --- | --- | --- |
| authority-not-authorized | fail | The FMCSA record shows operating authority is not authorized |
| authority-age | fail | Authority is under 90 days old (brand-new authority) |
| authority-age | warn | Authority is 90 to 364 days old |
| insurance-missing | fail | No BIPD insurance amount on the record, or it is 0 |
| insurance-low | fail | BIPD insurance is under 750,000 USD |
| insurance-expiring | warn | Insurance expires within 30 days, or has already expired |
| email-domain-mismatch | fail | The claimed email domain differs from the record email domain |
| email-free-provider | warn | The claimed email uses a free provider (Gmail, Yahoo, Outlook and similar) |
| phone-mismatch | warn | The claimed phone differs from the record phone, ignoring formatting and a leading country code 1 |
| state-mismatch | warn | The claimed state differs from the record state |
| name-mismatch | warn | The claimed legal name does not line up with the record legal name after ignoring case, punctuation and suffixes like Inc and LLC |
| contact-recently-changed | warn | Contact details on the record changed within the last 90 days |

## Permissions, and why each one exists

| Permission | Why |
| --- | --- |
| sidePanel | The vetting panel itself |
| storage | Saves the identifiers you clicked on a page, and your panel state, locally only |
| activeTab | Lets the badge flow act on the tab you are actually looking at, nothing more |
| scripting | Injects the conservative identifier scanner into a page only after you grant that site; in v1 the automatic badge ships for Gmail |
| host_permissions: mail.google.com | Runs the Gmail content script that spots USDOT and MC numbers |
| optional_host_permissions: dat.com, truckstop.com, 123loadboard.com, sylectus.com | Load-board origins you can grant later for board-specific scanners; nothing runs there until you grant one |

## Project layout

```text
manifest.json          MV3 manifest
index.html             Web demo (GitHub Pages), runs src/rules.js
src/
  rules.js             Pure rule engine, browser and Node compatible
  content.js           Gmail identifier scanner and badge
  sidepanel.html       Vetting panel markup and styles
  sidepanel.js         Panel logic, verdict rendering, CSV export
  popup.html           Toolbar popup
  popup.js             Opens the side panel
icons/                 Shield icons, 16, 48 and 128 px
tests/
  rules.test.js        Zero-dependency Node tests for the engine
```

## Run the tests

```bash
node tests/rules.test.js
```

The suite covers every rule, the verdict aggregation, phone and name normalization, free-provider detection and the CSV evidence format. It prints a pass and fail count and exits non-zero on failure.

## Roadmap

- DAT One content script with selectors for its carrier cards (see the good first issues).
- A factoring-company payment check rule.
- A watchlist: save vetted carriers locally and flag repeats.
- Firefox support notes and port.
- More load-board scanners, one origin at a time, always opt-in.

## License

MIT, see [LICENSE](LICENSE). Copyright (c) 2026 Amir Hussain.
