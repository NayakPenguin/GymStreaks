export type LegalSection = {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
};
export const privacy: LegalSection[] = [
  {
    id: "overview",
    title: "A simple distinction",
    paragraphs: [
      "This policy covers the GymStreaks information website and the GymStreaks mobile app maintained through the NayakPenguin/GymStreaks GitHub project. The website is read-only: you do not need an account, and there are no forms for submitting workouts or body measurements here. The mobile app has separate account and workout features.",
      "We describe the current implementation rather than promise that all information stays on your phone. Signed-in app data is stored using Supabase, and a local copy helps the app retain your session and display saved information.",
    ],
  },
  {
    id: "website",
    title: "When you visit this website",
    paragraphs: [
      "This website does not include advertising trackers, product analytics, embedded social feeds, or a newsletter form. Fonts and product screenshots are served with the site. We do not set application cookies or store a visitor profile in your browser.",
      "The hosting provider still receives the information needed to serve and protect a website, such as your IP address, requested URL, browser information, and request time. Operational logs may be retained by that provider. Visiting GitHub, Google Play when available, or another external link is subject to that service’s own policies.",
    ],
  },
  {
    id: "app-data",
    title: "Information you add in the app",
    paragraphs: [
      "If you create an account or use the signed-in app, the information processed can include:",
    ],
    bullets: [
      "Account information, such as your email, display name, authentication details, and Google account information if you choose Google sign-in.",
      "Profile details you provide, including age or date of birth, gender, weight, height, experience, and measurement preferences.",
      "Workout plans, exercise notes, draft and completed workouts, set types, loads, repetitions, durations, dates, and rest days.",
      "Historical body measurements and calculated training statistics, personal records, and strength estimates.",
    ],
  },
  {
    id: "purpose",
    title: "Why this information is used",
    paragraphs: [
      "Account information is used to authenticate you and keep your saved records associated with your account. Training and profile information is used to save plans, resume drafts, display your history, calculate estimates, and generate the exports you request.",
      "We do not integrate advertising or product-analytics SDKs in this version. We do not sell your workout records or use them for targeted advertising. Depending on where you live, processing may rely on providing the service you request, your choices or consent for optional features, and legitimate interests in operating and securing the service. Any additional legal basis required for sensitive information must be addressed under the rules applicable to you.",
    ],
  },
  {
    id: "services",
    title: "Storage and service providers",
    paragraphs: [
      "Supabase provides account authentication and database storage for signed-in use. Google processes information if you choose its sign-in option. Expo delivers app updates and may process technical information involved in checking for and delivering an update. Hosting, authentication, and update providers may process operational logs under their own terms. Support messages sent to support@gymstreaks.com are forwarded by ImprovMX to the project’s Gmail inbox, so ImprovMX and Google process those messages. Include only information needed to resolve your request.",
      "The app keeps authentication and per-account cached data in local device or browser storage. This is not a promise that local storage is encrypted. Cloud providers may process information in countries other than where you live; applicable safeguards depend on the deployed services and their arrangements.",
      "The development demo uses generated sample people. Those sample fixtures are separate from signed-in accounts and are not uploaded as your fitness history.",
    ],
  },
  {
    id: "sharing",
    title: "Exports, permissions, and your choices",
    paragraphs: [
      "Sharing and exporting are initiated by you. Exported plans and progress reports can include information about your training and profile. Files are generated on your device and passed to your browser download flow or operating system’s save/share tools. Imported plans are saved to your account when you use a connected account.",
      "The app requests photo-library permission when you choose to save a workout-summary image. You can decline optional permissions or change them in device settings. Exercise links and links stored in notes open external services when selected. We do not request location, contacts, or camera access for the current workout features.",
      "Once you send a report to someone else or save it outside the app, that copy is under your or the recipient’s control. Deleting your account does not delete files you have already exported or shared.",
    ],
  },
  {
    id: "retention",
    title: "Retention and account deletion",
    paragraphs: [
      "Signed-in records are retained while your account is used to provide the service, until you remove them or request account deletion, subject to necessary security, legal, and recovery requirements. We do not publish a fixed backup or operational-log retention period.",
      "In the mobile app, open Profile and choose Delete Account to request removal of the account and its associated records from the active service. Signing out clears the account snapshot used by the app. Provider backups and operational logs may remain for the provider’s retention period. Uninstalling the app alone does not delete a cloud account.",
    ],
  },
  {
    id: "rights",
    title: "Access, correction, and privacy requests",
    paragraphs: [
      "You can edit profile measurements and plans in the app and use its available export tools. Depending on your location, you may also have rights to access, correct, delete, restrict, object to processing, withdraw optional consent, or receive a portable copy of personal information. You may raise a complaint with the relevant privacy authority.",
      "For a request you cannot complete in the app, contact the project maintainer through the contact route below. Do not put health information, passwords, exported reports, or account identifiers in a public GitHub issue. Use the support email listed below for private requests. Identity may need to be verified before an account-specific request is actioned.",
    ],
  },
  {
    id: "security",
    title: "Security and younger users",
    paragraphs: [
      "We use service-provided authentication and account-scoped database access rules. No application, storage system, or network can be guaranteed completely secure. Keep your device and credentials protected and install builds from the official project links.",
      "GymStreaks is not directed to children under 13. If your local law requires an older minimum age or parental permission for using an account-based fitness service, that rule applies. Contact the maintainer if you believe a child has provided personal information inappropriately.",
    ],
  },
  {
    id: "changes",
    title: "Changes to this policy",
    paragraphs: [
      "We may update this policy as the app, website, providers, or legal obligations change. The date at the top identifies the current policy. Material changes should be made clear before new uses of personal information begin.",
    ],
  },
];
export const terms: LegalSection[] = [
  {
    id: "agreement",
    title: "About these terms",
    paragraphs: [
      "These terms apply to the GymStreaks website and mobile app provided through the NayakPenguin/GymStreaks project. They explain the conditions for using the service. If you do not agree, do not use the service. These terms do not replace licenses that apply to open-source code or other included materials.",
      "GymStreaks is a community-developed project. It uses AI-assisted development, with human review and testing as part of contributing. That development approach does not make its workout suggestions or calculations professional advice.",
    ],
  },
  {
    id: "fitness",
    title: "Train with your own judgment",
    paragraphs: [
      "GymStreaks is a workout log and information tool. It is not a medical device, healthcare service, diagnosis, treatment plan, or substitute for a qualified coach or medical professional. Strength scores, estimated one-rep maxes, and suggested loads are estimates. Preview or experimental features may change as calculations improve.",
      "Choose exercises and loads appropriate to your ability. Stop if you experience pain, dizziness, or other concerning symptoms, and seek appropriate professional help. You remain responsible for your training environment, equipment, technique, and decisions. No specific strength, fitness, or health result is guaranteed.",
    ],
  },
  {
    id: "accounts",
    title: "Accounts and eligibility",
    paragraphs: [
      "You do not need an account to read this website. The mobile app may require an account to save and synchronize personal records. Provide information you are entitled to use, protect your sign-in credentials, and do not use another person’s account without permission.",
      "The service is not intended for children under 13. Meet any higher minimum age or permission requirement in your country. Notify the maintainer if you believe your account has been accessed without authorization.",
    ],
  },
  {
    id: "use",
    title: "Use the service respectfully",
    paragraphs: [
      "Use GymStreaks for lawful purposes. Do not attempt to access another user’s records, bypass account controls, disrupt the hosted service, introduce malware, or upload material you do not have the right to use.",
      "Open-source inspection, local experimentation, and responsible reporting of bugs are welcome. Testing against someone else’s account or production data without permission is not. Report security concerns privately rather than posting exploit details or personal data in public issues.",
    ],
  },
  {
    id: "your-records",
    title: "Your records and shared files",
    paragraphs: [
      "You retain the rights you have in the workout records, notes, and other content you provide. You authorize the processing necessary to store and display those records and generate the features you request, as explained in the privacy policy.",
      "Keep copies of important records. Exports can contain personal details; check their contents and recipients before sharing. You are responsible for files you import and for any third-party content you link to. Removing your account cannot recall copies already downloaded or sent to others.",
    ],
  },
  {
    id: "opensource",
    title: "Open source and contributions",
    paragraphs: [
      "The project source is available on GitHub. Rights to copy, modify, redistribute, or use code are determined by the applicable license notices for that code and its dependencies. These terms do not remove rights granted by those licenses. Images, fonts, names, and other assets can have separate notices.",
      "If you contribute, follow the repository’s contribution guidance, describe your changes, test them, and ensure you have permission to submit them. AI-assisted contributions are welcome; contributors remain responsible for correctness, privacy, security, and third-party rights. Public issues and pull requests are visible to others.",
    ],
  },
  {
    id: "downloads",
    title: "Downloads and third-party services",
    paragraphs: [
      "Use the official links on this site or in the project repository. The Android build currently linked from GitHub is a preview release. It may contain bugs, and a moving “latest” download can be replaced by a newer build. App-store availability, installation requirements, and platform terms may differ.",
      "GitHub, Supabase, Google, Expo, and your device platform provide separate services under their own terms. We do not control their availability or third-party websites linked from the app.",
    ],
  },
  {
    id: "availability",
    title: "Changes and availability",
    paragraphs: [
      "Features, formulas, builds, and availability may change. We may fix bugs, update the service, or limit access to address abuse or security issues. Reasonable notice should be provided where practical for significant service changes.",
      "Community development does not include a promise of uninterrupted availability, a support response time, continued compatibility with every device, or a particular future feature. You may stop using the service and request account deletion at any time.",
    ],
  },
  {
    id: "liability",
    title: "Warranties and responsibility",
    paragraphs: [
      "To the extent permitted by applicable law, the service is provided “as is” and “as available,” without additional warranties about accuracy, reliability, availability, or fitness for a particular purpose. Keep independent backups of records that matter to you.",
      "To the extent permitted by applicable law, the maintainers are not responsible for indirect or consequential losses arising from use of the service, interrupted access, or lost records. Nothing in these terms excludes liability that cannot lawfully be excluded, including mandatory consumer rights or liability for fraud, gross negligence, or injury where applicable law prevents exclusion.",
    ],
  },
  {
    id: "law",
    title: "Your rights and resolving concerns",
    paragraphs: [
      "Mandatory consumer and privacy protections that apply where you live remain in effect. These terms do not require you to waive them, accept mandatory arbitration, or give up access to a competent court.",
      "Contact the project maintainer first if you have a concern so it can be understood and, where possible, resolved. A governing-law clause or exclusive jurisdiction is not specified here because the project has not provided a verified operating legal entity or jurisdiction.",
    ],
  },
  {
    id: "updates",
    title: "Updates to the terms",
    paragraphs: [
      "The date at the top shows when these terms were last updated. Changes apply prospectively, subject to notice and consent requirements under applicable law. A current copy will remain available on this website.",
    ],
  },
];
