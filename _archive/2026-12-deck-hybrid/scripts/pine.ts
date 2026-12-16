/**
 * The playable Pinecone chart, on the home page and on the timeline.
 *
 * Swaps the plain chart (both models, every value) for the playable one that ships hidden
 * beside it (src/components/story/ChartPlay.astro): a switch between the small and the
 * large model, and a row for each of the four conditions. Hovering or tapping a row picks
 * it; the switch moves all four bars to the other model's values, and the numbers count
 * to their new values. Arrow keys move along the rows and across the switch.
 *
 * The page passes onChange, which moves the 3D bars and plays a soft note. The 3D bars can
 * pick too (hovering or tapping them): the page calls set() with what was picked.
 */

export type PineState = { model: number; cond: number };

export type PineChart = {
  readonly state: PineState;
  set(model: number, cond: number, hover?: boolean): void;
  /** The model names and the condition labels, as the chart prints them. */
  readonly models: string[];
  readonly conds: string[];
  value(model: number, cond: number): number;
};

/** `hover` is true when a mouse passing over picked it (the page waits for it to rest before a note). */
export function initPineChart(onChange: (s: PineState, value: number, hover: boolean) => void): PineChart | null {
  const fig = document.querySelector<HTMLElement>('[data-chart]');
  const play = fig?.querySelector<HTMLElement>('[data-chart-play]');
  const flat = fig?.querySelector<HTMLElement>('[data-chart-static]');
  if (!fig || !play || !flat) return null;

  const motion = document.documentElement.classList.contains('motion');
  const modelButtons = [...play.querySelectorAll<HTMLButtonElement>('[data-model]')];
  const rows = [...play.querySelectorAll<HTMLButtonElement>('[data-cond]')];
  const rowGroup = play.querySelector<HTMLElement>('.play__rows');
  const say = play.querySelector<HTMLElement>('[data-chart-say]');
  const values = rows.map((r) => (r.dataset.values ?? '').split(' ').map(Number));
  const models = modelButtons.map((b) => b.textContent?.trim() ?? '');
  const conds = rows.map((r) => r.querySelector('.play__label')?.textContent?.trim() ?? '');
  const keyClass = `${play.dataset.prefix ?? 'chart'}__row--key`;
  const bars = rows.map((r) => r.querySelector<HTMLElement>('[data-bar]')!);
  const vals = rows.map((r) => r.querySelector<HTMLElement>('[data-val]')!);
  const shown = rows.map((_, i) => values[i][0]);

  const state: PineState = { model: 0, cond: Number(play.dataset.key ?? 0) };

  flat.hidden = true;
  play.hidden = false;

  // The numbers count to their new values while the bars move.
  let countFrom: number[] = shown.slice();
  let countStart = 0;
  let counting = 0;
  const COUNT_MS = 650;
  function count(now: number) {
    const k = Math.min(1, (now - countStart) / COUNT_MS);
    const e = 1 - Math.pow(1 - k, 3);
    for (let i = 0; i < rows.length; i++) {
      const v = Math.round(countFrom[i] + (values[i][state.model] - countFrom[i]) * e);
      if (v !== shown[i]) {
        shown[i] = v;
        vals[i].textContent = `${v}%`;
      }
    }
    counting = k < 1 ? requestAnimationFrame(count) : 0;
  }

  function render(modelChanged: boolean) {
    // Radio groups with a roving tab stop: only the chosen model and the chosen row take Tab.
    modelButtons.forEach((b, m) => {
      b.setAttribute('aria-checked', String(m === state.model));
      b.tabIndex = m === state.model ? 0 : -1;
    });
    rows.forEach((r, i) => {
      const on = i === state.cond;
      r.setAttribute('aria-checked', String(on));
      r.tabIndex = on ? 0 : -1;
      r.classList.toggle(keyClass, on);
      bars[i].style.setProperty('--v', String(values[i][state.model] / 100));
    });
    rowGroup?.setAttribute('aria-label', models[state.model]);
    if (modelChanged) {
      if (motion) {
        cancelAnimationFrame(counting);
        countFrom = shown.slice();
        countStart = performance.now();
        counting = requestAnimationFrame(count);
      } else {
        for (let i = 0; i < rows.length; i++) {
          shown[i] = values[i][state.model];
          vals[i].textContent = `${shown[i]}%`;
        }
      }
    }
    if (say) say.textContent = `${models[state.model]}, ${conds[state.cond]}: ${values[state.cond][state.model]}%`;
  }

  function set(model: number, cond: number, hover = false) {
    model = Math.max(0, Math.min(models.length - 1, model));
    cond = Math.max(0, Math.min(rows.length - 1, cond));
    if (model === state.model && cond === state.cond) return;
    const modelChanged = model !== state.model;
    state.model = model;
    state.cond = cond;
    render(modelChanged);
    onChange(state, values[cond][model], hover);
  }

  modelButtons.forEach((b, m) => b.addEventListener('click', () => set(m, state.cond)));
  rows.forEach((r, i) => {
    r.addEventListener('click', () => set(state.model, i));
    // A mouse picks a row by passing over it; a finger picks it with a tap (the click).
    r.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') set(state.model, i, true);
    });
  });

  // Arrow keys: along the rows, and across the switch. They stay inside the chart, so
  // the page (or the timeline's track) does not move under them. The next control is right
  // beside the last one, so focusing it must not scroll either (it jumped the page 469px).
  play.addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    const inRows = rows.includes(t as HTMLButtonElement);
    const inModels = modelButtons.includes(t as HTMLButtonElement);
    if (!inRows && !inModels) return;
    let model = state.model;
    let cond = state.cond;
    if (inRows) {
      const i = rows.indexOf(t as HTMLButtonElement);
      if (e.key === 'ArrowDown' || e.key === 'ArrowRight') cond = Math.min(rows.length - 1, i + 1);
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft') cond = Math.max(0, i - 1);
      else if (e.key === 'Home') cond = 0;
      else if (e.key === 'End') cond = rows.length - 1;
      else return;
      rows[cond].focus({ preventScroll: true });
    } else {
      const m = modelButtons.indexOf(t as HTMLButtonElement);
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') model = Math.min(models.length - 1, m + 1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') model = Math.max(0, m - 1);
      else return;
      modelButtons[model].focus({ preventScroll: true });
    }
    e.preventDefault();
    e.stopPropagation();
    set(model, cond);
  });

  render(false);
  return {
    state,
    set,
    models,
    conds,
    value: (m, c) => values[c]?.[m] ?? 0,
  };
}

/**
 * The value tag that floats over the selected 3D bar. The world says where (screen px) and
 * whether it is in view; this writes the DOM only when something changed.
 */
export function pineTag(chart: PineChart) {
  const el = document.querySelector<HTMLElement>('[data-pine-tag]');
  const valEl = el?.querySelector<HTMLElement>('[data-tag-val]');
  const labelEl = el?.querySelector<HTMLElement>('[data-tag-label]');
  let lastX = NaN;
  let lastY = NaN;
  let lastOn = false;
  let lastKey = -1;
  let halfW = 0;
  return (on: boolean, x: number, y: number) => {
    if (!el || !valEl || !labelEl) return;
    if (on !== lastOn) {
      el.classList.toggle('is-on', on);
      lastOn = on;
    }
    if (!on) return;
    const { model, cond } = chart.state;
    const key = model * 100 + cond;
    if (key !== lastKey) {
      lastKey = key;
      valEl.textContent = `${chart.value(model, cond)}%`;
      labelEl.textContent = `${chart.models[model]}, ${chart.conds[cond]}`;
      halfW = el.offsetWidth / 2;
    }
    // Kept whole on screen, however far right the bar stands.
    const edge = halfW + 20;
    const rx = Math.round(Math.max(edge, Math.min(window.innerWidth - edge, x)));
    const ry = Math.round(y);
    if (rx !== lastX || ry !== lastY) {
      lastX = rx;
      lastY = ry;
      el.style.transform = `translate3d(${rx}px, ${ry}px, 0) translate(-50%, 10px)`;
    }
  };
}
