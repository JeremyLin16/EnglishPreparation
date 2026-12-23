/* microphone: record yourself, or let the phone write down what it hears */
export const canHear = () => typeof window !== 'undefined' && !!(window.SpeechRecognition || window.webkitSpeechRecognition);
export const canRecord = () => typeof navigator !== 'undefined' && !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);

/* speech → text. onText(text, final) while speaking; returns { stop, done: Promise<{text, error}> } */
export function listen({ onText = () => {}, long = false } = {}) {
  const R = window.SpeechRecognition || window.webkitSpeechRecognition; let r, fin = '', part = '', stopped = false, error = '', res;
  const done = new Promise(f => { res = f; });
  const start = () => {
    r = new R(); r.lang = 'en-GB'; r.continuous = long; r.interimResults = true; r.maxAlternatives = 1; let base = fin;
    r.onresult = e => { let f = '', p = ''; for (let i = 0; i < e.results.length; i++) { const x = e.results[i]; if (x.isFinal) f = join(f, x[0].transcript); else p = join(p, x[0].transcript); } fin = join(base, f); part = p; onText(join(fin, part), !part); };
    r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') error = e.error; };
    r.onend = () => { if (part) { fin = join(fin, part); part = ''; } if (long && !stopped && !error) { try { start(); return; } catch (e) { /* give up */ } } res({ text: fin.trim(), error }); };
    r.start();
  };
  try { start(); } catch (e) { error = 'start'; res({ text: '', error }); }
  return { stop() { stopped = true; try { r.stop(); } catch (e) { /* already ended */ } }, done };
}
/* Android repeats the whole phrase in every result; join without doubling it */
export function join(a, b) {
  a = (a || '').trim(); b = (b || '').trim(); if (!a) return b; if (!b) return a;
  const A = a.toLowerCase(), B = b.toLowerCase(); if (B.startsWith(A)) return b; if (A.endsWith(B)) return a; return a + ' ' + b;
}
export const MIC_HELP = { 'not-allowed': '没有麦克风权限。点地址栏左边的图标，或在系统设置里允许 Chrome 使用麦克风。', 'service-not-allowed': '这台手机没有开启语音识别服务。', network: '语音识别需要网络。', 'audio-capture': '没有找到麦克风。', 'language-not-supported': '语音识别不支持英式英语。' };

export async function record() {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  const type = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg'].find(t => MediaRecorder.isTypeSupported(t)) || '', m = new MediaRecorder(stream, type ? { mimeType: type } : {}), parts = [], t0 = Date.now(); let ctx, an;
  try { ctx = new (window.AudioContext || window.webkitAudioContext)(); an = ctx.createAnalyser(); an.fftSize = 512; ctx.createMediaStreamSource(stream).connect(an); } catch (e) { an = null; }
  const buf = an && new Uint8Array(an.fftSize); m.ondataavailable = e => { if (e.data.size) parts.push(e.data); }; m.start(500);
  const done = new Promise(res => { m.onstop = () => { stream.getTracks().forEach(t => t.stop()); if (ctx) ctx.close().catch(() => {}); const blob = new Blob(parts, { type: m.mimeType || 'audio/webm' }); res({ blob, url: URL.createObjectURL(blob), sec: (Date.now() - t0) / 1000 }); }; });
  return { stop() { if (m.state !== 'inactive') m.stop(); return done; }, done, level() { if (!an) return 0; an.getByteTimeDomainData(buf); let x = 0; for (const v of buf) x = Math.max(x, Math.abs(v - 128)); return Math.min(1, x / 90); } };
}
