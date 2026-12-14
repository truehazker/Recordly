import { expect, type Page, test } from "@playwright/test";
import { installDesktopBridge, installDesktopBridgeOverrides } from "./bridge";

test.beforeEach(async ({ page }) => {
	await installDesktopBridge(page);
	await installDesktopBridgeOverrides(page, () => {
		window.electronAPI.getEditorMode = async () => true;
		window.electronAPI.getMediaPermissionStatus = async () => ({
			success: true,
			microphone: "granted",
			camera: "granted",
		});
		window.electronAPI.getRecordingPreferences = async () => ({
			success: true,
			microphoneEnabled: false,
			webcamEnabled: true,
			systemAudioEnabled: false,
		});
		document.addEventListener("pointerup", () => {
			document.documentElement.dataset.webcamReleasePassthrough =
				document.documentElement.dataset.webcamPassthrough;
		});
		document.addEventListener(
			"pointerdown",
			(event) => {
				document.documentElement.dataset.webcamPointerId = String(event.pointerId);
			},
			{ capture: true },
		);
		window.electronAPI.hudOverlaySetIgnoreMouse = (ignore) => {
			document.documentElement.dataset.webcamPassthrough = String(ignore);
		};
	});
	await page.goto("/?windowType=hud-overlay");
	await expect(page.locator("[data-floating-webcam-preview]")).toBeVisible();
});

// 1440x1000 viewport, 230px camera, 24px from the edges.
const corners = {
	topLeft: { x: 24, y: 24 },
	topRight: { x: 1186, y: 24 },
	bottomLeft: { x: 24, y: 746 },
	bottomRight: { x: 1186, y: 746 },
};

async function expectCameraAt(page: Page, corner: { x: number; y: number }) {
	const preview = page.locator("[data-floating-webcam-preview]");
	// Exact values wait for the spring to come to rest.
	await expect.poll(async () => (await preview.boundingBox())!.x).toBe(corner.x);
	await expect.poll(async () => (await preview.boundingBox())!.y).toBe(corner.y);
}

async function dragCamera(page: Page, to: { x: number; y: number }) {
	const box = (await page.locator("[data-floating-webcam-preview]").boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(to.x, to.y, { steps: 5 });
	// Rest before letting go, so the drop point alone picks the corner.
	await page.waitForTimeout(150);
	await page.mouse.up();
}

test("camera snaps to the nearest corner on every drag and returns clicks to the desktop", async ({
	page,
}) => {
	await expectCameraAt(page, corners.bottomLeft);
	await dragCamera(page, { x: 1000, y: 300 });
	await expect(page.locator("html")).toHaveAttribute("data-webcam-release-passthrough", "false");
	await expectCameraAt(page, corners.topRight);
	// The camera left the pointer behind, so the desktop takes clicks again.
	await expect(page.locator("html")).toHaveAttribute("data-webcam-passthrough", "true");
	await dragCamera(page, { x: 1100, y: 800 });
	await expectCameraAt(page, corners.bottomRight);
});

test("a fast flick throws the camera past the nearest corner", async ({ page }) => {
	const box = (await page.locator("[data-floating-webcam-preview]").boundingBox())!;
	await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width / 2 + 20, box.y + box.height / 2);
	await page.mouse.move(box.x + box.width / 2 + 220, box.y + box.height / 2, { steps: 3 });
	await page.mouse.up();
	await expectCameraAt(page, corners.bottomRight);
});

test("quick release commits the last camera movement before the next animation frame", async ({
	page,
}) => {
	const preview = page.locator("[data-floating-webcam-preview]");
	const before = (await preview.boundingBox())!;
	const x = before.x + before.width / 2;
	const y = before.y + before.height / 2;
	await page.mouse.move(x, y);
	await page.mouse.down();
	await page.evaluate(() => {
		const original = window.requestAnimationFrame;
		window.requestAnimationFrame = () => 2147483647;
		window.addEventListener(
			"test-restore-frames",
			() => {
				window.requestAnimationFrame = original;
			},
			{ once: true },
		);
	});
	await page.mouse.move(1300, 900);
	await page.mouse.up();
	await page.evaluate(() => window.dispatchEvent(new Event("test-restore-frames")));
	await expectCameraAt(page, corners.bottomRight);
});

test("dragging past the viewport snaps the camera into the corner and restores desktop clicks", async ({
	page,
}) => {
	await dragCamera(page, { x: -100, y: -100 });
	await expectCameraAt(page, corners.topLeft);
	await expect(page.locator("html")).toHaveAttribute("data-webcam-passthrough", "true");
});

test("camera has a fixed square size and keeps its drag cursor at the edges", async ({ page }) => {
	const preview = page.locator("[data-floating-webcam-preview]");
	const before = (await preview.boundingBox())!;
	expect([before.width, before.height]).toEqual([230, 230]);
	await expect(preview.locator("[data-resize-handle]")).toHaveCount(0);
	await page.mouse.move(before.x + 1, before.y + before.height / 2);
	await expect(page.locator("body")).toHaveCSS("cursor", "grab");
	await page.mouse.down();
	await page.mouse.move(before.x + 40, before.y + before.height / 2 - 30, { steps: 4 });
	await expect(page.locator("body")).toHaveCSS("cursor", "grabbing");
	await page.waitForTimeout(150);
	await page.mouse.up();
	await expectCameraAt(page, corners.bottomLeft);
	const after = (await preview.boundingBox())!;
	expect([after.width, after.height]).toEqual([230, 230]);
});
