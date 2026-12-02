// Update distribution links here when Google Play is available. No API calls or
// credentials are needed: the site is rendered to static files at build time.
export const site = {
  name: "GymStreaks",
  origin: "https://gymstreaks.com",
  github: "https://github.com/NayakPenguin/GymStreaks",
  maintainer: "https://github.com/NayakPenguin",
  releaseUrl:
    "https://github.com/NayakPenguin/GymStreaks/releases/tag/latest-apk",
  apkUrl:
    "https://github.com/NayakPenguin/GymStreaks/releases/download/latest-apk/GymStreaks.apk",
  playStoreUrl: null as string | null,
  // Public support alias; delivery is forwarded to the owner’s designated inbox.
  contactEmail: "support@gymstreaks.com" as string | null,
  legalUpdated: "December 2, 2026",
};
export const releases = [
  {
    version: "1.0.0",
    date: "December 1, 2026",
    status: "Android preview",
    tag: "latest-apk",
    title: "A little less friction. A lot more progress.",
    intro:
      "The first chapter of GymStreaks: your plans, your training history, and a clearer view of how far you’ve come.",
    changes: [
      [
        "Plan your training",
        "Create and edit workout plans, log working and warm-up sets, add exercise notes, and use a rest timer.",
      ],
      [
        "See your progress",
        "Explore exercise history and personal records. Inspect the strength graph across Chest, Back, Arms, and Legs. Strength scoring is a preview.",
      ],
      [
        "Make room for consistency",
        "Count training days, record rest days, and browse activity by week or month.",
      ],
      [
        "Take your plans with you",
        "Export workout plans as JSON, Excel, or PDF. Import JSON plans and download a PDF of your progress.",
      ],
    ],
  },
];
export const routes = [
  "/",
  "/releases/",
  "/contribute/",
  "/privacy/",
  "/terms/",
  "/404/",
] as const;
export const pageMeta: Record<string, [string, string]> = {
  "/": [
    "GymStreaks — Show up. Get stronger.",
    "A minimal, open-source workout tracker. Plan your training, log your sets, and see your strength grow. Download the Android preview on GitHub.",
  ],
  "/releases/": [
    "Releases — GymStreaks",
    "What’s new in GymStreaks. Follow app versions, Android builds, and release notes.",
  ],
  "/contribute/": [
    "Build with us — GymStreaks",
    "Help build a simpler workout tracker. Contribute code, report bugs, improve design, or use your favorite AI coding tools.",
  ],
  "/privacy/": [
    "Privacy policy — GymStreaks",
    "How the GymStreaks website and mobile app handle information, storage, exports, and account deletion.",
  ],
  "/terms/": [
    "Terms of use — GymStreaks",
    "Terms for using the GymStreaks website, mobile app, and open-source project.",
  ],
  "/404/": [
    "Page not found — GymStreaks",
    "This page isn’t here. Return to GymStreaks.",
  ],
};
