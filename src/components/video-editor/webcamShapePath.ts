import { getSquirclePathPoints, getSquircleSvgPath } from "@/lib/geometry/squircle";

export interface WebcamContour {
	x: number;
	y: number;
	width: number;
	height: number;
	radius: number;
	/** Corner superellipse exponent; 2 is a circular arc. */
	exponent: number;
}

/** The same corners as the Canvas compositor. */
export function getWebcamShapeSvgPath(contour: WebcamContour): string {
	const { x, y, width, height, exponent } = contour;
	if (exponent !== 2) return getSquircleSvgPath(contour);
	const r = Math.max(0, Math.min(contour.radius, width / 2, height / 2));
	return `M ${x + r} ${y} H ${x + width - r} A ${r} ${r} 0 0 1 ${x + width} ${y + r} V ${y + height - r} A ${r} ${r} 0 0 1 ${x + width - r} ${y + height} H ${x + r} A ${r} ${r} 0 0 1 ${x} ${y + height - r} V ${y + r} A ${r} ${r} 0 0 1 ${x + r} ${y} Z`;
}

// Circular corners use true arcs to match the CSS inset() clip exactly.
/** Append one closed contour; callers begin the path and choose clip/fill. */
export function traceWebcamShapeOnCanvas(ctx: CanvasRenderingContext2D, contour: WebcamContour) {
	const { x, y, width, height, exponent } = contour;
	if (exponent === 2) {
		const r = Math.max(0, Math.min(contour.radius, width / 2, height / 2));
		ctx.moveTo(x + r, y);
		ctx.arcTo(x + width, y, x + width, y + height, r);
		ctx.arcTo(x + width, y + height, x, y + height, r);
		ctx.arcTo(x, y + height, x, y, r);
		ctx.arcTo(x, y, x + width, y, r);
		ctx.closePath();
		return;
	}
	const points = getSquirclePathPoints(contour);
	if (!points.length) return;
	ctx.moveTo(points[0].x, points[0].y);
	for (const point of points.slice(1)) ctx.lineTo(point.x, point.y);
	ctx.closePath();
}
