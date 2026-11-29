/**
 * Captions for the rap video, built from the lyric timings in src/data/rap.json.
 * Each written line shows from its first word until the next line starts (or for
 * at most six seconds, so a line does not hang over an instrumental).
 */
import type { APIRoute } from 'astro';
import rap from '../../data/rap.json';

export const prerender = true;

type Line = { text: string; start: number };
const lines: Line[] = (rap.sections as { lines: Line[] }[]).flatMap((s) => s.lines);

const stamp = (t: number) => {
  const ms = Math.round(t * 1000);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor((ms % 3600000) / 60000);
  const s = Math.floor((ms % 60000) / 1000);
  const r = ms % 1000;
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${p(h)}:${p(m)}:${p(s)}.${p(r, 3)}`;
};

export const GET: APIRoute = () => {
  const cues = lines.map((line, i) => {
    const next = lines[i + 1]?.start ?? rap.duration;
    const end = Math.min(next, line.start + 6);
    return `${stamp(line.start)} --> ${stamp(end)}\n${line.text}`;
  });
  return new Response(`WEBVTT\n\n${cues.join('\n\n')}\n`, { headers: { 'Content-Type': 'text/vtt; charset=utf-8' } });
};
