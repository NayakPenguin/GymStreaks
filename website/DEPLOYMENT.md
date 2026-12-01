# Current website deployment

Published: December 1, 2026. Public, read-only, no website login.

- Live URL: https://gymstreaks.abuzzblanket.chatgpt.site
- Custom domain: https://gymstreaks.com (awaiting Hostinger DNS verification)
- Hosting: Sites / static deployment
- Site project: `appgprj_6b0f0b75a51081918bb25e830f0f5cb9`
- Initial saved site version: 1 (separate from app version 1.0.0)

## Connect gymstreaks.com in Hostinger

Open Hostinger → Domains → gymstreaks.com → DNS / DNS Zone Editor. Add the records below, returned by the hosting service for this exact domain. TTL can stay at the provider default.

| Type | Name / host | Value / points to |
| --- | --- | --- |
| A | @ | 162.159.143.30 |
| A | @ | 172.66.3.26 |
| TXT | _openai-site-verification | openai-site-verification=u-H6IiBv1c8hZb7qexwS3rUx7i0uBPHtjxh_6vdvTPs |
| TXT | _cf-custom-hostname | 71ee905b-09a7-4719-a939-677d61c6bb50 |

Hostinger usually appends the domain to the Name field, so use the short names in the table. Preserve all unrelated records, especially MX/email records. Existing A/AAAA records for the apex that point to a previous web host can conflict; change only the website records you intend to replace. Do not change nameservers or disable domain protections.

The hosting service will verify DNS and provision HTTPS. The domain is not live merely because it has been registered with the host; wait for validation and test https://gymstreaks.com. The `www` hostname has not been attached; add it separately if wanted. Do not point a single domain to Firebase and Sites simultaneously.

## Alternative: Firebase

For a GitHub-centered production workflow, Firebase Hosting is also a good fit and the configuration is ready. See README.md. Deploy `dist/` with the owner's chosen Firebase project, then use Firebase's own DNS records instead of those above. The current session could not list Firebase projects because no usable Firebase authorization was available, so no Firebase project or production deployment was created.

## Remaining owner details

- Set an approved private support/privacy email in `src/content.ts` before app-store legal sign-off. Do not solicit personal information in public GitHub issues.
- Review legal text against the actual operating identity, markets, provider deployment, and retention policy. The site documents the current implementation; it does not certify legal compliance.
- Add the real Google Play URL when published. For now the Android download goes to the verified official GitHub preview release.
