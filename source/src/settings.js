import { useEffect, useState } from 'react';
import { emit, listen } from '@tauri-apps/api/event';

// [ключ, название, значение по умолчанию, мин, макс] ; строка = заголовок раздела
export const FIELDS = [
  'Канал', ['channel', 'Ник канала (нажми Enter)', ''],
  'Фон', ['bg', 'Цвет фона', '#000000'], ['bgAlpha', 'Непрозрачность фона, %', 100, 0, 100],
  ['image', 'Картинка на фон', ''], ['dim', 'Видимость картинки, %', 60, 0, 100],
  'Текст', ['text', 'Цвет текста', '#ffffff'], ['font', 'Шрифт', 'Segoe UI'], ['fontCustom', 'Свой шрифт (название установленного)', ''],
  ['size', 'Размер', 15, 9, 48], ['weight', 'Жирность', 400, 100, 900], ['line', 'Высота строки, %', 150, 100, 250],
  ['spacing', 'Расстояние между буквами', 0, -2, 8], ['outline', 'Обводка текста', false],
  'Ники', ['nickOwn', 'Цвета ников из Twitch', true], ['nickColor', 'Свой цвет ников', '#ffffff'],
  ['nickWeight', 'Жирность ника', 700, 100, 900], ['nickSize', 'Размер ника, %', 100, 60, 180], ['block', 'Ник на отдельной строке', false],
  'Сообщения', ['msgBg', 'Цвет подложки', '#222222'], ['msgAlpha', 'Непрозрачность подложки, %', 0, 0, 100],
  ['radius', 'Скругление', 0, 0, 30], ['pad', 'Поля внутри', 2, 0, 24], ['gap', 'Отступ между', 4, 0, 30],
  ['side', 'Отступ от краёв окна', 8, 0, 60], ['border', 'Толщина рамки', 0, 0, 6], ['borderColor', 'Цвет рамки', '#ffffff'],
  ['align', 'Выравнивание', 'left'], ['bottom', 'Сообщения прижаты к низу', true], ['animate', 'Анимация появления', false],
  ['fade', 'Исчезают через, сек (0 = никогда)', 0, 0, 120],
  'Эмодзи и бейджики', ['emotes', 'Картинки эмодзи', true], ['emote', 'Размер эмодзи', 28, 16, 112],
  ['badges', 'Бейджики', true], ['badge', 'Размер бейджиков', 18, 10, 48],
  'Дополнительно', ['time', 'Время', false], ['timeColor', 'Цвет времени', '#888888'],
  ['highlight', 'Подсвечивать слова (через запятую)', ''], ['hitColor', 'Цвет подсветки', '#5a3d00'],
  ['hidden', 'Скрыть ники (через запятую)', 'nightbot, streamelements'], ['commands', 'Скрывать команды (!...)', false],
  ['limit', 'Сколько сообщений хранить', 300, 50, 1000],
  'Эффекты', ['glitch', 'Глитч', false], ['neon', 'Неоновое свечение', false], ['rainbow', 'Радужные ники', false],
  ['jump', 'Прыгающие эмодзи', false], ['crt', 'Старый телевизор (полоски)', false], ['snow', 'Снег', false], ['xp', 'Окно в стиле Windows XP', false],
  'Функции', ['mention', 'Подсвечивать упоминания стримера', true], ['first', 'Отмечать тех, кто пишет впервые', true],
  ['reply', 'Показывать, кому отвечают', true], ['firstColor', 'Цвет первого сообщения', '#9146ff'], ['roles', 'Полоска у стримера, модеров и VIP', true],
  ['bigOnly', 'Крупные эмодзи, если в сообщении только они', false], ['combo', 'Комбо эмодзи сверху (x2, x3…)', true], ['comboText', 'Комбо одинаковых сообщений сверху', true], ['combine', 'Склеивать одинаковые подряд (x2, x3)', false],
  ['links', 'Прятать ссылки', false], ['bad', 'Заменять на *** слова (через запятую)', ''], ['stats', 'Счётчик активности в углу', false],
  'Комбо', ['comboPos', 'Где показывать', 'top'], ['comboSize', 'Размер, %', 100, 50, 250], ['comboBg', 'Цвет фона', '#000000'],
  ['comboBorder', 'Цвет рамки', '#9146ff'], ['comboMin', 'Показывать начиная с', 2, 2, 10], ['comboTime', 'Держать на экране, сек', 5, 1, 30],
  'Стиль', ['animType', 'Как появляются (при включённой анимации)', 'up'], ['nickFont', 'Шрифт ников', ''], ['separator', 'Знак после ника', ':'],
  ['italic', 'Курсив', false], ['upper', 'ВСЕ БУКВЫ БОЛЬШИЕ', false], ['stripes', 'Полоски через одно', false], ['nickBg', 'Подложка под ником', false],
  ['glow', 'Цветная тень текста', false], ['glowColor', 'Цвет тени', '#9146ff'], ['emoteRound', 'Скругление эмодзи, %', 0, 0, 50],
  ['chatWidth', 'Ширина чата, %', 100, 40, 100], ['winBorder', 'Рамка окна', 0, 0, 12], ['winColor', 'Цвет рамки окна', '#9146ff'],
  'Озвучка', ['speak', 'Озвучивать сообщения', false], ['voice', 'Голос', 'ru_RU-irina-medium'],
  ['speakMode', 'Что читать', 'all'], ['speakNick', 'Называть ник', true], ['volume', 'Громкость, %', 80, 0, 100], ['rate', 'Скорость, %', 100, 70, 160],
  'Зависания', ['timeout', 'Переподключаться после тишины, сек (0 = выключено)', 5, 0, 60],
  'Окно чата', ['onTop', 'Поверх всех окон', false], ['frameless', 'Без рамки (таскать мышкой)', false], ['scrollbar', 'Полоса прокрутки', false],
  'Доступ модератора', ['modClient', 'Client ID', ''], ['modToken', 'Токен', ''], ['modLogin', 'Логин', ''],
  'Свой код', ['css', 'Свой CSS', ''],
];
export const DEFAULTS = Object.fromEntries(FIELDS.filter(Array.isArray).map((f) => [f[0], f[2]]));

const load = () => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem('chat-v2')) }; } catch { return DEFAULTS; }
};

// общие настройки для обоих окон
export function useSettings() {
  const [s, setS] = useState(load);
  useEffect(() => {
    const off = listen('settings', (e) => setS(e.payload));
    return () => { off.then((f) => f()); };
  }, []);
  const save = (next) => {
    setS(next);
    try { localStorage.setItem('chat-v2', JSON.stringify(next)); } catch { alert('Картинка слишком большая'); }
    emit('settings', next);
  };
  return [s, save];
}

export const FONTS = ['Segoe UI', 'Tahoma', 'Arial', 'Comic Sans MS', 'Rubik', 'Montserrat', 'Russo One', 'Lobster', 'Caveat', 'JetBrains Mono', 'Pixelify Sans', 'Press Start 2P'];
export const rgba = (hex, a) => hex + Math.round(a * 2.55).toString(16).padStart(2, '0');

export const chatVars = (s) => ({
  '--text': s.text, '--size': `${s.size}px`, '--weight': s.weight, '--line': s.line / 100, '--spacing': `${s.spacing}px`,
  '--nick-weight': s.nickWeight, '--nick-size': `${s.nickSize}%`, '--msg-bg': rgba(s.msgBg, s.msgAlpha),
  '--radius': `${s.radius}px`, '--pad': `${s.pad}px`, '--gap': `${s.gap}px`, '--side': `${s.side}px`,
  '--border': `${s.border}px solid ${s.borderColor}`, '--emote': `${s.emote}px`, '--badge': `${s.badge}px`,
  '--first': s.firstColor, '--nick-font': s.nickFont ? `'${s.nickFont}'` : 'inherit', '--glow': s.glowColor, '--round': `${s.emoteRound}%`, '--width': `${s.chatWidth}%`, border: `${s.winBorder}px solid ${s.winColor}`, '--time': s.timeColor, '--hit': s.hitColor, '--fade': `${s.fade}s`,
  fontFamily: `'${s.fontCustom || s.font}', sans-serif`, textAlign: s.align, background: rgba(s.bg, s.bgAlpha),
});
export const chatFlags = (s) => ['outline', 'block', 'bottom', 'animate', 'fade', 'scrollbar', 'glitch', 'neon', 'rainbow', 'jump', 'crt', 'xp', 'italic', 'upper', 'stripes', 'nickBg', 'glow'].filter((k) => s[k]).join(' ');
