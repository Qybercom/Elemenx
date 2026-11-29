import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadElemenx, resetDOM, unique, waitFor } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';

var owned = [];

describe('Contract: GameWheel, a wheel to choose from inside a Scene, the time slowed while it is open', function () {
	var real;
	var pad;

	beforeAll(async function () {
		await loadElemenx();

		Use(['Scene', 'SceneObject', 'GameWheel', 'service:InputDevices']);
	});

	beforeEach(function () {
		resetDOM();

		pad = {index: 9, id: 'Test pad (STANDARD GAMEPAD)', mapping: 'standard', connected: true, axes: [0, 0, 0, 0], buttons: Array.from({length: 17}, function () {
			return {pressed: false, value: 0};
		})};
		real = navigator.getGamepads;
		navigator.getGamepads = function () {
			return [pad];
		};
	});

	afterEach(function () {
		navigator.getGamepads = real;

		while (owned.length) owned.pop().$Destroy();
	});

	function press (index, value) {
		pad.buttons[index] = {pressed: value > 0.5, value: value};
	}

	async function mount () {
		var ready = null;
		var told = [];
		var component = Elemenx.Component(unique('WheelHost'), {$Template: '<div style="width: 400px; height: 300px"><Scene Paused="true" Quality="low" Labels="false" (ready)="Ready"><SceneObject ID="land" Kind="ground" Size="100" Height="0.3" Water="0" Seed="flat" /><SceneObject ID="me" Kind="unit" X="0" Y="0" /><GameWheel [items]="Weapons" [outer]="Spells" Value="rifle" (choose)="Chosen" (open)="Opened" (close)="Closed" /></Scene></div>',
			Weapons: [{Value: 'rifle', Label: 'Rifle', Icon: 'crosshair'}, {Value: 'laser', Label: 'Laser', Icon: 'zap'}, {Value: 'bow', Label: 'Bow', Icon: 'target'}, {Value: 'mortar', Label: 'Mortar', Icon: 'box'}],
			Spells: [{Value: 'beam', Label: 'Beam', Icon: 'star'}, {Value: 'dispel', Label: 'Dispel', Icon: 'close'}],
			Ready: function (space) {
				ready = space;
			},
			Chosen: function (event) {
				told.push(['choose', event.detail || event]);
			},
			Opened: function () {
				told.push(['open']);
			},
			Closed: function () {
				told.push(['close']);
			}
		})();
		var now = performance.now() + 1000;

		owned.push(component);

		document.getElementById('mount').appendChild(component.$Element());

		await waitFor(function () {
			return ready;
		}, 6000);

		ready.Scene().Loop.Stop();

		var wheel = await waitFor(function () {
			var element = ready.$Element().querySelector('.elemenx-game-wheel');

			return element && Elemenx.Instance(element);
		}, 4000);

		return {
			Scene: ready,
			Wheel: wheel,
			Told: told,
			Element: ready.$Element().querySelector('.elemenx-game-wheel'),
			Frames: function (count) {
				var i;

				for (i = 0; i < (count || 1); i++) {
					ready.Scene().Rest = 0;

					ready.Engine().Frame(now += 50, true);
				}
			}
		};
	}

	it('opens while LB is held, the time slowed and the pad taken from the scene; a stick points, letting go chooses', async function () {
		var made = await mount();
		var scene = made.Scene;
		var wheel = made.Wheel;

		made.Frames(2);

		expect(made.Element.hidden).toBe(true);

		press(4, 1);

		made.Frames(1);

		expect(wheel.Shown()).toBe(true);
		expect(made.Element.hidden).toBe(false);
		expect(scene.TimeScale).toBe(0.15);
		expect(scene.Scene().PadTaken).toMatchObject({lb: true, look: true, move: true, rt: true});
		expect(made.Told[0]).toEqual(['open']);

		/* Four sectors of the inner ring, the first up: the right stick right points at the second. */
		pad.axes = [0, 0, 1, 0];

		made.Frames(1);

		expect(wheel.HoverLabel()).toBe('Laser');
		expect(made.Element.querySelectorAll('.elemenx-game-wheel-sector.inner').length).toBe(4);
		expect(made.Element.querySelectorAll('.elemenx-game-wheel-sector.outer').length).toBe(2);

		/* Back to the middle: what was pointed at stays; the left stick down points at the second of the outer ring. */
		pad.axes = [0, 0, 0, 0];

		made.Frames(1);

		expect(wheel.HoverLabel()).toBe('Laser');

		pad.axes = [0, 1, 0, 0];

		made.Frames(1);

		expect(wheel.HoverLabel()).toBe('Dispel');

		pad.axes = [0, 0, 0, -1];

		made.Frames(1);

		press(4, 0);

		made.Frames(1);

		expect(wheel.Shown()).toBe(false);
		expect(scene.TimeScale).toBe(1);
		expect(scene.Scene().PadTaken).toBe(null);
		expect(made.Told.slice(1)).toEqual([['close'], ['choose', {Value: 'rifle', Ring: 'inner', Item: {Value: 'rifle', Label: 'Rifle', Icon: 'crosshair'}}]]);
	}, 60000);

	it('opens while its key is held and the mouse points: nearer the middle the inner ring, farther the outer; a press chooses', async function () {
		var made = await mount();
		var scene = made.Scene;
		var wheel = made.Wheel;
		var box;
		var size;

		made.Frames(2);

		scene.Key({code: 'KeyQ', key: 'q', target: scene.$Element(), preventDefault: function () {}});

		expect(wheel.Shown()).toBe(true);

		box = made.Element.querySelector('.elemenx-game-wheel-face').getBoundingClientRect();
		size = box.width / 420;

		/* Down, inside the inner ring: the third of four. */
		wheel.ScenePointer('move', {clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 + 95 * size});

		expect(wheel.HoverLabel()).toBe('Bow');

		/* Down, in the outer ring: the second of two. */
		wheel.ScenePointer('move', {clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 + 170 * size});

		expect(wheel.HoverLabel()).toBe('Dispel');

		/* Its key let go: chosen. */
		scene.KeyUp({code: 'KeyQ', key: 'q', target: scene.$Element(), preventDefault: function () {}});

		expect(wheel.Shown()).toBe(false);
		expect(made.Told[made.Told.length - 1][1]).toMatchObject({Value: 'dispel', Ring: 'outer'});

		/* By hand: a press chooses and closes; Close(false) chooses nothing. */
		wheel.Show();
		wheel.ScenePointer('move', {clientX: box.left + box.width / 2 + 95 * size, clientY: box.top + box.height / 2});

		expect(wheel.ScenePointer('down', {button: 0})).toBe(true);
		expect(made.Told[made.Told.length - 1][1]).toMatchObject({Value: 'laser', Ring: 'inner'});

		wheel.Show();
		wheel.ScenePointer('move', {clientX: box.left + box.width / 2, clientY: box.top + box.height / 2 - 95 * size});
		wheel.Close(false);

		expect(made.Told[made.Told.length - 1]).toEqual(['close']);
		expect(made.Told.filter(function (one) {
			return one[0] === 'choose';
		}).pop()[1]).toMatchObject({Value: 'laser'});
		expect(scene.TimeScale).toBe(1);
	}, 60000);

	it('goes as fast as TimeScale says: half the time at 0.5, none at 0', async function () {
		var made = await mount();
		var scene = made.Scene;
		var inner = scene.Scene();
		var now = performance.now() + 5000;
		var before;

		scene.Paused = false;

		scene.Engine().Frame(now += 100, true);

		before = inner.Seconds;
		scene.TimeScale = 0.5;

		scene.Engine().Frame(now += 100, true);

		expect(inner.Seconds - before).toBeCloseTo(0.05, 6);

		before = inner.Seconds;
		scene.TimeScale = 0;

		scene.Engine().Frame(now += 100, true);

		expect(inner.Seconds).toBe(before);

		scene.TimeScale = 1;
		scene.Paused = true;
	}, 60000);

	/*
	 * Regression: a stick leaned to walk moved the page (the Gamepad Service sent its arrows to the focused element): the
	 * side panel of the demos widened as the hero walked. A scene with a hero takes the pads; with none, or gone, gives
	 * them back. Regression: the layers of the scene (its HUD, the wheel) rose over the side panels of a Workspace.
	 */
	it('takes the pads from the page while a hero is under them, and keeps its layers within it', async function () {
		var made = await mount();
		var scene = made.Scene;
		var input = scene.$Service('InputDevices');

		/* Paused (a menu of the game): the pads move the page. */
		scene.Control('me');

		made.Frames(1);

		expect(input.Captured()).toBe(false);

		scene.Control('');

		scene.Paused = false;

		made.Frames(1);

		expect(input.Captured()).toBe(false);

		scene.Control('me');

		made.Frames(1);

		expect(input.Captured()).toBe(true);

		scene.Control('');

		made.Frames(1);

		expect(input.Captured()).toBe(false);

		scene.Control('me');

		made.Frames(1);

		expect(input.Captured()).toBe(true);
		expect(getComputedStyle(scene.$Element()).isolation).toBe('isolate');

		owned.pop().$Destroy();

		expect(input.Captured()).toBe(false);

		/* Taken by hand: two holders, given back each. */
		input.Capture('a');
		input.Capture('b');
		input.Capture('a', false);

		expect(input.Captured()).toBe(true);

		input.Capture('b', false);

		expect(input.Captured()).toBe(false);
	}, 60000);
});
