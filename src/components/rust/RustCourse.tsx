import { useEffect, useState } from 'react';
import './rust-lesson.css';

const STORAGE_KEY = 'andrewyu-rust-drills-v1';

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

/* ---------- Module 01: Stack vs. Heap Visualizer ---------- */
const MEM_STEPS = [
  {
    label: '1. Integer on stack',
    line: 0,
    stack: [{ name: 'pages: u32', val: '42', status: 'live' as const }],
    heap: [] as { addr: string; val: string; status: 'live' | 'dead' }[],
    note: 'A 32-bit integer has a fixed, known size. It sits straight on the stack, like an index card on your desk. No warehouse trip needed.',
  },
  {
    label: '2. String on heap',
    line: 1,
    stack: [
      { name: 'pages: u32', val: '42', status: 'live' as const },
      { name: 'title: String', val: 'ptr 0x4A, len 5, cap 5', status: 'live' as const },
    ],
    heap: [{ addr: '0x4A', val: '[ "I", "l", "i", "a", "d" ]', status: 'live' as const }],
    note: 'Text can grow or shrink, so the actual bytes live on the heap. On the stack, title only stores a 3-word ticket pointing to address 0x4A.',
  },
  {
    label: '3. Copy a stack value',
    line: 2,
    stack: [
      { name: 'pages: u32', val: '42', status: 'live' as const },
      { name: 'title: String', val: 'ptr 0x4A, len 5, cap 5', status: 'live' as const },
      { name: 'copy: u32', val: '42', status: 'live' as const },
    ],
    heap: [{ addr: '0x4A', val: '[ "I", "l", "i", "a", "d" ]', status: 'live' as const }],
    note: 'Assigning pages to copy duplicates 4 bytes on the stack. Cheap and instant, so both pages and copy stay valid.',
  },
  {
    label: '4. Move a heap owner',
    line: 3,
    stack: [
      { name: 'pages: u32', val: '42', status: 'live' as const },
      { name: 'title: String', val: 'moved (invalid)', status: 'dead' as const },
      { name: 'copy: u32', val: '42', status: 'live' as const },
      { name: 'moved: String', val: 'ptr 0x4A, len 5, cap 5', status: 'live' as const },
    ],
    heap: [{ addr: '0x4A', val: '[ "I", "l", "i", "a", "d" ]', status: 'live' as const }],
    note: 'Assigning title to moved does not copy the heap bytes. It transfers ownership of the 0x4A key and crosses out title. That way only one variable frees 0x4A when the function ends.',
  },
];

const MEM_CODE = [
  'let pages: u32 = 42;',
  'let title = String::from("Iliad");',
  'let copy = pages;      // stack Copy',
  'let moved = title;     // ownership Move',
];

function MemoryLab() {
  const [step, setStep] = useState(0);
  const cur = MEM_STEPS[step];

  return (
    <div className="rc-lab">
      <div className="rc-lab__bar">
        <span className="label">Interactive figure 01 · Stack vs. Heap</span>
        <div className="rc-tabs" role="group" aria-label="Memory steps">
          {MEM_STEPS.map((s, i) => (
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
          {MEM_CODE.map((line, i) => (
            <span key={line} className={i === cur.line ? 'ln ln--active' : 'ln'}>
              {i + 1}  {line}
            </span>
          ))}
        </pre>

        <div className="rc-mem-cols">
          <div className="rc-mem-box">
            <div className="rc-mem-box__h">Stack (your desk)</div>
            {cur.stack.map((slot) => (
              <div
                key={slot.name}
                className={`rc-slot ${slot.status === 'dead' ? 'rc-slot--dead' : 'rc-slot--live'}`}
              >
                <span>{slot.name}</span>
                <span>{slot.val}</span>
              </div>
            ))}
          </div>

          <div className="rc-mem-box">
            <div className="rc-mem-box__h">Heap (the warehouse)</div>
            {cur.heap.length === 0 ? (
              <p style={{ fontSize: '0.84rem', color: 'var(--ink-2)' }}>Nothing allocated yet.</p>
            ) : (
              cur.heap.map((slot) => (
                <div key={slot.addr} className="rc-slot rc-slot--live">
                  <span>{slot.addr}</span>
                  <span>{slot.val}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <p className="rc-note">{cur.note}</p>
    </div>
  );
}

/* ---------- Module 02: Borrow Checker Simulator ---------- */
const BORROW_CASES = [
  {
    id: 'read-read',
    label: 'Read + Read (&T)',
    ok: true,
    code: [
      'let draft = String::from("Chapter 1");',
      'let r1 = &draft;',
      'let r2 = &draft;',
      'println!("{r1} / {r2}");',
    ],
    errLine: -1,
    output: 'Compiles cleanly. Any number of readers can inspect the same manuscript at once because nobody is changing the words underneath them.',
    fix: 'This is the default you want AI to write. Pass &str or &[T] into helper functions so they read without taking ownership.',
  },
  {
    id: 'read-write',
    label: 'Read + Write (&T + &mut T)',
    ok: false,
    code: [
      'let mut draft = String::from("Chapter 1");',
      'let reader = &draft;',
      'draft.push_str(" revised");',
      'println!("{reader}");',
    ],
    errLine: 2,
    output: 'error[E0502]: cannot borrow `draft` as mutable because it is also borrowed as immutable',
    fix: 'Finish using reader before mutating draft. If the heap buffer has to grow during push_str, it moves to a new address and reader would point at freed memory.',
  },
  {
    id: 'write-write',
    label: 'Write + Write (&mut T + &mut T)',
    ok: false,
    code: [
      'let mut draft = String::from("Chapter 1");',
      'let e1 = &mut draft;',
      'let e2 = &mut draft;',
      'e1.push_str("!"); e2.push_str("?");',
    ],
    errLine: 2,
    output: 'error[E0499]: cannot borrow `draft` as mutable more than once at a time',
    fix: 'Only one red pen at a time. That single rule eliminates data races across threads at compile time.',
  },
  {
    id: 'move-use',
    label: 'Use after Move',
    ok: false,
    code: [
      'let draft = String::from("Chapter 1");',
      'publish(draft); // takes ownership',
      'println!("{draft}");',
    ],
    errLine: 2,
    output: 'error[E0382]: borrow of moved value: `draft`',
    fix: 'Change publish(s: String) to publish(s: &str). When an AI agent hits E0382, it often slaps .clone() on line 2 instead of fixing the function signature.',
  },
];

function BorrowLab() {
  const [idx, setIdx] = useState(0);
  const cur = BORROW_CASES[idx];

  return (
    <div className="rc-lab">
      <div className="rc-lab__bar">
        <span className="label">Interactive figure 02 · The Borrow Checker</span>
        <div className="rc-tabs" role="group" aria-label="Borrow checker cases">
          {BORROW_CASES.map((c, i) => (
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
        <pre className="rc-code">
          {cur.code.map((line, i) => (
            <span key={line} className={i === cur.errLine ? 'ln ln--err' : 'ln'}>
              {i + 1}  {line}
            </span>
          ))}
        </pre>

        <div>
          <div className="label" style={{ marginBottom: 8 }}>
            Compiler verdict: {cur.ok ? 'PASS' : 'REJECTED AT COMPILE TIME'}
          </div>
          <div className="rc-err">{cur.output}</div>
          <p className="rc-note">
            <strong>What to tell AI:</strong> {cur.fix}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ---------- Module 03: Types as Proof ---------- */
const TYPE_CASES = [
  {
    id: 'null',
    label: 'Missing user (Option)',
    js: 'const user = findUser(id); // might be undefined\nreturn user.email.toLowerCase();\n// Runtime crash in production:\n// TypeError: Cannot read properties of undefined',
    rust: 'match find_user(id) {\n    Some(user) => Ok(user.email.to_lowercase()),\n    None => Err("user not found"),\n}\n// Won\'t compile until None is handled.',
    why: 'Rust has no null. Absence is an explicit enum variant (Option::None), so forgetting to check it is a compile error, not a 2 a.m. outage.',
  },
  {
    id: 'err',
    label: 'Failed I/O (Result + ?)',
    js: 'const text = fs.readFileSync("config.toml", "utf8");\n// Throws an invisible exception if the file is missing.\n// Caller has no idea from the type signature.',
    rust: 'fn load_config() -> Result<String, io::Error> {\n    let text = fs::read_to_string("config.toml")?;\n    Ok(text)\n}\n// The ? operator bubbles the error up cleanly.',
    why: 'Every fallible operation returns Result<T, E>. The ? operator lets you propagate errors in one character without silent crashes.',
  },
  {
    id: 'unwrap',
    label: 'The .unwrap() trap',
    js: '// Equivalent to assuming nothing ever fails:\nconst port = Number(process.env.PORT);\n// NaN silently propagates through the app.',
    rust: '// Red flag in AI-generated Rust:\nlet port: u16 = env::var("PORT").unwrap().parse().unwrap();\n\n// Better:\nlet port: u16 = env::var("PORT")\n    .ok().and_then(|v| v.parse().ok()).unwrap_or(8080);',
    why: 'When AI writes .unwrap(), it tells Rust: "crash the whole server if this is None or Err." Fine in quick tests, dangerous in production handlers.',
  },
];

function TypesLab() {
  const [idx, setIdx] = useState(0);
  const cur = TYPE_CASES[idx];

  return (
    <div className="rc-lab">
      <div className="rc-lab__bar">
        <span className="label">Interactive figure 03 · Runtime crash vs. Compile-time proof</span>
        <div className="rc-tabs" role="group" aria-label="Type safety scenarios">
          {TYPE_CASES.map((c, i) => (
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
          <div className="label" style={{ marginBottom: 6 }}>Dynamic language (fails at runtime)</div>
          <pre className="rc-code">{cur.js}</pre>
        </div>
        <div>
          <div className="label" style={{ marginBottom: 6 }}>Rust (checked before shipping)</div>
          <pre className="rc-code">{cur.rust}</pre>
        </div>
      </div>

      <p className="rc-note">{cur.why}</p>
    </div>
  );
}

/* ---------- Module 04: Big-O & LeetCode Patterns ---------- */
const PATTERNS = [
  {
    name: 'HashMap / HashSet',
    bigO: 'O(1) lookup',
    cue: 'You need to check "have I seen this before?" or pair items by key.',
    rust: 'std::collections::HashMap, HashSet',
    prompt: 'Replace the nested loop with a HashSet so lookups are O(1) instead of scanning the Vec every iteration.',
  },
  {
    name: 'Two Pointers',
    bigO: 'O(n) time, O(1) space',
    cue: 'Data is sorted (or a string) and you compare ends or remove duplicates in place.',
    rust: 'slice indices (left, right) over &[T]',
    prompt: 'Use two pointers from both ends instead of allocating a second Vec.',
  },
  {
    name: 'Sliding Window',
    bigO: 'O(n) time',
    cue: 'You want the longest, shortest, or highest-sum contiguous subarray or substring.',
    rust: 'left/right indices + HashMap counts',
    prompt: 'Maintain a sliding window with a frequency map instead of slicing and re-scanning every substring.',
  },
  {
    name: 'Binary Search',
    bigO: 'O(log n) time',
    cue: 'Sorted array, or any monotonic yes/no condition ("minimum speed that still finishes on time").',
    rust: 'slice.binary_search() or partition_point()',
    prompt: 'The input is sorted. Use partition_point or binary search instead of a linear scan.',
  },
  {
    name: 'BFS (Queue)',
    bigO: 'O(V + E)',
    cue: 'Shortest path in an unweighted graph, grid, or level-by-level tree walk.',
    rust: 'std::collections::VecDeque',
    prompt: 'Use a VecDeque for breadth-first search and track visited nodes in a HashSet.',
  },
  {
    name: 'DFS / Recursion',
    bigO: 'O(V + E)',
    cue: 'Explore all branches, validate a tree, or backtrack through combinations.',
    rust: 'recursive fn or explicit Vec stack',
    prompt: 'Use an explicit Vec stack if tree depth can exceed a few thousand frames, so we cannot overflow the call stack.',
  },
];

function AlgoLab() {
  const [n, setN] = useState(1000);
  const [pat, setPat] = useState(0);

  const ops = [
    { label: 'O(1)', name: 'HashMap lookup', count: 1, warn: false },
    { label: 'O(log n)', name: 'Binary search', count: Math.max(1, Math.round(Math.log2(n))), warn: false },
    { label: 'O(n)', name: 'Single pass / two pointers', count: n, warn: false },
    { label: 'O(n log n)', name: 'Sorting (slice.sort)', count: Math.round(n * Math.log2(n)), warn: false },
    { label: 'O(n^2)', name: 'Nested loop', count: n * n, warn: n * n >= 100000 },
  ];

  const cur = PATTERNS[pat];

  // Build clean SVG curves for O(1), O(log n), O(n), O(n^2) normalized to the current n
  const W = 520;
  const H = 180;
  const pad = 24;
  const maxY = Math.max(100, n * 1.4);
  const pt = (xFrac: number, yVal: number) => {
    const x = pad + xFrac * (W - pad * 2);
    const clamped = Math.min(yVal, maxY);
    const y = H - pad - (clamped / maxY) * (H - pad * 2);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  };
  const xs = Array.from({ length: 21 }, (_, i) => i / 20);
  const curve = (fn: (k: number) => number) =>
    xs.map((f) => pt(f, fn(Math.max(1, f * n)))).join(' ');

  return (
    <div className="rc-lab">
      <div className="rc-lab__bar">
        <span className="label">Interactive figure 04 · Why Big-O matters when AI writes loops</span>
      </div>

      <div className="rc-slider-row">
        <label htmlFor="n-slider" className="label">
          Input size n = <strong style={{ color: 'var(--amber-ink)' }}>{n.toLocaleString()}</strong> items
        </label>
        <input
          id="n-slider"
          type="range"
          min={10}
          max={10000}
          step={10}
          value={n}
          onChange={(e) => setN(Number(e.target.value))}
        />
      </div>

      <svg
        className="rc-chart"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={`Operation growth curves at n equals ${n}`}
      >
        <line x1={pad} y1={H - pad} x2={W - pad} y2={H - pad} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
        <line x1={pad} y1={pad} x2={pad} y2={H - pad} stroke="currentColor" strokeOpacity="0.35" strokeWidth="1" />
        <polyline fill="none" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.5" strokeDasharray="4 4" points={curve(() => 1)} />
        <polyline fill="none" stroke="currentColor" strokeOpacity="0.55" strokeWidth="1.75" points={curve((k) => Math.log2(k))} />
        <polyline fill="none" stroke="currentColor" strokeWidth="2" points={curve((k) => k)} />
        <polyline fill="none" stroke="var(--amber-ink)" strokeWidth="2.75" points={curve((k) => k * k)} />
        <text x={W - pad - 4} y={pad + 14} textAnchor="end" fontSize="11" fill="var(--amber-ink)" fontFamily="var(--font-mono)">O(n^2) explodes</text>
        <text x={W - pad - 4} y={H - pad - 48} textAnchor="end" fontSize="11" fill="currentColor" fontFamily="var(--font-mono)">O(n) linear</text>
        <text x={W - pad - 4} y={H - pad - 8} textAnchor="end" fontSize="11" fill="currentColor" fillOpacity="0.65" fontFamily="var(--font-mono)">O(1) / O(log n)</text>
      </svg>

      <div className="rc-table-wrap">
      <table className="rc-ops-table">
        <thead>
          <tr>
            <th>Complexity</th>
            <th>Mental model</th>
            <th style={{ textAlign: 'right' }}>Approx. operations</th>
          </tr>
        </thead>
        <tbody>
          {ops.map((row) => (
            <tr key={row.label} className={row.warn ? 'warn' : ''}>
              <td><code>{row.label}</code></td>
              <td>{row.name}</td>
              <td className="num">{row.count.toLocaleString()}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>

      <div style={{ marginTop: 26 }}>
        <div className="label" style={{ marginBottom: 10 }}>6 LeetCode patterns to recognize</div>
        <div className="rc-tabs" role="group" aria-label="Algorithm patterns">
          {PATTERNS.map((p, i) => (
            <button
              key={p.name}
              type="button"
              className="rc-tab"
              aria-pressed={pat === i}
              onClick={() => setPat(i)}
            >
              {p.name}
            </button>
          ))}
        </div>

        <div className="rc-feedback">
          <p>
            <strong>{cur.name}</strong> (<code>{cur.bigO}</code>). <strong>When to reach for it:</strong> {cur.cue}
          </p>
          <p style={{ marginTop: 8 }}>
            <strong>In Rust:</strong> <code>{cur.rust}</code>
          </p>
          <div className="rc-prompt-box">Prompt to steer AI: "{cur.prompt}"</div>
        </div>
      </div>
    </div>
  );
}

/* ---------- Module 05: Review AI's Rust Drills ---------- */
const DRILLS = [
  {
    id: 'clone-loop',
    title: 'Drill 1 · The silent .clone() tax',
    code: 'fn count_matches(items: &Vec<String>, target: &str) -> usize {\n    let mut n = 0;\n    for item in items {\n        if item.clone() == target.to_string() {\n            n += 1;\n        }\n    }\n    n\n}',
    choices: [
      { text: 'It allocates two new heap Strings on every single iteration of the loop.', right: true },
      { text: 'usize cannot count past 255 items.', right: false },
      { text: 'for item in items moves ownership and fails to compile.', right: false },
    ],
    explain: 'Comparing item == target works with zero allocations because String derefs to &str. AI added .clone() and .to_string() to make types match quickly, turning a free comparison into two heap allocations per item.',
    prompt: 'Remove the heap allocations inside count_matches: take items: &[String] and compare item == target directly.',
  },
  {
    id: 'unwrap-prod',
    title: 'Drill 2 · The production panic',
    code: 'async fn get_user_age(headers: &HeaderMap) -> u32 {\n    let raw = headers.get("x-age").unwrap().to_str().unwrap();\n    raw.parse::<u32>().unwrap()\n}',
    choices: [
      { text: 'async fn cannot return a u32.', right: false },
      { text: 'Any missing or malformed header panics and crashes the request task.', right: true },
      { text: 'HeaderMap keys must be uppercase.', right: false },
    ],
    explain: 'Three chained .unwrap() calls mean one bad external request triggers a panic. Return Result<u32, AppError> or Option<u32> so bad input produces a 400 Bad Request instead of a crash.',
    prompt: 'Replace all .unwrap() calls with ? and return a Result<u32, StatusCode> so malformed headers return 400.',
  },
  {
    id: 'vec-contains',
    title: 'Drill 3 · Hidden O(n^2) in plain sight',
    code: 'fn filter_allowed(ids: &[u64], allowed: &[u64]) -> Vec<u64> {\n    ids.iter().copied()\n        .filter(|id| allowed.contains(id))\n        .collect()\n}',
    choices: [
      { text: 'allowed.contains(id) scans the whole slice for every id, making this O(n * m).', right: true },
      { text: '.copied() copies the entire Vec on every step.', right: false },
      { text: 'u64 cannot be compared with contains().', right: false },
    ],
    explain: 'This looks clean and passes unit tests with 5 items. At 50,000 items, it does 2.5 billion comparisons. Convert allowed into a HashSet once before the loop so each lookup is O(1).',
    prompt: 'Build a HashSet from allowed before filtering so filter_allowed runs in O(n + m) time instead of O(n * m).',
  },
  {
    id: 'mutex-await',
    title: 'Drill 4 · Holding a lock across .await',
    code: 'let mut guard = state.lock().unwrap();\nlet resp = reqwest::get(&guard.url).await?;\nguard.last_status = resp.status().as_u16();',
    choices: [
      { text: 'reqwest::get cannot take a &String.', right: false },
      { text: 'Holding a std::sync::Mutex across .await blocks other tasks and can deadlock the async runtime.', right: true },
      { text: 'resp.status() is not thread-safe.', right: false },
    ],
    explain: 'Never hold a standard Mutex guard while waiting on the network. Clone the URL string inside a short block, drop the lock, do the .await, then re-acquire the lock briefly to store the status.',
    prompt: 'Scope the Mutex guard so it drops before the .await call, then re-lock only to update last_status.',
  },
  {
    id: 'string-param',
    title: 'Drill 5 · Asking for ownership when a borrow works',
    code: 'fn word_count(text: String) -> usize {\n    text.split_whitespace().count()\n}',
    choices: [
      { text: 'split_whitespace() mutates text.', right: false },
      { text: 'Taking String forces callers to give up ownership or clone, when &str is enough.', right: true },
      { text: 'count() returns u64, not usize.', right: false },
    ],
    explain: 'Rule of thumb for reading AI code: if a function only reads text, its parameter should almost always be &str, not String. Accepting &str works for both String references and string literals.',
    prompt: 'Change text: String to text: &str so callers do not have to move or clone their strings.',
  },
];

export default function RustCourse() {
  const [solved, setSolved] = useState<Record<string, number>>({});

  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) setSolved(JSON.parse(raw));
    } catch {
      /* ignore storage errors */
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
            <li><a href="#m1">01 Memory</a></li>
            <li><a href="#m2">02 Ownership</a></li>
            <li><a href="#m3">03 Types</a></li>
            <li><a href="#m4">04 Algorithms</a></li>
            <li><a href="#m5">05 Review AI</a></li>
            <li><a href="#resources">Field Guide</a></li>
          </ul>
          <div className="rc-progress" aria-live="polite">
            Checkpoints passed: <strong>{passedCount} / {DRILLS.length}</strong>
          </div>
        </div>
      </nav>

      {/* MODULE 00 */}
      <section className="shell rc-mod" id="m0" aria-labelledby="m0-h">
        <div className="rc-mod__head">
          <span className="rc-mod__num">Module 00 · Start Here</span>
          <h2 className="rc-mod__title" id="m0-h">Who Rust is for, security basics, and how to read it.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">Why Rust exists</span>
          <div className="rc-body">
            <div className="rc-prose">
              <p>
                Every programming language trades off speed against safety. Python and JavaScript give you a chauffeur (a garbage collector) that cleans up memory while your program runs: easy to write, slower to execute. C and C++ give you Formula 1 speed with no seatbelts, which is why roughly 70% of major security bugs in browsers and operating systems have been C/C++ memory errors.
              </p>
              <p>
                Rust gives you Formula 1 speed with a strict safety inspector who refuses to let the car leave the garage until every bolt is checked. You do not need Rust for a quick landing page. You reach for it when speed, uptime, or security matter: cloud infrastructure, CLI tools, databases, browsers, and AI agent runtimes.
              </p>
            </div>

            <div className="rc-metaphor">
              <span className="rc-metaphor__k">Security for vibe coders (what the compiler cannot catch)</span>
              <p>
                Rust stops memory corruption, but it does not make an app hack-proof. When reviewing AI-generated Rust, always check five things: <strong>no <code>.unwrap()</code> in production</strong> (bad input can crash your server), <strong>no <code>unsafe</code> blocks</strong> without a clear reason, <strong>auth and SQL parameters</strong> (never paste user input into a query string), <strong><code>Cargo.toml</code> dependencies</strong> (stick to well-known crates and run <code>cargo audit</code>), and <strong>no hardcoded secrets</strong>.
              </p>
            </div>

            <div className="rc-lab">
              <div className="rc-lab__bar">
                <span className="label">How to read Rust · The 10 symbols that unlock 80% of any file</span>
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
                      <td><code>let x = 5;</code></td>
                      <td>A value that cannot change (immutable by default)</td>
                      <td><code>let name = "Maya";</code></td>
                    </tr>
                    <tr>
                      <td><code>let mut x = 5;</code></td>
                      <td>A value allowed to change (mutable)</td>
                      <td><code>let mut count = 0;</code></td>
                    </tr>
                    <tr>
                      <td><code>&amp;x</code></td>
                      <td>Borrow read-only (photocopy, do not take ownership)</td>
                      <td><code>print(&amp;name)</code></td>
                    </tr>
                    <tr>
                      <td><code>&amp;mut x</code></td>
                      <td>Borrow with a red pen (exclusive edit access)</td>
                      <td><code>add_one(&amp;mut count)</code></td>
                    </tr>
                    <tr>
                      <td><code>-&gt; Type</code></td>
                      <td>What the function returns</td>
                      <td><code>fn ok() -&gt; bool</code></td>
                    </tr>
                    <tr>
                      <td><code>::</code></td>
                      <td>"Inside of" (like a folder path for code)</td>
                      <td><code>String::from("hi")</code></td>
                    </tr>
                    <tr>
                      <td><code>&lt;T&gt;</code></td>
                      <td>"Of type T" (a container holding something)</td>
                      <td><code>Vec&lt;String&gt;</code></td>
                    </tr>
                    <tr>
                      <td><code>Option&lt;T&gt;</code></td>
                      <td>Either <code>Some(value)</code> or <code>None</code> (replaces null)</td>
                      <td><code>Option&lt;User&gt;</code></td>
                    </tr>
                    <tr>
                      <td><code>Result&lt;T, E&gt;</code></td>
                      <td>Either <code>Ok(value)</code> or <code>Err(error)</code></td>
                      <td><code>Result&lt;File, Error&gt;</code></td>
                    </tr>
                    <tr>
                      <td><code>?</code></td>
                      <td>"If this failed, stop and pass the error up"</td>
                      <td><code>let s = read_file()?;</code></td>
                    </tr>
                  </tbody>
                </table>
              </div>

              <div className="rc-split" style={{ marginTop: 18 }}>
                <pre className="rc-code">{`fn greet(name: Option<&str>) -> String {
    match name {
        Some(n) => format!("Hello, {n}"),
        None => String::from("Hello, stranger"),
    }
}`}</pre>
                <div>
                  <div className="label" style={{ marginBottom: 8 }}>15-second English translation</div>
                  <p className="rc-note" style={{ marginTop: 0 }}>
                    Define a function <code>greet</code> that takes a borrowed text string that might be missing (<code>Option&lt;&amp;str&gt;</code>) and returns a new <code>String</code>. Check both cases with <code>match</code>: if a name exists, format a greeting; if not, return a fallback.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 01 */}
      <section className="shell rc-mod" id="m1" aria-labelledby="m1-h">
        <div className="rc-mod__head">
          <span className="rc-mod__num">Module 01 · Systems Thinking</span>
          <h2 className="rc-mod__title" id="m1-h">The desk and the warehouse: Stack vs. Heap.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">First principle</span>
          <div className="rc-body">
            <div className="rc-prose">
              <p>
                Every program you run only has two places to put data in RAM: the stack and the heap. Python and JavaScript hide this distinction behind a garbage collector that pauses your program to clean up after you. Rust refuses to hide it, because knowing where data lives is how you predict speed and bugs.
              </p>
            </div>

            <div className="rc-metaphor">
              <span className="rc-metaphor__k">Plain-English model</span>
              <p>
                The <strong>stack</strong> is your desk. You put fixed-size index cards on top and sweep them off the moment a function returns. The <strong>heap</strong> is a warehouse down the street. You rent space for variable-size boxes (like user text or growing lists), and keep a claim ticket (a pointer) on your desk.
              </p>
            </div>

            <MemoryLab />

            <div className="rc-media">
              <div className="label" style={{ marginBottom: 12 }}>Watch to lock it in</div>
              <div className="rc-video-grid">
                <YouTubeEmbed
                  id="5C_HPTJg5ek"
                  title="Rust in 100 Seconds"
                  channel="Fireship"
                  note="Fast orientation to why Rust exists and why it skips garbage collection."
                />
                <YouTubeEmbed
                  id="HpyIqeOzJq8"
                  title="Why is the Stack so fast?"
                  channel="Core Dumped"
                  note="Clear visual breakdown of stack frames, CPU cache locality, and heap allocation cost."
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 02 */}
      <section className="shell rc-mod" id="m2" aria-labelledby="m2-h">
        <div className="rc-mod__head">
          <span className="rc-mod__num">Module 02 · Rust Core</span>
          <h2 className="rc-mod__title" id="m2-h">One owner, many readers, or one red pen.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">First principle</span>
          <div className="rc-body">
            <div className="rc-prose">
              <p>
                Most crashes in C and C++ happen because two parts of a program hold the same warehouse key: one deletes the box while the other is still reading it. Rust solves this at compile time with three rules. Every value has one owner. When the owner leaves scope, the value is freed. You can lend out any number of read-only references (<code>&amp;T</code>), or one single mutable reference (<code>&amp;mut T</code>), never both at the same time.
              </p>
            </div>

            <div className="rc-media">
              <div className="label" style={{ marginBottom: 12 }}>Custom explainer · 60 seconds</div>
              <div className="rc-video-grid rc-video-grid--single">
                <figure className="rc-vid">
                  <div className="rc-vid__frame">
                    <video controls preload="metadata" playsInline>
                      <source src="/media/rust-ownership.mp4" type="video/mp4" />
                      <track kind="captions" src="/media/rust-ownership.vtt" srcLang="en" label="English" default />
                    </video>
                  </div>
                  <figcaption className="rc-vid__cap">
                    <strong>Ownership in 60 seconds.</strong> Move, immutable borrow, and mutable borrow visualized as a manuscript and a red pen.
                  </figcaption>
                </figure>
              </div>
            </div>

            <BorrowLab />

            <div className="rc-media">
              <div className="label" style={{ marginBottom: 12 }}>Go deeper</div>
              <div className="rc-video-grid rc-video-grid--single">
                <YouTubeEmbed
                  id="VFIOSWy93H0"
                  title="Understanding Ownership in Rust"
                  channel="Let's Get Rusty"
                  note="Walks through moves, clones, slices, and how ownership flows through functions."
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 03 */}
      <section className="shell rc-mod" id="m3" aria-labelledby="m3-h">
        <div className="rc-mod__head">
          <span className="rc-mod__num">Module 03 · Type Safety</span>
          <h2 className="rc-mod__title" id="m3-h">No null, no silent surprises: Option and Result.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">First principle</span>
          <div className="rc-body">
            <div className="rc-prose">
              <p>
                As an editor, you know that ambiguity hides bugs. In dynamic languages, any variable might secretly be <code>null</code> or throw an exception three files away. Rust uses algebraic enums (<code>Option&lt;T&gt;</code> for something that might be missing, <code>Result&lt;T, E&gt;</code> for something that might fail) so the compiler checks that every branch is accounted for before your code ships.
              </p>
            </div>

            <TypesLab />

            <div className="rc-media">
              <div className="label" style={{ marginBottom: 12 }}>Watch to lock it in</div>
              <div className="rc-video-grid rc-video-grid--single">
                <YouTubeEmbed
                  id="XQWX7dMqY3U"
                  title="Enums and Pattern Matching in Rust"
                  channel="Let's Get Rusty"
                  note="How Rust enums hold data and why exhaustive match replaces null checks."
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 04 */}
      <section className="shell rc-mod" id="m4" aria-labelledby="m4-h">
        <div className="rc-mod__head">
          <span className="rc-mod__num">Module 04 · LeetCode Mental Models</span>
          <h2 className="rc-mod__title" id="m4-h">Read the shape of work, not 300 memorized tricks.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">First principle</span>
          <div className="rc-body">
            <div className="rc-prose">
              <p>
                AI can write a binary search or a graph traversal in two seconds. What it still gets wrong is choosing the right data structure when you do not specify one. Learning algorithms as a vibe coder means recognizing six recurring shapes so you catch quadratic slowdowns before they hit real traffic.
              </p>
            </div>

            <AlgoLab />

            <div className="rc-media">
              <div className="label" style={{ marginBottom: 12 }}>Watch to lock it in</div>
              <div className="rc-video-grid">
                <YouTubeEmbed
                  id="g2nLtSfll6g"
                  title="Big-O Notation in 100 Seconds"
                  channel="Fireship"
                  note="Quick visual intuition for how growth curves diverge as input scales."
                />
                <YouTubeEmbed
                  id="__vSpZpBeJQ"
                  title="Big-O Notation for Coding Interviews"
                  channel="NeetCode"
                  note="Practical tour of the exact complexities that show up in real code and interviews."
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* MODULE 05 */}
      <section className="shell rc-mod" id="m5" aria-labelledby="m5-h">
        <div className="rc-mod__head">
          <span className="rc-mod__num">Module 05 · Concurrency &amp; AI Review</span>
          <h2 className="rc-mod__title" id="m5-h">Audit the Rust an AI agent just wrote for you.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">5 live drills</span>
          <div className="rc-body">
            <div className="rc-prose">
              <p>
                Concurrency is one cook juggling three pots (<code>async/await</code>); parallelism is three cooks at three stoves (OS threads). Rust applies the exact same borrow rules to both, so two threads cannot mutate the same memory at once. Where AI still trips is performance shortcuts, panics, and lock lifetimes.
              </p>
            </div>

            <div className="rc-lab">
              <div className="rc-lab__bar">
                <span className="label">Systems intuition · Latency scale (humanized)</span>
              </div>
              <div className="rc-table-wrap">
              <table className="rc-ops-table">
                <thead>
                  <tr>
                    <th>Operation</th>
                    <th>Real time</th>
                    <th>If 1 CPU cycle = 1 second</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Read from CPU L1 cache (stack)</td>
                    <td className="num">~1 ns</td>
                    <td>1 second (grabbing a card on your desk)</td>
                  </tr>
                  <tr>
                    <td>Read from RAM (heap pointer hop)</td>
                    <td className="num">~100 ns</td>
                    <td>2 minutes (walking to the filing cabinet)</td>
                  </tr>
                  <tr>
                    <td>Read from SSD disk</td>
                    <td className="num">~100 us</td>
                    <td>1 day (driving to the warehouse)</td>
                  </tr>
                  <tr className="warn">
                    <td>Network API round trip (across US)</td>
                    <td className="num">~50 ms</td>
                    <td>1.5 years (never hold a Mutex lock across this)</td>
                  </tr>
                </tbody>
              </table>
              </div>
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
      <section className="shell rc-mod" id="resources" aria-labelledby="res-h" style={{ borderBottom: 0 }}>
        <div className="rc-mod__head">
          <span className="rc-mod__num">Field Guide · Translation &amp; Next Steps</span>
          <h2 className="rc-mod__title" id="res-h">English-major glossary and where to go next.</h2>
        </div>

        <div className="rc-grid">
          <span className="rc-col-label">Glossary</span>
          <div className="rc-body">
            <div className="rc-table-wrap">
            <table className="rc-res-table">
              <thead>
                <tr>
                  <th>Systems term</th>
                  <th>Plain-English translation</th>
                  <th>What to check in AI code</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><code>Stack</code></td>
                  <td>Your desk: fixed-size cards, cleared when a function ends</td>
                  <td>Small numbers and references live here for free.</td>
                </tr>
                <tr>
                  <td><code>Heap</code></td>
                  <td>A warehouse for variable-size boxes (<code>String</code>, <code>Vec</code>)</td>
                  <td>Watch for hidden allocations inside loops.</td>
                </tr>
                <tr>
                  <td><code>Ownership</code></td>
                  <td>One single editor-in-chief per heap box</td>
                  <td>If a helper only reads data, pass <code>&amp;str</code> or <code>&amp;[T]</code>.</td>
                </tr>
                <tr>
                  <td><code>&amp;T</code> / <code>&amp;mut T</code></td>
                  <td>Many read-only proofs, or one red pen</td>
                  <td>Fix the borrow scope instead of adding <code>.clone()</code>.</td>
                </tr>
                <tr>
                  <td><code>Option</code> / <code>Result</code></td>
                  <td>Explicit states for missing data or failure, no silent <code>null</code></td>
                  <td>Flag every <code>.unwrap()</code> outside of tests.</td>
                </tr>
                <tr>
                  <td><code>Big-O</code></td>
                  <td>How fast work explodes as user data grows</td>
                  <td>Flag <code>.contains()</code> on a <code>Vec</code> inside a loop; ask for a <code>HashSet</code>.</td>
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
                  <td><a href="https://rust-book.cs.brown.edu/" target="_blank" rel="noreferrer">The Rust Book (Brown Univ. interactive edition)</a></td>
                  <td>Ownership, lifetimes, traits, smart pointers</td>
                  <td>Do the built-in memory diagram quizzes in chapters 4 and 10 before asking AI to explain.</td>
                </tr>
                <tr>
                  <td><a href="https://github.com/rust-lang/rustlings" target="_blank" rel="noreferrer">Rustlings</a></td>
                  <td>Reading compiler errors without panicking</td>
                  <td>Turn off autocomplete for 20 minutes a day and read <code>rustc</code> suggestions line by line.</td>
                </tr>
                <tr>
                  <td><a href="https://neetcode.io/roadmap" target="_blank" rel="noreferrer">NeetCode 150 Roadmap</a></td>
                  <td>DSA pattern recognition</td>
                  <td>Read a problem, name the pattern out loud in 60 seconds, then check your intuition against the solution.</td>
                </tr>
                <tr>
                  <td><a href="https://teachyourselfcs.com/" target="_blank" rel="noreferrer">Teach Yourself CS</a></td>
                  <td>Systems architecture, OS, networking, databases</td>
                  <td>Treat the first chapter of <em>Designing Data-Intensive Applications</em> as your vocabulary base for backend tradeoffs.</td>
                </tr>
                <tr>
                  <td><a href="https://play.rust-lang.org/" target="_blank" rel="noreferrer">Rust Playground</a></td>
                  <td>Zero-install sandbox in the browser</td>
                  <td>Paste any suspicious AI snippet here, click Run or Clippy, and read every warning.</td>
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
