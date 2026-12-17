import { useEffect, useRef, useState } from 'react';
import { listen, emit } from '@tauri-apps/api/event';
import { invoke } from '@tauri-apps/api/core';
import { getCurrentWindow } from '@tauri-apps/api/window';
import Message from './Message';
import UserCard from './UserCard';
import { chatVars, chatFlags } from './settings';

const CLIENT = 'c6ywdsyk5yw2dgzgpr7vzx6hfprq2k';
const TIMES = [['5м', 300], ['10м', 600], ['30м', 1800], ['1ч', 3600], ['24ч', 86400]];

export default function Mod({ s, patch }) {
  const [msgs, setMsgs] = useState([]);
  const [emotes, setEmotes] = useState(new Map());
  const [badges, setBadges] = useState(new Map());
  const [card, setCard] = useState(null);
  const [nick, setNick] = useState('');
  const [status, setStatus] = useState('');
  const [pinned, setPinned] = useState(false);
  const list = useRef(null), stuck = useRef(true), cache = useRef({});

  useEffect(() => {
    const offs = [
      listen('chat-msg', (e) => setMsgs((old) => [...old, e.payload].slice(-300))),
      listen('chat-reset', () => { setMsgs([]); setCard(null); stuck.current = true; }),
      listen('chat-emotes', (e) => setEmotes(new Map(e.payload))),
      listen('chat-badges', (e) => setBadges(new Map(e.payload))),
    ];
    Promise.all(offs).then(() => emit('mod-hello'));
    return () => offs.forEach((p) => p.then((off) => off()));
  }, []);
  useEffect(() => { if (stuck.current && list.current) list.current.scrollTop = list.current.scrollHeight; }, [msgs]);

  const token = () => (s.modToken || '').trim().replace(/^oauth:/i, '');
  const client = () => (s.modClient || CLIENT).trim();
  const api = async (path, opts = {}) => {
    const r = await fetch(`https://api.twitch.tv/helix${path}`, {
      ...opts, headers: { 'Client-Id': client(), Authorization: `Bearer ${token()}`, 'Content-Type': 'application/json' },
    });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(d.message || `ошибка ${r.status}`);
    return d;
  };
  const ctx = async () => {
    if (!s.modToken) throw new Error('Сначала нажми «Войти через Twitch»');
    if (!s.channel) throw new Error('Не выбран канал');
    const key = `${token()}|${s.channel}`;
    if (!cache.current[key]) {
      const me = (await api('/users')).data[0];
      const b = (await api(`/users?login=${s.channel}`)).data[0];
      cache.current[key] = `broadcaster_id=${b.id}&moderator_id=${me.id}`;
    }
    return cache.current[key];
  };
  const idOf = async (login) => (await api(`/users?login=${login}`)).data[0]?.id;
  const run = async (text, fn) => {
    setStatus('…');
    try { await fn(); setStatus(`✅ ${text}`); } catch (e) {
      setStatus(/moderator privileges|moderator_id/i.test(e.message) ? '❌ У вас нет модератора на этом канале'
        : /token|401/i.test(e.message) ? '❌ Вход устарел, нажми «Войти через Twitch» ещё раз' : `❌ ${e.message}`);
    }
  };

  const known = (login) => [...msgs].reverse().find((m) => m.user === login && m.userId);
  const punish = (login, sec, label) => run(`${login}: ${sec ? `мут ${label}` : 'бан'}`, async () => {
    const c = await ctx();
    const id = known(login)?.userId || await idOf(login);
    if (!id) throw new Error('Ник не найден');
    await api(`/moderation/bans?${c}`, { method: 'POST', body: JSON.stringify({ data: { user_id: id, ...(sec ? { duration: sec } : {}) } }) });
  });
  const unban = (login) => {
    login = (login || '').trim().toLowerCase().replace(/^@/, '');
    if (!login) return setStatus('❌ Впиши ник');
    run(`${login}: разбан`, async () => {
      const c = await ctx();
      const id = known(login)?.userId || await idOf(login);
      if (!id) throw new Error('Ник не найден');
      await api(`/moderation/bans?${c}&user_id=${id}`, { method: 'DELETE' });
    });
  };

  const login = async () => {
    setStatus('Открыл браузер — разреши доступ на Twitch…');
    try {
      const tok = await invoke('twitch_login', { clientId: client() });
      const r = await fetch('https://api.twitch.tv/helix/users', { headers: { 'Client-Id': client(), Authorization: `Bearer ${tok}` } });
      const d = await r.json();
      if (!r.ok) throw new Error(d.message || 'Токен не подошёл');
      patch({ modToken: tok, modLogin: d.data[0].login });
      setStatus(`✅ Вошёл как ${d.data[0].display_name}`);
    } catch (e) { setStatus(`❌ ${e}`); }
  };
  const logout = () => { patch({ modToken: '', modLogin: '' }); cache.current = {}; setStatus('Вышел'); };
  const pin = () => { const v = !pinned; setPinned(v); getCurrentWindow().setAlwaysOnTop(v); };

  const v = { ...s, fade: 0, xp: false, snow: false };
  const actions = card && (
    <div className="modact">
      <div className="row">{TIMES.map(([label, sec]) => <button key={label} onClick={() => punish(card, sec, label)}>Мут {label}</button>)}</div>
      <div className="row">
        <button className="danger" onClick={() => punish(card, 0)}>Бан</button>
        <button onClick={() => unban(card)}>Разбан</button>
      </div>
      <p className="status">{status}</p>
    </div>
  );

  return (
    <div className="mod">
      <div className="modbar">
        {s.modToken
          ? <button onClick={logout}>Выйти ({s.modLogin || 'twitch'})</button>
          : <button className="on" onClick={login}>🔑 Войти через Twitch</button>}
        <button onClick={pin} className={pinned ? 'on' : ''}>{pinned ? '📌 Закреплено' : '📌 Закрепить окно'}</button>
        <button onClick={() => { setMsgs([]); setCard(null); }}>Очистить</button>
      </div>
      <div className="modwin">
        <div className={`window ${chatFlags(v)}`} style={{ ...chatVars(v), background: s.bg, border: 'none' }}>
          {card && <UserCard user={card} msgs={msgs} channel={s.channel} emotes={emotes} badges={badges} s={v} close={() => setCard(null)} actions={actions} />}
          <div ref={list} className="chat" onScroll={(e) => { const el = e.currentTarget; stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}>
            <div className="messages">
              {!msgs.length && <p className="note">Тут появится чат. Нажми на ник, чтобы открыть карточку с кнопками мута и бана.</p>}
              {msgs.map((m) => <Message key={m.key} m={m} emotes={emotes} badges={badges} s={v} onUser={setCard} />)}
            </div>
          </div>
        </div>
      </div>
      <div className="row">
        <input value={nick} onChange={(e) => setNick(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && unban(nick)} placeholder="Разбан по нику" />
        <button onClick={() => unban(nick)}>Разбан</button>
      </div>
      {!card && <p className="status">{status}</p>}
    </div>
  );
}
