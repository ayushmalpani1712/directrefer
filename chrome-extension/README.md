# DirectRefer Chrome Extension

When you open a job on LinkedIn or Naukri, a small panel shows how many DirectRefer professionals at that company are open to referral requests. It links to the company's DirectRefer page.

It only counts professionals who chose to appear in search (`show_on_find`) and are open to referrals (`open_for_referrals`).

## Setup

1. Copy `config.example.js` to `config.js` and fill in the Supabase project URL and anon key. `config.js` is git-ignored.
2. Open `chrome://extensions`, turn on **Developer mode**, click **Load unpacked**, and choose this folder.

The extension reads `profiles_professional` with the anon key, the same read the site's sitemap build uses.

## Test

```
npx playwright test -c playwright.extension.config.ts
```

The test loads the unpacked extension in Chromium with a stub Supabase and a stub job page. It checks:
- the panel appears with the right count and link;
- a company name containing HTML is shown as text;
- the manifest's files and icons exist.

## Files

```
manifest.json      Manifest V3; loads config.js before content.js
config.example.js  Template for config.js
content.js         Detects the company on job pages and shows the panel
content.css        Panel styles
popup.html/js      Toolbar popup
background.js      Service worker
icons/             16, 32, 48 and 128 px icons from the site's app icon
```

## Privacy

- Reads only the company name on job pages.
- Sends only that name to DirectRefer's database to get a count.
- Stores nothing except whether you hid the panel.
