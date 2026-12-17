import { memo } from 'react';

const COLORS = ['#ff6b6b', '#4dabf7', '#69db7c', '#ffd43b', '#da77f2', '#ff922b', '#3bc9db'];

// тёмные ники осветляем, чтобы читались
function readable(hex) {
  const n = parseInt(hex.slice(1), 16);
  let c = [n >> 16, (n >> 8) & 255, n & 255];
  if (c[0] * 0.3 + c[1] * 0.6 + c[2] * 0.1 < 90) c = c.map((x) => Math.round(x + (255 - x) * 0.45));
  return `rgb(${c})`;
}

function body(text, twitchTag, emotes, on, s) {
  const bad = s.bad.toLowerCase().split(',').map((w) => w.trim()).filter(Boolean);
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
    if (url) img(url, w);
    else if (s.links && /https?:|www\./.test(w)) out.push('[ссылка]');
    else out.push(bad.some((x) => w.toLowerCase().includes(x)) ? '***' : w);
  });
  let last = 0;
  for (const [a, b, id] of ranges) {
    words(chars.slice(last, a).join(''));
    const name = chars.slice(a, b + 1).join('');
    on ? img(`https://static-cdn.jtvnw.net/emoticons/v2/${id}/default/dark/2.0`, name) : out.push(name);
    last = b + 1;
  }
  words(chars.slice(last).join(''));
  const only = s.bigOnly && out.some((x) => typeof x !== 'string') && out.every((x) => typeof x !== 'string' || !x.trim());
  return only ? <span className="big">{out}</span> : out;
}

export default memo(function Message({ m, emotes, badges, s, onUser }) {
  if (m.system) return <div className="msg system">{m.system}</div>;
  const color = s.nickOwn ? readable(m.color || COLORS[m.name.charCodeAt(0) % COLORS.length]) : s.nickColor;
  const words = s.highlight.toLowerCase().split(',').map((w) => w.trim()).filter(Boolean);
  if (s.mention && s.channel) words.push(`@${s.channel}`);
  const hit = words.some((w) => m.text.toLowerCase().includes(w));
  const role = s.roles && ['broadcaster', 'moderator', 'vip'].find((r) => m.badges.some((b) => b.startsWith(`${r}/`)));
  return (
    <div className={`msg${hit ? ' hit' : ''}${role ? ` ${role}` : ''}${s.first && m.first ? ' new' : ''}`}>
      {s.first && m.first && <div className="note">Первое сообщение в чате</div>}
      {s.reply && m.reply && <div className="note">Ответ для {m.reply}</div>}
      {s.time && <span className="time">{m.time} </span>}
      {s.badges && m.badges.map((b) => badges.get(b) && <img key={b} className="badge" src={badges.get(b)} alt={b} title={b} />)}
      <b className="nick" style={{ color }} onMouseDown={(e) => e.stopPropagation()} onClick={() => onUser?.(m.user)}>{m.name}</b>{s.block ? <br /> : m.action ? " " : `${s.separator} `}
      <span style={m.action ? { color } : undefined}>{body(m.text, m.emotes, emotes, s.emotes, s)}</span>
      {m.count > 1 && <b> x{m.count}</b>}
    </div>
  );
});
