# Contributing

Thanks for helping. LoadBoard Sentinel is deliberately small, so contributions are easy to review.

## Ground rules

- Zero dependencies and no build step. Plain JavaScript only, in the style of the file you are editing.
- Nothing may phone home. No network calls, no analytics, no remote assets. If a change needs a new permission, explain why in the pull request.
- The rule engine in src/rules.js must stay pure and loadable in Node. Browser-only code belongs in content.js, sidepanel.js or popup.js.
- New rules need tests. Run `node tests/rules.test.js` before opening a pull request and make sure it passes.
- Keep messages in findings plain and specific. A dispatcher under time pressure should understand a finding in one read.

## Good first issues

See [good-first-issues.md](good-first-issues.md) for seeded starter issues with acceptance criteria. Comment on an issue before starting so two people do not build the same thing.

## Testing a change by hand

1. Load the repo as an unpacked extension (see the README install steps).
2. Open the side panel and vet the fraud-pattern sample from the demo page fields: it should come back RED.
3. Open index.html in a browser and check the clean sample still returns GREEN.
