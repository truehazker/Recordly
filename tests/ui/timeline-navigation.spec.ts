import { expect, type Page, test } from "@playwright/test";
import { installDesktopBridge } from "./bridge";

const clip = (page: Page) => page.locator('[data-variant="clip"]').first();
const block = (page: Page) => clip(page).locator(".timeline-block");
const playheadMs = (page: Page) =>
	page
		.locator('video[aria-hidden="true"]')
		.evaluate((video: HTMLVideoElement) => Math.round(video.currentTime * 1000));

async function seekTo(page: Page, fraction: number) {
	const box = (await block(page).boundingBox())!;
	const cap = page.getByTestId("playhead-cap");
	await cap.hover();
	const start = (await cap.boundingBox())!;
	const y = start.y + start.height / 2;
	await page.mouse.move(start.x + start.width / 2, y);
	await page.mouse.down();
	await page.mouse.move(box.x + box.width * fraction, y, { steps: 6 });
	await page.mouse.up();
	await expect.poll(() => playheadMs(page)).toBeGreaterThan(0);
	return playheadMs(page);
}

/** Every tile must sit where its source frame plays on the timeline. */
async function expectTilesPinned(page: Page, sourceStartMs: number) {
	await expect
		.poll(() => page.getByTestId("clip-filmstrip").locator("[data-source-ms]").count())
		.toBeGreaterThan(1);
	// The item spans the whole clip even when it starts offscreen.
	const item = (await clip(page).boundingBox())!;
	const span = {
		start: Number(await clip(page).getAttribute("data-start-ms")),
		end: Number(await clip(page).getAttribute("data-end-ms")),
	};
	const pxPerMs = item.width / (span.end - span.start);
	const tiles = await page
		.getByTestId("clip-filmstrip")
		.locator("[data-source-ms]")
		.evaluateAll((nodes) =>
			nodes.map((node) => ({
				sourceMs: Number((node as HTMLElement).dataset.sourceMs),
				x: node.getBoundingClientRect().x,
			})),
		);
	for (const tile of tiles) {
		// The block's 1px border insets the strip.
		expect(
			Math.abs(tile.x - (item.x + (tile.sourceMs - sourceStartMs) * pxPerMs)),
		).toBeLessThan(2.5);
	}
}

test.beforeEach(async ({ page }) => {
	await installDesktopBridge(page, "filmstrip.mp4");
	await page.goto("/?windowType=editor");
	await expect(clip(page)).toHaveAttribute("data-end-ms", "6000", { timeout: 20000 });
});

/** Time between neighbouring divisions, in ms. */
const divisionStepMs = async (page: Page) => {
	const times = await page
		.getByTestId("timeline-divisions")
		.locator("[data-time-ms]")
		.evaluateAll((nodes) => nodes.map((node) => Number((node as HTMLElement).dataset.timeMs)));
	expect(times.length).toBeGreaterThan(4);
	return times[1] - times[0];
};

test("scrolling up and down zooms around the pointer and sideways scrolling pans", async ({
	page,
}) => {
	const fullStepMs = await divisionStepMs(page);
	const before = (await block(page).boundingBox())!;
	const pointerX = before.x + before.width * 0.75;
	await page.mouse.move(pointerX, before.y + before.height / 2);
	await page.mouse.wheel(0, -400);
	await expect
		.poll(async () => (await clip(page).boundingBox())!.width)
		.toBeGreaterThan(before.width * 1.5);
	const zoomed = (await clip(page).boundingBox())!;
	// The moment under the pointer stays under it.
	const fractionUnderPointer = (pointerX - zoomed.x) / zoomed.width;
	expect(fractionUnderPointer).toBeCloseTo(0.75, 1);
	// Zooming in subdivides the timeline more finely.
	expect(await divisionStepMs(page)).toBeLessThan(fullStepMs);
	await expectTilesPinned(page, 0);

	await page.mouse.wheel(240, 0);
	await expect.poll(async () => (await clip(page).boundingBox())!.x).toBeLessThan(zoomed.x - 50);
	const panned = (await clip(page).boundingBox())!;
	expect(panned.width).toBeCloseTo(zoomed.width, 0);

	await expectTilesPinned(page, 0);

	await page.mouse.wheel(0, 2000);
	await expect
		.poll(async () => (await clip(page).boundingBox())!.width)
		.toBeCloseTo(before.width, 0);
});

test("filmstrip frames stay pinned to their moments through a trim", async ({ page }) => {
	await expectTilesPinned(page, 0);
	const cut = await seekTo(page, 0.4);
	await page.keyboard.press("q");
	await expect(clip(page)).toHaveAttribute("data-end-ms", String(6000 - cut));
	await expectTilesPinned(page, cut);
	await expect
		.poll(
			() =>
				page
					.getByTestId("clip-filmstrip")
					.locator("[data-source-ms]")
					.evaluateAll(
						(tiles) =>
							new Set(
								tiles.map((tile) => (tile as HTMLElement).style.backgroundImage),
							).size,
					),
			{ timeout: 20000 },
		)
		.toBeGreaterThan(2);
});

test("trim and undo shortcuts work on a Russian keyboard layout and after using a slider", async ({
	page,
}) => {
	const pressRussian = (key: string, code: string, metaKey = false) =>
		page.evaluate(
			({ key, code, metaKey }) =>
				document.body.dispatchEvent(
					new KeyboardEvent("keydown", {
						key,
						code,
						metaKey,
						bubbles: true,
						cancelable: true,
					}),
				),
			{ key, code, metaKey },
		);
	const cut = await seekTo(page, 0.5);
	await pressRussian("й", "KeyQ");
	await expect(clip(page)).toHaveAttribute("data-end-ms", String(6000 - cut));
	await pressRussian("я", "KeyZ", true);
	await expect(clip(page)).toHaveAttribute("data-end-ms", "6000");

	const shadow = page.getByRole("slider", { name: "Shadow", exact: true });
	await shadow.focus();
	await page.keyboard.press("ArrowRight");
	const endCut = await seekTo(page, 0.5);
	await shadow.focus();
	await page.keyboard.press("w");
	await expect(clip(page)).toHaveAttribute("data-end-ms", String(endCut));
	await page.keyboard.press("Meta+z");
	await expect(clip(page)).toHaveAttribute("data-end-ms", "6000");
});

test("the macOS button matches the radius to macOS window corners", async ({ page }) => {
	const radius = page.getByRole("slider", { name: "Radius", exact: true });
	await expect(radius).toBeVisible({ timeout: 30000 });
	const macos = page.getByRole("button", { name: "Match macOS window corners", exact: true });
	await expect(macos).toBeVisible();
	await radius.focus();
	await page.keyboard.press("End");
	await expect(macos).toHaveAttribute("aria-pressed", "false");
	await macos.click();
	await expect(macos).toHaveAttribute("aria-pressed", "true");
	const expected = await page.evaluate(async () => {
		const video = document.querySelector("video") as HTMLVideoElement;
		const data = (
			navigator as Navigator & {
				userAgentData: {
					getHighEntropyValues(h: string[]): Promise<{ platformVersion: string }>;
				};
			}
		).userAgentData;
		const major = Number.parseInt(
			(await data.getHighEntropyValues(["platformVersion"])).platformVersion,
			10,
		);
		const points = major >= 27 ? 20 : major === 26 ? 26 : 10;
		return (points * devicePixelRatio * 100) / Math.min(video.videoWidth, video.videoHeight);
	});
	expect(Number(await radius.inputValue())).toBeCloseTo(expected, 1);
	await page.locator("aside").screenshot({ path: test.info().outputPath("frame-radius.png") });
});
