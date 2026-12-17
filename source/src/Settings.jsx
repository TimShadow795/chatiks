import { useEffect, useState } from 'react';
import { emit, listen } from '@tauri-apps/api/event';
import Mod from './Mod';
import { FIELDS, DEFAULTS, useSettings, FONTS } from './settings';

const CHOICES = {
  comboPos: [['top', 'Сверху'], ['bottom', 'Снизу'], ['left', 'Сверху слева'], ['right', 'Сверху справа']],
  animType: [['up', 'Снизу вверх'], ['left', 'Слева'], ['right', 'Справа'], ['zoom', 'Увеличение']],
  nickFont: [['', 'Как у текста'], ...FONTS.map((n) => [n, n])],
  voice: [['ru_RU-irina-medium', 'Ирина'], ['ru_RU-dmitri-medium', 'Дмитрий'], ['ru_RU-denis-medium', 'Денис'], ['ru_RU-ruslan-medium', 'Руслан']],
  speakMode: [['all', 'Всё подряд'], ['first', 'Только первые сообщения'], ['mention', 'Только упоминания и подсветку'], ['command', 'Только после !say']],
};
const THEMES = {
  'Чёрная': {},
  'Белая': { bg: '#ffffff', text: '#000000', nickOwn: false, nickColor: '#000000', hitColor: '#ffe08a' },
  'Windows XP': { xp: true, bg: '#ffffff', text: '#000000', font: 'Tahoma', size: 14, nickOwn: false, nickColor: '#003399', hitColor: '#fff3a8', scrollbar: true },
  'Матрица': { text: '#00ff66', font: 'JetBrains Mono', nickOwn: false, nickColor: '#b6ffcc', neon: true, crt: true },
  'Киберглитч': { bg: '#0d0221', text: '#e0f7ff', font: 'Russo One', glitch: true, crt: true, animate: true },
  'Неон': { font: 'Rubik', neon: true, rainbow: true, animate: true },
  'Пиксели': { bg: '#202040', font: 'Press Start 2P', size: 11, line: 180, gap: 8, jump: true },
  'Новый год': { bg: '#0b2545', font: 'Caveat', size: 22, snow: true, msgBg: '#13315c', msgAlpha: 80, radius: 12, pad: 6 },
};

const TABS = {
  'Главное': ['Канал', 'Окно чата', 'Зависания'], 'Модерация': [], 'Темы': [], 'Вид': ['Фон', 'Текст'], 'Сообщения': ['Ники', 'Сообщения'],
  'Эмодзи': ['Эмодзи и бейджики'], 'Эффекты': ['Эффекты'], 'Функции': ['Функции'], 'Озвучка': ['Озвучка'], 'Стиль': ['Стиль'], 'Комбо': ['Комбо'], 'Ещё': ['Дополнительно', 'Свой код'],
};
// раскладываем поля по разделам
const SECTIONS = {};
let title;
for (const f of FIELDS) typeof f === 'string' ? (SECTIONS[(title = f)] = []) : SECTIONS[title].push(f);

export default function Settings() {
  const [s, save] = useSettings();
  const [draft, setDraft] = useState(s.channel);
  const [theme, setTheme] = useState('');
  const [tab, setTab] = useState('Главное');
  const [voiceStatus, setVoiceStatus] = useState('');
  useEffect(() => {
    const off = listen('tts', (e) => setVoiceStatus(e.payload));
    return () => { off.then((stopListening) => stopListening()); };
  }, []);
  const set = (k, v) => save({ ...s, [k]: v });

  const join = () => set('channel', draft.trim().toLowerCase().replace(/^.*twitch\.tv\//, '').replace(/[^a-z0-9_]/g, ''));
  const picture = (file) => {
    if (!file) return;
    const r = new FileReader();
    r.onload = () => set('image', r.result);
    r.readAsDataURL(file);
  };
  const apply = () => {
    try { save({ ...DEFAULTS, ...JSON.parse(theme) }); } catch { alert('Это не похоже на тему'); }
  };

  const use = (look) => save({ ...DEFAULTS, ...look, channel: s.channel, modClient: s.modClient, modToken: s.modToken, modLogin: s.modLogin, hidden: s.hidden, timeout: s.timeout, onTop: s.onTop });

  const control = ([k, , d, min, max]) => {
    const v = s[k], change = (e) => set(k, e.target.value);
    if (k === 'channel') return <input value={draft} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && join()} onBlur={join} />;
    if (k === 'image') return <><input type="file" accept="image/*" onChange={(e) => picture(e.target.files[0])} />{v && <button onClick={() => set(k, '')}>Убрать картинку</button>}</>;
    if (k === 'font') return <select value={v} onChange={change}>{FONTS.map((n) => <option key={n} style={{ fontFamily: n }}>{n}</option>)}</select>;
    if (CHOICES[k]) return <select value={v} onChange={change}>{CHOICES[k].map(([id, name]) => <option key={id} value={id}>{name}</option>)}</select>;
    if (k === 'align') return <select value={v} onChange={change}><option value="left">Слева</option><option value="center">По центру</option><option value="right">Справа</option></select>;
    if (k === 'css') return <textarea rows="6" value={v} onChange={change} placeholder=".msg b { text-transform: uppercase; }" />;
    if (typeof d === 'boolean') return <input type="checkbox" checked={v} onChange={(e) => set(k, e.target.checked)} />;
    if (typeof d === 'number') return <span><input type="range" min={min} max={max} value={v} onChange={(e) => set(k, +e.target.value)} /> {v}</span>;
    return <input type={d[0] === '#' ? 'color' : 'text'} value={v} onChange={change} />;
  };

  return (
    <div className="settings">
      <nav>{Object.keys(TABS).map((n) => <button key={n} className={n === tab ? 'on' : ''} onClick={() => setTab(n)}>{n}</button>)}</nav>
      <div className="mod-wrap" style={{ display: tab === 'Модерация' ? 'flex' : 'none' }}><Mod s={s} set={set} patch={(o) => save({ ...s, ...o })} /></div>
      <div className="page" key={tab} style={{ display: tab === 'Модерация' ? 'none' : undefined }}>
        {TABS[tab].map((name) => (
          <section key={name}>
            <h2>{name}</h2>
            {SECTIONS[name].map((f) => <label key={f[0]}>{f[1]}{control(f)}</label>)}
          </section>
        ))}
        {tab === 'Озвучка' && (
          <section>
            <button onClick={() => emit('say-test')}>Проверить голос</button>
            <button onClick={() => emit('say-skip')}>Пропустить сообщение</button>
            <p>{voiceStatus || 'Голос скачается при первом запуске, нужен интернет.'}</p>
          </section>
        )}
        {tab === 'Темы' && (
          <section>
            <h2>Готовые темы</h2>
            {Object.entries(THEMES).map(([name, look]) => <button key={name} onClick={() => use(look)}>{name}</button>)}
            <h2>Своя тема</h2>
            <textarea rows="6" value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="Код темы" />
            <button onClick={() => setTheme(JSON.stringify({ ...s, image: '', modClient: '', modToken: '', modLogin: '' }))}>Показать код моей темы</button>
            <button onClick={apply}>Применить код</button>
          </section>
        )}
      </div>
    </div>
  );
}
