import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadElemenx, resetDOM, tick, unique, waitFor } from '../setup.js';
import { Use } from '../library.js';

var owned = [];
var golden = {
	land: {Phases: 'transfer@5 entry@165 approach@189 hover@347 touchdown@528 landed@621 lift@642 climb@702 ascent@793 orbit@875', Hash: '495ae1ca:449243', Frames: 886},
	manual: {Phases: 'manual@5 hover@86 touchdown@195 landed@291 hover@352 touchdown@460 landed@553 manual@660 space@732', Hash: 'd8712dc3:305354', Frames: 753},
	orbit: {Phases: 'transfer@5 orbit@165', Hash: '7e059906:54429', Frames: 236},
	takeover: {Phases: 'transfer@5 entry@165 approach@189 manual@190 space@318', Hash: 'c93e51e8:131034', Frames: 339},
	sea: {Phases: 'transfer@5 entry@165 approach@189 hover@342 touchdown@532 landed@625', Hash: '2c013ed2:324922', Frames: 636}
};
var PLANET = {Seed: 'terra', Ocean: 0.5, LocationSize: 1, Markers: [{ID: 'base', Name: 'Base Alpha', Latitude: 18, Longitude: 32}, {ID: 'sea', Name: 'Sea', Latitude: -30, Longitude: 150}]};

async function mount (phases) {
	var ready = null;
	var component = Elemenx.Component(unique('TraceHost'), {$Template: '<div style="width: 320px; height: 200px"><Scene Paused="true" Quality="low" Background="false" [phasesgraph]="Phases" (ready)="Ready">' +
		'<SceneObject ID="sun" Kind="star"><SceneObject ID="terra" Kind="planet" Surface-Type="terran" [surface-planet]="Planet" Radius="6371" Distance="1" Day="24"></SceneObject></SceneObject>' +
	'</Scene></div>', Planet: PLANET, Phases: phases || null, Ready: function (space) {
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

/* A landing told: each frame what the ship is and where, and the phases told (each at the frame it was told). */
async function run (script, phases) {
	var scene = await mount(phases);
	var inner = scene.Scene();
	var engine = scene.Engine();
	/*
	 * The planet has all it lays on it (its rivers, settlements, highways) at once: a landing waits over its point for them
	 * else (SceneLanding), and these frames give its workers no time; the wait has a contract of its own (library-scene-landing).
	 */
	var settled = function () {
		return true;
	};
	var now = 100000;
	var phases = [];
	var lines = [];
	var hero;

	engine.PlanetSettled = settled;

	function state () {
		hero = inner.Objects.me;

		if (!hero)
			return 'none';

		var landing = hero.Landing;

		return JSON.stringify([hero.World, hero.Ship && [hero.Ship.At, hero.Ship.Way, hero.Ship.Ahead], landing && [landing.Phase, landing.Height, landing.Point, landing.Air && [landing.Air.Speed, landing.Air.Gamma, landing.Air.Bank, landing.Air.Throttle]], hero.Flying && [hero.Flying.At, hero.Flying.Way, hero.Flying.Heading, hero.Flying.Landed, hero.Flying.Plan], hero.Orbiting && [hero.Orbiting.Angle, hero.Orbiting.Radius], hero.Thrust]);
	}

	function frames (count, until, keys) {
		for (var step = 0; step < count && !(until && until()); step++) {
			inner.Rest = 0;
			inner.Keys = Object.assign({}, keys || {});

			if (inner.Surface)
				inner.Surface.Keys = Object.assign({}, keys || {});

			if (inner.Ground)
				inner.Ground.Keys = Object.assign({}, keys || {});

			engine.Frame(now += 100, true);

			lines.push(state());
		}
	}

	function phased (name) {
		return function () {
			return phases.indexOf(name) >= 0;
		};
	}

	scene.$On('landing', function (event) {
		phases.push(event.Phase + '@' + lines.length);
	});

	frames(2);

	scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Pace: 120, Hover: 15, Climb: 60, Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: script.From || [0, 0, 3], Facing: script.Facing || [0, 0, 1], Length: 30}});
	scene.Control('me');

	frames(3);

	await script.Go(scene, inner, frames, function (name) {
		return function () {
			return phases.some(function (one) {
				return one.split('@')[0] === name;
			});
		};
	}, function () {
		return inner.Objects.me;
	});

	return {Phases: phases.join(' '), Hash: hash(lines.join('\n')), Frames: lines.length};
}

var scripts = {
	land: {Go: async function (scene, inner, frames, phased) {
		await tick(20);

		scene.Land('me', {Marker: 'base'});

		frames(3000, phased('landed'));
		frames(20);

		await tick(20);

		scene.TakeOff('me');

		frames(3000, phased('orbit'));
		frames(10);
	}},
	manual: {From: [0, 0, 1.03], Facing: [0, 0, -1], Go: async function (scene, inner, frames, phased, heroOf) {
		heroOf().Ship.Throttle = 1;

		frames(400, function () {
			return !!inner.Surface;
		}, {KeyW: true});
		frames(30, null, {KeyW: true, KeyF: true});
		frames(30, null, {KeyA: true});
		frames(20);

		await tick(20);

		scene.Land('me', {Marker: 'base'});

		frames(3000, phased('landed'));
		frames(20, null, {KeyC: true});
		frames(40, null, {KeyW: true, KeyC: true});
		frames(30, null, {KeyL: true});
		frames(600, phased('touchdown'));
		frames(600, function () {
			return heroOf().Flying && heroOf().Flying.Landed;
		});
		frames(400, function () {
			return !inner.Ground;
		}, {KeyC: true, KeyW: true});
		frames(600, function () {
			return !inner.Surface;
		}, {KeyF: true, KeyW: true});
		frames(20);
	}},
	orbit: {From: [0, 0, 1.2], Go: async function (scene, inner, frames, phased) {
		await tick(20);

		scene.ToOrbit('me');

		frames(400, phased('orbit'));
		frames(30);
		frames(10, null, {KeyW: true});
		frames(30);
	}},
	takeover: {Go: async function (scene, inner, frames, phased) {
		await tick(20);

		scene.Land('me', {Marker: 'base'});

		frames(3000, phased('approach'));
		frames(20, null, {KeyA: true});
		frames(60);
		frames(900, function () {
			return !inner.Surface;
		}, {KeyF: true, KeyW: true});
		frames(20);
	}},
	sea: {Go: async function (scene, inner, frames, phased) {
		await tick(20);

		scene.Land('me', {Marker: 'sea'});

		frames(3000, phased('landed'));
		frames(10);
	}}
};

/*
 * Regression: the phases of a landing (and the choices that take a ship from one to another: a key, its height, the
 * location under it, its touchdown, up to orbit) were code alone, each number there. They are a graph of states of the
 * library (blueprints/landing/phases), each choice a transition of it, and each landing goes as the code had it, to the bit:
 * the hashes are of the code before it (a landing at a marker and a take-off, one flown by hand in and out, one to orbit,
 * one taken over on its way down, one at sea). Those of land and manual again 2026-11-30: a ship over the outline of a
 * location (cells of 1 km here) is turned into the frame beside by the turn of the frame at its point (Scene: Rebase), not
 * by its heading as before: the same phases and frames, its numbers apart in their last digits.
 */
describe('Regression: the phases of a landing, a graph of states of the library', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['Scene', 'SceneObject', 'GameCommands', 'Select', 'Button', 'service:SceneWorld', 'service:SceneLocations', 'service:ScenePlanet']);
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

	/* A graph of its own (PhasesGraph): its approach from 30 km, not 12: told earlier, the rest as before. */
	it('lands by a graph of phases of its own: a parameter of it changed changes when a phase comes', async function () {
		var graph = JSON.parse(JSON.stringify(Elemenx.Resources('Blueprints', 'ElemenxGraphics/landing/phases')));
		var made;

		graph.parameters.forEach(function (one) {
			if (one.key === 'Approach')
				one.value = 30;
		});

		made = await run({Go: async function (scene, inner, frames, phased) {
			await tick(20);

			scene.Land('me', {Marker: 'base'});

			frames(3000, phased('landed'));
		}}, graph);

		expect(made.Phases.replace(/@\d+/g, '')).toBe('transfer entry approach hover touchdown landed');
		expect(Number(made.Phases.split(' ')[2].split('@')[1])).toBeLessThan(189);
	}, 300000);
});
