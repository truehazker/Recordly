import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SHORTCUTS } from "@/lib/shortcuts";
import { useEditorGlobalInteractions } from "./useEditorGlobalInteractions";

vi.mock("react", () => ({
	useEffect: (effect: () => void) => effect(),
	useRef: (current: unknown) => ({ current }),
}));
class Element {
	isContentEditable = false;
}
class Input extends Element {}
class Textarea extends Element {}
class Select extends Element {}
afterEach(() => vi.unstubAllGlobals());

function setup(binding = DEFAULT_SHORTCUTS.playPause, selectedAnnotationId: string | null = null) {
	const handleUndo = vi.fn();
	const handleRedo = vi.fn();
	vi.stubGlobal("HTMLInputElement", Input);
	vi.stubGlobal("HTMLTextAreaElement", Textarea);
	vi.stubGlobal("HTMLSelectElement", Select);
	const handlers = new Map<string, Array<(event: KeyboardEvent) => void>>();
	vi.stubGlobal("window", {
		addEventListener: (name: string, handler: (event: KeyboardEvent) => void) =>
			handlers.set(name, [...(handlers.get(name) ?? []), handler]),
		removeEventListener: vi.fn(),
	});
	const stepFrames = vi.fn();
	const playback = {
		video: {},
		isPlaying: false,
		pause: vi.fn(() => {
			playback.isPlaying = false;
		}),
	};
	const startPlayback = vi.fn(() => {
		playback.isPlaying = true;
	});
	useEditorGlobalInteractions({
		timeline: { selectedAnnotationId, annotationRegions: [{ id: selectedAnnotationId }] },
		videoPlaybackRef: { current: playback },
		shortcuts: { ...DEFAULT_SHORTCUTS, playPause: binding },
		isMac: true,
		startPlayback,
		stepFrames,
		handleUndo,
		handleRedo,
	} as unknown as Parameters<typeof useEditorGlobalInteractions>[0]);
	const send = (type = "keydown", options: Record<string, unknown> = {}) => {
		const event = {
			key: " ",
			code: "Space",
			target: new Element(),
			metaKey: false,
			ctrlKey: false,
			shiftKey: false,
			altKey: false,
			repeat: false,
			preventDefault: vi.fn(),
			stopImmediatePropagation: vi.fn(),
			...options,
		};
		for (const handler of handlers.get(type) ?? []) handler(event as unknown as KeyboardEvent);
		return event;
	};
	return { send, playback, startPlayback, stepFrames, handleUndo, handleRedo };
}

describe("editor playback shortcut", () => {
	it("consumes keydown and keyup and toggles once per physical press", () => {
		const { send, playback, startPlayback } = setup();
		const down = send();
		expect(down.preventDefault).toHaveBeenCalledOnce();
		expect(down.stopImmediatePropagation).toHaveBeenCalledOnce();
		send("keydown", { repeat: true });
		send(); // Even duplicate keydowns without the repeat flag belong to the held key.
		expect(startPlayback).toHaveBeenCalledOnce();
		expect(playback.pause).not.toHaveBeenCalled();
		const up = send("keyup");
		expect(up.preventDefault).toHaveBeenCalledOnce();
		expect(up.stopImmediatePropagation).toHaveBeenCalledOnce();
		send();
		expect(playback.pause).toHaveBeenCalledOnce();
		send("keyup");
		send();
		expect(startPlayback).toHaveBeenCalledTimes(2);
	});
	it("ignores repeat-only events and recovers after losing window focus", () => {
		const { send, startPlayback, playback } = setup();
		send("keydown", { repeat: true });
		expect(startPlayback).not.toHaveBeenCalled();
		send();
		send("blur");
		send();
		expect(playback.pause).toHaveBeenCalledOnce();
	});
	it.each([
		new Input(),
		new Textarea(),
		new Select(),
		Object.assign(new Element(), { isContentEditable: true }),
	])("leaves editable controls alone", (target) => {
		const { send, startPlayback } = setup();
		expect(send("keydown", { target }).preventDefault).not.toHaveBeenCalled();
		expect(send("keyup", { target }).preventDefault).not.toHaveBeenCalled();
		expect(startPlayback).not.toHaveBeenCalled();
	});
	it("leaves composition and already handled events alone", () => {
		const { send, startPlayback } = setup();
		expect(send("keydown", { isComposing: true }).preventDefault).not.toHaveBeenCalled();
		expect(send("keydown", { defaultPrevented: true }).preventDefault).not.toHaveBeenCalled();
		expect(startPlayback).not.toHaveBeenCalled();
	});
	it("supports customized shortcuts and releases even if modifiers change", () => {
		const { send, startPlayback, playback } = setup({ key: "k", ctrl: true });
		expect(send().preventDefault).not.toHaveBeenCalled();
		send("keydown", { key: "k", code: "KeyK", metaKey: true });
		expect(startPlayback).toHaveBeenCalledOnce();
		send("keyup", { key: "k", code: "KeyK", metaKey: false });
		send("keydown", { key: "k", code: "KeyK", metaKey: true });
		expect(playback.pause).toHaveBeenCalledOnce();
	});
});

describe("editor playback shortcut on controls", () => {
	it("lets switches keep Space but plays from a focused slider", () => {
		const { send, startPlayback } = setup();
		send("keydown", { target: Object.assign(new Input(), { type: "checkbox" }) });
		expect(startPlayback).not.toHaveBeenCalled();
		send("keydown", { target: Object.assign(new Input(), { type: "range" }) });
		expect(startPlayback).toHaveBeenCalledOnce();
	});
});

describe("editor undo shortcut", () => {
	const slider = () => Object.assign(new Input(), { type: "range" });
	it("undoes and redoes on any keyboard layout and while a slider has focus", () => {
		const { send, handleUndo, handleRedo } = setup();
		send("keydown", { key: "z", code: "KeyZ", metaKey: true, target: slider() });
		send("keydown", { key: "я", code: "KeyZ", metaKey: true });
		expect(handleUndo).toHaveBeenCalledTimes(2);
		send("keydown", { key: "Я", code: "KeyZ", metaKey: true, shiftKey: true });
		expect(handleRedo).toHaveBeenCalledOnce();
	});
	it("leaves undo to text fields", () => {
		const { send, handleUndo } = setup();
		const event = send("keydown", {
			key: "z",
			code: "KeyZ",
			metaKey: true,
			target: new Input(),
		});
		expect(event.preventDefault).not.toHaveBeenCalled();
		expect(handleUndo).not.toHaveBeenCalled();
	});
});

describe("frame step keys", () => {
	it("steps one frame per arrow press", () => {
		const { send, stepFrames } = setup();
		send("keydown", { key: "ArrowRight", code: "ArrowRight" });
		send("keydown", { key: "ArrowLeft", code: "ArrowLeft" });
		expect(stepFrames.mock.calls).toEqual([[1], [-1]]);
	});

	it("leaves the arrows to a selected annotation, modifiers and controls that used them", () => {
		const { send, stepFrames } = setup(DEFAULT_SHORTCUTS.playPause, "annotation-1");
		send("keydown", { key: "ArrowRight", code: "ArrowRight" });
		expect(stepFrames).not.toHaveBeenCalled();

		const free = setup();
		free.send("keydown", { key: "ArrowRight", code: "ArrowRight", shiftKey: true });
		free.send("keydown", { key: "ArrowRight", code: "ArrowRight", defaultPrevented: true });
		free.send("keydown", { key: "ArrowRight", code: "ArrowRight", target: new Input() });
		expect(free.stepFrames).not.toHaveBeenCalled();
	});
});
