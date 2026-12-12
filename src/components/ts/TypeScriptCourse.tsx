import { useEffect, useState } from 'react';
import '../rust/rust-lesson.css';

const STORAGE_KEY = 'andrewyu-ts-drills-v1';

function YouTubeEmbed({ id, title, channel, note }: { id: string; title: string; channel: string; note: string }) {
  const [loaded, setLoaded] = useState(false);
  return (
    <figure className="rc-vid">
      <div className="rc-vid__frame">
        {loaded ? (
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0`}
            title={title}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
          />
        ) : (
          <button
            type="button"
            className="rc-yt-btn"
            onClick={() => setLoaded(true)}
            aria-label={`Play video: ${title}`}
          >
            <img src={`https://i.ytimg.com/vi/${id}/hqdefault.jpg`} alt="" loading="lazy" />
            <span className="rc-yt-btn__play">Play video</span>
          </button>
        )}
      </div>
      <figcaption className="rc-vid__cap">
        <strong>{title}</strong> ({channel}). {note}
      </figcaption>
    </figure>
  );
}

/* ---------- Module 01: Compile Time vs Runtime Erasure ---------- */
const ERASE_CASES = [
  {
    id: 'types-vanish',
    label: '1. Types vanish at build',
    ts: 'interface User {\n  id: number;\n  email: string;\n}\nfunction greet(u: User): string {\n  return `Hi ${u.email}`;\n}',
    js: '// What actually runs in the browser:\nfunction greet(u) {\n  return `Hi ${u.email}`;\n}\n// Zero runtime cost. Every type annotation\n// was stripped out by the compiler.',
    note: 'TypeScript is a proofreader, not a new runtime. When you ship to the browser or Node, every interface and type annotation is erased into plain JavaScript.',
  },
  {
    id: 'boundary-lie',
    label: '2. The API boundary lie',
    ts: '// Compiles cleanly, but dangerous:\nconst data = (await res.json()) as User;\nconsole.log(data.email.toLowerCase());',
    js: '// What actually runs:\nconst data = await res.json();\nconsole.log(data.email.toLowerCase());\n// If the API returns { error: "rate limit" },\n// data.email is undefined -> runtime crash!',
    note: 'Writing "as User" tells TypeScript: "Trust me, do not check this." Because types vanish at runtime, external JSON from an API or form must be validated with a runtime schema like Zod.',
  },
  {
    id: 'zod-safe',
    label: '3. Real runtime check (Zod)',
    ts: 'import { z } from "zod";\nconst UserSchema = z.object({\n  id: z.number(),\n  email: z.string().email(),\n});\nconst user = UserSchema.parse(await res.json());',
    js: '// Runs real validation code in JavaScript\n// AND gives TypeScript the exact User type.\n// Bad API payloads fail immediately with a\n// clear error instead of corrupting state.',
    note: 'Rule for vibe coders: use TypeScript for code inside your app, and Zod (or Valibot) at every border where outside data enters (APIs, webhooks, URL params, forms).',
  },
];

function ErasureLab() {
  const [idx, setIdx] = useState(0);
  const cur = ERASE_CASES[idx];

  return (
    <div className="rc-lab">
      <div className="rc-lab__bar">
        <span className="label">Interactive figure 01 · What TypeScript checks vs. what actually runs</span>
        <div className="rc-tabs" role="group" aria-label="Compile vs runtime cases">
          {ERASE_CASES.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className="rc-tab"
              aria-pressed={idx === i}
              onClick={() => setIdx(i)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rc-split">
        <div>
          <div className="label" style={{ marginBottom: 6 }}>What you write (TypeScript)</div>
          <pre className="rc-code">{cur.ts}</pre>
        </div>
        <div>
          <div className="label" style={{ marginBottom: 6 }}>What ships to users (JavaScript)</div>
          <pre className="rc-code">{cur.js}</pre>
        </div>
      </div>
      <p className="rc-note">{cur.note}</p>
    </div>
  );
}

/* ---------- Module 02: Unions & Narrowing ---------- */
const UNION_CASES = [
  {
    id: 'booleans',
    label: 'Messy booleans (buggy)',
    code: 'type FetchState = {\n  loading: boolean;\n  error?: string;\n  user?: User;\n};\n// Bug: nothing stops loading: true AND error: "500"\n// from both being true at the exact same time.',
    verdict: 'ALLOWS IMPOSSIBLE STATES',
    note: 'AI often generates three separate boolean flags in React components. That creates 8 possible combinations when only 3 actually make sense.',
  },
  {
    id: 'discriminated',
    label: 'Discriminated union (clean)',
    code: 'type FetchState =\n  | { status: "loading" }\n  | { status: "error"; message: string }\n  | { status: "ready"; user: User };\n\n// Inside if (state.status === "ready"),\n// TypeScript knows state.user is guaranteed to exist.',
    verdict: 'ONLY VALID STATES CAN EXIST',
    note: 'This is TypeScript\'s superpower (the cousin of Rust\'s enum). Checking state.status automatically "narrows" the type so you cannot accidentally read user while still loading.',
  },
  {
    id: 'optional',
    label: 'Handling null / undefined',
    code: 'function firstName(name: string | null): string {\n  if (!name) return "Guest";\n  return name.trim().split(" ")[0];\n}',
    verdict: 'NARROWED SAFELY',
    note: 'With strictNullChecks on, TypeScript forces you to check null or undefined before calling .trim(). Never turn strict mode off to silence an error.',
  },
];

function UnionLab() {
  const [idx, setIdx] = useState(0);
  const cur = UNION_CASES[idx];

  return (
    <div className="rc-lab">
      <div className="rc-lab__bar">
        <span className="label">Interactive figure 02 · Making impossible states unrepresentable</span>
        <div className="rc-tabs" role="group" aria-label="Union modeling cases">
          {UNION_CASES.map((c, i) => (
            <button
              key={c.id}
              type="button"
              className="rc-tab"
              aria-pressed={idx === i}
              onClick={() => setIdx(i)}
            >
              {c.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rc-split">
        <pre className="rc-code">{cur.code}</pre>
        <div>
          <div className="label" style={{ marginBottom: 8 }}>Design verdict: {cur.verdict}</div>
          <p className="rc-note" style={{ marginTop: 0 }}>{cur.note}</p>
        </div>
      </div>
    </div>
  );
}

/* ---------- Module 03: Event Loop Step-Through ---------- */
const LOOP_STEPS = [
  {
    label: '1. Start script',
    line: 0,
    stack: ['console.log("1. Order placed")'],
    bg: [] as string[],
    queue: [] as string[],
    out: ['1. Order placed'],
    note: 'JavaScript runs on one single thread, like one waiter serving an entire dining room. Synchronous lines run right away on the call stack.',
  },
  {
    label: '2. Kick off fetch',
    line: 1,
    stack: ['fetch("/api/user") -> returns pending Promise'],
    bg: ['Network request to /api/user (in progress)'],
    queue: [] as string[],
    out: ['1. Order placed'],
    note: 'The waiter hands the ticket to the kitchen (the browser or OS network layer) and does NOT stand frozen by the kitchen door. The app stays clickable.',
  },
  {
    label: '3. Next sync line runs',
    line: 2,
    stack: ['console.log("2. UI still responsive")'],
    bg: ['Network request to /api/user (in progress)'],
    queue: [] as string[],
    out: ['1. Order placed', '2. UI still responsive'],
    note: 'Because the waiter kept moving, line 3 prints BEFORE the network reply comes back. Forgetting this order causes the most common async bugs.',
  },
  {
    label: '4. Promise resolves',
    line: 3,
    stack: ['resume after await -> console.log("3. Got user")'],
    bg: [] as string[],
    queue: ['Microtask: resume fetch callback'],
    out: ['1. Order placed', '2. UI still responsive', '3. Got user'],
    note: 'When the kitchen rings the bell, the callback enters the microtask queue. As soon as the call stack is empty, the waiter delivers the plate.',
  },
];

const LOOP_CODE = [
  'console.log("1. Order placed");',
  'const userPromise = fetch("/api/user");',
  'console.log("2. UI still responsive");',
  'const res = await userPromise; console.log("3. Got user");',
];

function EventLoopLab() {
  const [step, setStep] = useState(0);
  const cur = LOOP_STEPS[step];

  return (
    <div className="rc-lab">
      <div className="rc-lab__bar">
        <span className="label">Interactive figure 03 · How the JavaScript Event Loop works</span>
        <div className="rc-tabs" role="group" aria-label="Event loop steps">
          {LOOP_STEPS.map((s, i) => (
            <button
              key={s.label}
              type="button"
              className="rc-tab"
              aria-pressed={step === i}
              onClick={() => setStep(i)}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      <div className="rc-split">
        <pre className="rc-code">
          {LOOP_CODE.map((line, i) => (
            <span key={line} className={i === cur.line ? 'ln ln--active' : 'ln'}>
              {i + 1}  {line}
            </span>
          ))}
        </pre>

        <div className="rc-mem-cols">
          <div className="rc-mem-box">
            <div className="rc-mem-box__h">Call Stack (the waiter)</div>
            {cur.stack.map((s) => (
              <div key={s} className="rc-slot rc-slot--live"><span>{s}</span></div>
            ))}
            <div className="rc-mem-box__h" style={{ marginTop: 12 }}>Console output</div>
            {cur.out.map((o) => (
              <div key={o} className="rc-slot"><span>{o}</span></div>
            ))}
          </div>

          <div className="rc-mem-box">
            <div className="rc-mem-box__h">Background (the kitchen)</div>
            {cur.bg.length === 0 ? (
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)' }}>Idle.</p>
            ) : (
              cur.bg.map((b) => (
                <div key={b} className="rc-slot rc-slot--live"><span>{b}</span></div>
              ))
            )}
            <div className="rc-mem-box__h" style={{ marginTop: 12 }}>Microtask queue</div>
            {cur.queue.length === 0 ? (
              <p style={{ fontSize: '0.82rem', color: 'var(--ink-2)' }}>Empty.</p>
            ) : (
              cur.queue.map((q) => (
                <div key={q} className="rc-slot rc-slot--live"><span>{q}</span></div>
              ))
            )}
          </div>
        </div>
      </div>
      <p className="rc-note">{cur.note}</p>
    </div>
  );
}

/* ---------- Module 04: Generics & Utility Types Decoder ---------- */
const GENERICS = [
  {
    sig: 'Promise<User[]>',
    english: 'An async result that will eventually resolve to a list of User objects.',
    use: 'Every async function returns a Promise<T>. Always await it before reading properties.',
  },
  {
    sig: 'Record<string, number>',
    english: 'A dictionary object whose keys are strings and whose values are numbers.',
    use: 'Great for word counts, lookup maps, or feature flags instead of using loose "object".',
  },
  {
    sig: 'Partial<Profile>',
    english: 'Every field from Profile, but now all of them are optional.',
    use: 'Perfect for PATCH / update endpoints where a user only edits one field at a time.',
  },
  {
    sig: 'Pick<User, "id" | "name">',
    english: 'A smaller type containing ONLY the id and name fields from User.',
    use: 'Keeps private fields like passwordHash out of public API responses.',
  },
  {
    sig: 'Omit<User, "passwordHash">',
    english: 'Every field from User EXCEPT passwordHash.',
    use: 'Handy for safe frontend DTOs so secrets never leak to the browser.',
  },
];

function GenericsLab() {
  const [idx, setIdx] = useState(0);
  const cur = GENERICS[idx];

  return (
    <div className="rc-lab">
      <div className="rc-lab__bar">
        <span className="label">Interactive figure 04 · Decode real TypeScript signatures</span>
        <div className="rc-tabs" role="group" aria-label="Generic signatures">
          {GENERICS.map((g, i) => (
            <button
              key={g.sig}
              type="button"
              className="rc-tab"
              aria-pressed={idx === i}
              onClick={() => setIdx(i)}
            >
              {g.sig}
            </button>
          ))}
        </div>
      </div>

      <div className="rc-feedback" style={{ marginTop: 0 }}>
        <p><strong>Plain English:</strong> {cur.english}</p>
        <p style={{ marginTop: 8 }}><strong>When you will see it:</strong> {cur.use}</p>
      </div>
    </div>
  );
}

/* ---------- Module 05: Review AI's TypeScript Drills ---------- */
const DRILLS = [
  {
    id: 'any-escape',
    title: 'Drill 1 · The "any" blindfold',
    code: 'function getTotal(cart: any) {\n  return cart.items.reduce((sum: number, i: any) => sum + i.price, 0);\n}',
    choices: [
      { text: 'Typing cart as any turns off TypeScript completely, so a typo like i.prcie compiles silently.', right: true },
      { text: 'reduce cannot sum numbers in TypeScript.', right: false },
      { text: 'Arrow functions require a return keyword.', right: false },
    ],
    explain: 'When AI gets frustrated with a type error, it often slaps ": any" on a parameter. That turns off the proofreader. Use a real interface (CartItem[]) or "unknown" and narrow it.',
    prompt: 'Remove every "any" in getTotal and define an explicit CartItem interface with price: number.',
  },
  {
    id: 'unsafe-cast',
    title: 'Drill 2 · Trusting unvalidated API JSON',
    code: 'const payload = (await req.json()) as { userId: string; role: "admin" | "user" };\nawait grantAccess(payload.userId, payload.role);',
    choices: [
      { text: 'req.json() is synchronous and should not be awaited.', right: false },
      { text: 'The "as" cast disappears at runtime, so any caller can send role: "admin" or malformed JSON.', right: true },
      { text: 'Union strings cannot be stored in JSON.', right: false },
    ],
    explain: 'Type assertions ("as") do zero runtime checking and zero authorization. Validate the request body with Zod AND derive the user role from the server session, never from the request body.',
    prompt: 'Validate the body with Zod, remove the "as" cast, and read the user role from the authenticated server session instead of req.json().',
  },
  {
    id: 'seq-await',
    title: 'Drill 3 · Slow sequential await in a loop',
    code: 'async function loadProfiles(ids: string[]) {\n  const out = [];\n  for (const id of ids) {\n    out.push(await fetchProfile(id));\n  }\n  return out;\n}',
    choices: [
      { text: 'for...of does not work with string arrays.', right: false },
      { text: 'Each request waits for the previous one to finish; 10 calls of 200ms take 2 seconds instead of 200ms.', right: true },
      { text: 'push() mutates ids.', right: false },
    ],
    explain: 'Independent network calls should run concurrently with Promise.all(ids.map(fetchProfile)) (or a bounded concurrency helper if there are hundreds of IDs).',
    prompt: 'Run the independent fetchProfile calls concurrently using Promise.all instead of awaiting one by one in a loop.',
  },
  {
    id: 'client-secret',
    title: 'Drill 4 · Leaking a secret to the browser',
    code: '// In a React client component:\nconst res = await fetch("https://api.openai.com/v1/responses", {\n  headers: { Authorization: `Bearer ${process.env.NEXT_PUBLIC_OPENAI_KEY}` },\n});',
    choices: [
      { text: 'Any NEXT_PUBLIC_ (or VITE_) env var is bundled into browser JavaScript where anyone can steal it.', right: true },
      { text: 'fetch does not support Authorization headers.', right: false },
      { text: 'Template literals cannot hold env variables.', right: false },
    ],
    explain: 'Anything shipped to the browser is public. Secret API keys must stay in a server-side API route or server action, never in a client component or NEXT_PUBLIC_ variable.',
    prompt: 'Move this API call into a server-side route handler and store the key in a private server-only env variable.',
  },
  {
    id: 'xss-html',
    title: 'Drill 5 · Raw HTML injection (XSS)',
    code: 'export function Bio({ bioHtml }: { bioHtml: string }) {\n  return <div dangerouslySetInnerHTML={{ __html: bioHtml }} />;\n}',
    choices: [
      { text: 'Props cannot be destructured inside a function signature.', right: false },
      { text: 'Rendering unsanitized user HTML lets an attacker inject <script> tags and steal session cookies.', right: true },
      { text: 'div elements cannot take attributes in JSX.', right: false },
    ],
    explain: 'React escapes plain text automatically, which protects you from XSS. dangerouslySetInnerHTML turns that protection off. Render plain text, Markdown, or sanitize strictly with DOMPurify first.',
    prompt: 'Remove dangerouslySetInnerHTML and render bio as plain text (or sanitize it with DOMPurify before rendering).',
  },
];

export default function TypeScriptCourse() {
  const [solved, setSolved] = useState<Record<string, number>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setSolved(JSON.parse(raw));
    } catch {
      /* ignore */
    }
  }, []);

  const pick = (drillId: string, choiceIdx: number) => {
    const next = { ...solved, [drillId]: choiceIdx };
    setSolved(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  };

  const passedCount = DRILLS.filter((d) => {
    const chosen = solved[d.id];
    return chosen !== undefined && d.choices[chosen]?.right;
  }).length;

  return (
    <>
      <nav className="rc-nav" aria-label="Course modules">
        <div className="shell rc-nav__inner">
          <ul className="rc-nav__links">
            <li><a href="#m0">00 Start Here</a></li>
            <li><a href="#m1">01 Compile vs Run</a></li>
            <li><a href="#m2">02 Unions</a></li>
            <li><a href="#m3">03 Event Loop</a></li>
            <li><a href="#m4">04 Generics</a></li>
            <li><a href="#m5">05 Review AI</a></li>
            <li><a href="#resources">Field Guide</a></li>
          </ul>
          <div className="rc-progress" aria-live="polite">
            Checkpoints passed: <strong>{passedCount} / {DRILLS.length}</strong>
          </div>
        </div>
      </nav>

      {/* MODULE 00 */}
      <section className="shell rc-mod" id="m0" aria-labelledby="ts-m0-h">
        <div className="rc-mod__head">
          <span className="rc-mod__num">Module 00 · Start Here</span>
          <h2 className="rc-mod__title" id="ts-m0-h">Who TypeScript is for, security basics, and how to read it.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">Why TypeScript exists</span>
          <div className="rc-body">
            <div className="rc-prose">
              <p>
                JavaScript is the only language every web browser speaks natively, so almost every modern web app, dashboard, and AI interface runs on it. The problem with plain JavaScript is that it lets you pass the wrong shape of data anywhere and only tells you when a real user hits a blank screen ("Cannot read properties of undefined").
              </p>
              <p>
                TypeScript is JavaScript with a live proofreader built into your editor. You describe the shape of your data upfront, and TypeScript checks every file before you ship. For vibe coders, it is the single highest-leverage guardrail you can give an AI coding agent: the agent sees red squiggles immediately and fixes its own typos before you even open the browser.
              </p>
            </div>

            <div className="rc-metaphor">
              <span className="rc-metaphor__k">Security for vibe coders (what TypeScript cannot catch)</span>
              <p>
                TypeScript disappears the second your code compiles to JavaScript. When reviewing AI-generated TypeScript, always check five things: <strong>never trust <code>as SomeType</code> on API or form input</strong> (validate at runtime with Zod), <strong>never put secrets in <code>NEXT_PUBLIC_</code> or client components</strong>, <strong>watch out for <code>dangerouslySetInnerHTML</code></strong> (XSS), <strong>flag <code>: any</code></strong> (it turns off the proofreader), and <strong>check server-side auth</strong> on every API route.
              </p>
            </div>

            <div className="rc-lab">
              <div className="rc-lab__bar">
                <span className="label">How to read TypeScript · The 10 symbols that unlock 80% of any file</span>
              </div>
              <div className="rc-table-wrap">
                <table className="rc-res-table">
                  <thead>
                    <tr>
                      <th>Symbol</th>
                      <th>Read it in English as</th>
                      <th>Example</th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr>
                      <td><code>const x: string</code></td>
                      <td>A constant whose type must be text</td>
                      <td><code>const name: string = "Maya";</code></td>
                    </tr>
                    <tr>
                      <td><code>?</code> on a field</td>
                      <td>Optional (may be omitted or <code>undefined</code>)</td>
                      <td><code>nickname?: string;</code></td>
                    </tr>
                    <tr>
                      <td><code>A | B</code></td>
                      <td>Union: either type A or type B</td>
                      <td><code>"loading" | "error" | "ready"</code></td>
                    </tr>
                    <tr>
                      <td><code>interface</code> / <code>type</code></td>
                      <td>A named blueprint for an object's shape</td>
                      <td><code>interface User &#123; id: number &#125;</code></td>
                    </tr>
                    <tr>
                      <td><code>(a: T) =&gt; R</code></td>
                      <td>A function taking <code>T</code> and returning <code>R</code></td>
                      <td><code>(id: string) =&gt; Promise&lt;User&gt;</code></td>
                    </tr>
                    <tr>
                      <td><code>&lt;T&gt;</code></td>
                      <td>Generic container holding type <code>T</code></td>
                      <td><code>Array&lt;User&gt;</code> or <code>User[]</code></td>
                    </tr>
                    <tr>
                      <td><code>obj?.prop</code></td>
                      <td>Optional chaining: read <code>prop</code> only if <code>obj</code> exists</td>
                      <td><code>user?.profile?.avatar</code></td>
                    </tr>
                    <tr>
                      <td><code>a ?? b</code></td>
                      <td>Nullish fallback: use <code>b</code> if <code>a</code> is null/undefined</td>
                      <td><code>name ?? "Guest"</code></td>
                    </tr>
                    <tr>
                      <td><code>async / await</code></td>
                      <td>Pause this function until a Promise finishes</td>
                      <td><code>const res = await fetch(url);</code></td>
                    </tr>
                    <tr>
                      <td><code>as Type</code></td>
                      <td>Override the checker ("trust me"). Audit every one.</td>
                      <td><code>data as User</code></td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="rc-split" style={{ marginTop: 18 }}>
                <pre className="rc-code">{`async function getGreeting(user?: { name?: string }): Promise<string> {
  const label = user?.name ?? "stranger";
  return \`Hello, \${label}\`;
}`}</pre>
                <div>
                  <div className="label" style={{ marginBottom: 8 }}>15-second English translation</div>
                  <p className="rc-note" style={{ marginTop: 0 }}>
                    Define an async function <code>getGreeting</code> that takes an optional <code>user</code> object (with an optional <code>name</code>) and resolves to a string. Safely read <code>user.name</code> if it exists, fall back to <code>"stranger"</code> if not, and return the greeting.
                  </p>
                </div>
              </div>
            </div>

            <div className="rc-media">
              <div className="label" style={{ marginBottom: 12 }}>Watch to lock it in</div>
              <div className="rc-video-grid rc-video-grid--single">
                <YouTubeEmbed
                  id="zQnBQ4tB3ZA"
                  title="TypeScript in 100 Seconds"
                  channel="Fireship"
                  note="Fast orientation to why TypeScript sits on top of JavaScript with zero runtime overhead."
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 01 */}
      <section className="shell rc-mod" id="m1" aria-labelledby="ts-m1-h">
        <div className="rc-mod__head">
          <span className="rc-mod__num">Module 01 · The #1 Mental Model</span>
          <h2 className="rc-mod__title" id="ts-m1-h">Types exist in your editor, not in your user's browser.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">First principle</span>
          <div className="rc-body">
            <div className="rc-prose">
              <p>
                The single biggest misconception beginners have about TypeScript is thinking it checks data while the app is running. It does not. TypeScript checks your code at build time, then erases all the types and outputs plain JavaScript. That is why internal bugs vanish, but external data (APIs, forms, databases) still needs a real runtime check.
              </p>
            </div>
            <ErasureLab />
          </div>
        </div>
      </section>

      {/* MODULE 02 */}
      <section className="shell rc-mod" id="m2" aria-labelledby="ts-m2-h">
        <div className="rc-mod__head">
          <span className="rc-mod__num">Module 02 · Data Modeling</span>
          <h2 className="rc-mod__title" id="ts-m2-h">Unions and narrowing: make broken UI states impossible.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">First principle</span>
          <div className="rc-body">
            <div className="rc-prose">
              <p>
                Think like an editor structuring a document: a draft is either <code>in_review</code>, <code>rejected</code> with a note, or <code>published</code> with a URL. It can never be both rejected and published at once. TypeScript's discriminated unions let you encode those exact rules so your UI cannot render a spinner and an error message at the same time.
              </p>
            </div>
            <UnionLab />
          </div>
        </div>
      </section>

      {/* MODULE 03 */}
      <section className="shell rc-mod" id="m3" aria-labelledby="ts-m3-h">
        <div className="rc-mod__head">
          <span className="rc-mod__num">Module 03 · Async &amp; The Event Loop</span>
          <h2 className="rc-mod__title" id="ts-m3-h">One waiter, many tables: Promises and async/await.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">First principle</span>
          <div className="rc-body">
            <div className="rc-prose">
              <p>
                JavaScript runs on a single thread. If a network call froze that thread while waiting 300ms for a server, the entire web page would stop scrolling and clicking. Instead, JavaScript uses an event loop and <code>Promise</code> objects so slow work happens in the background while the interface stays live.
              </p>
            </div>

            <EventLoopLab />

            <div className="rc-media">
              <div className="label" style={{ marginBottom: 12 }}>Watch to lock it in</div>
              <div className="rc-video-grid">
                <YouTubeEmbed
                  id="8aGhZQkoFbQ"
                  title="What the heck is the event loop anyway?"
                  channel="Philip Roberts · JSConf EU"
                  note="The classic visual explanation of the call stack, Web APIs, and task queue."
                />
                <YouTubeEmbed
                  id="vn3tm0quoqE"
                  title="The Async Await Episode I Promised"
                  channel="Fireship"
                  note="Practical guide to Promises, async/await, and running independent requests with Promise.all."
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 04 */}
      <section className="shell rc-mod" id="m4" aria-labelledby="ts-m4-h">
        <div className="rc-mod__head">
          <span className="rc-mod__num">Module 04 · Reading Real Code</span>
          <h2 className="rc-mod__title" id="ts-m4-h">Generics are just fill-in-the-blank types.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">First principle</span>
          <div className="rc-body">
            <div className="rc-prose">
              <p>
                Angle brackets like <code>Promise&lt;Array&lt;Partial&lt;User&gt;&gt;&gt;</code> look intimidating until you read them from outside in as plain English: "a Promise of a list of partial Users." You rarely need to invent complex generic gymnastics as a vibe coder, but being able to read five built-in utility types lets you understand almost any library's docs.
              </p>
            </div>
            <GenericsLab />
          </div>
        </div>
      </section>

      {/* MODULE 05 */}
      <section className="shell rc-mod" id="m5" aria-labelledby="ts-m5-h">
        <div className="rc-mod__head">
          <span className="rc-mod__num">Module 05 · Security &amp; AI Review</span>
          <h2 className="rc-mod__title" id="ts-m5-h">Audit the TypeScript an AI agent just wrote for you.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">5 live drills</span>
          <div className="rc-body">
            <div className="rc-prose">
              <p>
                Every snippet below compiles or looks plausible at first glance, and every one hides a real bug or security flaw that AI agents produce routinely. Spot the issue in each one.
              </p>
            </div>

            <div>
              {DRILLS.map((drill) => {
                const chosen = solved[drill.id];
                const isDone = chosen !== undefined;
                const isRight = isDone && drill.choices[chosen]?.right;
                return (
                  <div key={drill.id} className="rc-drill">
                    <div className="rc-drill__h">
                      <h3 className="rc-drill__title">{drill.title}</h3>
                      {isRight && <span className="rc-stamp">Passed</span>}
                    </div>
                    <pre className="rc-code">{drill.code}</pre>
                    <div className="rc-choices" role="group" aria-label={drill.title}>
                      {drill.choices.map((ch, ci) => {
                        let cls = 'rc-choice';
                        if (isDone && ci === chosen) cls += ch.right ? ' rc-choice--right' : ' rc-choice--wrong';
                        return (
                          <button
                            key={ch.text}
                            type="button"
                            className={cls}
                            aria-pressed={chosen === ci}
                            onClick={() => pick(drill.id, ci)}
                          >
                            {ch.text}
                          </button>
                        );
                      })}
                    </div>
                    {isDone && (
                      <div className="rc-feedback" aria-live="polite">
                        <p>
                          <strong>{isRight ? 'Right.' : 'Not quite.'}</strong> {drill.explain}
                        </p>
                        <div className="rc-prompt-box">Follow-up prompt: "{drill.prompt}"</div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* RESOURCES */}
      <section className="shell rc-mod" id="resources" aria-labelledby="ts-res-h" style={{ borderBottom: 0 }}>
        <div className="rc-mod__head">
          <span className="rc-mod__num">Field Guide · Glossary &amp; Next Steps</span>
          <h2 className="rc-mod__title" id="ts-res-h">Plain-English glossary and where to go next.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">Glossary</span>
          <div className="rc-body">
            <div className="rc-table-wrap">
              <table className="rc-res-table">
                <thead>
                  <tr>
                    <th>Term</th>
                    <th>Plain-English translation</th>
                    <th>What to check in AI code</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><code>Type Erasure</code></td>
                    <td>Types exist during editing and vanish when JavaScript runs</td>
                    <td>Never rely on types alone to validate external API JSON.</td>
                  </tr>
                  <tr>
                    <td><code>Union (|)</code></td>
                    <td>A value that can be one of several explicit shapes</td>
                    <td>Prefer a discriminated union over 3 tangled booleans.</td>
                  </tr>
                  <tr>
                    <td><code>Narrowing</code></td>
                    <td>Proving which branch of a union you are in via <code>if</code></td>
                    <td>Check <code>null</code>/<code>undefined</code> instead of using <code>!</code>.</td>
                  </tr>
                  <tr>
                    <td><code>Event Loop</code></td>
                    <td>One waiter juggling background tasks without freezing the UI</td>
                    <td>Use <code>Promise.all</code> for independent fetches.</td>
                  </tr>
                  <tr>
                    <td><code>Zod</code></td>
                    <td>Runtime schema validator that also generates TypeScript types</td>
                    <td>Use it at every API route, webhook, and form boundary.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="rc-grid" style={{ marginTop: 40 }}>
          <span className="rc-col-label">Curated list</span>
          <div className="rc-body">
            <div className="rc-table-wrap">
              <table className="rc-res-table">
                <thead>
                  <tr>
                    <th>Resource</th>
                    <th>What it builds</th>
                    <th>How to use it with AI</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><a href="https://www.typescriptlang.org/docs/handbook/intro.html" target="_blank" rel="noreferrer">The TypeScript Handbook</a></td>
                    <td>Core mental model: Everyday Types and Narrowing</td>
                    <td>Read the Narrowing chapter once; it explains 90% of compiler complaints.</td>
                  </tr>
                  <tr>
                    <td><a href="https://www.totaltypescript.com/tutorials" target="_blank" rel="noreferrer">Total TypeScript (Free Tutorials)</a></td>
                    <td>Hands-on exercises in real editor errors</td>
                    <td>Try solving each error yourself for 2 minutes before asking AI.</td>
                  </tr>
                  <tr>
                    <td><a href="https://zod.dev/" target="_blank" rel="noreferrer">Zod Documentation</a></td>
                    <td>Runtime validation at API and form boundaries</td>
                    <td>Tell your AI agent: "Define a Zod schema first, then infer the TS type with z.infer."</td>
                  </tr>
                  <tr>
                    <td><a href="https://www.typescriptlang.org/play" target="_blank" rel="noreferrer">TypeScript Playground</a></td>
                    <td>Zero-install browser sandbox showing TS side-by-side with compiled JS</td>
                    <td>Paste any confusing TS snippet and look at the right pane to see what actually runs.</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
