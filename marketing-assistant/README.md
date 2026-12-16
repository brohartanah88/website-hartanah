# Group Marketing Assistant

A mobile-first Progressive Web App (PWA) for a Malaysian real estate negotiator. It helps you prepare property ads and work through a posting queue across the Facebook Groups you've joined, all from an Android phone.

The built app lives in [`../app/`](../app/) and is served by GitHub Pages at:

**`https://brohartanah88.github.io/website-hartanah/app/`** (once this branch is merged into the branch GitHub Pages publishes)

---

## Why it doesn't post for you

Meta shut down the Facebook Groups API and the `publish_to_groups` permission in April 2024. No legitimate app can post into a group on your behalf any more. This app therefore uses a **compliant, semi-automated workflow**:

| The app does | You do (inside Facebook) |
| --- | --- |
| Stores your ad text, photos and videos | Paste the text |
| Copies the text to the clipboard | Attach the photos from your gallery |
| Opens the right group in the Facebook app | Tap **Post** |
| Tracks published / skipped / failed / pending | Tap **Mark as published** back in the app |
| Reminds you when the pacing interval ends | |

It never asks for your Facebook password or tokens. It never reads or scrapes Facebook, never clicks anything in Facebook, and never hides any automation. The pacing interval is a workflow reminder for you, not a way to evade spam detection.

---

## Install on your Android phone

1. Open the link above in **Chrome for Android**.
2. Tap **Install** on the dashboard banner, or Chrome menu **⋮** → **Add to Home screen** / **Install app**.
3. Launch **Group Marketing** from your Home Screen. It opens full-screen like a normal app and works offline.

All data stays **on your phone** (IndexedDB). Use **Settings → Backup & data → Export** before changing phones or clearing Chrome data.

## Daily workflow

1. **Groups**: add the groups you've joined (one at a time, or paste a list: `Name | URL | Location`). In the Facebook app: open the group → **Share** → **Copy link**.
2. **Create Post**: write the ad (templates, emoji bar, character counter, autosave) and add photos and videos from your gallery or camera. Check it in **Preview**.
3. **Create new campaign** (6 steps): pick the post → choose media → select groups → arrange the order → set pacing (5/10/15/30 min or custom) → review → **START CAMPAIGN**.
4. START copies your text and opens group 1 in the Facebook app. Paste, attach photos, post.
5. Come back to the app. It shows **"Welcome back! Did you publish…?"** Tap **MARK AS PUBLISHED**, **Skip** or **Failed** (with a reason).
6. The countdown runs. When it ends you get a sound, vibration and an optional notification, and the next group is ready. Use **Go now** to continue early, or **Pause**, **Resume** and **Cancel** at any time.
7. **History**: see every campaign's results, re-open one, or **Reuse** its copy, media and group order for a new campaign.

The queue only moves forward when you confirm a task. Retry any failed or skipped group from the queue. Retried groups go to the end of the queue so the one you're working on isn't interrupted.

---

## Architecture

```
marketing-assistant/            source (React 19 + TypeScript + Tailwind CSS 4, built with Vite)
├── src/
│   ├── lib/
│   │   ├── campaign.ts         pure queue logic (start / complete / pause / resume / retry / cancel / duplicate)
│   │   ├── campaign.test.ts    unit tests (vitest)
│   │   ├── db.ts               IndexedDB (via `idb`): groups, posts, templates, campaigns, media, blobs, settings
│   │   ├── store.tsx           React context; loads everything at start, writes through to IndexedDB
│   │   ├── util.ts             Facebook URL normalisation, Android intent links, clipboard, formatting
│   │   ├── alerts.ts           sound, vibration, notifications when a pacing interval ends
│   │   ├── backup.ts           JSON export/import (optionally including media)
│   │   ├── install.ts          "Add to Home screen" prompt
│   │   └── router.ts           tiny hash router (works from any sub-folder)
│   ├── components/             UI kit, bottom navigation, media upload/preview, post preview
│   └── pages/                  Dashboard, Groups, Posts, PostEditor, CampaignWizard, CampaignRunner, Campaigns, History, Settings
├── e2e/mobile.e2e.cjs          end-to-end test on an emulated Pixel 7 (Playwright)
└── vite.config.ts              PWA manifest + service worker (vite-plugin-pwa / Workbox)
../app/                         production build, committed so GitHub Pages can serve it without a build step
```

How the key features work:

- **Persistence.** Every change is written to IndexedDB immediately. Photos and videos are stored as Blobs, not uploaded anywhere. The app asks Chrome for persistent storage so data isn't evicted.
- **Timer.** A campaign stores `waitUntil` as a timestamp, not a running counter. Closing the app, locking the phone or reloading never loses progress. Pausing stores the remaining time.
- **Opening groups.** On Android the app uses a Chrome `intent://` link with `package=com.facebook.katana` (or `com.facebook.lite`) and a `browser_fallback_url`. The group opens in the Facebook app when installed, otherwise in Chrome. Settings → **Browser** always uses a normal new tab.
- **Clipboard.** Uses `navigator.clipboard.writeText`, with a fallback for older WebViews.
- **Media in Facebook.** A web page can't attach files inside the Facebook app. Your photos are already in your gallery, so pick them in Facebook's photo picker. **Share media** (Android share sheet) and **Save to phone** are there for photos that aren't.
- **Offline.** The Workbox service worker precaches the whole app shell.

### Known limitations

- **Reminders while the app is closed.** A web app can't wake itself after Android has fully closed it; that would need a push server. Your countdown is always correct when you reopen the app. While the app is open or recently backgrounded, you get a sound, vibration and an optional notification. The screen is kept awake during a countdown.
- **Opening a specific group in the app.** Depends on the Facebook app version accepting the link. If it ever opens the Facebook home feed instead, switch Settings → Opening Facebook Groups → **Browser**.
- **Data lives on one device.** Use Export/Import to move it.

---

## Run locally (developers)

Requires Node.js 20+.

```bash
cd marketing-assistant
npm install
npm run dev        # http://localhost:5173 (also reachable from a phone on the same Wi-Fi)
npm test           # unit tests for the campaign queue
npm run build      # type-check + production build into ../app
npm run e2e        # full mobile workflow test against ../app (needs Playwright + Chromium)
npm run icons      # re-render PNG icons from public/icons/favicon.svg
```

After changing the source, run `npm run build` and commit the updated `app/` folder. GitHub Pages serves it as is.
