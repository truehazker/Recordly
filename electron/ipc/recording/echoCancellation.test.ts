import { describe, expect, it } from "vitest";
import { cancelEcho, type EchoCanceller, readFloatSamples } from "./echoCancellation";

/** Subtracts the reference and delays its output, like a real canceller's framing. */
function fakeCanceller(latencySamples: number): EchoCanceller {
	let delay = new Float32Array(latencySamples);
	return {
		latencySamples,
		cancel(mic, reference) {
			const joined = new Float32Array(delay.length + mic.length);
			joined.set(delay);
			for (let i = 0; i < mic.length; i++) joined[delay.length + i] = mic[i] - reference[i];
			delay = joined.slice(mic.length);
			return joined.slice(0, mic.length);
		},
		stats: () => ({ delayMs: null, erleDb: null }),
		destroy() {},
	};
}

async function* chunks(samples: Float32Array, size: number) {
	for (let i = 0; i < samples.length; i += size) yield samples.slice(i, i + size);
}

async function collect(stream: AsyncIterable<Float32Array>) {
	const parts: number[] = [];
	for await (const part of stream) parts.push(...part);
	return parts;
}

const ramp = (length: number, offset = 0) =>
	Float32Array.from({ length }, (_, i) => (i + offset) / 1000);

describe("cancelEcho", () => {
	it("keeps the mic's length and timing despite the canceller's latency", async () => {
		const mic = ramp(12_345, 7);
		const reference = ramp(12_345);
		const output = await collect(
			cancelEcho(chunks(mic, 997), chunks(reference, 3001), fakeCanceller(910)),
		);
		expect(output).toHaveLength(mic.length);
		output.forEach((value, i) => expect(value).toBeCloseTo(mic[i] - reference[i], 5));
	});

	it("treats a reference that ends early as silence", async () => {
		const mic = ramp(3000);
		const output = await collect(
			cancelEcho(chunks(mic, 700), chunks(ramp(1000), 700), fakeCanceller(0)),
		);
		expect(output).toHaveLength(3000);
		output.slice(1000).forEach((value, i) => expect(value).toBeCloseTo(mic[1000 + i], 5));
	});
});

describe("readFloatSamples", () => {
	it("reassembles samples split across byte chunks", async () => {
		const bytes = Buffer.from(new Float32Array([0.5, -0.25, 1]).buffer);
		async function* split() {
			yield bytes.subarray(0, 3);
			yield bytes.subarray(3, 9);
			yield bytes.subarray(9);
		}
		expect(await collect(readFloatSamples(split()))).toEqual([0.5, -0.25, 1]);
	});
});
