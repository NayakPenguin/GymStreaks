import { useState } from "react";
import type { ReactNode } from "react";
import { pageMeta, releases, site } from "./content";
import { privacy, terms } from "./legal";
import type { LegalSection } from "./legal";

type IconName =
  | "github"
  | "download"
  | "check"
  | "log"
  | "chart"
  | "code"
  | "file"
  | "heart";
function Icon({ name, size = 20 }: { name: IconName; size?: number }) {
  const paths: Record<IconName, ReactNode> = {
    github: (
      <>
        <path
          d="M9 19c-4.3 1.3-4.3-2.2-6-2.7M15 22v-3.9c0-1.1-.4-1.9-1-2.4 3.3-.4 6.7-1.6 6.7-7.2 0-1.6-.5-2.9-1.5-3.9.2-.4.7-1.9-.1-3.8 0 0-1.2-.4-4 1.5a13 13 0 0 0-7.2 0C5.1.4 3.9.8 3.9.8c-.8 1.9-.3 3.4-.1 3.8-1 1-1.5 2.3-1.5 3.9 0 5.6 3.4 6.8 6.7 7.2-.5.4-1 1.2-1 2.4V22"
          transform="translate(1 0) scale(.95)"
        />
      </>
    ),
    download: (
      <>
        <path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    log: (
      <>
        <path d="M7 4h13v17H4V4h3M8 2v5h8V2zM8 12h8M8 16h5" />
      </>
    ),
    chart: (
      <>
        <path d="M4 3v17h17M7 15l4-5 4 2 5-7" />
      </>
    ),
    code: <path d="m7 6-5 6 5 6m10-12 5 6-5 6M14 3l-4 18" />,
    file: <path d="M14 2H5v20h14V7l-5-5v6h5M8 13h8M8 17h6" />,
    heart: (
      <path d="M20 5c-3-3-6-1-8 1-2-2-5-4-8-1-4 5 1 10 8 15 7-5 12-10 8-15Z" />
    ),
  };
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  );
}
function Brand() {
  return (
    <a className="brand" href="/" aria-label="GymStreaks home">
      <span className="brand-mark" aria-hidden="true" />
      GymStreaks<span className="brand-period">.</span>
    </a>
  );
}
function External({
  href,
  children,
  className = "",
}: {
  href: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <a
      href={href}
      className={className}
      target="_blank"
      rel="noopener noreferrer"
    >
      {children}
    </a>
  );
}
function Header({ path }: { path: string }) {
  const links = (
    <>
      <a href="/#features">The app</a>
      <a
        href="/contribute/"
        aria-current={path === "/contribute/" ? "page" : undefined}
      >
        Open source
      </a>
      <a
        href="/releases/"
        aria-current={path === "/releases/" ? "page" : undefined}
      >
        Releases
      </a>
      <External href={site.github}>
        <Icon name="github" size={18} />
        GitHub
      </External>
    </>
  );
  return (
    <header className="header wrap">
      <Brand />
      <nav className="desktop-nav" aria-label="Main navigation">
        {links}
      </nav>
      <a className="button button-small header-download" href="/#download">
        Get the app
      </a>
      <details className="mobile-menu">
        <summary>Menu</summary>
        <nav aria-label="Mobile navigation">
          {links}
          <a href="/#download">Get the app</a>
        </nav>
      </details>
    </header>
  );
}
function Footer() {
  return (
    <footer className="footer wrap">
      <div className="footer-top">
        <div>
          <Brand />
          <p>
            A little more consistency.
            <br />A lot more you.
          </p>
        </div>
        <div className="footer-links">
          <div>
            <span>THE APP</span>
            <a href="/#download">Download</a>
            <a href="/#features">Features</a>
            <a href="/releases/">Release history</a>
          </div>
          <div>
            <span>THE PROJECT</span>
            <a href="/contribute/">Contribute</a>
            <External href={site.github}>GitHub repository</External>
            <External href={site.maintainer}>Project maintainer</External>
          </div>
          <div>
            <span>THE DETAILS</span>
            <a href="/privacy/">Privacy policy</a>
            <a href="/terms/">Terms of use</a>
            <a href="/contribute/#support">Help & support</a>
          </div>
        </div>
      </div>
      <div className="footer-bottom">
        <span>© 2026 GymStreaks contributors</span>
        <span>Open source. Vibe coded. Built to keep things simple.</span>
        <a href="/releases/">App v{releases[0].version}</a>
      </div>
    </footer>
  );
}
function Phone({ view, className = "" }: { view: string; className?: string }) {
  return (
    <div className={`phone ${className}`}>
      <div className="phone-camera" />
      <img
        src={`/assets/app-${view}.jpg`}
        alt={`GymStreaks ${view} screen with sample training data`}
        width="390"
        height="809"
        loading={className.includes("hero-phone") ? "eager" : "lazy"}
      />
    </div>
  );
}
const previews = [
  {
    id: "home",
    title: "Show up",
    text: "Your training days, rest days, and next workout. A little perspective before you lift.",
  },
  {
    id: "workouts",
    title: "Make it yours",
    text: "Plans you can edit. Sets you can log. Your training, exactly how you like it.",
  },
  {
    id: "progress",
    title: "See it add up",
    text: "Follow your strength over time, revisit past sessions, and notice the progress you might have missed.",
  },
];
function Home() {
  const [view, setView] = useState("progress");
  return (
    <>
      <section className="hero wrap">
        <div className="hero-copy">
          <a className="release-pill" href="/releases/">
            <span className="pill-dot" />v{releases[0].version} · Built in the
            open
          </a>
          <h1>
            Show up.
            <br />
            Get stronger.
            <br />
            <span>Keep going.</span>
          </h1>
          <p className="hero-description">
            A simple home for your workouts and the progress that follows. Less
            tapping. More training.
          </p>
          <div className="hero-actions">
            <a href="#download" className="button">
              <Icon name="download" />
              Get GymStreaks
            </a>
            <External className="button button-quiet" href={site.github}>
              <Icon name="github" />
              View source
            </External>
          </div>
          <p className="hero-note">
            Android preview on GitHub · Google Play coming soon
          </p>
          <div className="hero-values">
            <span>
              <Icon name="check" size={16} />
              Minimal by design
            </span>
            <span>
              <Icon name="check" size={16} />
              Open source
            </span>
            <span>
              <Icon name="check" size={16} />
              Built with the community
            </span>
          </div>
        </div>
        <div className="hero-visual">
          <div className="visual-grid" />
          <span className="visual-caption">SMALL STEPS. VISIBLE PROGRESS.</span>
          <div className="phone-pair">
            <Phone view="home" className="back-phone" />
            <Phone view="progress" className="hero-phone" />
          </div>
          <div className="floating-note">
            <img src="/assets/mascot.png" alt="" width="55" height="55" />
            <div>
              <strong>Every session counts.</strong>
              <span>Even the ordinary ones.</span>
            </div>
          </div>
          <span className="sample-caption">
            Actual app screens · Sample data
          </span>
        </div>
      </section>
      <div className="manifesto-strip">
        <div className="wrap">
          <span>YOUR PLANS.</span>
          <span>YOUR PACE.</span>
          <span>YOUR PROGRESS.</span>
          <span>OUR OPEN SOURCE.</span>
        </div>
      </div>
      <section className="section wrap features" id="features">
        <div className="section-intro">
          <p className="eyebrow">JUST WHAT YOU CAME FOR</p>
          <h2>
            A workout tracker.
            <br />
            With room to breathe.
          </h2>
          <p>
            Build a plan, do the work, see how far you’ve come. We keep the app
            focused on that little loop.
          </p>
        </div>
        <div className="feature-grid">
          <article>
            <span className="icon-tile">
              <Icon name="log" size={25} />
            </span>
            <h3>Make a plan. Then lift.</h3>
            <p>
              Build your workouts, log weights and reps, add notes, and take
              your rest. Your last session is a tap away.
            </p>
            <span className="feature-detail">
              Plans · Sets · Notes · Rest timer
            </span>
          </article>
          <article>
            <span className="icon-tile">
              <Icon name="chart" size={25} />
            </span>
            <h3>Progress you can see.</h3>
            <p>
              Follow your strength graph, explore exercise history, and keep an
              eye on personal records.
            </p>
            <span className="feature-detail">
              Strength trends · History · PRs
            </span>
          </article>
          <article>
            <span className="icon-tile">
              <Icon name="file" size={25} />
            </span>
            <h3>Take your work with you.</h3>
            <p>
              Export plans as JSON, Excel, or PDF. Import a JSON plan, or save a
              PDF of your progress.
            </p>
            <span className="feature-detail">
              Import · Export · Progress reports
            </span>
          </article>
        </div>
      </section>
      <section className="showcase section" id="inside">
        <div className="wrap showcase-layout">
          <div className="showcase-copy">
            <p className="eyebrow">A LOOK INSIDE</p>
            <h2>
              Made for the
              <br />
              in-between sets.
            </h2>
            <p>
              Clear numbers. Familiar controls. The things you need, where you
              expect them.
            </p>
            <div
              className="preview-tabs"
              role="tablist"
              aria-label="App screen preview"
            >
              {previews.map((p) => (
                <button
                  key={p.id}
                  role="tab"
                  id={`tab-${p.id}`}
                  aria-selected={view === p.id}
                  aria-controls="screen-preview"
                  onClick={() => setView(p.id)}
                >
                  <strong>{p.title}</strong>
                  <span>{p.text}</span>
                </button>
              ))}
            </div>
          </div>
          <div
            className="showcase-screen"
            id="screen-preview"
            role="tabpanel"
            aria-labelledby={`tab-${view}`}
          >
            <Phone view={view} />
            <p>Actual app preview with sample data.</p>
          </div>
        </div>
      </section>
      <section className="open-section section wrap">
        <div className="open-illustration">
          <div className="code-window">
            <div className="window-dots">
              <i />
              <i />
              <i />
              <span>gymstreaks / the idea</span>
            </div>
            <pre>
              <span className="code-muted">// keep it simple</span>
              {"\n"}
              <span className="code-lime">showUp</span>();{"\n"}
              <span className="code-lime">logYourWorkout</span>();{"\n"}
              <span className="code-lime">keepGoing</span>();{"\n\n"}
              <span className="code-muted">// make it better, together</span>
              {"\n"}
              <span className="code-gold">contribute</span>(
              <span className="code-string">"your idea"</span>);
            </pre>
            <div className="code-footer">
              <Icon name="github" size={18} />
              <span>NayakPenguin / GymStreaks</span>
            </div>
          </div>
          <span className="handwritten">
            a work in progress. like all of us.
          </span>
        </div>
        <div className="open-copy">
          <p className="eyebrow">OPEN SOURCE, OPEN DOOR</p>
          <h2>
            Vibe coded.
            <br />
            Community shaped.
          </h2>
          <p>
            We’re building a workout app we want to use. With AI coding tools, a
            lot of iteration, and people who care about the small details.
          </p>
          <p>
            You don’t need to be a veteran developer. Spot a bug, improve a
            screen, test a build, or make the docs clearer. It all counts.
          </p>
          <a className="button button-outline" href="/contribute/">
            <Icon name="code" />
            Build with us
          </a>
        </div>
      </section>
      <section className="release-section wrap">
        <div>
          <p className="eyebrow">SMALL APP. STEADY IMPROVEMENTS.</p>
          <h2>
            A first chapter.
            <br />
            More to come.
          </h2>
        </div>
        <a className="release-card" href="/releases/">
          <div className="release-card-top">
            <span>VERSION {releases[0].version}</span>
            <span className="tag">Android preview</span>
          </div>
          <h3>Your training, all in one place.</h3>
          <p>
            Workout plans, strength trends, exercise history, and a cleaner way
            to keep showing up.
          </p>
          <span className="text-link">Read the release notes</span>
        </a>
      </section>
      <section className="faq section wrap">
        <div>
          <p className="eyebrow">A FEW GOOD QUESTIONS</p>
          <h2>Before your first set.</h2>
        </div>
        <div>
          {[
            [
              "Where can I download GymStreaks?",
              "The Android preview is available through our official GitHub release. Google Play is coming soon; the download link will be updated here when the listing is live.",
            ],
            [
              "Is there an iPhone app?",
              "There is no public iOS download linked yet. The project uses Expo and React Native, and platform availability will be documented in future releases.",
            ],
            [
              "What does the strength score mean?",
              "It is a preview estimate based on supported exercises across Chest, Back, Arms, and Legs. Record a scored exercise in each group to unlock the full graph. It is a training aid, not a medical assessment or a comparison you need to chase.",
            ],
            [
              "Can I use the website without an account?",
              "Yes. This is a read-only website with no login or sign-up. The mobile app has its own account features for saving and syncing your workouts.",
            ],
            [
              "Can I help if I use AI coding tools?",
              "Absolutely. We welcome vibe coders. Use the tools you like, understand what you submit, test your changes, and keep the experience simple.",
            ],
          ].map(([q, a]) => (
            <details key={q}>
              <summary>
                {q}
                <span aria-hidden="true">+</span>
              </summary>
              <p>{a}</p>
            </details>
          ))}
        </div>
      </section>
      <Download />
    </>
  );
}
function Download() {
  return (
    <section id="download" className="download-section">
      <div className="wrap download-layout">
        <div>
          <p className="eyebrow">YOUR NEXT SESSION STARTS HERE</p>
          <h2>
            A plan. A few sets.
            <br />A little stronger.
          </h2>
          <p>Get GymStreaks and make your next workout count.</p>
        </div>
        <div className="download-actions">
          <External
            className="button"
            href={site.playStoreUrl ?? site.releaseUrl}
          >
            <Icon name="download" />
            Download for Android
          </External>
          <p>
            {site.playStoreUrl
              ? "Available on Google Play"
              : "Available on GitHub · Preview APK"}
          </p>
          {!site.playStoreUrl && (
            <span className="store-soon">Google Play — coming soon</span>
          )}
          <a href="/releases/">
            Version {releases[0].version} & release history
          </a>
        </div>
      </div>
    </section>
  );
}
function PageIntro({
  eyebrow,
  title,
  text,
}: {
  eyebrow: string;
  title: string;
  text: string;
}) {
  return (
    <div className="page-intro wrap">
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      <p>{text}</p>
    </div>
  );
}
function Releases() {
  return (
    <>
      <PageIntro
        eyebrow="THE CHANGELOG"
        title="A little better, every version."
        text="What’s new, what’s changed, and where to get the app. The history stays here as GymStreaks grows."
      />
      <section className="wrap release-page">
        {releases.map((r) => (
          <article className="version-entry" key={r.version}>
            <aside>
              <strong>v{r.version}</strong>
              <time dateTime="2026-12-01">{r.date}</time>
              <span className="tag">{r.status}</span>
            </aside>
            <div>
              <h2>{r.title}</h2>
              <p>{r.intro}</p>
              {r.changes.map(([title, text]) => (
                <div className="change" key={title}>
                  <Icon name="check" />
                  <div>
                    <h3>{title}</h3>
                    <p>{text}</p>
                  </div>
                </div>
              ))}
              <div className="release-buttons">
                <External className="button" href={site.releaseUrl}>
                  <Icon name="download" />
                  View Android download
                </External>
                <External
                  className="button button-outline"
                  href={`${site.github}/commits/main/`}
                >
                  Browse changes on GitHub
                </External>
              </div>
              <p className="small-note">
                This app version is 1.0.0. The GitHub “latest-apk” tag is a
                moving preview build, not a permanent archive of every APK. The
                release page identifies the currently available build.
              </p>
            </div>
          </article>
        ))}
        <div className="quiet-panel">
          <Icon name="code" />
          <div>
            <h3>The next chapter is open.</h3>
            <p>
              Have an improvement in mind?{" "}
              <a href="/contribute/">Come build it with us.</a> Future versioned
              releases will be added to this page.
            </p>
          </div>
        </div>
      </section>
    </>
  );
}
function Contribute() {
  return (
    <>
      <PageIntro
        eyebrow="BUILT IN THE OPEN"
        title="Good ideas are welcome here."
        text="GymStreaks is open source and proudly vibe coded. You bring the curiosity. Bring your favorite AI coding tools, too."
      />
      <section className="wrap contribute-page">
        <div className="contribute-banner">
          <Icon name="github" size={36} />
          <div>
            <h2>NayakPenguin / GymStreaks</h2>
            <p>The source, the conversations, and the work ahead.</p>
          </div>
          <External className="button" href={site.github}>
            Open the repository
          </External>
        </div>
        <div className="contribution-grid">
          {[
            [
              "code",
              "Build something useful.",
              "Pick a focused change. Fix a bug, simplify a flow, improve accessibility, or make a slow screen faster.",
            ],
            [
              "log",
              "Try it. Tell us what breaks.",
              "Test a workout, import a plan, or explore a release. A clear bug report with steps and screenshots is a real contribution.",
            ],
            [
              "heart",
              "Make it easier for everyone.",
              "Improve the copy, explain the setup, polish a design, or help someone make their first contribution.",
            ],
          ].map(([icon, title, text]) => (
            <article key={title}>
              <span className="icon-tile">
                <Icon name={icon as IconName} />
              </span>
              <h3>{title}</h3>
              <p>{text}</p>
            </article>
          ))}
        </div>
        <div className="contribution-guide">
          <div>
            <p className="eyebrow">A SMALL CHANGE GOES A LONG WAY</p>
            <h2>Start with one thing.</h2>
            <p>
              Keep the app minimal and make your contribution easy for someone
              else to understand.
            </p>
          </div>
          <ol>
            <li>
              <strong>Find a place to help.</strong>
              <p>
                Read the repository and existing issues. For a bigger feature,
                open an issue to discuss the idea first.
              </p>
            </li>
            <li>
              <strong>Make a focused change.</strong>
              <p>
                Fork the repository, follow the setup instructions, and read the
                relevant AGENTS.md. Keep unrelated changes separate.
              </p>
            </li>
            <li>
              <strong>Test what you touched.</strong>
              <p>
                Run the relevant checks. For interface changes, include
                before-and-after screenshots and test a narrow mobile screen.
              </p>
            </li>
            <li>
              <strong>Open a pull request.</strong>
              <p>
                Explain the problem, the result, and how you verified it.
                AI-assisted code is welcome; understanding and reviewing it is
                your responsibility.
              </p>
            </li>
          </ol>
        </div>
        <div className="support-panel" id="support">
          <h2>Need a hand?</h2>
          <p>
            For bugs and ideas, use{" "}
            <External href={`${site.github}/issues`}>GitHub issues</External>.
            Include the app version, device, and steps to reproduce. Please keep
            private account details and health information out of public
            reports.
          </p>
          <p>
            For support, privacy questions, or account-deletion requests, email{" "}
            <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>.
            For deletion requests, use the subject “Account deletion” and send
            from the email associated with your GymStreaks account. We may verify
            ownership before removing records. Never send your password.
            You can also choose Delete Account in the app’s Profile screen.
          </p>
          <p>
            Code and assets are covered by their respective repository and
            dependency license notices. Exercise images are credited to the
            public-domain free-exercise-db project.
          </p>
        </div>
      </section>
      <Download />
    </>
  );
}
function Legal({ kind }: { kind: "privacy" | "terms" }) {
  const data = kind === "privacy" ? privacy : terms;
  return (
    <>
      <PageIntro
        eyebrow="THE DETAILS, IN PLAIN LANGUAGE"
        title={
          kind === "privacy" ? "Your privacy matters." : "A few ground rules."
        }
        text={
          kind === "privacy"
            ? "What this website and the GymStreaks app do with information, and the choices you have."
            : "The terms for using GymStreaks, keeping your records, and building with the community."
        }
      />
      <div className="wrap legal-meta">
        <span>{kind === "privacy" ? "Privacy policy" : "Terms of use"}</span>
        <span>Last updated {site.legalUpdated}</span>
        <button onClick={() => window.print()}>Print this page</button>
      </div>
      <div className="legal-layout wrap">
        <aside className="legal-toc">
          <span>ON THIS PAGE</span>
          <nav aria-label="Page contents">
            {data.map((s) => (
              <a key={s.id} href={`#${s.id}`}>
                {s.title}
              </a>
            ))}
          </nav>
          <a href={kind === "privacy" ? "/terms/" : "/privacy/"}>
            {kind === "privacy"
              ? "Read the terms of use"
              : "Read the privacy policy"}
          </a>
        </aside>
        <article className="legal-content">
          {data.map((s: LegalSection) => (
            <section id={s.id} key={s.id}>
              <h2>{s.title}</h2>
              {s.paragraphs.map((p) => (
                <p key={p}>{p}</p>
              ))}
              {s.bullets && (
                <ul>
                  {s.bullets.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              )}
            </section>
          ))}
          <section id="contact">
            <h2>Contact the project</h2>
            <p>
              GymStreaks is maintained through the{" "}
              <External href={site.github}>
                NayakPenguin/GymStreaks project
              </External>
              .{" "}
              {site.contactEmail ? (
                <a href={`mailto:${site.contactEmail}`}>{site.contactEmail}</a>
              ) : (
                <>
                  You can reach the{" "}
                  <External href={site.maintainer}>
                    project maintainer on GitHub
                  </External>{" "}
                  to request a private contact channel. Do not post personal
                  fitness or account information publicly.
                </>
              )}
            </p>
          </section>
          <div className="legal-services">
            <span>Related provider policies</span>
            <External href="https://supabase.com/privacy">Supabase</External>
            <External href="https://policies.google.com/privacy">
              Google
            </External>
            <External href="https://expo.dev/privacy">Expo</External>
            <External href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement">
              GitHub
            </External>
          </div>
        </article>
      </div>
    </>
  );
}
export default function App({ path }: { path: string }) {
  const normalized =
    path === "/" ? "/" : `/${path.split("/").filter(Boolean).join("/")}/`;
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header path={normalized} />
      <main id="main">
        {normalized === "/" ? (
          <Home />
        ) : normalized === "/releases/" ? (
          <Releases />
        ) : normalized === "/contribute/" ? (
          <Contribute />
        ) : normalized === "/privacy/" ? (
          <Legal kind="privacy" />
        ) : normalized === "/terms/" ? (
          <Legal kind="terms" />
        ) : (
          <>
            <PageIntro
              eyebrow="A LITTLE OFF TRACK"
              title="This page isn’t here."
              text="Let’s get you back to your next workout."
            />
            <div className="wrap not-found">
              <a className="button" href="/">
                Back to GymStreaks
              </a>
            </div>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
export { pageMeta };
