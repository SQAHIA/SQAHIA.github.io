import { describe, expect, it } from "vitest";
import { analyzeWav, LoudnessMeter, playbackGain } from "./loudness";
import { nextSignal, parseEpg, slotDifference } from "./schedule";

const sine = (amplitude: number) => Float32Array.from({ length: 48000 * 3 }, (_, i) => amplitude * Math.sin(2 * Math.PI * 997 * i / 48000));
describe("loudness", () => {
  it("matches the BS.1770 reference level", () => {
    const meter = new LoudnessMeter(48000, 2); const tone = sine(0.1); meter.push([tone, tone]);
    expect(meter.result()!).toBeCloseTo(-20, 1);
  });
  it("returns null for silence", () => {
    const meter = new LoudnessMeter(48000, 1); meter.push([new Float32Array(48000)]);
    expect(meter.result()).toBeNull();
  });
  it("reads 16bit WAV", async () => {
    const tone = sine(0.5), bytes = new DataView(new ArrayBuffer(44 + tone.length * 2));
    const text = (at: number, v: string) => v.split("").forEach((c, i) => bytes.setUint8(at + i, c.charCodeAt(0)));
    text(0, "RIFF"); text(8, "WAVE"); text(12, "fmt "); bytes.setUint32(16, 16, true); bytes.setUint16(20, 1, true); bytes.setUint16(22, 1, true); bytes.setUint32(24, 48000, true); bytes.setUint16(34, 16, true); text(36, "data"); bytes.setUint32(40, tone.length * 2, true);
    tone.forEach((v, i) => bytes.setInt16(44 + i * 2, Math.round(v * 32767), true));
    const result = await analyzeWav(new Blob([bytes.buffer]));
    expect(result!.lufs!).toBeCloseTo(-9.0, 0); expect(result!.peak).toBeCloseTo(0.5, 2);
  });
  it("never boosts into clipping", () => { expect(playbackGain(-30, 0.5) * 0.5).toBeLessThanOrEqual(0.892); });
});
describe("schedule", () => {
  it("computes gap, overrun and the next signal", () => {
    const [slot] = parseEpg("# h\n2026-12-25|23:30|00:00|A|d|g");
    expect(slotDifference(slot, 1700)).toBe(100); expect(slotDifference(slot, 1900)).toBe(-100);
    expect(nextSignal(3_600_001, 30)).toBe(5_400_000);
  });
});
