import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadElemenx, resetDOM, unique, waitFor } from '../setup.js';
import { Use } from '../library.js';

var owned = [];
var golden = {
	warp: {Told: 'warp:enter:@4 warp:inside:@19 warp:exit:arrived@168 warp:done:arrived@184', Hash: '6033c865:50358', Frames: 204},
	jump: {Told: 'jump:enter:@4 jump:inside:@13 jump:exit:arrived@83 jump:done:arrived@93 jump:enter:@124 jump:inside:@145 jump:exit:released@146 jump:done:released@177', Hash: 'e5648bda:30116', Frames: 204},
	stop: {Told: 'warp:enter:@4 warp:inside:@19 warp:exit:command@44 warp:done:command@60', Hash: 'c9b2258b:27594', Frames: 125}
};

async function mount () {
	var ready = null;
	var component = Elemenx.Component(unique('TravelHost'), {$Template: '<div style="width: 320px; height: 200px"><Scene Paused="true" Quality="low" Background="false" (ready)="Ready"><SceneObject ID="star" Kind="star" Mass="1"><SceneObject ID="world" Kind="planet" Radius="6371" Mass="1" Distance="1"><SceneObject ID="moon" Kind="moon" Radius="1737" Distance="384400 km" /></SceneObject></SceneObject></Scene></div>', Ready: function (space) {
		ready = space;
	}})();

	owned.push(component);

	document.getElementById('mount').appendChild(component.$Element());

	await waitFor(function () {
		return ready;
	}, 4000);

	ready.Scene().Loop.Stop();

	return ready;
}

function hash (text) {
	var h = 5381;
	var i;

	for (i = 0; i < text.length; i++)
		h = (h * 33 + text.charCodeAt(i)) >>> 0;

	return h.toString(16) + ':' + text.length;
}

async function run (script) {
	var scene = await mount();
	var inner = scene.Scene();
	var engine = scene.Engine();
	var now = 100000;
	var told = [];
	var lines = [];
	var emit = scene.$Emit;

	function frames (count, keys) {
		for (var i = 0; i < count; i++) {
			inner.Rest = 0;
			inner.Keys = Object.assign({}, keys || {});

			engine.Frame(now += 33, true);

			var ship = inner.Objects.me;

			lines.push(ship ? JSON.stringify([ship.World, ship.Ship && [ship.Ship.At, ship.Ship.Way, ship.Ship.Ahead, ship.Ship.Throttle], ship.Travel && [ship.Travel.Phase, ship.Travel.Speed, ship.Travel.Time, ship.Travel.Reason, ship.Travel.Step], ship.Thrust, inner.Warp && [inner.Warp.Stretch, inner.Warp.Flow]]) : 'none');
		}
	}

	scene.$Emit = function (name, data) {
		if (name === 'travel')
			told.push(data.Kind + ':' + data.Phase + ':' + (data.Reason || '') + '@' + lines.length);

		return emit.apply(this, arguments);
	};

	frames(2);

	scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'world', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'world', From: [0, 0, 3], Facing: [0, 0, 1], Warp: {To: 'moon', Enter: 0.5, Inside: 0.5, Exit: 0.5}}});
	scene.Control('me');

	frames(2);

	script(scene, frames);

	return {Told: told.join(' '), Hash: hash(lines.join('\n')), Frames: lines.length};
}

var scripts = {
	warp: function (scene, frames) {
		scene.Travel('me', 'warp', {});

		frames(200);
	},
	jump: function (scene, frames) {
		scene.Travel('me', 'jump', {Length: 2, Enter: 0.3, Inside: 0.3, Exit: 0.3});

		frames(120);

		scene.Travel('me', 'jump', {Hold: true});

		frames(20, {KeyJ: true});
		frames(60);
	},
	stop: function (scene, frames) {
		scene.Travel('me', 'warp', {});

		frames(25);
		frames(10, {BracketRight: true});
		frames(5);
		frames(1, {KeyH: true});
		frames(80);
	}
};

/*
 * Regression: the phases of a warp and of a jump (in, inside the tunnel, out, done) were code alone. They are a graph of
 * states of the library (blueprints/vehicles/travel), each change of phase a transition of it, its task the code there, and
 * each way goes as the code had it, to the bit (a warp to the moon, a jump of a length and one held, a warp stopped by H).
 */
describe('Regression: the phases of a warp and of a jump, a graph of states of the library', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['Scene', 'SceneObject']);
	}, 150000);

	beforeEach(function () {
		resetDOM();
	});

	afterEach(function () {
		while (owned.length) owned.pop().$Destroy();
	});

	Object.keys(scripts).forEach(function (name) {
		it(name, async function () {
			expect(await run(scripts[name])).toEqual(golden[name]);
		}, 300000);
	});
});
