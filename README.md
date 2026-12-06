# Consultation Watch

Find federal consultations by subject, department and deadline, then open the participation or published report link. [Open Consultation Watch](https://coolcode.ca/consultationwatch/) · [Saved results](https://coolcode.ca/consultationwatch/results/)

<!-- coolcode:guide -->
Choose a topic with a match count in the selected status. If a subject such as plastic has no open records, follow the link to search across statuses, including closed consultations. Deadlines and participation status come from departments. An open flag with a past deadline has a separate listing. A blank report field means the department supplied no publication status. Confirm that submissions are still accepted on the department’s page.
<!-- /coolcode:guide -->

## Data and interpretation

Departmental records in the Privy Council Office consultation register. Each result identifies the edition. Published landing pages contain actual rows and summaries in HTML. The browser downloads the selected group and filters it locally. No search terms are sent to providers. Choosing an official source link opens the provider website.

- [Open Government consultation register](https://open.canada.ca/data/en/dataset/7c03f039-3753-4093-af60-74b0f7b2385d)

## Expand or customize

Edit `web/config.json` to set the default group, add a saved search to `pages`, or update a source under `inputs`. Edit `topics` in the same file to prioritize subjects. Suggestions are counted in the loaded status, ignore department and report filters, and fall back to words from real titles. Search accepts terms beyond the examples. A saved search must match a real record before publication. The source adapter in `scripts/refresh.py` defines units and reporting periods. The optional `COOLCODE_SOURCE_CACHE` directory can contain previously downloaded original inputs under the filenames used by the adapter.

## Refresh and publish

Use Python 3.12 and Node 22 or later. Run from the repository root.

```sh
python3 scripts/refresh.py
node --test tests/*.test.mjs
python3 -m unittest discover -s tests -v
python3 scripts/build.py
python3 -m http.server 8000 --directory dist
```

Install `tests/browser-requirements.txt` and Playwright Chromium to run `python3 tests/browser_smoke.py`. Set `CHROMIUM_PATH` to use an installed Chromium. Enable GitHub Pages with **GitHub Actions** as the publishing source. The Pages workflow builds the checked-in capture on pushes to main. Scheduled and manual runs fetch the sources, validate the records, test the site, save the good capture and publish it. The refresh schedule is `17 9 * * *` UTC. A failed fetch or validation stops publication. No API key is required.
