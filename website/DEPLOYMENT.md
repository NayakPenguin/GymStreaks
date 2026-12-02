# Production deployment

The website is deployed to Firebase Hosting project `gymstreaks-27688` on the Spark plan.

- Production: https://gymstreaks.com/
- Firebase URL: https://gymstreaks-27688.web.app/
- Domain registrar and DNS: Hostinger
- Verified: Firebase reports HOST_ACTIVE, OWNERSHIP_ACTIVE, CERT_ACTIVE; the production homepage loads over HTTPS.

## Current DNS

| Type | Host | Value | TTL |
| --- | --- | --- | --- |
| A | @ | 199.36.158.100 | 300 |
| TXT | @ | hosting-site=gymstreaks-27688 | 300 |

The former parking A record (2.57.91.91) was replaced. Existing email-related DNS records were preserved. Firebase validated its certificate through HTTP; no additional ACME TXT record was needed. The existing www CNAME is preserved, but www has not been separately registered as a Firebase domain or verified.

## Redeploy

```bash
cd website
npm ci
npm run build
npm test
firebase deploy --only hosting --project gymstreaks-27688
```

The previous Sites URL remains an alternate deployment, but its earlier domain-verification instructions are superseded. Do not apply its A records to this domain.

## Support email

support@gymstreaks.com is configured as an ImprovMX free forwarding alias to the owner-designated Gmail inbox. This is receive-only forwarding, not a paid mailbox or outbound SMTP service. Authoritative DNS was verified; end-to-end delivery into Gmail has not yet been confirmed.

| Type | Host | Value | Priority | TTL |
| --- | --- | --- | --- | --- |
| MX | @ | mx1.improvmx.com | 10 | 300 |
| MX | @ | mx2.improvmx.com | 20 | 300 |
| TXT | @ | v=spf1 include:spf.improvmx.com ~all | — | 300 |

No existing Firebase, Resend, or DMARC records were removed. The website publishes only the support alias, not the destination inbox. Before app-store legal sign-off, review the operating details in the legal pages.
