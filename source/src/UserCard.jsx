import { useEffect, useState } from 'react';
import Message from './Message';

const get = (url) => fetch(url).then((r) => (r.ok ? r.json() : null)).catch(() => null);
const date = (d) => new Date(d).toLocaleDateString('ru');

export default function UserCard({ user, msgs, channel, emotes, badges, s, close, actions }) {
  const [info, setInfo] = useState(null);
  const [age, setAge] = useState(null);
  useEffect(() => {
    let alive = true;
    setInfo(null); setAge(null);
    get(`https://api.ivr.fi/v2/twitch/user?login=${user}`).then((d) => alive && setInfo(d?.[0] || {}));
    get(`https://api.ivr.fi/v2/twitch/subage/${user}/${channel}`).then((d) => alive && setAge(d));
    return () => { alive = false; };
  }, [user, channel]);

  const own = msgs.filter((m) => m.user === user);
  const last = own[own.length - 1];
  return (
    <div className="card" onMouseDown={(e) => e.stopPropagation()}>
      {info?.banner && <img className="banner" src={info.banner} alt="" />}
      <button onClick={close}>✕</button>
      <div className="who">
        {info?.logo && <img src={info.logo} alt="" />}
        <b>{info?.displayName || last?.name || user}</b>
        {last?.badges.map((b) => badges.get(b) && <img key={b} className="badge" src={badges.get(b)} alt={b} />)}
      </div>
      <div className="facts">
        {!info && <p>Загрузка…</p>}
        {info?.createdAt && <p>Создан {date(info.createdAt)}</p>}
        {age?.followedAt && <p>Отслеживает с {date(age.followedAt)}</p>}
        {age?.cumulative?.months > 0 && <p>Подписка: {age.cumulative.months} мес.</p>}
        {info?.followers != null && <p>Фолловеров: {info.followers}</p>}
      </div>
      {actions}
      <div className="history">
        {own.map((m) => <div key={m.key}><span className="when">{m.time}</span><Message m={m} emotes={emotes} badges={badges} s={s} /></div>)}
      </div>
    </div>
  );
}
