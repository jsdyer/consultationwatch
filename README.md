# Consultation Watch

Find federal consultations by subject, department and deadline, then open the participation or published report link. [Open Consultation Watch](https://coolcode.ca/consultationwatch/) · [Saved results](https://coolcode.ca/consultationwatch/results/)

Filter searches by dates you can add to a calendar, or the 30 days starting today (UTC). Both views use the same eligibility checks as the calendar export and put the earliest deadlines first. The URL keeps the deadline filter. Calendar selections stay in this tab until you reload.

<!-- coolcode:guide -->
Choose a topic with a match count in the selected status. If a subject such as plastic has no open records, follow the link to search across statuses, including closed consultations. Deadlines and participation status come from departments. An open flag with a past deadline has a separate listing. A blank report field means the department supplied no publication status. Select eligible deadlines across search results to download an all-day calendar with department links. Confirm that submissions are still accepted on the department’s page.
<!-- /coolcode:guide -->

## Data and interpretation

Departmental records in the Privy Council Office consultation register. Each result identifies the edition. Published landing pages contain actual rows and summaries in HTML. The browser downloads the selected group and filters it locally. No search terms are sent to providers. Choosing an official source link opens the provider website.

- [Open Government consultation register](https://open.canada.ca/data/en/dataset/7c03f039-3753-4093-af60-74b0f7b2385d)

## Deadline calendar

Use **Include in calendar** to collect deadlines across result pages and filters, then choose a reminder and download the local ICS file. Choosing another topic keeps the list in the same tab. Reloading clears it. Only records listed as accepting input with department and registration details, a valid non-past deadline, a compatible start date (if present) and a direct HTTPS Canada.ca or GC.ca participation link qualify. Already published reports are held for review. The page checks dates against the register and the UTC current day again on export. Off-domain links may still lead to valid consultations but need individual review.

Events use the department and registration number as a stable identity. Each includes the register check date, export date and source link. These are all-day reminders. Check the department’s current cutoff and time zone before submitting. No selection is uploaded. Your calendar app may sync an imported file, ignore alerts or duplicate repeated imports. An import never updates automatically. Recheck the register and replace the calendar if dates change.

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
