import { execFile } from "node:child_process";
import path from "node:path";
import { promisify } from "node:util";
import { app } from "electron";
import type { SystemAudioApp } from "../../../src/shared/recordingAudio";
import { ensureNativeWindowListBinary } from "../paths/binaries";

const execFileAsync = promisify(execFile);

interface ListedApp {
	bundleId: string;
	name: string;
	path?: string;
}

function isListedApp(value: unknown): value is ListedApp {
	const entry = value as Partial<ListedApp> | null;
	return typeof entry?.bundleId === "string" && typeof entry.name === "string";
}

/** Running apps the user can record sound from, without Recordly itself. */
export async function listSystemAudioApps(): Promise<SystemAudioApp[]> {
	if (process.platform !== "darwin") return [];
	const binaryPath = await ensureNativeWindowListBinary();
	const { stdout } = await execFileAsync(binaryPath, ["--apps"], {
		timeout: 10000,
		maxBuffer: 4 * 1024 * 1024,
	});
	const parsed: unknown = JSON.parse(stdout);
	if (!Array.isArray(parsed)) return [];
	const ownBundlePath = path.resolve(process.execPath, "../../..");
	const apps = parsed.filter(isListedApp).filter((entry) => entry.path !== ownBundlePath);
	return Promise.all(
		apps.map(async ({ bundleId, name, path: appPath }) => {
			const icon = appPath
				? await app.getFileIcon(appPath, { size: "normal" }).catch(() => null)
				: null;
			return {
				bundleId,
				name,
				iconDataUrl:
					icon && !icon.isEmpty() ? icon.resize({ width: 32 }).toDataURL() : null,
			};
		}),
	);
}
