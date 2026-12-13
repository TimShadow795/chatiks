import { memo } from 'react';

const COLORS = ['#ff6b6b', '#4dabf7', '#69db7c', '#ffd43b', '#da77f2', '#ff922b', '#3bc9db'];

// тёмные ники осветляем, чтобы читались
function readable(hex) {
  const n = parseInt(hex.slice(1), 16);
  let c = [n >> 16, (n >> 8) & 255, n & 255];
  if (c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1 < 90) c = c.map((x) => Math.round(x + (255 - x) * 0.45));
  return `rgb(${c})`;
}

function body(text, twitchTag, emotes, on) {
  const chars = Array.from(text); // Twitch считает позиции по символам Unicode
  const ranges = [];
  for (const group of (twitchTag || '').split('/').filter(Boolean)) {
    const [id, pos] = group.split(':');
    for (const r of pos.split(',')) ranges.push([...r.split('-').map(Number), id]);
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const out = [];
  const img = (src, name) => out.push(<img key={out.length} className="emote" src={src} alt={name} title={name} />);
  const words = (s) => s.split(/(\s+)/).forEach((w) => {
    const url = on && emotes.get(w);
    url ? img(url, w) : out.push(w);
  });
  let last = 0;
  for (const [a, b, id] of ranges) {
    words(chars.slice(last, a).join(''));
    const name = chars.slice(a, b + 1).join('');
    on ? img(`https://static-cdn.jtvnw.net/emoticons/v2/${id}/default/dark/2.0`, name) : out.push(name);
    last = b + 1;
  }
  words(chars.slice(last).join(''));
  return out;
}

export default memo(function Message({ m, emotes, badges, s }) {
  if (m.system) return <div className="msg system">{m.system}</div>;
  const color = s.nickOwn ? readable(m.color || COLORS[m.name.charCodeAt(0) % COLORS.length]) : s.nickColor;
  const words = s.highlight.toLowerCase().split(',').map((w) => w.trim()).filter(Boolean);
  const hit = words.some((w) => m.text.toLowerCase().includes(w));
  return (
    <div className={`msg${hit ? ' hit' : ''}`}>
      {s.time && <span className="time">{m.time} </span>}
      {s.badges && m.badges.map((b) => badges.get(b) && <img key={b} className="badge" src={badges.get(b)} alt={b} title={b} />)}
      <b style={{ color }}>{m.name}</b>{s.block ? <br /> : m.action ? " " : ": "}
      <span style={m.action ? { color } : undefined}>{body(m.text, m.emotes, emotes, s.emotes)}</span>
    </div>
  );
});
