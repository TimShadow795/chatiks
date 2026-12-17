import * as tts from '@mintplex-labs/piper-tts-web';
let session, voice;
self.onmessage = async ({ data }) => {
  try {
    if (voice !== data.voice) {
      tts.TtsSession._instance = null;
      session = await tts.TtsSession.create({ voiceId: data.voice, progress: (p) => self.postMessage({ progress: Math.round((p.loaded * 100) / p.total) }) });
      voice = data.voice;
    }
    self.postMessage({ wav: await session.predict(data.text) });
  } catch (e) {
    voice = null;
    self.postMessage({ error: String(e) });
  }
};
