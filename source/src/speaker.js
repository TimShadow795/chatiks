import { emit } from '@tauri-apps/api/event';

let worker, busy = false, queue = [], finish, run = 0;
const status = (t) => emit('tts', t);

function synth(text, voice) {
  worker ||= new Worker(new URL('./tts.worker.js', import.meta.url), { type: 'module' });
  return new Promise((ok, fail) => {
    worker.onmessage = ({ data }) => {
      if (data.wav) ok(data.wav);
      else if (data.error) fail(data.error);
      else status(`Скачивается голос: ${data.progress}%`);
    };
    worker.onerror = (e) => fail(e.message);
    worker.postMessage({ text, voice });
  });
}

async function pump() {
  if (busy || !queue.length) return;
  busy = true;
  const { text, o } = queue.shift(), id = run;
  try {
    const url = URL.createObjectURL(await synth(text, o.voice));
    status('Голос готов');
    if (id === run) await new Promise((done) => {
      const a = new Audio(url);
      a.volume = o.volume / 100; a.playbackRate = o.rate / 100;
      finish = () => { a.pause(); done(); };
      a.onended = a.onerror = done;
      a.play().catch(() => { status('Кликни один раз по окну чата, чтобы включить звук'); done(); });
    });
    URL.revokeObjectURL(url);
  } catch (e) {
    status(`Нейроголос не работает, читает системный. ${e}`);
    speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }
  busy = false;
  pump();
}

export function speak(text, o) {
  if (queue.length > 2) queue.shift();
  queue.push({ text, o });
  pump();
}
export function skip() { run++; finish?.(); speechSynthesis.cancel(); }
export function stop() { queue = []; skip(); }
