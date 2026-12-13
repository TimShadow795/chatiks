const get = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);

// ---- эмодзи 7TV, BTTV, FFZ ----
const seven = (list = []) => list.map((e) => [e.name, `https://cdn.7tv.app/emote/${e.id}/2x.webp`]);
const bttv = (list = []) => list.map((e) => [e.code, `https://cdn.betterttv.net/emote/${e.id}/2x`]);
const ffz = (d) => Object.values(d?.sets || {}).flatMap((s) => s.emoticons.map((e) => [e.name, e.urls['2'] || e.urls['1']]));

export async function loadEmotes(id, login) {
  const [sg, bg, fg, s, b, f] = await Promise.all([
    get('https://7tv.io/v3/emote-sets/global'),
    get('https://api.betterttv.net/3/cached/emotes/global'),
    get('https://api.frankerfacez.com/v1/set/global'),
    get(`https://7tv.io/v3/users/twitch/${id}`),
    get(`https://api.betterttv.net/3/cached/users/twitch/${id}`),
    get(`https://api.frankerfacez.com/v1/room/${login}`),
  ]);
  return new Map([
    ...ffz(fg), ...bttv(bg || []), ...seven(sg?.emotes),
    ...ffz(f), ...bttv([...(b?.channelEmotes || []), ...(b?.sharedEmotes || [])]), ...seven(s?.emote_set?.emotes),
  ]);
}

export async function loadBadges(login) {
  const [g, c] = await Promise.all([
    get('https://api.ivr.fi/v2/twitch/badges/global'),
    get(`https://api.ivr.fi/v2/twitch/badges/channel?login=${login}`),
  ]);
  const map = new Map();
  for (const set of [...(g || []), ...(c || [])])
    for (const v of set.versions) map.set(`${set.set_id}/${v.id}`, v.image_url_2x);
  return map;
}

// ---- чат (анонимное чтение, пароль не нужен) ----
function parse(line) {
  const tags = {};
  if (line[0] === '@') {
    const end = line.indexOf(' ');
    for (const part of line.slice(1, end).split(';')) {
      const i = part.indexOf('=');
      tags[part.slice(0, i)] = part.slice(i + 1).replace(/\\s/g, ' ').replace(/\\:/g, ';');
    }
    line = line.slice(end + 1);
  }
  const m = line.match(/^(?::(\S+) )?(\S+)(?: ([^:]*))?(?::(.*))?$/) || [];
  return { tags, user: m[1]?.split('!')[0], cmd: m[2], text: m[4] || '' };
}

export function connect(channel, on, silence) {
  let current, next, timer, nextAt = 0, last = Date.now(), closed = false;
  const seen = new Set();
  const retry = () => { clearTimeout(timer); if (!closed) timer = setTimeout(open, 2000); };
  // новое соединение открывается рядом со старым, старое закрывается после входа: сообщения не теряются
  function open() {
    if (closed || next) return;
    const ws = new WebSocket('wss://irc-ws.chat.twitch.tv:443');
    next = ws; nextAt = Date.now();
    ws.onopen = () => {
      ws.send('CAP REQ :twitch.tv/tags twitch.tv/commands');
      ws.send(`NICK justinfan${Math.floor(Math.random() * 90000) + 1000}`);
      ws.send(`JOIN #${channel}`);
    };
    ws.onmessage = (ev) => {
      for (const line of ev.data.split('\r\n').filter(Boolean)) {
        const p = parse(line);
        if (closed || (ws !== current && ws !== next)) return;
        if (p.cmd === 'PING') { ws.send('PONG :tmi.twitch.tv'); continue; }
        if (p.cmd === 'RECONNECT') { open(); continue; }
        if (p.cmd === 'ROOMSTATE' && ws === next) {
          const old = current; current = ws; next = null; last = Date.now(); old?.close();
        }
        if (p.cmd === 'PRIVMSG' || p.cmd === 'USERNOTICE') {
          last = Date.now();
          if (seen.has(p.tags.id)) continue;
          seen.add(p.tags.id);
          if (seen.size > 1000) seen.delete(seen.values().next().value);
        }
        on(p);
      }
    };
    ws.onclose = () => {
      if (closed) return;
      if (ws === next) next = null;
      else if (ws === current) { current = null; on({ cmd: 'LOST', tags: {} }); }
      else return;
      if (!current && !next) retry();
    };
  }
  const watch = setInterval(() => {
    const sec = silence();
    if (next && Date.now() - nextAt > 10000) { // попытка зависла
      const dead = next; next = null; dead.close();
      if (!current) retry();
    } else if (sec && current && Date.now() - last > sec * 1000) { last = Date.now(); open(); }
  }, 1000);
  open();
  return () => { closed = true; clearTimeout(timer); clearInterval(watch); current?.close(); next?.close(); };
}
