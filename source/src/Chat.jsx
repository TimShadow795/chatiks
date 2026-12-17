import { useEffect, useRef, useState } from 'react';
import { getCurrentWindow, Window } from '@tauri-apps/api/window';
import { connect, loadEmotes, loadBadges } from './twitch';
import { useSettings, chatVars, chatFlags } from './settings';
import Message from './Message';
import UserCard from './UserCard';
import { speak, skip, stop as stopVoice } from './speaker';
import { listen, emit } from '@tauri-apps/api/event';

export default function Chat() {
  const [s] = useSettings();
  const [msgs, setMsgs] = useState([]);
  const [emotes, setEmotes] = useState(new Map());
  const [badges, setBadges] = useState(new Map());
  const list = useRef(null), stuck = useRef(true), top = useRef(0), now = useRef(s);
  now.current = s;
  const [combo, setCombo] = useState(null);
  const chain = useRef({ key: '', count: 0 });
  useEffect(() => { chain.current = { key: '', count: 0 }; setCombo(null); }, [s.channel]);
  useEffect(() => {
    if (!combo || combo.out) return;
    const t = setTimeout(() => { chain.current = { key: '', count: 0 }; setCombo((c) => c && { ...c, out: true }); }, now.current.comboTime * 1000);
    return () => clearTimeout(t);
  }, [combo]);
  const [card, setCard] = useState(null);
  useEffect(() => setCard(null), [s.channel]);
  const emoteNames = useRef(emotes), seen = useRef({ times: [], people: new Set() }), paused = useRef(false);
  emoteNames.current = emotes;
  const badgeRef = useRef(badges);
  badgeRef.current = badges;
  const [stats, setStats] = useState('');

  useEffect(() => { if (!s.speak) stopVoice(); }, [s.speak]);
  useEffect(() => {
    const offs = [listen('say-test', () => speak('Привет, чат! Это проверка голоса.', now.current)), listen('say-skip', skip),
      listen('mod-hello', () => { emit('chat-emotes', [...emoteNames.current]); emit('chat-badges', [...badgeRef.current]); })];
    const keys = (e) => {
      if (e.code === 'Space') { e.preventDefault(); paused.current = !paused.current; }
      if (e.code === 'Delete') setMsgs([]);
      if (e.code === 'KeyS') skip();
    };
    addEventListener('keydown', keys);
    const timer = setInterval(() => {
      const c = seen.current;
      c.times = c.times.filter((x) => Date.now() - x < 60000);
      setStats(`${c.times.length} сообщ./мин · ${c.people.size} пишущих${paused.current ? ' · пауза' : ''}`);
    }, 1000);
    return () => { removeEventListener('keydown', keys); clearInterval(timer); offs.forEach((p) => p.then((off) => off())); };
  }, []);

  const toBottom = () => { if (stuck.current) list.current.scrollTop = list.current.scrollHeight; };
  useEffect(() => { getCurrentWindow().setAlwaysOnTop(s.onTop); }, [s.onTop]);
  useEffect(() => { getCurrentWindow().setDecorations(!(s.frameless || s.xp)); }, [s.frameless, s.xp]);
  useEffect(toBottom);

  useEffect(() => {
    const channel = s.channel;
    if (!channel) return;
    let alive = true, queue = [], n = 0, loaded = false;
    emit('chat-reset', channel); stopVoice(); seen.current = { times: [], people: new Set() }; setMsgs([]); setEmotes(new Map()); setBadges(new Map()); stuck.current = true;
    loadBadges(channel).then((b) => { if (!alive) return; setBadges(b); emit('chat-badges', [...b]); });
    const push = (m) => { const x = { ...m, key: `${channel}-${++n}` }; queue.push(x); emit('chat-msg', x); };
    const stop = connect(channel, ({ cmd, tags, user, text }) => {
      if (cmd === 'LOST') push({ system: 'Связь пропала, переподключаюсь…' });
      if (cmd === 'ROOMSTATE' && !loaded && tags['room-id']) {
        loaded = true;
        push({ system: `Подключено к ${channel}` });
        loadEmotes(tags['room-id'], channel).then((e) => { if (!alive) return; setEmotes(e); emit('chat-emotes', [...e]); });
      }
      if (cmd === 'PRIVMSG') {
        const { hidden, commands } = now.current;
        if (hidden.toLowerCase().split(',').map((x) => x.trim()).includes(user)) return;
        if (commands && text.startsWith('!')) return;
        const action = text.startsWith('\u0001ACTION ');
        const o = now.current;
        const first = tags['first-msg'] === '1';
        if (o.speak) {
          const words = `${o.highlight},${o.mention ? `@${o.channel}` : ''}`.toLowerCase().split(',').map((w) => w.trim()).filter(Boolean);
          const command = /^!(say|с) /i.test(text);
          const wanted = { all: !text.startsWith('!') || command, first, command, mention: words.some((w) => text.toLowerCase().includes(w)) }[o.speakMode];
          const bad = o.bad.toLowerCase().split(',').map((w) => w.trim()).filter(Boolean);
          const clean = text.replace(/^!(say|с) /i, '').split(/\s+/)
            .filter((w) => !emoteNames.current.has(w) && !/https?:|www\./.test(w) && !bad.some((x) => w.toLowerCase().includes(x)))
            .join(' ').replace(/(.)\1{3,}/g, '$1$1$1').slice(0, 150);
          if (wanted && clean && !tags.emotes) speak(o.speakNick ? `${user.replace(/[_\d]+/g, ' ')} пишет: ${clean}` : clean, o);
        }
        const twitchId = tags.emotes?.split(':')[0];
        const src = twitchId
          ? `https://static-cdn.jtvnw.net/emoticons/v2/${twitchId}/default/dark/2.0`
          : text.split(/\s+/).map((w) => emoteNames.current.get(w)).find(Boolean) || '';
        const key = src || text.trim().toLowerCase();
        const count = key === chain.current.key ? chain.current.count + 1 : 1;
        chain.current = { key, count };
        setCombo(count >= now.current.comboMin ? { src, text: text.trim().slice(0, 60), count } : (c) => c && { ...c, out: true });
        seen.current.times.push(Date.now()); seen.current.people.add(user);
        push({
          first, reply: tags['reply-parent-display-name'],
          id: tags.id, user, userId: tags['user-id'], action, text: action ? text.slice(8, -1) : text,
          name: tags['display-name'] || user, color: tags.color, emotes: tags.emotes,
          badges: (tags.badges || '').split(',').filter(Boolean),
          time: new Date().toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' }),
        });
      }
      if (cmd === 'USERNOTICE') push({ system: `${tags['system-msg'] || 'Объявление'} ${text}` });
      if (cmd === 'CLEARMSG' || cmd === 'CLEARCHAT') {
        const keep = (m) => !(cmd === 'CLEARMSG' ? m.id === tags['target-msg-id'] : !text || m.user === text);
        queue = queue.filter(keep);
        setMsgs((old) => old.filter(keep));
      }
    }, () => now.current.timeout);
    const flush = setInterval(() => {
      if (!queue.length || paused.current) { queue = queue.slice(-now.current.limit); return; }
      const batch = queue; queue = [];
      setMsgs((old) => {
        const out = [...old];
        for (const m of batch) {
          const last = out[out.length - 1];
          if (now.current.combine && m.text && last?.text === m.text) out[out.length - 1] = { ...last, count: (last.count || 1) + 1 };
          else out.push(m);
        }
        return out.slice(-now.current.limit);
      });
    }, 100);
    return () => { alive = false; clearInterval(flush); stop(); };
  }, [s.channel]);

  
  // правая кнопка мыши возвращает окно настроек
  const openSettings = async (e) => {
    e.preventDefault();
    const w = await Window.getByLabel('settings');
    await w.show(); await w.unminimize(); await w.setFocus();
  };

  const vars = chatVars(s);
  const flags = chatFlags(s);

  return (
    <div className={`window ${flags} anim-${s.animType}`} style={vars} onContextMenu={openSettings}
      onMouseDown={(e) => s.frameless && e.button === 0 && getCurrentWindow().startDragging()}>
      <style>{s.css}</style>
      {s.image && <div className="picture" style={{ backgroundImage: `url(${s.image})`, opacity: s.dim / 100 }} />}
      {s.xp && (
        <div className="title" onMouseDown={(e) => e.button === 0 && getCurrentWindow().startDragging()}>
          <span>Чат {s.channel}</span>
          <button onMouseDown={(e) => e.stopPropagation()} onClick={() => getCurrentWindow().minimize()}>_</button>
          <button className="close" onMouseDown={(e) => e.stopPropagation()} onClick={() => getCurrentWindow().close()}>✕</button>
        </div>
      )}
      {s.snow && <div className="snowfall">{Array.from({ length: 40 }, (_, i) => (
        <i key={i} style={{ left: `${(i * 37) % 100}%`, animationDelay: `-${(i * 13) % 11}s`, animationDuration: `${7 + (i % 6)}s` }} />
      ))}</div>}
      {s.stats && <div className="stats">{stats}</div>}
      {card && <UserCard user={card} msgs={msgs} channel={s.channel} emotes={emotes} badges={badges} s={s} close={() => setCard(null)} />}
      {combo && (combo.src ? s.combo && s.emotes : s.comboText) && (
        <div className={`combo ${s.comboPos}${combo.out ? ' out' : ''}`} style={{ background: s.comboBg, borderColor: s.comboBorder, zoom: s.comboSize / 100 }}
          onAnimationEnd={(e) => e.animationName === 'comboOut' && setCombo(null)}>{combo.src ? <img src={combo.src} alt="" /> : <span>{combo.text}</span>}<b key={combo.count}>x{combo.count}</b></div>
      )}
      <div ref={list} className="chat"
        onLoadCapture={toBottom}
        onScroll={(e) => {
          const el = e.currentTarget;
          if (el.scrollHeight - el.scrollTop - el.clientHeight < 60) stuck.current = true;
          else if (el.scrollTop < top.current) stuck.current = false;
          top.current = el.scrollTop;
        }}>
        <div className="messages">
          {!s.channel && <p>Впиши ник канала в окне настроек.</p>}
          {msgs.map((m) => <Message key={m.key} m={m} emotes={emotes} badges={badges} s={s} onUser={setCard} />)}
        </div>
      </div>
    </div>
  );
}
