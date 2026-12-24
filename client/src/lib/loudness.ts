// ITU-R BS.1770 に沿った統合ラウドネス(LUFS)とサンプルピークの測定
export const TARGET_LUFS = -16;

type Biquad = { b0: number; b1: number; b2: number; a1: number; a2: number };
function kWeighting(rate: number): Biquad[] {
  let k = Math.tan(Math.PI * 1681.974450955533 / rate); const q = 0.7071752369554196;
  const vh = Math.pow(10, 3.999843853973347 / 20), vb = Math.pow(vh, 0.4996667741545416);
  let a0 = 1 + k / q + k * k;
  const shelf = { b0: (vh + vb * k / q + k * k) / a0, b1: 2 * (k * k - vh) / a0, b2: (vh - vb * k / q + k * k) / a0, a1: 2 * (k * k - 1) / a0, a2: (1 - k / q + k * k) / a0 };
  k = Math.tan(Math.PI * 38.13547087602444 / rate); const q2 = 0.5003270373238773; a0 = 1 + k / q2 + k * k;
  return [shelf, { b0: 1, b1: -2, b2: 1, a1: 2 * (k * k - 1) / a0, a2: (1 - k / q2 + k * k) / a0 }];
}

export class LoudnessMeter {
  private filters: Biquad[]; private state: number[][]; private step: number; private count = 0; private sum = 0; private steps: number[] = [];
  peak = 0;
  constructor(rate: number, private channels: number) {
    this.filters = kWeighting(rate); this.step = Math.round(rate / 10);
    this.state = Array.from({ length: channels * 2 }, () => [0, 0]);
  }
  push(data: Float32Array[]) {
    for (let i = 0; i < data[0].length; i++) {
      for (let c = 0; c < this.channels; c++) {
        let x = data[c][i]; const size = Math.abs(x); if (size > this.peak) this.peak = size;
        for (let f = 0; f < 2; f++) {
          const b = this.filters[f], z = this.state[c * 2 + f], y = b.b0 * x + z[0];
          z[0] = b.b1 * x - b.a1 * y + z[1]; z[1] = b.b2 * x - b.a2 * y; x = y;
        }
        this.sum += x * x;
      }
      if (++this.count === this.step) { this.steps.push(this.sum / this.step); this.sum = 0; this.count = 0; }
    }
  }
  // 400msブロック(75%重複)に、絶対ゲートと相対ゲートをかける。無音は null
  result(): number | null {
    const blocks: number[] = [];
    for (let i = 3; i < this.steps.length; i++) blocks.push((this.steps[i] + this.steps[i - 1] + this.steps[i - 2] + this.steps[i - 3]) / 4);
    const lufs = (power: number) => -0.691 + 10 * Math.log10(power);
    const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
    const loud = blocks.filter(b => b > 0 && lufs(b) > -70);
    if (!loud.length) return null;
    const gate = lufs(mean(loud)) - 10;
    return lufs(mean(loud.filter(b => lufs(b) > gate)));
  }
}

// WAVは少しずつ読むので大きくても測れる。MP3は全体をメモリに展開するため30MBまで
export async function analyzeFile(file: Blob & { name: string }): Promise<{ lufs: number | null; peak: number } | null> {
  if (file.name.toLowerCase().endsWith(".wav")) return analyzeWav(file);
  if (file.size > 30 * 1024 * 1024) return null;
  const context = new AudioContext();
  try {
    const audio = await context.decodeAudioData(await file.arrayBuffer());
    const channels = Math.min(2, audio.numberOfChannels);
    const meter = new LoudnessMeter(audio.sampleRate, channels);
    meter.push(Array.from({ length: channels }, (_, c) => audio.getChannelData(c)));
    return { lufs: meter.result(), peak: meter.peak };
  } finally { await context.close(); }
}

export async function analyzeWav(file: Blob): Promise<{ lufs: number | null; peak: number } | null> {
  const read = async (from: number, length: number) => new DataView(await file.slice(from, from + length).arrayBuffer());
  const tag = (v: DataView, at: number) => String.fromCharCode(v.getUint8(at), v.getUint8(at + 1), v.getUint8(at + 2), v.getUint8(at + 3));
  let at = 12, format = 0, channels = 0, rate = 0, bits = 0, start = 0, length = 0;
  while (at + 8 <= file.size) {
    const head = await read(at, 8), id = tag(head, 0), size = head.getUint32(4, true);
    if (id === "fmt ") {
      const f = await read(at + 8, Math.min(size, 40));
      format = f.getUint16(0, true); channels = f.getUint16(2, true); rate = f.getUint32(4, true); bits = f.getUint16(14, true);
      if (format === 0xfffe && f.byteLength >= 26) format = f.getUint16(24, true);
    }
    if (id === "data") { start = at + 8; length = Math.min(size, file.size - start); break; }
    at += 8 + size + (size % 2);
  }
  const supported = (format === 1 && [16, 24, 32].includes(bits)) || (format === 3 && bits === 32);
  if (!supported || !length || channels < 1 || channels > 2 || rate < 8000) return null;
  const width = bits / 8, frame = width * channels, meter = new LoudnessMeter(rate, channels);
  for (let pos = 0; pos + frame <= length; pos += 65536 * frame) {
    const v = await read(start + pos, Math.min(65536 * frame, length - pos));
    const frames = Math.floor(v.byteLength / frame);
    const data = Array.from({ length: channels }, () => new Float32Array(frames));
    for (let i = 0; i < frames; i++) for (let c = 0; c < channels; c++) {
      const o = i * frame + c * width;
      data[c][i] = format === 3 ? v.getFloat32(o, true) : bits === 16 ? v.getInt16(o, true) / 32768 : bits === 32 ? v.getInt32(o, true) / 2147483648 : ((v.getUint8(o) | (v.getUint8(o + 1) << 8) | (v.getInt8(o + 2) << 16)) / 8388608);
    }
    meter.push(data);
  }
  return { lufs: meter.result(), peak: meter.peak };
}

// -16 LUFSへ近づける再生時の倍率（割れないようピークは-1dBFSまで）
export function playbackGain(lufs: number | null | undefined, peak: number | null | undefined) {
  if (typeof lufs !== "number") return 1;
  const gain = Math.pow(10, (TARGET_LUFS - lufs) / 20);
  return Math.min(gain, peak ? 0.891 / peak : 1, 4);
}
