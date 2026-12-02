# GymStreaks website

The read-only product website for **gymstreaks.com**. React + TypeScript + Vite, prerendered into static HTML. No backend, login, database, browser storage, forms, analytics, or third-party font requests. The mobile app remains in `../frontend/`.

## Run and check

```bash
cd website
npm ci
npm run dev
npm run build
npm test
npm run preview
```

Node 22.12+ is recommended. `npm run build` type-checks, bundles the client, and renders each route at build time. `dist/` is the complete deployable website. There is **no server runtime**: the temporary SSR bundle is only a build tool and is removed after generation. Real HTML pages give legal pages and release notes working direct URLs without SPA rewrites.

## Where to change things

| File | Purpose |
| --- | --- |
| `src/content.ts` | Repository, domain, download URLs, contact email, release notes, SEO metadata |
| `src/App.tsx` | Shared navigation/footer and page components |
| `src/legal.ts` | Privacy policy and terms content |
| `src/styles.css` | Responsive styles, fonts, and print layout |
| `public/assets/` | Brand assets and app screenshots using generated sample data |
| `scripts/build.mjs` | Static rendering, canonical metadata, sitemap, robots.txt |
| `scripts/site.test.mjs` | Built-page, link, download, and metadata checks |
| `firebase.json` | Portable Firebase static hosting configuration |
| `.openai/hosting.json` | Sites project identity for the initial hosted site |

The browser does not call GitHub APIs. Download and release information is maintained as versioned content. Site screenshots show sample people, not a real person's training records.

## App releases

The app currently declares **1.0.0** in `../frontend/app.json`. The GitHub `latest-apk` tag is a **moving pre-release**, not an immutable semantic-version archive. Do not invent older releases or call a build 1.0.1 without actually versioning it.

For each real release:

1. Update the app version using the app's release process.
2. Publish an immutable GitHub release/tag and its build assets if historical APK downloads are needed. Do not rely on a moving `latest-apk` asset for archival downloads.
3. Add the new version, date, availability, and notes at the start of `releases` in `src/content.ts`. Keep older entries.
4. Update `site.releaseUrl` and `site.apkUrl`; set `site.playStoreUrl` only when the real Google Play listing exists.
5. Keep structured software metadata in `scripts/build.mjs` in sync with the current app version.
6. Build, test, and redeploy. No Firebase or API changes are required.

## Deploy to Firebase Hosting

Firebase Hosting fits this site and the owner's existing workflow. Use **Hosting**, not Firebase App Hosting or Cloud Functions; this output needs only static files.

```bash
cd website
npm ci
npm run build
npm test
firebase login
firebase projects:list
firebase use --add
firebase deploy --only hosting
```

Choose the intended Firebase project in `firebase use --add`; do not create or guess a production project ID. The checked-in `firebase.json` uses `dist/`, security headers, clean URLs, and a real 404 page. No catch-all SPA rewrite is needed. Test `/privacy/`, `/terms/`, `/releases/`, `/contribute/`, and an unknown URL after deployment.

### Connect the Hostinger domain

Keep registration and DNS at Hostinger; transferring the domain is unnecessary.

1. In Firebase Console → Hosting → Add custom domain, enter `gymstreaks.com`.
2. Add the **exact TXT ownership record** Firebase displays to Hostinger's DNS Zone Editor.
3. Add the **exact A/AAAA/CNAME records** Firebase gives for the chosen setup. DNS targets vary; do not copy a guessed IP from a tutorial. Remove only conflicting website records at the same host. Preserve mail/MX and other unrelated records.
4. Add `www.gymstreaks.com` and choose the intended redirect/canonical domain in Hosting.
5. Wait for DNS verification and automatic HTTPS provisioning. Test HTTPS and the canonical redirect.

The site is also portable to Sites, Cloudflare Pages, Netlify, GitHub Pages with a root custom domain, or another static host. A host must serve the generated subdirectory `index.html` files and `404.html` correctly. The initial Sites deployment uses its own public URL; a custom domain requires adding the DNS records returned for that deployment.

## Legal content and release checks

The text is grounded in the repository: Supabase accounts/cloud records, local auth/cache, optional Google sign-in, Expo Updates, user-initiated exports, photo-library saving, and account deletion. It distinguishes the read-only website from the account-backed app. It does not assert a jurisdiction, fixed provider-backup deadline, app-store listing, whole-repository license, security certification, or fully local app storage that has not been verified.

Before app-store submission or a production legal sign-off, the owner should:

- Maintain the configured **support/privacy email** in `src/content.ts` and test delivery after changing email providers. GitHub public issues must never be used to collect account or health details.
- Confirm the operating person/entity, applicable jurisdiction, actual deployed provider regions, retention arrangements, and any required privacy legal basis. Obtain review appropriate to the intended markets; these pages are not a compliance certification.
- Revisit the policy whenever permissions, providers, analytics, accounts, or data uses change. The current site includes no ad or analytics code.
- Resolve the app repository's license scope: currently `frontend/LICENSE` contains Expo's MIT notice; no root project license was found. Do not assume that notice alone licenses every project file. Do not remove existing notices.

Contributions: keep changes focused, run the build/tests, check phone and desktop widths, preserve accessible link/button names, avoid adding trackers or a backend without discussion, and include screenshots for UI changes. AI-assisted work is welcome; review and test what you submit.

## Assets and licenses

The flame/mascot were supplied by the app owner. Product screenshots were captured from the local app using its generated demo people. Exercise thumbnails inside those screenshots come from `yuhonas/free-exercise-db` (public domain/Unlicense, as credited by the app). Bricolage Grotesque and DM Sans are self-hosted; their license notices are included in `public/fonts/`. Do not strip them when updating fonts.
