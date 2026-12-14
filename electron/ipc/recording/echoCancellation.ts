import { spawn } from "node:child_process";
import fs from "node:fs/promises";
import { createRequire } from "node:module";
import type { Readable, Writable } from "node:stream";
import { instantiate } from "@ai-ecoverse/wasm-webrtc-audio-processing";

export const ECHO_SAMPLE_RATE = 48000;
const CHUNK_SAMPLES = ECHO_SAMPLE_RATE / 10;

/** A streaming acoustic echo canceller working on mono float samples. */
export interface EchoCanceller {
	/** How far the cancelled output lags its input, in samples. */
	readonly latencySamples: number;
	cancel(mic: Float32Array, reference: Float32Array): Float32Array;
	stats(): { delayMs: number | null; erleDb: number | null };
	destroy(): void;
}

const nodeRequire = createRequire(import.meta.url);

/** WebRTC's AEC3, the echo canceller browsers use for calls. */
export async function createWebRtcEchoCanceller(): Promise<EchoCanceller> {
	// The wasm stays in node_modules; the bundle only carries the small loader.
	const wasm = await fs.readFile(
		nodeRequire.resolve(
			"@ai-ecoverse/wasm-webrtc-audio-processing/webrtc-audio-processing.wasm",
		),
	);
	return instantiate(wasm).create({ sampleRate: ECHO_SAMPLE_RATE });
}

/** Turns raw little-endian float32 bytes into whole-sample chunks. */
export async function* readFloatSamples(
	bytes: AsyncIterable<Buffer>,
): AsyncGenerator<Float32Array> {
	let carry: Buffer = Buffer.alloc(0);
	for await (const chunk of bytes) {
		const joined = carry.length > 0 ? Buffer.concat([carry, chunk]) : chunk;
		const usable = joined.length - (joined.length % 4);
		carry = joined.subarray(usable);
		if (usable > 0) {
			// Copy so the samples are 4-byte aligned whatever the buffer offset.
			yield new Float32Array(new Uint8Array(joined.subarray(0, usable)).buffer);
		}
	}
}

/** Pulls exact sample counts from a chunk stream; reads past its end are silence. */
class SampleReader {
	private pending: Float32Array = new Float32Array(0);
	private ended = false;
	private readonly source: AsyncIterator<Float32Array>;
	constructor(source: AsyncIterator<Float32Array>) {
		this.source = source;
	}

	async read(count: number): Promise<{ samples: Float32Array; available: number }> {
		while (this.pending.length < count && !this.ended) {
			const next = await this.source.next();
			if (next.done) {
				this.ended = true;
				break;
			}
			const merged = new Float32Array(this.pending.length + next.value.length);
			merged.set(this.pending);
			merged.set(next.value, this.pending.length);
			this.pending = merged;
		}
		const available = Math.min(count, this.pending.length);
		const samples = new Float32Array(count);
		samples.set(this.pending.subarray(0, available));
		this.pending = this.pending.subarray(available);
		return { samples, available };
	}
}

/** Cancels the reference's echo from the mic, keeping the mic's length and timing. */
export async function* cancelEcho(
	mic: AsyncIterable<Float32Array>,
	reference: AsyncIterable<Float32Array>,
	canceller: EchoCanceller,
): AsyncGenerator<Float32Array> {
	const micReader = new SampleReader(mic[Symbol.asyncIterator]());
	const referenceReader = new SampleReader(reference[Symbol.asyncIterator]());
	const readReference = async (count: number) => (await referenceReader.read(count)).samples;

	// The canceller's output lags its input; drop that lead and flush it at the end.
	let toDrop = canceller.latencySamples;
	let toFlush = canceller.latencySamples;
	const emit = (cancelled: Float32Array) => {
		const dropped = Math.min(toDrop, cancelled.length);
		toDrop -= dropped;
		return cancelled.subarray(dropped);
	};

	while (true) {
		const { samples, available } = await micReader.read(CHUNK_SAMPLES);
		if (available === 0) break;
		const micChunk = samples.subarray(0, available);
		const output = emit(canceller.cancel(micChunk, await readReference(available)));
		if (output.length > 0) yield output;
	}
	while (toFlush > 0) {
		const count = Math.min(toFlush, CHUNK_SAMPLES);
		toFlush -= count;
		const output = emit(canceller.cancel(new Float32Array(count), await readReference(count)));
		if (output.length > 0) yield output;
	}
}

function waitForExit(child: ReturnType<typeof spawn>, label: string) {
	let stderr = "";
	child.stderr?.on("data", (chunk: Buffer) => {
		stderr = `${stderr}${chunk}`.slice(-2000);
	});
	return new Promise<void>((resolve, reject) => {
		child.once("error", reject);
		child.once("close", (code) =>
			code === 0
				? resolve()
				: reject(new Error(`${label} failed (${code}): ${stderr.trim()}`)),
		);
	});
}

function decode(ffmpegPath: string, inputPath: string) {
	const child = spawn(ffmpegPath, [
		"-v",
		"error",
		"-i",
		inputPath,
		"-f",
		"f32le",
		"-ac",
		"1",
		"-ar",
		String(ECHO_SAMPLE_RATE),
		"pipe:1",
	]);
	return {
		samples: readFloatSamples(child.stdout as Readable),
		done: waitForExit(child, "Decoding audio"),
	};
}

async function write(stream: Writable, samples: Float32Array) {
	const bytes = Buffer.from(samples.buffer, samples.byteOffset, samples.byteLength);
	if (!stream.write(bytes)) await new Promise((resolve) => stream.once("drain", resolve));
}

/** Writes an echo-cancelled copy of the microphone track; the input files are left untouched. */
export async function cancelMicrophoneEchoFile(options: {
	ffmpegPath: string;
	microphonePath: string;
	systemAudioPath: string;
	outputPath: string;
	canceller: EchoCanceller;
	/** How much earlier the system track starts than the microphone track. */
}) {
	const { ffmpegPath, microphonePath, systemAudioPath, outputPath, canceller } = options;
	const temporaryPath = `${outputPath}.partial.m4a`;
	const mic = decode(ffmpegPath, microphonePath);
	const reference = decode(ffmpegPath, systemAudioPath);
	const encoder = spawn(ffmpegPath, [
		"-v",
		"error",
		"-f",
		"f32le",
		"-ar",
		String(ECHO_SAMPLE_RATE),
		"-ac",
		"1",
		"-i",
		"pipe:0",
		"-c:a",
		"aac",
		"-b:a",
		"160k",
		"-y",
		temporaryPath,
	]);
	const encoded = waitForExit(encoder, "Encoding microphone audio");
	try {
		for await (const chunk of cancelEcho(mic.samples, reference.samples, canceller)) {
			await write(encoder.stdin, chunk);
		}
		encoder.stdin.end();
		// A longer system track would otherwise block its decoder on a full pipe.
		let drained = await reference.samples.next();
		while (!drained.done) drained = await reference.samples.next();
		await Promise.all([mic.done, reference.done, encoded]);
		await fs.rename(temporaryPath, outputPath);
		return canceller.stats();
	} catch (error) {
		encoder.kill("SIGKILL");
		await fs.rm(temporaryPath, { force: true });
		throw error;
	}
}

/** The untouched microphone track kept next to a cancelled one. */
export function getRawMicrophonePath(microphonePath: string) {
	return microphonePath.replace(/\.mic\.m4a$/u, ".mic.raw.m4a");
}

/**
 * Replaces the microphone track with an echo-cancelled copy and keeps the original
 * beside it. Any failure leaves the original microphone track in place.
 */
export async function applyMicrophoneEchoCancellation(options: {
	ffmpegPath: string;
	microphonePath: string;
	systemAudioPath: string;
	createCanceller: () => Promise<EchoCanceller>;
}) {
	const { microphonePath } = options;
	const rawPath = getRawMicrophonePath(microphonePath);
	if (rawPath === microphonePath)
		throw new Error(`Unexpected microphone track name: ${microphonePath}`);
	const canceller = await options.createCanceller();
	await fs.rename(microphonePath, rawPath);
	try {
		return await cancelMicrophoneEchoFile({
			ffmpegPath: options.ffmpegPath,
			microphonePath: rawPath,
			systemAudioPath: options.systemAudioPath,
			outputPath: microphonePath,
			canceller,
		});
	} catch (error) {
		await fs.rename(rawPath, microphonePath);
		throw error;
	} finally {
		canceller.destroy();
	}
}
