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
  'Зависания', ['timeout', 'Переподключаться после тишины, сек (0 = выключено)', 5, 0, 60],
  'Окно чата', ['onTop', 'Поверх всех окон', false], ['frameless', 'Без рамки (таскать мышкой)', false], ['scrollbar', 'Полоса прокрутки', false],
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
