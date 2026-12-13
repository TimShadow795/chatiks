import { useEffect, useRef, useState } from 'react';
import { getCurrentWindow, Window } from '@tauri-apps/api/window';
import { connect, loadEmotes, loadBadges } from './twitch';
import { useSettings, rgba } from './settings';
import Message from './Message';

export default function Chat() {
  const [s] = useSettings();
  const [msgs, setMsgs] = useState([]);
  const [emotes, setEmotes] = useState(new Map());
  const [badges, setBadges] = useState(new Map());
  const list = useRef(null), stuck = useRef(true), top = useRef(0), now = useRef(s);
  now.current = s;

  const toBottom = () => { if (stuck.current) list.current.scrollTop = list.current.scrollHeight; };
  useEffect(() => { getCurrentWindow().setAlwaysOnTop(s.onTop); }, [s.onTop]);
  useEffect(() => { getCurrentWindow().setDecorations(!(s.frameless || s.xp)); }, [s.frameless, s.xp]);
  useEffect(toBottom);

  useEffect(() => {
    const channel = s.channel;
    if (!channel) return;
    let alive = true, queue = [], n = 0, loaded = false;
    setMsgs([]); setEmotes(new Map()); setBadges(new Map()); stuck.current = true;
    loadBadges(channel).then((b) => alive && setBadges(b));
    const push = (m) => queue.push({ ...m, key: `${channel}-${++n}` });
    const stop = connect(channel, ({ cmd, tags, user, text }) => {
      if (cmd === 'LOST') push({ system: 'Связь пропала, переподключаюсь…' });
      if (cmd === 'ROOMSTATE' && !loaded && tags['room-id']) {
        loaded = true;
        push({ system: `Подключено к ${channel}` });
        loadEmotes(tags['room-id'], channel).then((e) => alive && setEmotes(e));
      }
      if (cmd === 'PRIVMSG') {
        const { hidden, commands } = now.current;
        if (hidden.toLowerCase().split(',').map((x) => x.trim()).includes(user)) return;
        if (commands && text.startsWith('!')) return;
        const action = text.startsWith('\u0001ACTION ');
        push({
          id: tags.id, user, action, text: action ? text.slice(8, -1) : text,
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
      if (!queue.length) return;
      const batch = queue; queue = [];
      setMsgs((old) => [...old, ...batch].slice(-now.current.limit));
    }, 100);
    return () => { alive = false; clearInterval(flush); stop(); };
  }, [s.channel]);

  // правая кнопка мыши возвращает окно настроек
  const openSettings = async (e) => {
    e.preventDefault();
    const w = await Window.getByLabel('settings');
    await w.show(); await w.unminimize(); await w.setFocus();
  };

  const vars = {
    '--text': s.text, '--size': `${s.size}px`, '--weight': s.weight, '--line': s.line / 100, '--spacing': `${s.spacing}px`,
    '--nick-weight': s.nickWeight, '--nick-size': `${s.nickSize}%`, '--msg-bg': rgba(s.msgBg, s.msgAlpha),
    '--radius': `${s.radius}px`, '--pad': `${s.pad}px`, '--gap': `${s.gap}px`, '--side': `${s.side}px`,
    '--border': `${s.border}px solid ${s.borderColor}`, '--emote': `${s.emote}px`, '--badge': `${s.badge}px`,
    '--time': s.timeColor, '--hit': s.hitColor, '--fade': `${s.fade}s`,
    fontFamily: `'${s.fontCustom || s.font}', sans-serif`, textAlign: s.align, background: rgba(s.bg, s.bgAlpha),
  };
  const flags = ['outline', 'block', 'bottom', 'animate', 'fade', 'scrollbar', 'glitch', 'neon', 'rainbow', 'jump', 'crt', 'xp'].filter((k) => s[k]).join(' ');

  return (
    <div className={`window ${flags}`} style={vars} onContextMenu={openSettings}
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
          {msgs.map((m) => <Message key={m.key} m={m} emotes={emotes} badges={badges} s={s} />)}
        </div>
      </div>
    </div>
  );
}
