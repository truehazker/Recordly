// Relative, because the Electron main process bundles this file without the "@" alias.
import { isPointInSquircle } from "../../lib/geometry/squircle";

export interface HudInteractiveBounds {
	left: number;
	top: number;
	right: number;
	bottom: number;
	/** Rounded corners let clicks through outside the visible camera. */
	corner?: { radius: number; exponent: number };
}

// The native HUD covers the work area. Only these visible surfaces may catch
// clicks; layout containers and the toast region include transparent space.
export function getHudInteractiveBounds(root: Pick<Document, "querySelectorAll">) {
	return Array.from(
		root.querySelectorAll<HTMLElement>(
			'[data-hud-surface], [data-hud-interactive], [data-slot="toast"]',
		),
	)
		.filter(
			(element) => element.dataset.exiting !== "true" && element.dataset.hidden !== "true",
		)
		.map((element): HudInteractiveBounds => {
			const { left, top, right, bottom } = element.getBoundingClientRect();
			const radius = Number(element.dataset.cornerRadius);
			const exponent = Number(element.dataset.cornerExponent);
			return {
				left,
				top,
				right,
				bottom,
				...(radius > 0 && exponent >= 2 ? { corner: { radius, exponent } } : {}),
			};
		});
}

export function isPointerOverHudSurface(
	bounds: Array<HudInteractiveBounds | null | undefined>,
	clientX: number,
	clientY: number,
): boolean {
	return bounds.some(
		(rect) =>
			rect &&
			Number.isFinite(rect.left + rect.top + rect.right + rect.bottom) &&
			rect.right > rect.left &&
			rect.bottom > rect.top &&
			clientX >= rect.left &&
			clientX <= rect.right &&
			clientY >= rect.top &&
			clientY <= rect.bottom &&
			(!rect.corner ||
				isPointInSquircle(
					{ x: clientX, y: clientY },
					{
						x: rect.left,
						y: rect.top,
						width: rect.right - rect.left,
						height: rect.bottom - rect.top,
						...rect.corner,
					},
				)),
	);
}
