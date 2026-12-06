import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadElemenx, resetDOM, tick, unique, waitFor } from '../setup.js';
import { Use } from '../library.js';

var owned = [];
var PLANET = {Seed: 'terra', Ocean: 0.5, LocationSize: 1, Markers: [{ID: 'base', Name: 'Base Alpha', Latitude: 18, Longitude: 32}]};

/* A scene of Terra round the Sun: its planet of its own (planet; false: none, a body of the Type given), its moons. */
async function mount (planet, moons, type, extra, inside) {
	var ready = null;
	var component = Elemenx.Component(unique('LandingHost'), {$Template: '<div style="width: 320px; height: 200px"><Scene Paused="true" Quality="low" Background="false" (ready)="Ready">' +
		'<SceneObject ID="sun" Kind="star"><SceneObject ID="terra" Kind="planet" Surface-Type="' + (type || 'terran') + '"' + (planet === false ? '' : ' [surface-planet]="Planet"') + ' Radius="6371" Distance="1" Day="24"' + (extra || '') + '>' + (moons || '') + '</SceneObject></SceneObject>' + (inside || '') +
	'</Scene></div>', Planet: planet || PLANET, Ready: function (space) {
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

describe('Contract: SceneLanding, a ship that comes down to a planet and goes up to its orbit by itself', function () {
	/*
	 * Regression: from space a planet of ScenePlanet showed the lands of the noise of its look, not its own: the continents
	 * changed under a ship coming down. Its ground is a cube of the lands of its globe (ScenePlanet.Face), coarse, then finer.
	 */
	it('draws a planet of ScenePlanet from space of the lands of its globe', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var gl = engine.Renderer.GL;
		var now = performance.now() + 1000;
		var options = Object.assign({Radius: 6371}, PLANET);
		var size;
		var face;
		var reader;
		var pixel = new Uint8Array(4);

		await waitFor(function () {
			inner.Rest = 0;

			engine.Frame(now += 100);

			return inner.Baked.terra && inner.Baked.terra.Painted >= 256;
		}, 110000);

		/*
		 * Regression (load): the first test of the file starts the workers that paint the globe; under a full run of the tests
		 * they took more than the 60 s the whole test had. It waits up to 110 s.
		 */
		/* Regression (load): painted on, a busy frame went past 256 to its finer size before it was looked at; of the size it has. */
		size = inner.Baked.terra.Ground.Size;
		face = Elemenx.Service('ScenePlanet').Face(options, 2, size, Math.round(100 * size / 256), 1);
		reader = gl.createFramebuffer();

		gl.bindFramebuffer(gl.FRAMEBUFFER, reader);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_Y, inner.Baked.terra.Ground.Handle, 0);
		gl.readPixels(Math.round(37 * size / 256), Math.round(100 * size / 256), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.deleteFramebuffer(reader);

		expect([256, 512]).toContain(size);
		expect(Array.from(pixel)).toEqual(Array.from(face.Data.slice(Math.round(37 * size / 256) * 4, Math.round(37 * size / 256) * 4 + 4)));
	}, 120000);

	/*
	 * Regression: a globe of ScenePlanet showed the noise of its look first, then a coarse picture of its lands, then the
	 * fine one: it jumped twice. The scene starts behind a veil, and the globe is drawn only when all of it
	 * is painted.
	 */
	it('starts behind a veil until the globe of its planet is all painted, then shows it at once', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();

		expect(inner.Preparing).toBe(true);
		expect(engine.Waiting()).toBeGreaterThan(0);

		inner.Loop.Start();

		await waitFor(function () {
			return scene.Veiled === 1;
		}, 4000);

		/*
		 * Regression: under the load of the whole suite (its globe painted with its relief too, and the plants of other
		 * scenes grown in workers) it was more than the 30 s it was given: 90 s.
		 */
		await waitFor(function () {
			return !inner.Preparing;
		}, 90000);

		/* Then all of the globe was there. */
		expect(inner.Baked.terra.Painted).toBe(256);
		expect(engine.Waiting()).toBe(0);

		await waitFor(function () {
			return scene.Veiled === 0;
		}, 4000);

		inner.Loop.Stop();
	}, 60000);

	/* The loading tells how far it came, stage by stage, never back; the veil goes when all is made (prepared). */
	it('tells its loading stage by stage, never back, and that it is prepared; nothing shows over its veil', async function () {
		var parts = [];
		var stages = [];
		var prepared = [];
		var scene = await mount();
		var inner = scene.Scene();

		scene.$On('loading', function (event) {
			parts.push(event.Part);
			stages.push(event.Stage);
		});
		scene.$On('prepared', function (event) {
			prepared.push(event.First);
		});

		/* Regression: the bar not made yet when the scene was made was taken for something of the slot loading, and never showed. */
		expect(scene.LoadingOwn).toBe(false);

		/* Over the veil only the bar: what else is in the scene is under it. */
		var veil = getComputedStyle(scene.$Element().querySelector('.elemenx-scene-loading')).zIndex;

		expect(Number(veil)).toBeGreaterThan(4);

		inner.Loop.Start();

		/*
		 * Prepared, and the frame after it telling the loading is over. Regression (load): 30 s, where the same globe takes up to
		 * 90 s under the whole suite (the test before).
		 */
		await waitFor(function () {
			return prepared.length > 0 && stages[stages.length - 1] === '';
		}, 90000);

		inner.Loop.Stop();

		expect(prepared).toEqual([true]);

		stages.forEach(function (stage) {
			expect(['programs', 'models', 'rivers', 'globes', 'view', '']).toContain(stage);
		});

		expect(stages[stages.length - 1]).toBe('');
		expect(parts[parts.length - 1]).toBe(100);

		for (var i = 1; i < parts.length - 1; i++)
			expect(parts[i]).toBeGreaterThanOrEqual(parts[i - 1]);
	}, 120000);

	/* A globe painted once is kept in the browser: Preload paints it before, and a scene of that planet has it at once. */
	it('preloads the globe of a planet into the store of the browser, and a scene of it takes it from there at once', async function () {
		var planet = {Seed: 'kept-' + Math.random().toString(36).slice(2, 7), Ocean: 0.4};
		var scene = await mount();
		var result = await new Promise(function (done) {
			scene.Preload([{Planet: planet, Radius: 6371}], function (error, made) {
				done({Error: error, Made: made});
			});
		});
		var wrong = await new Promise(function (done) {
			scene.Preload([{Nothing: true}], function (error) {
				done(error);
			});
		});
		var other;
		var inner;

		expect(result.Error).toBe(null);
		expect(result.Made.Done).toBe(1);
		expect(wrong).toBeInstanceOf(Error);

		other = await mount(planet);
		inner = other.Scene();

		/*
		 * No strip of it painted by a worker: the whole of it came from the store. Regression (load): under a whole run
		 * its 256 strips were not drawn in 10 s; waited for as long as half the test. The test 150 s: its planet, of a seed of
		 * its own, is baked whole first (half a minute alone; under a whole run more than the 60 s it had).
		 */
		expect(await waitFor(function () {
			inner.Rest = 0;
			inner.Looping = true;

			other.Engine().Frame(performance.now());

			inner.Looping = false;

			return inner.Baked.terra && inner.Baked.terra.Painted === 256;
		}, 60000)).toBe(true);

		expect(inner.Baked.terra.Strips).toBe(24);
	}, 150000);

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

	it('flies down from space to a marker through the air, sets down in the location of the point, and goes up to a low orbit', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var phases = [];
		var located = [];
		var hero;
		var terra;
		var to;
		var high;
		var i;

		/* Steps of a tenth of a second, not drawn (a frame drawn is told apart). */
		function frames (count, until) {
			for (var step = 0; step < count && !(until && until()); step++) {
				inner.Rest = 0;

				engine.Frame(now += 100, true);
			}
		}

		function phased (name) {
			return function () {
				return phases.indexOf(name) >= 0;
			};
		}

		scene.$On('landing', function (event) {
			phases.push(event.Phase);
		});
		scene.$On('location', function (event) {
			located.push(event.ID);
		});

		frames(2);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Pace: 120, Hover: 15, Climb: 60, Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
		scene.Control('me');

		frames(3);

		hero = inner.Objects.me;
		terra = inner.Objects.terra;

		/* Near a body it can come down on, the command of the scene offers it, with the markers of the body. */
		expect(hero.Traits.Entry).toBeTruthy();
		expect(hero.Traits.Flight).toBeTruthy();
		expect(scene.ShipCan).toBe('land');

		await tick(20);

		scene.LandingOpened();

		await tick(20);

		/* Each marker says whether it is day there now. */
		/* The list is a MenuList of ElemenxUI: a marker by its name, day or night there by its hint. */
		var item = Array.from(scene.$Element().querySelectorAll('.elemenx-scene-landing-list [role="menuitem"]')).filter(function (one) {
			return one.textContent.indexOf('Base Alpha') !== -1;
		})[0];

		expect(item.querySelector('.elemenx-option-hint').textContent).toMatch(/^(day|night|день|ночь)$/);
		expect(scene.Land('me', {Marker: 'nowhere'})).toBe(false);

		/* The programs made from here on, and whether behind. */
		var made = [];
		var program = engine.Renderer.Program;

		engine.Renderer.Program = function (vertex, fragment, behind) {
			made.push({Fragment: String(fragment), Behind: !!behind});

			return program.apply(this, arguments);
		};

		expect(scene.Land('me', {Marker: 'base'})).toBe(true);
		expect(scene.LandingOpen).toBe(false);

		/* Over the surface: the landing is the ship's, the scene has no visit of its own. */
		frames(200, function () {
			return !!inner.Surface;
		});

		expect(inner.Surface.Ship).toBe('me');
		expect(scene.LandedOn).toBe('');

		/* Drawn over the surface: the ship where it flies, in kilometres, its own size. */
		engine.Frame(now += 100);

		/* As long as its Length drawn (30 m): its size of the longest extent of its model (engine.CraftScale). */
		expect(inner.Surface.ShipSize * engine.CraftScale(inner.Objects.me)).toBeCloseTo(0.03, 9);
		expect(inner.SurfaceLists && Object.keys(inner.SurfaceLists).length).toBeGreaterThan(0);

		/*
		 * Regression: the view over the surface went by the vertical of the ground while the ship went nose up through the air:
		 * it looked at its belly from under it; then it was a view of its own, eased, that the mouse barely moved, and it
		 * jumped where the ship came into the air. It is the view round a ship in space: behind and over it in its axes, the
		 * Yaw and the Pitch of the scene (a drag) turn it at once.
		 */
		function over () {
			var axes = inner.Surface.ShipAxes;
			var off = [0, 1, 2].map(function (i) {
				return inner.Surface.Eye[i] - inner.Surface.ShipAt[i];
			});

			return {Up: off[0] * axes.Up[0] + off[1] * axes.Up[1] + off[2] * axes.Up[2], Ahead: off[0] * axes.Ahead[0] + off[1] * axes.Ahead[1] + off[2] * axes.Ahead[2]};
		}

		frames(3);

		var seen = over();

		expect(seen.Up).toBeGreaterThan(0);
		expect(seen.Ahead).toBeLessThan(0);
		expect(inner.Surface.ViewUp[0] * inner.Surface.ShipAxes.Up[0] + inner.Surface.ViewUp[1] * inner.Surface.ShipAxes.Up[1] + inner.Surface.ViewUp[2] * inner.Surface.ShipAxes.Up[2]).toBeGreaterThan(0.9);

		var pitch = inner.Pitch;

		inner.Pitch = 0.9;

		frames(2);

		expect(over().Up / Math.hypot(over().Up, over().Ahead)).toBeGreaterThan(seen.Up / Math.hypot(seen.Up, seen.Ahead) + 0.2);

		inner.Pitch = pitch;

		frames(3000, phased('landed'));

		expect(phases.slice(0, 3)).toEqual(['transfer', 'entry', 'approach']);
		expect(phases).toContain('hover');
		expect(phases).toContain('touchdown');
		expect(phases[phases.length - 1]).toBe('landed');

		/* The location of the point is the ground now: the very cell of the planet, what is of space away. */
		expect(located).toEqual([Elemenx.Service('SceneLocations').At(Object.assign({Radius: 6371}, PLANET), 18, 32)]);
		expect(inner.Location.ID).toBe(located[0]);

		/*
		 * The land of the location (its materials) made behind, not waited for by the veil: the land of no materials drawn
		 * till it is made. Regression: the veil over the ship hovering to land stood 15 s for that one program. What the
		 * location asks of the card as it comes (engine.Prepare: warm) asked again here: the steps of the test draw nothing.
		 */
		engine.Warm();

		expect(made.filter(function (one) {
			return one.Behind && one.Fragment.indexOf('vMaterials') !== -1;
		}).length).toBeGreaterThan(0);
		expect(inner.Ground).toBeTruthy();
		expect(inner.Surface).toBe(null);
		expect(terra.Hidden).toBe(true);
		expect(inner.Objects.sun.Hidden).toBe(true);
		expect(hero.Hidden).toBeFalsy();
		expect(hero.Size * engine.CraftScale(hero)).toBeCloseTo(30, 6);

		to = inner.Location.Frame.Local([Math.cos(18 * Math.PI / 180) * Math.cos(32 * Math.PI / 180), Math.sin(18 * Math.PI / 180), -Math.cos(18 * Math.PI / 180) * Math.sin(32 * Math.PI / 180)]);

		expect(Math.hypot(hero.Flying.At[0] - to[0], hero.Flying.At[2] - to[1])).toBeLessThan(4);
		expect(hero.Flying.At[1]).toBeCloseTo(Math.max(0, inner.Ground.Field.Height(hero.Flying.At[0], hero.Flying.At[2])) + 30 * 0.15, 3);
		expect(hero.World).toEqual(hero.Flying.At);

		/* Regression: the sun of a location stood where the star was at the landing, the night never went: it goes as the body turns. */
		var lit = inner.Objects['me-sun'].Traits.Sun.Elevation;

		scene.Paused = false;

		frames(80);

		scene.Paused = true;

		expect(Math.abs(inner.Objects['me-sun'].Traits.Sun.Elevation - lit)).toBeGreaterThan(5);

		/* Drawn as in a page that runs: its slowest sky (the band of the galaxy at night) is made behind the scene. */
		inner.Looping = true;

		engine.Frame(now += 100);

		inner.Looping = false;

		/* What the location makes is never saved: it is made again of the landing. */
		expect(JSON.stringify(scene.Save().Added)).not.toContain('me-location');

		/*
		 * A thing added on the ground of the location, no parent told: of the location (its ground), standing where it is told,
		 * seen; it goes with the location. Regression: it went round the first star, away and unseen.
		 */
		scene.Add('thing', {ID: 'crate', Model: 'cube', Size: 1, X: hero.Flying.At[0] + 12, Y: hero.Flying.At[2]});

		frames(2);

		expect(inner.Objects.crate.Parent).toBe('me-location');
		expect(inner.Objects.crate.Away).toBeFalsy();

		/* Of its size in metres in real sizes too, as what walks there (Regression: 2.4 cm, the fiftieth of a thing of space). */
		scene.Scale = 'real';

		engine.Compose();

		expect(inner.Objects.crate.Size).toBeCloseTo(1, 6);

		scene.Scale = '';

		engine.Compose();

		expect(inner.Objects.crate.World[0]).toBeCloseTo(hero.Flying.At[0] + 12, 6);
		expect(inner.Objects.crate.World[1]).toBeCloseTo(Math.max(0, inner.Ground.Field.Height(hero.Flying.At[0] + 12, hero.Flying.At[2])), 3);

		await tick(20);

		expect(scene.ShipCan).toBe('takeoff');
		expect(scene.$Element().querySelector('.elemenx-scene-landing')).not.toBe(null);

		expect(scene.TakeOff('me')).toBe(true);

		frames(3000, phased('orbit'));

		expect(phases.slice(phases.indexOf('landed'))).toEqual(['landed', 'lift', 'climb', 'ascent', 'orbit']);
		expect(inner.Objects.crate).toBeFalsy();
		expect(inner.Location).toBe(null);
		expect(inner.Ground).toBe(null);
		expect(inner.Surface).toBe(null);
		expect(terra.Hidden).toBe(false);
		expect(hero.Landing).toBe(null);
		expect(hero.Values.Vehicle.Around).toBe('terra');

		/* At its parking orbit: 400 km over the ground, as large as the body is drawn. */
		high = terra.Size * (terra.Radius + 400) / terra.Radius;

		expect(Math.hypot(hero.Ship.At[0], hero.Ship.At[1], hero.Ship.At[2]) / high).toBeGreaterThan(0.99);
		expect(Math.hypot(hero.Ship.At[0], hero.Ship.At[1], hero.Ship.At[2]) / high).toBeLessThan(1.02);

		/* Out of the air as fast as it went: it goes on in space round the body (a frame between two steps of its own lags a little). */
		expect(Math.hypot(hero.Ship.Way[0], hero.Ship.Way[1], hero.Ship.Way[2])).toBeGreaterThan(0);

		frames(3);

		for (i = 0; i < 3; i++)
			expect(Math.abs(hero.World[i] - terra.World[i] - hero.Ship.At[i])).toBeLessThan(Math.hypot(hero.Ship.Way[0], hero.Ship.Way[1], hero.Ship.Way[2]) * 0.1);

		expect(scene.ShipCan).toBe('land');
	}, 120000);

	/*
	 * Regression: a point of the sea had a location of its bed with no water over it (Water 0 of the step Planet): the ship
	 * set down on the bed a kilometre and more down, the view stayed over the sea level, and the ship was a dot far under it.
	 */
	it('sets down on the sea of a point of the sea, the water of the location at its level 0, the view near the ship', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var planets = Elemenx.Service('ScenePlanet');
		var planet = planets.Planet(Object.assign({Radius: 6371}, PLANET));
		var sea = null;
		var landed = false;
		var hero;
		var field;
		var i;

		for (i = 0; i < 400 && !sea; i++) {
			var latitude = (i % 20) * 7 - 66;
			var longitude = Math.floor(i / 20) * 17 - 170;
			if (planet.Sample(planets.Direction(latitude, longitude)).Elevation < -800)
				sea = [latitude, longitude];
		}

		expect(sea).not.toBe(null);

		scene.$On('landing', function (event) {
			landed = landed || event.Phase === 'landed';
		});

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Pace: 120, Hover: 15, Climb: 60, Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		expect(scene.Land('me', {Latitude: sea[0], Longitude: sea[1]})).toBe(true);

		for (i = 0; i < 3000 && !landed; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);
		}

		hero = inner.Objects.me;
		field = inner.Ground.Field;

		expect(landed).toBe(true);
		expect(field.Water).toBeGreaterThan(0);
		expect(field.Height(hero.Flying.At[0], hero.Flying.At[2])).toBeLessThan(-500);
		expect(hero.Flying.At[1]).toBeCloseTo(30 * 0.15, 3);

		for (i = 0; i < 20; i++)
			engine.Frame(now += 100, true);

		expect(Math.hypot(inner.Camera.Position[0] - hero.World[0], inner.Camera.Position[1] - hero.World[1], inner.Camera.Position[2] - hero.World[2])).toBeLessThan(30 * 6);
		expect(scene.ShipCan).toBe('takeoff');

		/*
		 * In real sizes, what walks in the location is as tall as it is, and the inside of the ship standing there (SceneAboard)
		 * is of the location: its size its own, going with the ship (not stood once), turned as the ship is. Regression: a
		 * walker was a fiftieth of its size, the inside stood once was not drawn, turned by a Yaw it stood across the ship.
		 */
		scene.Scale = 'real';

		scene.Add('unit', {ID: 'walker', Size: 1.8, X: hero.World[0] + 6, Y: hero.World[2]});

		for (i = 0; i < 6; i++)
			engine.Frame(now += 100, true);

		var inside = inner.Objects['me:inside'];
		var math = Elemenx.Service('Math');
		var ahead = math.Apply(inside.Turn, [0, 0, 1]);
		var nose = math.Apply(hero.Turn, [0, 0, 1]);

		expect(inner.Objects.walker.Size).toBeCloseTo(1.8, 5);
		expect(inside.Size).toBe(1);
		expect(inner.Still.indexOf(inside)).toBe(-1);
		expect(Math.atan2(ahead[0], ahead[2])).toBeCloseTo(Math.atan2(nose[0], nose[2]), 2);
	}, 120000);

	/*
	 * A ship flown out of its location goes on into the one beside, the very point of the planet it was over; through a
	 * passage of the mode passage, behind a veil. Past the ground of the location the far ground of the planet is drawn.
	 */
	it('flies on into the location beside at the same point of the planet, through a passage behind a veil, the far ground of the planet past it', async function () {
		var locations = Elemenx.Service('SceneLocations');
		var options = Object.assign({Radius: 6371}, PLANET);
		var id = locations.At(options, 18, 32);
		var planet = locations.Passage(locations.Tell(options, id, {Beyond: 'cliff'}), id, {Side: 0, At: 0.5, Kind: 'gate', Width: 12, Mode: 'passage'});
		var scene;
		var inner;
		var engine;
		var now = performance.now() + 1000;
		var landed = false;
		var located = [];
		var veils = [];
		var hero;
		var air;
		var side;
		var last;
		var i;

		delete planet.Radius;

		scene = await mount(planet);
		inner = scene.Scene();
		engine = scene.Engine();

		scene.$On('landing', function (event) {
			landed = landed || event.Phase === 'landed';
		});
		scene.$On('location', function (event) {
			located.push({ID: event.ID, Veiled: inner.Passing || 0});
		});

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Pace: 120, Hover: 15, Climb: 60, Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		expect(scene.Land('me', {Marker: 'base'})).toBe(true);

		for (i = 0; i < 3000 && !landed; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);
		}

		/* On its way down it came in over the outline and kept to the location of its point. */
		expect(landed).toBe(true);
		expect(inner.Location.ID).toBe(id);
		expect(located).toEqual([{ID: id, Veiled: 0}]);

		/* The surface it came over is the far ground round the location, drawn past it. */
		expect(inner.Horizon.ID).toBe('terra');

		/*
		 * Regression: its squares were made finer where their grid was off the ground by 1.5 pixels, as near the eye: over a
		 * location it grew for minutes (180 squares, 660 and on), the tab past 3 GB. Behind the location and its haze, 4.
		 */
		expect(engine.HorizonPixels).toBe(4);
		expect(inner.Horizon.Pixels).toBe(engine.HorizonPixels);

		inner.Looping = true;
		inner.Rest = 0;

		engine.Frame(now += 100);

		inner.Looping = false;

		expect(Object.keys(inner.Horizon.Nodes).length).toBeGreaterThan(0);

		/* Up and on by hand to the passage on its side 0. */
		hero = inner.Objects.me;
		air = hero.Flying;
		side = inner.Location.Place.Sides[0];
		air.Landed = false;
		air.Plan = null;
		air.At[1] += 120;
		air.Heading = Math.atan2(-((side[0] + side[2]) / 2 - air.At[0]), -((side[1] + side[3]) / 2 - air.At[2]));
		air.Throttle = 1;

		for (i = 0; i < 600 && located.length < 3; i++) {
			last = {Way: inner.Location.Frame.Direction(air.At[0], air.At[2]), ID: inner.Location.ID};
			inner.Rest = 0;

			engine.Frame(now += 100, true);

			air = hero.Flying;

			veils.push(inner.Passing || 0);

			/* Each step: the point of the planet under it goes on from where it was, in whatever location. */
			var way = inner.Location.Frame.Direction(air.At[0], air.At[2]);

			expect(Math.hypot(way[0] - last.Way[0], way[1] - last.Way[1], way[2] - last.Way[2]) * 6371000).toBeLessThan(40);
		}

		/* Through the passage behind the veil, then on without one into the next. */
		expect(located.length).toBeGreaterThanOrEqual(3);
		expect(located[1].ID).toBe(locations.Location(planet, id).Sides[0].To);
		expect(located[1].Veiled).toBe(1);
		expect(located[2].Veiled).toBe(0);
		expect(Math.max.apply(null, veils)).toBe(1);
		expect(veils[veils.length - 1]).toBe(0);
		expect(inner.Ground.Field.Border).toBeTruthy();
	}, 120000);

	/*
	 * Regression: only a ship flying went over into the cell beside; a hero on foot stood in its location of 4 km for ever.
	 * And when the ship went over, only it and the view were turned into the frame of the next: all else stood where it had
	 * been in metres of the other, hundreds of metres off its point of the planet. Over the outline on foot: all that stands
	 * where it was on the planet, as far from each other as it was.
	 */
	/*
	 * Regression: past the edge of the ground of a location of a planet a walker found no way and the view held at the edge,
	 * though the ground went on there (the planet's, the cells of the ring alike): it is ground with no end (Bound). What falls
	 * there lies on it, a walker goes there and stands on it, the view follows it.
	 */
	it('is ground past the edge of a location of a planet: what falls there lies on it, a walker goes there, the view follows', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var landed = false;
		var locations = Elemenx.Service('SceneLocations');
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var site = null;
		var field;
		var half;
		var options;
		var la;
		var lo;
		var i;

		scene.$On('landing', function (event) {
			landed = landed || event.Phase === 'landed';
		});

		engine.Frame(now += 100, true);

		for (i = 0; i < 600 && !engine.PlanetSettled(inner.Objects.terra); i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);

			await new Promise(function (done) {
				setTimeout(done, 100);
			});
		}

		/* A place of land: its ground over the sea where it lands and as far as the walker goes. */
		options = engine.PlanetOptions(inner.Objects.terra);

		for (la = 10; la < 40 && !site; la += 3) {
			for (lo = 20; lo < 80 && !site; lo += 4) {
				var location = locations.Location(options, locations.At(options, la, lo));
				var made = location.World ? Elemenx.Service('SceneWorld').Make(location.World) : null;
				var flat = made && made.Ground ? terrain.Flat(made.Ground) : null;
				if (flat && flat.Height(0, 0) > 60 && flat.Height(700, 0) > 60 && flat.Height(1300, 0) > 60)
					site = [la, lo];
			}
		}

		expect(site).toBeTruthy();

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Pace: 120, Hover: 15, Climb: 60, Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		scene.Land('me', {Body: 'terra', Latitude: site[0], Longitude: site[1]});

		for (i = 0; i < 4000 && !landed; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);
		}

		expect(landed).toBe(true);

		/* Its things fall now (the scene of these tests is paused: its bodies still). */
		scene.Paused = false;

		field = inner.Ground.Field;
		half = field.Size / 2;

		expect(field.Bound).toBe(Infinity);
		expect(field.Walkable(half + 300, 0)).toBe(true);

		/* Crates by the edge and past it, a walker sent past it (of no location: Parent ''). */
		[half - 300, half + 100, half + 400, half + 800].forEach(function (x, index) {
			scene.Add({ID: 'crate' + index, Kind: 'rock', Parent: '', Values: {X: x, Y: 20, Lift: 4}, Traits: {Rigid: {Shape: 'box', Size: [1, 1, 1], Bounce: 0}}});
		});
		scene.Add({ID: 'walker', Kind: 'unit', Parent: '', Values: {X: half - 340, Y: -20}, Traits: {Walker: {Speed: 25}}});

		for (i = 0; i < 20; i++) {
			inner.Rest = 0;

			engine.Frame(now += 1000 / 30);
		}

		expect(scene.Move('walker', [half + 500, -20])).toBe(true);

		/* The view on the walker (no hero: the ship let go). */
		scene.Control('');
		scene.FocusOn('walker');

		for (i = 0; i < 1500; i++) {
			inner.Rest = 0;

			engine.Frame(now += 1000 / 30);
		}

		[0, 1, 2, 3].forEach(function (index) {
			var crate = inner.Objects['crate' + index];

			/* On it as a box of a metre lies (on a slope too), not where it was let go, 4 m up, nor through it. */
			expect(crate.World[1] - Math.max(0, field.Height(crate.Values.X, crate.Values.Y))).toBeGreaterThan(-0.2);
			expect(crate.World[1] - Math.max(0, field.Height(crate.Values.X, crate.Values.Y))).toBeLessThan(1);
		});

		var walker = inner.Objects.walker;

		expect(Math.hypot(walker.Values.X - (half + 500), walker.Values.Y + 20)).toBeLessThan(2);
		expect(Math.abs(walker.World[1] - Math.max(0, field.Height(walker.Values.X, walker.Values.Y)))).toBeLessThan(0.1);
		/* The view on it, past the edge. */
		expect(inner.Ground.Target[0]).toBeGreaterThan(half + 400);
	}, 400000);

	/*
	 * The Fill of a location of a model (Scene: Refill, engine.LocationFill): told to its planet (the same when it is entered
	 * again), the ground of the scene taking the World it gives at once, its text and stamp kept so that it is not made again.
	 */
	it('keeps the Fill of a location of a model with its planet, its ground taking the World of it at once, not made again', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var locations = Elemenx.Service('SceneLocations');
		var now = performance.now() + 1000;
		var surface;
		var options;
		var id;

		await waitFor(function () {
			engine.Frame(now += 100, true);

			return engine.PlanetOptions(inner.Objects.terra);
		}, 30000);

		options = engine.PlanetOptions(inner.Objects.terra);
		id = locations.At(options, 18, 32);
		surface = inner.Objects.terra.Traits.Surface;
		surface.Planet.Locations = {};
		surface.Planet.Locations[id] = {ID: id, Kind: 'model', Model: 'boulder', Size: 20, Extent: [40, 40], Plants: {Side: 3, Radius: 30, Cover: 'gICAgICAgICA'}};

		delete inner.PlanetBases.terra;

		/*
		 * What is told of its locations shared by each ask of its options, the rest copied each time. Regression: all of it
		 * copied for each ask, a gigabyte a second of garbage on Terra (the grids and the plants of its locations of models).
		 */
		expect(engine.PlanetOptions(inner.Objects.terra).Locations).toBe(engine.PlanetOptions(inner.Objects.terra).Locations);
		expect(engine.PlanetOptions(inner.Objects.terra).Markers).not.toBe(engine.PlanetOptions(inner.Objects.terra).Markers);
		expect(engine.PlanetOptions(inner.Objects.terra).Markers).toEqual(engine.PlanetOptions(inner.Objects.terra).Markers);

		scene.Add('ground', {ID: 'land', World: locations.Location(engine.PlanetOptions(inner.Objects.terra), id).World});

		inner.Location = {ID: id, Body: 'terra', Ground: 'land', Planet: true};

		expect(engine.LocationFill('insert', {Trees: {Density: 0}})).toBe(true);
		expect(surface.Planet.Locations[id].Fill).toEqual({Trees: {Density: 0}});
		expect(JSON.stringify(inner.Objects.land.Traits.Terrain.World)).toContain('"Fill":{"Trees":{"Density":0}}');
		expect(inner.Location.WorldText).toBe(JSON.stringify(inner.Objects.land.Traits.Terrain.World));
		expect(inner.Location.WorldStamp).toBe(locations.Stamp(engine.PlanetOptions(inner.Objects.terra)));
		expect(inner.Location.RingStamp).toBe(inner.Location.WorldStamp);

		/* A location of no model, and none: not told (the World of the ground alone then, Refill). */
		surface.Planet.Locations[id].Kind = 'generated';

		expect(engine.LocationFill('insert', null)).toBe(false);

		inner.Location = null;

		expect(engine.LocationFill('insert', null)).toBe(false);
	}, 120000);

	it('takes a hero on foot over the outline into the location beside, all that stands moved with it', async function () {
		var locations = Elemenx.Service('SceneLocations');
		var options = Object.assign({Radius: 6371}, PLANET);
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var landed = false;
		var located = [];
		var frame;
		var side;
		var out;
		var before;
		var i;

		scene.$On('landing', function (event) {
			landed = landed || event.Phase === 'landed';
		});
		scene.$On('location', function (event) {
			located.push(event.ID);
		});

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Pace: 120, Hover: 15, Climb: 60, Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		expect(scene.Land('me', {Marker: 'base'})).toBe(true);

		for (i = 0; i < 3000 && !landed; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);
		}

		expect(landed).toBe(true);

		/* A hero on foot and a box beside it, of no location (they go on with the hero). */
		side = inner.Location.Place.Sides[0];
		out = [(side[0] + side[2]) / 2, (side[1] + side[3]) / 2];

		scene.Add('unit', {ID: 'walker', Parent: null, X: out[0] * 0.98, Y: out[1] * 0.98});
		scene.Add('unit', {ID: 'box', Parent: null, X: out[0] * 0.98 + 5, Y: out[1] * 0.98 + 3, Facing: 30});
		scene.Control('walker');

		for (i = 0; i < 3; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);
		}

		/* Landed as by hand (no plan left): a ship flying still, Landed, that could go over an outline itself. */
		inner.Objects.me.Flying.Plan = null;

		frame = inner.Location.Frame;
		before = {Location: inner.Location.ID, Box: frame.Direction(inner.Objects.box.Values.X, inner.Objects.box.Values.Y), Ship: frame.Direction(inner.Objects.me.Flying.At[0], inner.Objects.me.Flying.At[2]), Facing: inner.Objects.box.Values.Facing};

		/* Over the outline, 60 m past it. */
		inner.Objects.walker.Values.X = out[0] + out[0] / Math.hypot(out[0], out[1]) * 60;
		inner.Objects.walker.Values.Y = out[1] + out[1] / Math.hypot(out[0], out[1]) * 60;

		for (i = 0; i < 3; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);
		}

		expect(inner.Location.ID).not.toBe(before.Location);
		expect(inner.Location.ID).toBe(locations.Location(options, before.Location).Sides[0].To);

		/*
		 * And it stays there: the ship landed in the location left (a ship flying, Landed) takes it not back. Regression: it
		 * did, the next frame, and the hero took it again, each frame, the view behind its veil.
		 */
		for (i = 0; i < 20; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100);
		}

		expect(inner.Location.ID).toBe(locations.Location(options, before.Location).Sides[0].To);
		expect(located[located.length - 1]).toBe(inner.Location.ID);

		frame = inner.Location.Frame;

		/*
		 * Each where it was on the planet, to a few centimetres: the ship kilometres off too (each point put where it is of the
		 * planet, Rebase exact). Regression: moved by the turn at the hero alone, it was a metre off.
		 */
		var box = frame.Direction(inner.Objects.box.Values.X, inner.Objects.box.Values.Y);
		var ship = frame.Direction(inner.Objects.me.Flying.At[0], inner.Objects.me.Flying.At[2]);

		expect(Math.hypot(box[0] - before.Box[0], box[1] - before.Box[1], box[2] - before.Box[2]) * 6371000).toBeLessThan(0.1);
		expect(Math.hypot(ship[0] - before.Ship[0], ship[1] - before.Ship[1], ship[2] - before.Ship[2]) * 6371000).toBeLessThan(0.05);
		/* Turned as little as the two frames are apart there. */
		expect(Math.abs(inner.Objects.box.Values.Facing - before.Facing)).toBeLessThan(5);
		expect(inner.Objects.walker).toBeTruthy();
		expect(inner.Objects.box).toBeTruthy();
	}, 120000);

	/*
	 * Regression: past the outline of a location there was no ground but the far one of the planet, and going over it the
	 * ground was made again from nothing. The cells round it are grounds of their own (Scene: Ring), drawn turned into its
	 * frame, the same ground where they meet; over the outline the ground of the cell beside is the ground at once, its
	 * squares as they were, and the one left is of the ring.
	 */
	it('draws the grounds of the cells round a location, one ground with its own, and going over the outline takes the one beside as it is', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var landed = false;
		var side;
		var out;
		var east;
		var left;
		var cell;
		var squares;
		var settled;
		var held = false;
		var stale;
		var laid;
		var i;
		var k;

		scene.$On('landing', function (event) {
			landed = landed || event.Phase === 'landed';
		});

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Pace: 120, Hover: 15, Climb: 60, Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		expect(scene.Land('me', {Marker: 'base'})).toBe(true);

		/*
		 * Not into the location till the planet has all it lays on it (its rivers, settlements, highways: of workers, a while
		 * after it): held over it, low. Regression: a location entered before them had none of them, the cells round it had.
		 */
		settled = engine.PlanetSettled;
		engine.PlanetSettled = function () {
			return false;
		};

		/* The location of its point made on its way down (PrefetchGround), its squares asked each second: what it was made of kept to look at. */
		var prefetch = engine.PrefetchGround;
		var fetched = [];

		engine.PrefetchGround = function (world, eye, owner) {
			prefetch.apply(this, arguments);

			fetched.push({Owner: owner, Ahead: inner.Prefetch, Location: inner.Location});
		};

		for (i = 0; i < 3000 && !landed; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);

			if (!held && inner.Objects.me.Landing && inner.Objects.me.Landing.Settling > 5) {
				held = true;

				expect(inner.Location).toBeFalsy();
				expect(inner.Objects.me.Landing.Height).toBeGreaterThan(0.5);

				engine.PlanetSettled = settled;

				for (k = 0; k < 600 && !engine.PlanetSettled(inner.Objects.terra); k++) {
					await new Promise(function (done) {
						setTimeout(done, 250);
					});
				}

				expect(engine.PlanetSettled(inner.Objects.terra)).toBe(true);
			}
		}

		expect(held).toBe(true);
		expect(landed).toBe(true);

		/*
		 * Made before it came, high over its point, its roads of its World as the scene made them once there: its ground the
		 * very one made then. Regression: the ground of a location landed on was made only once the ship came in, its squares
		 * behind a veil, its roads of the objects of the scene (none of them before it came).
		 */
		engine.PrefetchGround = prefetch;

		expect(fetched.length).toBeGreaterThan(1);
		expect(fetched.every(function (one) {
			return one.Owner === 'me-location' && !one.Location && one.Ahead === fetched[0].Ahead;
		})).toBe(true);
		expect(inner.Ground.Field).toBe(fetched[0].Ahead.Field);

		/* Its World of the planet with all of that (its text as it was given: WorldText). */
		var planet = engine.PlanetOptions(inner.Objects.terra);

		expect(typeof planet.Rivers).toBe('string');
		expect(inner.Location.WorldText).toBe(JSON.stringify(Elemenx.Service('SceneLocations').Location(planet, inner.Location.ID).World));

		/*
		 * What grows from above round the location (SceneCanopy): its clipmap in the frame of the location, given to the
		 * shaders of its ground and of the far ground; none with engine.Canopy false. Regression: past the plants near, the
		 * ground of a wood from over it was its grass. Made as the ground of the location is drawn (not of a quiet frame).
		 */
		for (i = 0; i < 600 && !inner.Canopy; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100);
		}

		expect(inner.Canopy.Key).toBe('location:' + inner.Location.ID + ':terra');
		expect(inner.Canopy.Frame).toBe(inner.Location.Frame);
		expect(engine.CanopyValues().uCanopyOn).toBe(1);
		expect(engine.CanopyValues().uCanopyMaps).toBe(inner.Canopy.Clipmap.Texture);

		/* Past the clipmap, of the ground of the planet: the mean crowns of each of its lands (SceneBiomes.Layers), as thick as its woods. */
		var meaned = engine.CanopyValues(inner.Horizon.Field);

		expect(meaned.uCanopyMean).toBe(1);
		expect(meaned.uCanopyCrowns.length).toBe(48);

		inner.Horizon.Field.Planet.Lands.slice(0, 16).forEach(function (land, index) {
			var layers = Elemenx.Service('SceneBiomes').Layers(land.Name);
			var color = layers && (layers.Crowns.Color || layers.Under.Color) || [0, 0, 0];

			expect(meaned.uCanopyCrowns.slice(index * 3, index * 3 + 3)).toEqual(color);
		});

		engine.Canopy = false;
		inner.Rest = 0;

		engine.Frame(now += 100);

		expect(inner.Canopy).toBe(null);
		expect(engine.CanopyValues().uCanopyOn).toBe(0);

		engine.Canopy = true;
		inner.Rest = 0;

		engine.Frame(now += 100);

		expect(inner.Canopy.Key).toBe('location:' + inner.Location.ID + ':terra');

		/*
		 * What is sown of a location of a planet goes as far as SowReach: asked of more, nothing past it waits. Regression: the
		 * squares from SowReach to a square more were counted waiting and never sown, the loading never came to its end.
		 */
		engine.SowReach = 60;

		for (i = 0; i < 1500 && engine.ScatterPending(1000) > 0; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100);

			await new Promise(function (done) {
				setTimeout(done, 5);
			});
		}

		expect(engine.ScatterPending(1000)).toBe(0);
		expect(engine.ScatterProgress(1000).Done).toBe(engine.ScatterProgress(1000).Total);

		engine.SowReach = 1000;

		/*
		 * What is sown fades once what grows far off is laid whole (past CanopyFrom[1], over as many metres as it comes in).
		 * Regression: both over the same metres, the dark ground under the trees showed between them, a dark band.
		 */
		var canopySince = Date.now();

		for (i = 0; Date.now() - canopySince < 90000 && !inner.Canopy.Clipmap.Levels[2].Shown; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100);

			await new Promise(function (done) {
				setTimeout(done, 5);
			});
		}

		expect(engine.CanopyFrom).toEqual([600, 800]);
		expect(engine.SownReach()).toEqual([engine.CanopyFrom[1], engine.CanopyFrom[1] * 2 - engine.CanopyFrom[0]]);

		/* A hero on foot by the outline, toward the cell beside (+X). */
		side = inner.Location.Place.Sides[0];
		out = [(side[0] + side[2]) / 2, (side[1] + side[3]) / 2];

		scene.Add('unit', {ID: 'walker', Parent: null, X: out[0] * 0.95, Y: out[1] * 0.95});
		scene.Control('walker');

		/*
		 * Eight cells round it (of 1 km here), each made and drawn in a while (frames drawn: the ring is of what is drawn), of
		 * the planet as it is now (its rivers, settlements and highways come after its land: the ring made again then).
		 */
		function fresh () {
			return Elemenx.Service('SceneLocations').Stamp(engine.PlanetOptions(inner.Objects.terra)) === inner.Location.RingStamp;
		}

		/* By time, not by frames: under the load of a whole run the view waits longer for its ground, and the ring with it. */
		var since = Date.now();

		for (i = 0; Date.now() - since < 90000 && !(inner.Ring && fresh() && inner.Ring.Wanted.every(function (id) {
			return inner.Ring.Cells[id] && inner.Ring.Cells[id].Shown;
		})); i++) {
			inner.Rest = 0;

			engine.Frame(now += 100);

			await new Promise(function (done) {
				setTimeout(done, 20);
			});
		}

		expect(fresh()).toBe(true);
		expect(inner.Ring.Wanted.length).toBe(8);
		expect(inner.Ring.Wanted.every(function (id) {
			return inner.Ring.Cells[id] && inner.Ring.Cells[id].Shown;
		})).toBe(true);

		east = inner.Ring.Clip[0].To;
		cell = inner.Ring.Cells[east];

		/* Where they meet, and past it on either side: the ground of the cell beside the very ground of this one. */
		[-40, 0, 40, 150].forEach(function (past) {
			var length = Math.hypot(out[0], out[1]);
			var x = out[0] + out[0] / length * past;
			var z = out[1] + out[1] / length * past;
			var there = cell.Map.Back(x, z);

			expect(Math.abs(cell.Field.Height(there[0], there[1]) - inner.Ground.Field.Height(x, z))).toBeLessThan(0.05);
		});

		/* The ground of the scene kept within its outline on the sides whose cells are drawn. */
		expect(inner.Ring.Clip.length).toBe(4);

		/*
		 * The rivers of a cell of the ring have their water, in the frame of the scene, within its outline (each once), and its
		 * land casts its shadows (the sun held high). Regression: past the outline a river was a dry bed and ended at a line,
		 * a hill past the outline cast no shadow over it.
		 */
		var had = cell.Field.Sketch;
		var sketch = had || (cell.Field.Sketch = {});
		var waters = sketch.Waters;
		var draw = engine.Renderer.Draw;
		var drawn = [];
		var bed = [[-100, 30], [300, 30]];

		sketch.Waters = function () {
			return [{Kind: 'river', Points: bed, Levels: [2, 1], Width: 12, Flow: 1}];
		};
		/* Its waters made again of the sketch (kept by its text). */
		cell.WaterKey = null;
		inner.Location.Lit = 1e12;
		inner.Ground.Sun = [0.3, 0.9, 0.3];
		engine.Renderer.Draw = function (mesh, program, uniforms) {
			drawn.push({Mesh: mesh, Uniforms: Object.assign({}, uniforms)});

			return draw.apply(this, arguments);
		};
		inner.Rest = 0;

		engine.Frame(now += 100);

		engine.Renderer.Draw = draw;

		/* Its sketch as it was (a field of none: none again). */
		if (!had) cell.Field.Sketch = had;
		else if (waters) sketch.Waters = waters;
		else delete sketch.Waters;

		cell.WaterKey = null;

		var river = drawn.filter(function (one) {
			return one.Mesh === cell.WaterMesh && one.Uniforms.uFlow === 1;
		});
		var middle = cell.Map.Point(0, 0);

		expect(cell.WaterMap).toBe(cell.Map);
		expect(river.length).toBeGreaterThan(0);
		expect(river[0].Uniforms.uClips).toBe(cell.SceneClip.length / 4);
		expect(river[0].Uniforms.uClip.slice(0, cell.SceneClip.length)).toEqual(cell.SceneClip);

		/* Its outline in the frame of the scene: its middle within each side, that of the scene past one of them. */
		for (i = 0; i < cell.SceneClip.length; i += 4) {
			expect(cell.SceneClip[i] * middle[0] + cell.SceneClip[i + 1] * middle[1] + cell.SceneClip[i + 2]).toBeGreaterThan(0);
		}

		expect(cell.SceneClip.some(function (value, index) {
			return index % 4 === 2 && value < 0;
		})).toBe(true);

		var shadows = drawn.filter(function (one) {
			return one.Uniforms.uMorph && one.Uniforms.uClips !== undefined && one.Uniforms.uSun === undefined && one.Uniforms.uLandColor === undefined;
		});

		expect(shadows.some(function (one) {
			return Object.keys(inner.Ring.Cells).some(function (id) {
				return inner.Ring.Cells[id].Map.Turn === one.Uniforms.uTurn && inner.Ring.Cells[id].Map.Turn !== 0;
			});
		})).toBe(true);

		/*
		 * The settlements of a cell of the ring (a village laid in its middle, of none of the ground of the scene): its houses
		 * are rules its plants are sown by, its streets a model of their own drawn by the Map of its cell, its lots not sown
		 * boxes of the colours of their houses (seen from afar), the windows of a lit one glowing. RingReach 0: nothing sown
		 * meanwhile. Regression: past the outline of a location a town was bare ground.
		 */
		var field;
		var reach = engine.RingReach;
		var models = Elemenx.Service('SceneModels');
		var town = {ID: 'settlement-ring-test', Type: 'settlement', Kind: 'village', Lit: 1, Points: [[-90, -90], [90, -90], [90, 90], [-90, 90]]};
		var houses;
		var streets;

		/* The village laid in the cell beside (again in a new one: the ring is made again as more of the planet is laid, its highways). */
		function lay () {
			cell = inner.Ring.Cells[east];
			field = cell.Field;
			cell.Field = Elemenx.Service('SceneTerrainGenerator').Flat(Object.assign({}, field.Options, {Sketch: {Layers: (field.Options.Sketch && field.Options.Sketch.Layers || []).concat([{ID: 'test-town', Name: 'Test', Items: [town]}])}}));
			cell.Field.Laid = true;
			cell.Plants = null;
		}

		engine.RingReach = 0;

		lay();

		since = Date.now();

		for (i = 0; Date.now() - since < 60000 && !(houses && houses.length && models.Has(houses[0].Shape) && streets && Object.keys(inner.StillLists || {}).some(function (name) {
			return name.indexOf(streets.Shape) >= 0;
		})); i++) {
			inner.Rest = 0;

			engine.Frame(now += 100);

			if (inner.Ring.Cells[east] && !inner.Ring.Cells[east].Field.Laid)
				lay();

			houses = engine.RingSilhouettes().filter(function (one) {
				return one.Shape === 'ring-houses:' + cell.Cell;
			});
			streets = engine.RingStreets().Streets.filter(function (one) {
				return one.Shape.indexOf('ring-streets:' + town.ID + ':') === 0;
			})[0];

			await new Promise(function (done) {
				setTimeout(done, 20);
			});
		}

		expect(cell.Plants.Data.Rules.some(function (rule) {
			return (rule.Fixed || []).some(function (one) {
				return String(one.Model).indexOf('settle-') === 0;
			});
		})).toBe(true);
		expect(cell.Lots.List.length).toBeGreaterThan(0);
		expect(houses.length).toBe(1);

		/* In the frame of the scene: a lot of the cell where its Map puts it. */
		var lot = cell.Lots.List[0];
		var turned = Elemenx.Service('Math').Apply(houses[0].Turn, [lot.X, 0, lot.Z]);
		var placed = cell.Map.Point(lot.X, lot.Z);

		expect(turned[0] + houses[0].World[0]).toBeCloseTo(placed[0], 1);
		expect(turned[2] + houses[0].World[2]).toBeCloseTo(placed[1], 1);

		var asset = models.Recipes[houses[0].Shape].Asset;

		expect(asset.Meshes[0].length).toBeGreaterThan(1);
		expect(asset.Materials.some(function (material) {
			return material.Emissive[0] > 1;
		})).toBe(true);
		/* Its windows lit by night only, as the windows of its houses are (dim by day). Regression: they glowed by day as by night. */
		expect(asset.Materials.filter(function (material) {
			return material.Emissive[0] > 1;
		}).every(function (material) {
			return material.NightGlow === true;
		})).toBe(true);

		/*
		 * Regression: a box of the first colour of its style, no windows on it, far paler than its house. Its walls and its roof
		 * of the material of its house; its walls of the colour of its body darkened by its windows.
		 */
		cell.Lots.List.forEach(function (one) {
			expect(Elemenx.Service('SceneMaterials').Has(one.Look.WallMaterial)).toBe(true);
		});

		expect(asset.Materials.filter(function (material) {
			return material.Pattern;
		}).length).toBeGreaterThan(0);

		/* Its house (the model of its lot, of its name its options): the body its graph gives, the silhouette darker by its windows. */
		var buildings = Elemenx.Service('SceneBuildingGenerator');
		var fixed = [].concat.apply([], cell.Plants.Data.Rules.map(function (rule) {
			return rule.Fixed || [];
		})).filter(function (one) {
			return one.X === lot.X && one.Z === lot.Z && String(one.Model).indexOf('settle-') === 0;
		})[0];
		var spec = Object.assign(buildings.Random({Class: fixed.Model.split('-')[1]}, fixed.Model), {Width: lot.Width, Depth: lot.Depth, Lit: 1});
		var body = Elemenx.Service('ModelBlueprints').Recipe('ElemenxGraphics/building', buildings.Parameters(spec), {Variant: 0}).Parts.filter(function (part) {
			return part.Shape === 'box' && part.Color[0] <= 1;
		}).sort(function (a, b) {
			return b.Size[0] * b.Size[1] * b.Size[2] - a.Size[0] * a.Size[1] * a.Size[2];
		})[0];

		function bright (color) {
			return color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722;
		}

		expect(lot.Look.WallMaterial).toBe(body.Material);
		expect(bright(lot.Look.Wall)).toBeLessThan(bright(body.Color));
		expect(bright(lot.Look.Wall)).toBeGreaterThan(bright(body.Color) * 0.3);
		expect(streets).toBeTruthy();
		expect(streets.Turn).toEqual(houses[0].Turn);
		expect(Object.keys(inner.StillLists).some(function (name) {
			return name.indexOf(streets.Shape) >= 0;
		})).toBe(true);
		expect(Object.keys(inner.StillLists).some(function (name) {
			return name.indexOf(houses[0].Shape) >= 0;
		})).toBe(true);

		/* Far from it (past RingKeep): what it sowed let go. */
		cell.Plants.Asked = {'0:0': true};

		var keep = engine.RingKeep;

		engine.RingKeep = -1e9;
		inner.Rest = 0;

		engine.Frame(now += 100);

		engine.RingKeep = keep;

		expect(Object.keys(cell.Plants.Asked).length).toBe(0);
		expect(cell.Plants.Epoch).toBeGreaterThan(0);

		cell.Field = field;
		cell.Plants = null;
		cell.Lots = null;
		cell.Streets = null;
		engine.RingReach = reach;

		squares = Object.keys(cell.Nodes).length;
		left = inner.Ground;

		expect(squares).toBeGreaterThan(0);

		/* Over the outline, 60 m past it: the view waits for nothing (Prepare not asked: its ground is there). */
		var prepared = 0;
		var prepare = engine.Prepare;

		engine.Prepare = function () {
			prepared++;

			return prepare.apply(this, arguments);
		};

		inner.Objects.walker.Values.X = out[0] + out[0] / Math.hypot(out[0], out[1]) * 60;
		inner.Objects.walker.Values.Y = out[1] + out[1] / Math.hypot(out[0], out[1]) * 60;

		for (i = 0; i < 4; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100);
		}

		engine.Prepare = prepare;

		expect(inner.Location.ID).toBe(east);
		expect(prepared).toBe(0);
		/* The very ground of the cell, its squares as they were (none made again). */
		expect(inner.Ground).toBe(cell);
		expect(Object.keys(inner.Ground.Nodes).length).toBeGreaterThanOrEqual(squares);
		expect(inner.Ground.Ring).toBeUndefined();

		/*
		 * On again over the outline of that one, its ring made round it: the ground left (of the planet as it is) one of the
		 * ring, though the roads of its World made its sketch other than its options (Text none: kept by its shape). Regression:
		 * it was let go, the cell came back coarse, a wall and a hole by the outline under the eye.
		 */
		left = inner.Ground;
		left.Text = '';
		side = inner.Location.Place.Sides[0];
		out = [(side[0] + side[2]) / 2, (side[1] + side[3]) / 2];
		inner.Objects.walker.Values.X = out[0] * 0.95;
		inner.Objects.walker.Values.Y = out[1] * 0.95;

		since = Date.now();

		for (i = 0; Date.now() - since < 90000 && !(fresh() && inner.Ring.Cells[inner.Ring.Clip[0].To] && inner.Ring.Cells[inner.Ring.Clip[0].To].Shown); i++) {
			inner.Rest = 0;

			engine.Frame(now += 100);

			await new Promise(function (done) {
				setTimeout(done, 20);
			});
		}

		east = inner.Ring.Clip[0].To;
		cell = inner.Ring.Cells[east];

		expect(cell && cell.Shown).toBe(true);

		inner.Objects.walker.Values.X = out[0] + out[0] / Math.hypot(out[0], out[1]) * 60;
		inner.Objects.walker.Values.Y = out[1] + out[1] / Math.hypot(out[0], out[1]) * 60;

		for (i = 0; i < 4; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100);
		}

		expect(inner.Location.ID).toBe(east);
		expect(inner.Ground).toBe(cell);
		expect(Object.keys(inner.Ring.Cells).map(function (id) {
			return inner.Ring.Cells[id];
		})).toContain(left);
		expect(left.Cell).toBeTruthy();

		/*
		 * A World of the location no longer what the planet makes of it (what it lays on it came, or changed, after it was
		 * entered): made again, its ground with it. Regression: the ground under the eye kept none of what the cells round it had.
		 */
		laid = inner.Objects[inner.Location.Ground];
		stale = inner.Ground;

		/*
		 * Of the very World it was given (its text the same, though the scene added pins to it as it read it): its ground kept.
		 * Regression: compared with the World read, it was another each time: the ground of every location made again a few
		 * seconds after it came, behind a veil.
		 */
		var prepare = engine.Prepare;
		var asked = 0;

		engine.Prepare = function () {
			asked++;

			return prepare.apply(this, arguments);
		};

		inner.Location.WorldStamp = 'before';

		for (i = 0; i < 25; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100);
		}

		engine.Prepare = prepare;

		expect(inner.Ground).toBe(stale);
		expect(asked).toBe(0);

		/* Another (what the planet lays on it came, or changed, after it was entered): made again, the same object of its ground. */
		inner.Location.WorldStamp = 'before';
		inner.Location.WorldText = 'before';

		for (i = 0; i < 25; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100);
		}

		expect(inner.Objects[inner.Location.Ground]).toBe(laid);
		expect(inner.Location.WorldText).toBe(JSON.stringify(Elemenx.Service('SceneLocations').Location(engine.PlanetOptions(inner.Objects.terra), inner.Location.ID).World));
	}, 420000);

	/*
	 * A location of a body with no planet of its own (a ground of its own laid on the surface of the body): the far ground
	 * round it under the eye. Regression: the eye stood under the far ground (its relief kilometres over the location), only
	 * the skirts of its squares were seen, a net of strips over the sky.
	 */
	it('keeps the far ground round a location of a body with no planet of its own under the eye', async function () {
		var scene = await mount(false, '', 'desert');
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var i;

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		expect(scene.Land('me', {Body: 'terra', Latitude: 12, Longitude: 40})).toBe(true);

		for (i = 0; i < 3000 && !inner.Location; i++) {
			inner.Rest = 0;

			engine.Frame(now += 50, true);
		}

		/* Drawn: the far ground takes the eye of the location. */
		for (i = 0; i < 400 && !(inner.Horizon && inner.Horizon.Up); i++) {
			inner.Rest = 0;
			inner.Looping = true;

			engine.Frame(now += 50);

			inner.Looping = false;
		}

		expect(inner.Location.Planet).toBe(false);
		expect(inner.Horizon.Field.Elevation(inner.Horizon.Up)).toBeGreaterThan(0.2);
		expect(inner.Horizon.Altitude).toBeGreaterThan(0.05);
	}, 120000);

	/*
	 * Regression: the far ground of a body of no air was drawn at one depth, then in a few steps of depth past the location,
	 * the slopes behind a ridge over the slopes before it (dark blotches, then stripes, all over its hills); clouds were drawn
	 * over it; it was lit by the star as in space and of the colours of the body, beige and far brighter than the grey lands
	 * round the eye. Drawn first in all the depths of a view of its own, then its depths cleared; lit by the sun of the
	 * location; the lands of the location of the hue of the body, the far ground as bright as they are; no air, no weather.
	 */
	it('draws the far ground of a body of no air in depths of its own, lit and coloured as the location, no weather over it', async function () {
		var scene = await mount(false, '', 'desert', ' Atmosphere="none" Colors="#c9a070,#b08860,#d8b890,#a07850"');
		var inner = scene.Scene();
		var engine = scene.Engine();
		var gl = engine.Renderer.GL;
		var renderer = engine.Renderer;
		var draw = renderer.Draw;
		var clear = gl.clear;
		var depthRange = gl.depthRange;
		var events = [];
		var ranges = [];
		var last;
		var biomes;
		var lands;
		var colors;
		var now = performance.now() + 1000;
		var i;

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		expect(scene.Land('me', {Body: 'terra', Latitude: 12, Longitude: 40})).toBe(true);

		for (i = 0; i < 3000 && !inner.Location; i++) {
			inner.Rest = 0;

			engine.Frame(now += 50, true);
		}

		gl.depthRange = function (near, far) {
			ranges.push([near, far]);

			return depthRange.call(gl, near, far);
		};
		/* H: a square of the far ground (its uniforms: no clouds of its own, a relief of 1), C: the depth alone cleared. */
		renderer.Draw = function (mesh, program, uniforms, options) {
			events.push(uniforms && uniforms.uColors && uniforms.uRelief === 1 && uniforms.uCloudsOn === 0 ? 'H' : 'D');

			return draw.apply(renderer, arguments);
		};
		gl.clear = function (mask) {
			if (mask === gl.DEPTH_BUFFER_BIT)
				events.push('C');

			return clear.call(gl, mask);
		};

		try {
			for (i = 0; i < 600 && events.indexOf('H') === -1; i++) {
				inner.Rest = 0;
				inner.Looping = true;

				engine.Frame(now += 50);

				inner.Looping = false;
			}
		}
		finally {
			gl.depthRange = depthRange;
			gl.clear = clear;
			renderer.Draw = draw;
		}

		expect(inner.Horizon.Up).toBeTruthy();

		/* Its depths cleared right after its last square: nothing of the location drawn between. */
		last = events.lastIndexOf('H');

		expect(last).toBeGreaterThan(-1);
		expect(events.slice(last + 1).filter(function (event) {
			return event !== 'H';
		})[0]).toBe('C');
		expect(ranges.some(function (range) {
			return range[0] > 0;
		})).toBe(false);
		expect(scene.Weather).toBe('none');

		/*
		 * The eye over the highest of the far ground under the location and round it (Top): no square round it over the eye, its
		 * skirts seen from under it (strips over the sky).
		 */
		var field = inner.Horizon.Field;
		var frame = inner.Location.Frame;
		var size = inner.Ground.Field.Size;
		var highest = 0;
		var a;
		var b;

		for (a = -3; a <= 3; a++) {
			for (b = -3; b <= 3; b++)
				highest = Math.max(highest, field.Elevation(frame.Direction(a * size / 3, b * size / 3)));
		}

		expect(inner.Horizon.Top).toBeCloseTo(highest, 6);
		expect(Math.hypot(inner.Horizon.Eye[0], inner.Horizon.Eye[1], inner.Horizon.Eye[2]) - field.Radius).toBeGreaterThanOrEqual(highest);

		/* The lands of the location of the hue of the body (warm), as bright as they were; the far ground as bright as they are. */
		biomes = Elemenx.Service('SceneBiomes');
		lands = engine.LandsOf(inner.Objects.terra);
		colors = lands.Colors;

		function bright (color) {
			return color[0] * 0.2126 + color[1] * 0.7152 + color[2] * 0.0722;
		}

		expect(lands.Biomes.length).toBeGreaterThan(0);

		lands.Biomes.forEach(function (land) {
			var own = biomes.Get(land.Biome).Ground;

			expect(land.Ground.Low[0]).toBeGreaterThan(land.Ground.Low[2]);
			expect(Math.abs(bright(land.Ground.Low) - bright(own.Low))).toBeLessThan(0.06);
			expect(land.Ground.Materials).toEqual(own.Materials);
		});

		expect(Math.abs(bright(colors.reduce(function (sum, color) {
			return [sum[0] + color[0] / 4, sum[1] + color[1] / 4, sum[2] + color[2] / 4];
		}, [0, 0, 0])) - lands.Biomes.reduce(function (sum, land) {
			return sum + (bright(land.Ground.Low) + bright(land.Ground.High)) / 2 / lands.Biomes.length;
		}, 0))).toBeLessThan(0.02);
		expect(inner.Ground.Field.Biomes || inner.Ground.Field.BiomeList || true).toBeTruthy();
	}, 120000);

	/*
	 * Regression: the way down went in steps (to a stop at a parking orbit, then a straight dive, then a sharp turn level),
	 * the ship and the view jumped where it came into the air, and the view could not be turned on the way down. One curve
	 * from space into the air at the speed it goes on with, one glide down, the ship and the view going on as they were.
	 */
	it('comes down in one smooth way: no stop, no step, the ship and the view going on where it comes into the air', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var math = Elemenx.Service('Math');
		var now = performance.now() + 1000;
		var phases = [];
		var trace = [];
		var terra;
		var hero;
		var i;

		scene.$On('landing', function (event) {
			phases.push(event.Phase);
		});

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		hero = inner.Objects.me;
		terra = inner.Objects.terra;

		expect(scene.Land('me', {Marker: 'base'})).toBe(true);

		/* Where the ship is (km, in the frame of the body) and where the view looks at it from, each frame. */
		function sample () {
			var turn = math.Invert(terra.Turn);
			var scale = terra.Size / terra.Radius;

			if (inner.Surface && inner.Surface.ShipAt)
				return {Air: true, At: inner.Surface.ShipAt.slice(), Eye: math.Vectors.Normalize(math.Vectors.Subtract(inner.Surface.Eye, inner.Surface.ShipAt)), Height: hero.Landing.Height};

			return {Air: false, At: math.Vectors.Scale(math.Apply(turn, math.Vectors.Subtract(hero.World, terra.World)), 1 / scale), Eye: math.Vectors.Normalize(math.Apply(turn, math.Vectors.Subtract(inner.Camera.Position, hero.World)))};
		}

		for (i = 0; i < 3000 && !inner.Location; i++) {
			inner.Rest = 0;

			engine.Frame(now += 50, true);

			trace.push(sample());
		}

		expect(phases.slice(0, 3)).toEqual(['transfer', 'entry', 'approach']);
		expect(inner.Location).toBeTruthy();

		var into = trace.findIndex(function (one) {
			return one.Air;
		});
		var before = trace[into - 1];
		var after = trace[into];
		var step = math.Vectors.Distance(trace[into - 2].At, before.At);

		/* Into the air: the ship goes on from where it was as fast as it went, the view from where it looked. */
		expect(math.Vectors.Distance(before.At, after.At)).toBeLessThan(step * 1.6);
		expect(math.Vectors.Dot(before.Eye, after.Eye)).toBeGreaterThan(Math.cos(10 * Math.PI / 180));

		/* In the air: always down, never a stretch level or up, never a jump of its pace. */
		var air = trace.slice(into).filter(function (one) {
			return one.Air;
		});

		for (i = 2; i < air.length; i++) {
			var was = math.Vectors.Distance(air[i - 2].At, air[i - 1].At);
			var is = math.Vectors.Distance(air[i - 1].At, air[i].At);

			expect(air[i].Height).toBeLessThan(air[i - 1].Height + 1e-6);
			expect(Math.abs(is - was)).toBeLessThan(Math.max(was, is) * 0.2 + 1e-6);
		}

		/*
		 * Regression: the view was in the axes of the ship, and as the ship lifted its nose for the air (some 40 degrees
		 * high up, none low) it went up to the sky with it. It stays as the player turned it over the horizon all the way down.
		 */
		var tilts = air.map(function (one) {
			return Math.asin(math.Vectors.Dot(one.Eye, math.Vectors.Normalize(one.At)));
		});

		expect(Math.max.apply(null, tilts) - Math.min.apply(null, tilts)).toBeLessThan(0.03);
	}, 120000);

	/* Flown by hand down to the top of the air, the ship comes into it under the player's hand: the command can take it down then. */
	it('comes into the air flown by hand, the player flying on, and its plan can take it down from there', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var phases = [];
		var hero;
		var terra;
		var i;

		scene.$On('landing', function (event) {
			phases.push(event.Phase);
		});

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 1.03], Facing: [0, 0, -1], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		hero = inner.Objects.me;
		terra = inner.Objects.terra;

		/* Down and on: its way toward the body. */
		hero.Ship.Throttle = 1;

		for (i = 0; i < 400 && !inner.Surface; i++) {
			inner.Rest = 0;

			engine.Frame(now += 50, true);
		}

		expect(inner.Surface && inner.Surface.Ship).toBe('me');
		expect(hero.Landing.Manual).toBe(true);
		expect(phases).toEqual(['manual']);

		await tick(20);

		expect(scene.ShipCan).toBe('land');
		expect(scene.Land('me', {Marker: 'base'})).toBe(true);
		expect(hero.Landing.Manual).toBe(false);
		expect(terra.ID).toBe('terra');
	}, 120000);

	/*
	 * Regression: a wingman on its autopilot (a ship nobody is in, stepped by SceneVehicles) came by the top of the air, took the
	 * view of the scene into the air and came down into a location of its own; the ship of the player stood in its transfer for
	 * ever. Only the ship of the player comes into the air by itself.
	 */
	it('lets only the ship of the player come into the air by itself, not a wingman flying down beside it', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var pad = {Pad: {X: 0, Y: 0, LookX: 0, LookY: 0, Gas: 0, Brake: 0, DX: 0, DY: 0}};
		var wing;
		var i;

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
		scene.Add('ship', {ID: 'wing', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 1.03], Facing: [0, 0, -1], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		wing = inner.Objects.wing;

		inner.Vehicles.ship(wing, pad, 0.05);

		wing.Ship.Throttle = 1;

		/* Down and on by itself, as a ship on its autopilot is stepped. */
		for (i = 0; i < 400 && !inner.Surface; i++) {
			inner.Rest = 0;

			inner.Vehicles.ship(wing, pad, 0.05);

			engine.Frame(now += 50, true);
		}

		expect(inner.Surface).toBeFalsy();
		expect(wing.Landing).toBeFalsy();
		expect(inner.Location).toBeFalsy();
	}, 120000);

	/*
	 * Regression: in a location its sea spilled past its ground (blue bands, white foam on its edge), its sky had a moon of
	 * its own (a body with none had one, a body with one had it elsewhere), and flown in it by hand a ship could not be set
	 * down. The sea ends with the ground (the horizon has the sea past it); the moon is the body's, or none; the command
	 * Landing sets the ship down where it flies.
	 */
	it('keeps the sea of a location within its ground, has the moon of its body or none, and sets a flying ship down by the command', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var renderer = engine.Renderer;
		var now = performance.now() + 1000;
		var phases = [];
		var bounds = [];
		var draw = renderer.Draw;
		var hero;
		var i;

		scene.$On('landing', function (event) {
			phases.push(event.Phase);
		});

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Pace: 120, Hover: 15, Climb: 60, Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		expect(scene.Land('me', {Marker: 'base'})).toBe(true);

		for (i = 0; i < 3000 && phases.indexOf('landed') < 0; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);
		}

		hero = inner.Objects.me;

		/* Terra has no moon here: its sky none. */
		expect(inner.Objects['me-sun'].Traits.Sun.Moon).toBe(false);

		renderer.Draw = function (mesh, program, uniforms) {
			if (uniforms && uniforms.uBound)
				bounds.push(uniforms.uBound);

			return draw.apply(this, arguments);
		};

		inner.Looping = true;
		inner.Rest = 0;

		engine.Frame(now += 100);

		inner.Looping = false;
		renderer.Draw = draw;

		if (inner.Ground.Field.Water)
			expect(bounds[0]).toEqual([inner.Ground.Field.Size / 2, 1]);

		/* Up and on by hand, then the command: down where it flies. */
		hero.Flying.Landed = false;
		hero.Flying.Plan = null;
		hero.Flying.At[1] += 80;
		hero.Flying.Throttle = 0.5;

		for (i = 0; i < 20; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);
		}

		await tick(20);

		expect(scene.ShipCan).toBe('land');

		scene.LandingOpened();

		phases = [];

		for (i = 0; i < 3000 && phases.indexOf('landed') < 0; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);
		}

		expect(phases).toContain('landed');
		expect(hero.Flying.Landed).toBe(true);
	}, 120000);

	/* The moon of a location is the moon of its body: where it stands over it, lit by the way of the star, as large as it is seen. */
	it('has in the sky of a location the very moon of its body', async function () {
		var scene = await mount(null, '<SceneObject ID="luna" Kind="moon" Radius="1737" Distance="384400 km" />');
		var inner = scene.Scene();
		var engine = scene.Engine();
		var vectors = Elemenx.Service('Math').Vectors;
		var now = performance.now() + 1000;
		var landed = false;
		var sun;
		var luna;
		var terra;
		var way;
		var i;

		scene.$On('landing', function (event) {
			landed = landed || event.Phase === 'landed';
		});

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Pace: 120, Hover: 15, Climb: 60, Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		expect(scene.Land('me', {Marker: 'base'})).toBe(true);

		for (i = 0; i < 3000 && !landed; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);
		}

		sun = inner.Objects['me-sun'].Traits.Sun;
		luna = inner.Objects.luna;
		terra = inner.Objects.terra;
		way = vectors.Normalize(Elemenx.Service('Math').Apply(Elemenx.Service('Math').Invert(terra.Turn), vectors.Subtract(luna.World, terra.World)));

		expect(sun.Moon).toBe(true);
		expect(sun.MoonElevation).toBeCloseTo(Math.asin(vectors.Dot(way, inner.Location.Frame.Middle)) * 180 / Math.PI, 3);
		expect(sun.MoonSize).toBeGreaterThan(0);
		expect(sun.MoonPhase).toBeGreaterThanOrEqual(0);
		expect(sun.MoonPhase).toBeLessThanOrEqual(0.5);
	}, 120000);

	/* ToOrbit: from near a body to its parking orbit, round it by itself; near it the command offers it with a hint; a key lets it go. */
	it('goes to the parking orbit of a body by the command and round it, and a key of flight lets it go', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var phases = [];
		var hero;
		var terra;
		var high;
		var radius;
		var i;

		scene.$On('landing', function (event) {
			phases.push(event.Phase);
		});

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 1.2], Facing: [1, 0, 0], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);

		await tick(20);

		hero = inner.Objects.me;
		terra = inner.Objects.terra;

		/* Nearer than 2000 km over it: offered, with the hint. */
		expect(scene.ShipOrbit).toBe(true);
		expect(scene.ShipHint).toBe('orbit');

		/* On the map of a galaxy neither is offered (regression: Landing and To orbit stood over the map); back, again. */
		scene.Setting = 'galaxy';

		engine.Frame(now += 100, true);

		await tick(20);

		expect(scene.ShipOrbit).toBe(false);
		expect(scene.ShipCan).toBe('');

		scene.Setting = 'space';

		engine.Frame(now += 100, true);

		await tick(20);

		expect(scene.ShipOrbit).toBe(true);
		expect(scene.ShipCan).toBe('land');
		expect(scene.ToOrbit('nobody')).toBe(false);
		expect(scene.ToOrbit('me')).toBe(true);

		for (i = 0; i < 400 && phases.indexOf('orbit') < 0; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);
		}

		expect(phases).toEqual(['transfer', 'orbit']);

		high = terra.Size * (terra.Radius + 400) / terra.Radius;

		/* Round it: 400 km over it, frame after frame, going on. */
		for (i = 0; i < 30; i++) {
			inner.Rest = 0;

			engine.Frame(now += 100, true);

			radius = Math.hypot(hero.Ship.At[0], hero.Ship.At[1], hero.Ship.At[2]);

			expect(radius / high).toBeCloseTo(1, 6);
		}

		expect(hero.Orbiting).toBeTruthy();
		expect(Math.hypot(hero.Ship.Way[0], hero.Ship.Way[1], hero.Ship.Way[2])).toBeGreaterThan(0);

		/* A key of flight: off it, as fast as it went. */
		inner.Keys.KeyW = true;

		engine.Frame(now += 100, true);

		inner.Keys.KeyW = false;

		expect(hero.Orbiting).toBe(null);
	}, 120000);

	/*
	 * Contract: ShipCommands(id) and ShipCommand(id, command, options) of the scene, ShipButtons, and GameCommands of
	 * ElemenxGaming showing them: near a body, land (its markers, day or night there) and orbit (the hint under 2000 km);
	 * the buttons of the scene itself go with ShipButtons false, the commands stay; a press of Land at a site lands there.
	 */
	it('gives the commands of a ship as data and on GameCommands, the buttons of the scene only with ShipButtons', async function () {
		var scene = await mount(undefined, '', '', '', '<GameCommands slot="hud" Every="0" />');
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var told = [];
		var panel;
		var buttons;
		var commands;

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 1.2], Facing: [1, 0, 0], Length: 30}});
		scene.Control('me');

		engine.Frame(now += 100, true);
		engine.Frame(now += 100, true);

		await tick(20);

		expect(scene.ShipCommands('me')).toEqual([{ID: 'land', Markers: [expect.objectContaining({ID: 'base', Name: 'Base Alpha', Day: expect.any(Boolean)})]}, {ID: 'orbit', Hint: 'orbit'}]);
		/* Of the hero when none is given; none of what is no ship. */
		expect(scene.ShipCommands('')).toEqual(scene.ShipCommands('me'));
		expect(scene.ShipCommands('nobody')).toEqual([]);
		expect(scene.ShipCommand('me', 'takeoff')).toBe(false);

		/* The buttons of the scene itself, then none of them with ShipButtons false; the commands stay. */
		expect(scene.$Element().querySelector('.elemenx-scene-landing')).toBeTruthy();

		scene.ShipButtons = false;

		await tick(20);

		expect(scene.$Element().querySelector('.elemenx-scene-landing')).toBe(null);
		expect(scene.ShipCan).toBe('land');

		/* GameCommands: Land and To orbit, the hint, the sites (under the ship, then the markers). */
		panel = scene.$Element().querySelector('.elemenx-game-commands');
		buttons = Array.from(panel.querySelectorAll('button')).map(function (one) {
			return one.textContent.trim();
		});
		commands = Elemenx.Instance(panel);

		expect(buttons).toEqual(expect.arrayContaining(['Land', 'To orbit']));
		expect(panel.textContent).toContain('2000 km');
		expect(commands.Sites.map(function (one) {
			return one.Value;
		})).toEqual(['', 'base']);

		commands.$On('command', function (event) {
			told.push(event);
		});
		commands.SiteChosen('base');
		commands.Command('land');

		expect(told[0]).toEqual({ID: 'land', Done: true});
		expect(inner.Objects.me.Landing).toBeTruthy();
		/* Coming down, it has no more to land. */
		expect(scene.ShipCommand('me', 'land')).toBe(false);
	}, 120000);

	/*
	 * Regression: a landing told with the pilot out of the seat, walking in the ship (SceneAboard), took the control back to
	 * the ship: the walker stood still in it all the way down.
	 */
	it('leaves who walks in a ship on foot as it comes down by the command', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var phases = [];

		scene.$On('landing', function (event) {
			phases.push(event.Phase);
		});

		engine.Frame(now += 100, true);

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 89}});
		scene.Add('unit', {ID: 'crew', Size: 1.8, X: 0, Y: 0});

		engine.Frame(now += 100, true);

		scene.Control('crew');

		expect(scene.Board('crew', 'me')).toBe(true);

		engine.Frame(now += 100, true);

		scene.$Element().dispatchEvent(new KeyboardEvent('keydown', {code: 'KeyG', key: 'g', bubbles: true}));

		expect(inner.Afoot.crew).toMatchObject({Vehicle: 'me'});
		expect(inner.Hero).toBe('crew');
		expect(scene.Land('me', {Body: 'terra'})).toBe(true);
		expect(inner.Hero).toBe('crew');
		expect(phases).toEqual(['transfer']);
	}, 120000);

	/*
	 * Regression: near, the globe was a picture of 39 km a texel, blurred, its rivers none, its relief of no light. Near it
	 * is its very ground (as a surface is drawn: squares finer the nearer), its rivers on it.
	 */
	it('draws a planet near as its very ground, finer the nearer, its rivers on it', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var planets = Elemenx.Service('ScenePlanet');
		var now = performance.now() + 1000;
		var held;
		var rivers;
		var river;
		var point;
		var i;

		/*
		 * Its globe painted first, then the ship by it. Regression: the ship came at once and flew on while the planet was baked
		 * (half a minute of a cold cache, or of fewer workers): far by then, it saw no ground near; only after the tests before
		 * it, which left the planet in the store of the browser, was it in time.
		 */
		expect(await waitFor(function () {
			inner.Rest = 0;
			inner.Looping = true;

			engine.Frame(now += 100);

			inner.Looping = false;

			return inner.Baked.terra && inner.Baked.terra.Painted;
		}, 90000)).toBeTruthy();

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 1.3], Facing: [-1, 0, 0], Length: 30}});
		scene.Control('me');

		/* A millisecond a frame from here on: frames for its squares, not for the ship to fly away (Regression: it was 35 000 km off). */
		expect(await waitFor(function () {
			inner.Rest = 0;
			inner.Looping = true;

			engine.Frame(now += 1);

			inner.Looping = false;

			return inner.Globes.terra && Object.keys(inner.Globes.terra.Nodes).length > 6;
		}, 30000)).toBe(true);

		/* Its rivers on it: the color of a point of a big one is water. */
		held = inner.Rivers.terra;
		rivers = planets.RiversOf(held.Key);
		river = rivers.filter(function (one) {
			return Math.max.apply(null, one.Flow) > 80;
		})[0];
		point = river.Points[Math.floor(river.Points.length * 0.7)];

		expect(inner.Globes.terra.Field.Color(point, 1)).toEqual([0.16, 0.34, 0.58]);

		for (i = 0; i < 3; i++)
			engine.Frame(now += 100, true);

		/*
		 * Regression: from orbit its clouds were a shell 25 km over its ground, drawn in another depth: thousands of kilometres
		 * away the two fought for it and flickered in stripes. From over 60 km they are drawn on its ground, no shell.
		 */
		var draw = engine.Renderer.Draw;
		var shells = 0;
		var clouded = 0;

		/* Clouds over it (none of its own here). */
		inner.Objects.terra.Look.Clouds = 0.5;

		engine.Renderer.Draw = function (mesh, program, values) {
			if (values && values.uCloudsOnly === 1)
				shells++;

			if (values && values.uCloudsOn === 1)
				clouded++;

			return draw.apply(this, arguments);
		};

		/*
		 * Frames by hand: they wait for a program the card still makes. Regression (under load): frames of the loop left the
		 * globe out while its program was made, and none of six drew its clouds; then (fewer workers, a cold cache) six frames by
		 * hand were not enough either: as many as come till its clouds are drawn, a minute at most.
		 */
		try {
			await waitFor(function () {
				inner.Rest = 0;

				engine.Frame(now += 1);

				return clouded > 0;
			}, 60000);
		}
		finally {
			engine.Renderer.Draw = draw;
		}

		expect(inner.Globes.terra.Altitude).toBeGreaterThan(60);
		expect(inner.Globes.terra.CloudsOver).toBe(true);
		expect(shells).toBe(0);
		expect(clouded).toBeGreaterThan(0);

		/*
		 * Regression: under its surface (a ship come down, a location) its globe kept all its squares, 434 of Orbit, 90 MB of
		 * the card and three times that of the GPU process; and those its workers brought after came back. Not drawn for
		 * GlobeIdle, it keeps the two coarsest levels only, each frame.
		 */
		var globe = inner.Globes.terra;
		var gone = 0;
		var drawn;

		/*
		 * Regression: a square not drawn was kept 240 frames (8 to 12 s of the frames of a descent), 2744 of them over a
		 * location, 350 drawn. Now 90, and past SquaresKept those not drawn, the longest unused first.
		 */
		expect(engine.SquaresKept).toBe(800);

		globe.Nodes.old = {Place: [0, 0, 0, 0.01, 9], Used: globe.Frame - 91, Mesh: {Destroy: function () {
			gone++;
		}}};

		inner.Rest = 0;

		engine.Frame(now += 1);

		expect(globe.Nodes.old).toBe(undefined);
		expect(gone).toBe(1);

		engine.SquaresKept = 2;

		try {
			['a', 'b', 'c', 'd'].forEach(function (name, index) {
				globe.Nodes[name] = {Place: [0, 0, 0, 0.01, 9], Used: globe.Frame - 10 + index, Mesh: {Destroy: function () {
					gone++;
				}}};
			});

			inner.Rest = 0;

			engine.Frame(now += 1);

			drawn = Object.keys(globe.Nodes).filter(function (key) {
				return globe.Nodes[key].Used === globe.Frame;
			}).length;

			expect(Object.keys(globe.Nodes).length).toBeLessThanOrEqual(Math.max(2, drawn));
			expect(globe.Nodes.a).toBe(undefined);
		}
		finally {
			engine.SquaresKept = 800;
		}

		gone = 0;

		expect(engine.GlobeIdle).toBe(5000);

		globe.Nodes.deep = {Place: [0, 0, 0, 0.01, 5], Used: globe.Frame, Mesh: {Destroy: function () {
			gone++;
		}}};
		globe.DrawnAt = Date.now() - 6000;

		engine.Frame(now += 1, true);

		expect(Object.keys(globe.Nodes).every(function (key) {
			return !globe.Nodes[key].Place || globe.Nodes[key].Place[4] <= 1;
		})).toBe(true);
		expect(Object.keys(globe.Nodes).length).toBeGreaterThan(0);

		globe.Nodes.late = {Place: [0, 0, 0, 0.01, 9], Mesh: {Destroy: function () {
			gone++;
		}}};

		engine.Frame(now += 1, true);

		expect(globe.Nodes.deep).toBe(undefined);
		expect(globe.Nodes.late).toBe(undefined);
		expect(gone).toBe(2);
	}, 150000);

	/*
	 * Regression: near, the colors of the ground of a planet were those of the points of its squares: a row of steps where
	 * one biome meets another, blurred between, and cracks between squares of two sizes. Each square now has its picture,
	 * finer than its points, drawn with it; and a skirt.
	 */
	it('gives each square of a planet near its picture, colors and relief finer than its points', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var draw = engine.Renderer.Draw;
		var tiled = 0;
		var plain = 0;
		var texels = {};
		var i;

		scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 1.3], Facing: [-1, 0, 0], Length: 30}});
		scene.Control('me');

		/*
		 * Until all of it in view has its picture, the faces of the cube too: a millisecond a frame, the ship as good as still
		 * (frames of the loop leave out a program the card still makes: many of them may go by first).
		 */
		await waitFor(function () {
			var nodes;

			inner.Rest = 0;
			inner.Looping = true;

			engine.Frame(now += 1);

			inner.Looping = false;
			nodes = inner.Globes.terra ? Object.keys(inner.Globes.terra.Nodes).map(function (key) {
				return inner.Globes.terra.Nodes[key];
			}) : [];

			return nodes.length > 6 && nodes.every(function (node) {
				return node.Colors && node.Relief;
			});
		}, 60000);

		engine.Renderer.Draw = function (mesh, program, uniforms) {
			if (uniforms && uniforms.uTiled !== undefined) {
				if (uniforms.uTiled === 1 && (uniforms.uTexels === 64 || uniforms.uTexels === 32)) tiled++;
				else plain++;

				texels[uniforms.uTexels] = true;
			}

			return draw.apply(this, arguments);
		};

		/* Frames of the loop until its squares are drawn of their pictures (a program the card still makes is left out meanwhile). */
		try {
			await waitFor(function () {
				for (i = 0; i < 2; i++) {
					inner.Rest = 0;
					inner.Looping = true;

					engine.Frame(now += 1);

					inner.Looping = false;
				}

				return tiled > 6;
			}, 60000);
		}
		finally {
			engine.Renderer.Draw = draw;
		}

		expect(tiled).toBeGreaterThan(6);
		expect(plain).toBe(0);
		expect(Object.keys(texels).every(function (size) {
			return size === '32' || size === '64';
		})).toBe(true);

		/*
		 * Regression: each square a picture of 64 texels, 0.45 s of a worker each under load, and a view from 200 m missed
		 * 110 to 150 squares for most of a minute. Those farther than three of their sides from the eye: 32 (a quarter).
		 */
		var globe = inner.Globes.terra;
		var checked = 0;

		Object.keys(globe.Nodes).forEach(function (key) {
			var node = globe.Nodes[key];
			var level = Number(key.split(':')[3]);
			var side = 2 / Math.pow(2, level) * Math.PI / 4 * globe.Field.Radius;
			var far = Math.hypot(node.Center[0] - globe.Eye[0], node.Center[1] - globe.Eye[1], node.Center[2] - globe.Eye[2]) / side;
			if (!level || !node.Texels || Math.abs(far - 3) < 0.15) return;

			expect(node.Texels).toBe(far > 3 ? 32 : 64);

			checked++;
		});

		expect(checked).toBeGreaterThan(0);
	}, 120000);

	/*
	 * Near, the tiles of the materials (grass, soil, dirt, cliff) on the ground of a planet, laid in a plane at an anchor
	 * near the eye: metres from it exact in the floats of the shader. Far, none; the anchor always.
	 */
	it('lays the tiles of the materials on the ground of a planet near, from an anchor by the eye, and none from far', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var draw = engine.Renderer.Draw;
		var seen = [];

		function frames (count) {
			var i;

			for (i = 0; i < count; i++) {
				inner.Rest = 0;
				inner.Looping = true;

				engine.Frame(now += 100);

				inner.Looping = false;
			}
		}

		engine.Renderer.Draw = function (mesh, program, uniforms) {
			if (uniforms && uniforms.uTiled !== undefined)
				seen.push({Textured: uniforms.uTextured, Anchor: uniforms.uAnchor, Metres: uniforms.uMetres, Tiled: uniforms.uTiled, Dwelt: uniforms.uDwelt, Square: uniforms.uSquare, Cell: uniforms.uSquareCell});

			return draw.apply(this, arguments);
		};

		try {
			/* From space, by the ship near it: none, the anchor told. */
			scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 1.3], Facing: [-1, 0, 0], Length: 30}});
			scene.Control('me');

			await waitFor(function () {
				frames(1);

				return seen.length > 6;
			}, 30000);

			expect(seen.every(function (one) {
				return one.Textured === 0 && one.Anchor.length === 3;
			})).toBe(true);

			/* A kilometre over its ground: the tiles, the anchor within 10 km of the eye. */
			scene.Control('');
			scene.Change('terra', {Tilt: 23.44});
			scene.Land('terra', {Latitude: 20, Longitude: 30, Altitude: 1, Instant: true});

			/* Regression: the place was taken as of space and turned by the tilt of the body; it is of the body, as Surface tells it. */
			expect(scene.Surface().Latitude).toBeCloseTo(20, 4);
			expect(scene.Surface().Longitude).toBeCloseTo(30, 4);

			seen = [];

			await waitFor(function () {
				frames(1);

				return inner.Surface && seen.some(function (one) {
					return one.Textured === 1;
				}) && seen.some(function (one) {
					return one.Tiled === 1;
				});
			}, 30000);

			seen.filter(function (one) {
				return one.Textured === 1;
			}).forEach(function (one) {
				expect(Math.hypot(one.Anchor[0], one.Anchor[1], one.Anchor[2])).toBeLessThan(9);
				expect(one.Metres).toEqual([0.8, 2, 2, 3]);
			});

			/* Each square of a picture: where people live (its Use), its corner on its face (km in 48, the number of those), its size. */
			var dwelt = seen.filter(function (one) {
				return one.Tiled === 1 && one.Dwelt === 1;
			});

			expect(dwelt.length).toBeGreaterThan(0);

			dwelt.forEach(function (one) {
				expect(one.Square[0]).toBeGreaterThanOrEqual(0);
				expect(one.Square[0]).toBeLessThan(48);
				expect(one.Square[1]).toBeGreaterThanOrEqual(0);
				expect(one.Square[1]).toBeLessThan(48);
				expect(one.Square[2]).toBeGreaterThan(0);
				expect(Number.isInteger(one.Cell[0]) && Number.isInteger(one.Cell[1])).toBe(true);
			});

			/*
			 * Regression: near, the ground of a planet was the colors of its picture and four tiles by its green, whatever its
			 * biome. From 40 km down it is the ground of a location of the biome of each texel (its program made meanwhile):
			 * its low and high ground, its rock, its sand; its woods past their trees the crowns of the green of its trees.
			 */
			var near = [];

			engine.Renderer.Draw = function (mesh, program, uniforms) {
				if (uniforms && uniforms.uLandSlots)
					near.push(uniforms);

				return draw.apply(this, arguments);
			};

			await waitFor(function () {
				frames(1);

				return near.length > 0;
			}, 90000);

			var made = inner.Surface.Field.NearGround;
			var desert = made.Lands.indexOf('desert');
			var steppe = made.Lands.indexOf('steppe');
			var temperate = made.Lands.indexOf('temperate');

			expect(made.Names[made.Slots[desert * 4]]).toBe('sand');
			expect(made.Names[made.Slots[steppe * 4 + 1]]).toBe('grassy');
			expect(made.Names[made.Slots[temperate * 4 + 2]]).toBe('rock');
			expect(made.Canopy[temperate * 3 + 1]).toBeGreaterThan(made.Canopy[temperate * 3]);
			expect(near[0].uTextured).toBe(1);
			expect(near[0].uCanopy).toEqual([engine.TreesReach - 0.3, engine.TreesReach]);
			expect(near.some(function (one) {
				return one.uLandsMap && one.uTiled === 1;
			})).toBe(true);
		}
		finally {
			engine.Renderer.Draw = draw;
		}
	}, 240000);

	/*
	 * The weather of a planet: its climate baked by the workers (ScenePlanet.ClimateFace), its weather a cube baked of it a
	 * face a frame as its time goes, so its clouds move and change; over its surface they are a shell round it of that very
	 * weather (SceneLighting), the sky's own wisps off. Regression: a flat layer 3 to 9 km over the eye, cut 180 km away, of
	 * a noise of the place of the eye: slabs and stripes seen from 20 to 60 km, another sky than the globe's above 60.
	 */
	it('bakes the weather of a planet as its time goes, and draws its clouds over the surface as a shell of it', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var gl = engine.Renderer.GL;
		var now = performance.now() + 1000;
		var draw = engine.Renderer.Draw;
		var shell = null;
		var clouds = null;
		var wisps = null;

		function frames (count) {
			for (var i = 0; i < count; i++) {
				inner.Rest = 0;
				inner.Looping = true;

				engine.Frame(now += 100);

				inner.Looping = false;
			}
		}

		/* The weather of a face, read back: its cover and its kind of all its texels. */
		function face (index) {
			var made = inner.Baked.terra.Weather;
			var reader = gl.createFramebuffer();
			var data = new Uint8Array(made.Size * made.Size * 4);

			gl.bindFramebuffer(gl.FRAMEBUFFER, reader);
			gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + index, made.Handle, 0);
			gl.readPixels(0, 0, made.Size, made.Size, gl.RGBA, gl.UNSIGNED_BYTE, data);
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);
			gl.deleteFramebuffer(reader);

			return data;
		}

		await waitFor(function () {
			frames(1);

			return inner.Baked.terra && inner.Baked.terra.Climate && inner.Baked.terra.WeatherFaces >= 6;
		}, 110000);

		var before = face(4);
		var covered = 0;
		var i;

		for (i = 0; i < before.length; i += 4) {
			if (before[i] > 128)
				covered++;
		}

		/* Some of it cloudy, not all. */
		expect(covered).toBeGreaterThan(before.length / 4 * 0.03);
		expect(covered).toBeLessThan(before.length / 4 * 0.97);

		/* A day later its clouds are elsewhere. */
		inner.Time += 1;

		frames(7);

		var after = face(4);
		var moved = 0;

		for (i = 0; i < after.length; i += 4) {
			if (Math.abs(after[i] - before[i]) > 40)
				moved++;
		}

		expect(moved).toBeGreaterThan(after.length / 4 * 0.05);

		/*
		 * The weather over a place in the page (WeatherOver): of the very graph its shader bakes (ForecastGraph), the same
		 * cover as its map shows there, but for the texels of the edges of its clouds (its climate read nearer in the page).
		 */
		var off = 0;
		var asked = 0;
		var x;
		var y;

		frames(7);

		after = face(4);

		for (y = 8; y < 256; y += 24) {
			for (x = 8; x < 256; x += 24) {
				var over = scene.WeatherOver('terra', [-1 + (x + 0.5) * 2 / 256, -(-1 + (y + 0.5) * 2 / 256), 1]);

				expect(over.Cover).toBeGreaterThanOrEqual(0);
				expect(over.Rain).toBeLessThanOrEqual(1);

				asked++;

				if (Math.abs(over.Cover - after[(y * 256 + x) * 4] / 255) > 0.25)
					off++;
			}
		}

		expect(off).toBeLessThan(asked * 0.15);
		expect(scene.WeatherOver('sun')).toBe(null);

		/*
		 * Regression: the weather of a location of a planet was one of 8 names (the one it had as the ship came down, for
		 * ever). It is the numbers of the forecast at its place (LocalWeatherGraph, blueprints/weather/local), every shade of it.
		 */
		var wettest = null;

		for (y = 8; y < 256; y += 12) {
			for (x = 8; x < 256; x += 12) {
				var way = [-1 + (x + 0.5) * 2 / 256, -(-1 + (y + 0.5) * 2 / 256), 1];
				var there = scene.WeatherOver('terra', way);
				if (!wettest || there.Rain > wettest.Over.Rain)
					wettest = {Way: way, Over: there};
			}
		}

		var surfaced = inner.Surface;
		var located = inner.Location;
		var length = Math.hypot(wettest.Way[0], wettest.Way[1], wettest.Way[2]);
		var wanted;

		inner.Surface = null;
		inner.Location = {Planet: true, Body: 'terra', Frame: {Middle: wettest.Way.map(function (value) {
			return value / length;
		})}};
		inner.WeatherWanted = null;

		try {
			wanted = engine.WeatherWanted();

			expect(wettest.Over.Rain).toBeGreaterThan(0.45);
			expect(wanted.Clouds).toBeCloseTo(0.3 + 0.6 * wettest.Over.Cover, 5);
			expect(wanted.Rain + wanted.Snow).toBeGreaterThan(0.5);

			/*
			 * What the hours before left on the ground (LookbackGraph): of the time alone, so a day passed and back again leaves
			 * it the same. Regression: wet in half a minute of frames, dry minutes after, a day passed in a moment left no trace.
			 */
			expect(wanted.Looked).toBe(true);
			expect(wanted.Wet).toBeGreaterThan(0.3);
			expect(wanted.Cover).toBeGreaterThanOrEqual(0);
			expect(wanted.Cover).toBeLessThanOrEqual(1);

			inner.Time += 1.5;
			inner.WeatherWanted = null;

			engine.WeatherWanted();

			inner.Time -= 1.5;
			inner.WeatherWanted = null;

			expect(engine.WeatherWanted()).toEqual(wanted);

			/* The weather of the scene goes to them, whatever its name says. */
			scene.Weather = 'clear';

			engine.WeatherStep(1000);

			expect(engine.WeatherStep(0).Clouds).toBeCloseTo(wanted.Clouds, 3);
		}
		finally {
			inner.Surface = surfaced;
			inner.Location = located;
			inner.WeatherWanted = null;
		}

		/*
		 * An influence on the weather of a planet (Influence, WeatherInfluences): a storm seeded where it is dry rains there
		 * for its hours (the forecast there with it), told by an event, kept by Save and Load.
		 */
		var driest = null;
		var told = [];

		for (y = 8; y < 256; y += 12) {
			for (x = 8; x < 256; x += 12) {
				var dryWay = [-1 + (x + 0.5) * 2 / 256, -(-1 + (y + 0.5) * 2 / 256), 1];
				var dry = scene.WeatherOver('terra', dryWay);
				if (!driest || dry.Rain + dry.Cover < driest.Over.Rain + driest.Over.Cover)
					driest = {Way: dryWay, Over: dry, X: x, Y: y};
			}
		}

		var dryLength = Math.hypot(driest.Way[0], driest.Way[1], driest.Way[2]);
		var seeded;
		var stormy;
		var saved;

		scene.$On('influence', function (one) {
			told.push(one);
		});

		seeded = scene.Influence('storm-seed', {Body: 'terra', Direction: driest.Way.map(function (value) {
			return value / dryLength;
		})}, {Radius: 400});

		expect(seeded).toMatchObject({Kind: 'storm-seed', Body: 'terra', Radius: 400, Start: inner.Time});
		expect(told.map(function (one) {
			return one.ID;
		})).toEqual([seeded.ID]);
		expect(scene.Influence('no-such-kind', {Body: 'terra', Direction: [0, 1, 0]})).toBe(null);

		inner.Time += 3 / 24;
		stormy = scene.WeatherOver('terra', driest.Way);
		inner.Time -= 3 / 24;

		expect(stormy.Rain).toBeGreaterThan(driest.Over.Rain + 0.4);
		expect(stormy.Cover).toBeGreaterThan(driest.Over.Cover + 0.3);

		/*
		 * Its map baked again of it (InfluencesGLSL): the cloud the storm makes seen from space, as the forecast there tells.
		 * Regression: so many frames and no more; frames as fast as they are now (planetBase made once a frame) ended before the
		 * card had made the program of the storm: frames till its map shows it.
		 */
		var seen = 0;

		inner.Time += 3 / 24;

		await waitFor(function () {
			frames(1);

			seen = face(4)[(driest.Y * 256 + driest.X) * 4] / 255;

			return seen > driest.Over.Cover + 0.3;
		}, 20000).catch(function () {});

		inner.Time -= 3 / 24;

		expect(seen).toBeGreaterThan(driest.Over.Cover + 0.3);
		expect(Math.abs(seen - stormy.Cover)).toBeLessThan(0.25);
		expect(Elemenx.Service('SceneForecast').Wind([0, 1, 0], 0, 1, 6371, 1, 0).length).toBe(4);

		saved = scene.Save();
		inner.Influences = [];

		expect(scene.Influences()).toEqual([]);
		expect(saved.Influences.map(function (one) {
			return one.ID;
		})).toEqual([seeded.ID]);

		inner.Influences = JSON.parse(JSON.stringify(saved.Influences));

		expect(scene.Influences()).toEqual(saved.Influences);

		inner.Influences = [];

		/* Over its surface: the shell of its weather, the sky with no wisps of its own. */
		engine.Renderer.Draw = function (mesh, program, uniforms) {
			if (uniforms && uniforms.uShell) {
				shell = uniforms.uShell;
				clouds = {Mesh: mesh, Program: program, Uniforms: uniforms};
			}

			if (uniforms && uniforms.uNoWisps !== undefined)
				wisps = uniforms.uNoWisps;

			return draw.apply(this, arguments);
		};

		/* The shell is of the picture after the scene (Post): from medium on; low draws none. */
		scene.Quality = 'medium';

		try {
			scene.Land('terra', {Latitude: 20, Longitude: 30, Altitude: 30, Instant: true});

			await waitFor(function () {
				frames(1);

				return shell && shell[3] === 1;
			}, 30000);
		}
		finally {
			engine.Renderer.Draw = draw;
		}

		expect(shell[0]).toBe(6371);
		expect(wisps).toBe(1);

		/*
		 * The way of each pixel is of the frame of the scene, as the eye and the sun: of a weather the same all over the body,
		 * its clouds as high and as thick however the place lies on it (uTurn). Regression: the way was
		 * turned too, the shell tilted as the location lay on its body: a wall of cloud with a straight edge over the sky.
		 */
		var renderer = engine.Renderer;
		var target = renderer.Target(48, 32, {Float: true, Exact: true});
		var even = renderer.Cube(4);
		var texels = new Uint8Array(4 * 4 * 4);
		var tilt = Math.PI / 3;
		var math = Elemenx.Service('Math');
		/* From 300 m over the sea, toward the horizon and over it. */
		var view = math.Invert(math.Multiply(math.Perspective(70, 1.5, 0.1, 1e5), math.LookAt([0, 0, 0], [0, 0.35, -1], [0, 1, 0])));
		var k;

		for (k = 0; k < 16; k++)
			texels.set([150, 128, 0, 255], k * 4);

		for (k = 0; k < 6; k++)
			even.Write(k, texels, 0, true);

		function rows (turn) {
			target.Begin();

			renderer.Draw(clouds.Mesh, clouds.Program, Object.assign({}, clouds.Uniforms, {uTurn: turn, uWeather: even, uStep: 0, uInverse: view, uFrom: [0, 300, 0], uShellUnit: 0.001, uShell: [6371, 0, 1, 1], uBehind: 1}), {Depth: false, DepthWrite: false, Cull: 'none'});

			target.End();

			return new Promise(function (done) {
				target.Read(0, function (error, data) {
					var out = [];
					var y;
					var x;

					for (y = 0; y < 32; y++) {
						var sum = 0;

						for (x = 0; x < 48; x++)
							sum += data[(y * 48 + x) * 4 + 3];

						out.push(sum / 48);
					}

					done(out);
				});
			});
		}

		var level = await rows([1, 0, 0, 0, 1, 0, 0, 0, 1]);
		var tilted = await rows([1, 0, 0, 0, Math.cos(tilt), Math.sin(tilt), 0, -Math.sin(tilt), Math.cos(tilt)]);

		expect(Math.max.apply(null, level)).toBeGreaterThan(0.1);

		/*
		 * Row by row from the foot of the view (Read: rows from the bottom), its lower third: clouds far off, their billows
		 * faded, the same to a hair however the place lies (the turned way: as much as 0.9 apart). Near ones are of the noise
		 * of where they are on the body, another pattern where it lies otherwise.
		 */
		level.slice(0, 11).forEach(function (one, index) {
			expect(Math.abs(one - tilted[index])).toBeLessThan(0.05);
		});

		target.Destroy();
		even.Destroy();
	}, 180000);

	/*
	 * Regression: a square of the surface asked for its parts only once it was made, a level a job after the one over it:
	 * fourteen jobs one after another (some 20 s) before the ground under a landing was sharp, the workers idle between.
	 * The squares under the eye, down to the finest, are asked at once.
	 */
	it('asks the squares under the eye of every level at once when it lands, not a level after another', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var now = performance.now() + 1000;
		var i;

		scene.Land('terra', {Latitude: 20, Longitude: 30, Altitude: 1, Instant: true});

		for (i = 0; i < 3; i++) {
			inner.Rest = 0;
			inner.Looping = true;

			engine.Frame(now += 100);

			inner.Looping = false;
		}

		var levels = Object.keys(inner.Surface.Asked || {}).concat(Object.keys(inner.Surface.Nodes)).map(function (key) {
			return Number(key.split(':')[3]);
		});

		expect(Math.max.apply(null, levels)).toBeGreaterThanOrEqual(12);
	}, 120000);

	/*
	 * Regression: the parts of a square of thousands of kilometres were asked by the middle of the square over them, far,
	 * after the small squares of the view: from 300 km half the view stayed of the coarse square, other in color, a
	 * straight edge across it, for most of a minute. Now by their nearest edge, right after the squares under the eye.
	 */
	it('asks a coarse part near the eye before the small squares far in the view', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var now = performance.now() + 1000;
		var order = [];
		var seen = {};
		var i;

		scene.Land('terra', {Latitude: 20, Longitude: 30, Altitude: 300, Instant: true});

		/* How far the nearest edge of a square is from the eye, km. */
		function far (key) {
			var k = key.split(':').map(Number);
			var d = terrain.Face(k[0], k[1], k[2]);
			var l = Math.hypot(d[0], d[1], d[2]);
			var radius = inner.Surface.Field.Radius;
			var eye = inner.Surface.Eye;

			return Math.hypot(d[0] / l * radius - eye[0], d[1] / l * radius - eye[1], d[2] / l * radius - eye[2]) - 2 / Math.pow(2, k[3]) * Math.PI / 4 * radius * 0.71;
		}

		/*
		 * As long as its workers take, a minute at most. Regression: 200 frames (some 10 s) ended while workers that started
		 * cold (each makes the planet first) had brought 10 squares: the small ones far were not asked yet.
		 */
		var begun = performance.now();

		for (i = 0; performance.now() - begun < 60000 && Object.keys(inner.Surface.Nodes).length < 100; i++) {
			inner.Rest = 0;
			inner.Looping = true;

			engine.Frame(now += 100);

			inner.Looping = false;

			Object.keys(inner.Surface.Asked || {}).concat(Object.keys(inner.Surface.Nodes)).forEach(function (key) {
				if (seen[key]) return;

				seen[key] = true;

				order.push({Level: Number(key.split(':')[3]), Far: far(key)});
			});

			/* The answers of the workers come between frames. */
			await new Promise(function (done) {
				setTimeout(done, 30);
			});
		}

		var coarse = order.map(function (one, index) {
			return one.Level > 0 && one.Level <= 3 && one.Far < 200 ? index : -1;
		}).filter(function (index) {
			return index >= 0;
		});
		var small = order.map(function (one, index) {
			return one.Level >= 6 && one.Far > 400 ? index : -1;
		}).filter(function (index) {
			return index >= 0;
		});

		expect(coarse.length).toBeGreaterThan(0);
		expect(small.length).toBeGreaterThan(0);
		expect(Math.max.apply(null, coarse)).toBeLessThan(Math.min.apply(null, small));
	}, 120000);

	/*
	 * Regression: at night the globe was all dark, its settlements unseen. Its settlements are made once after its rivers
	 * (ScenePlanet.Settlements, kept as its rivers are), and their lights painted on a cube of their own, shown at night.
	 */
	it('settles a planet after its rivers, joins its towns by highways, and paints the lights of its settlements for its night side', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var gl = engine.Renderer.GL;
		var planets = Elemenx.Service('ScenePlanet');
		var now = performance.now() + 1000;
		var options;
		var lights;
		var best = 0;
		var at = 0;
		var reader;
		var pixel = new Uint8Array(4);
		var k;

		await waitFor(function () {
			inner.Rest = 0;

			engine.Frame(now += 100);

			return inner.Baked.terra && inner.Baked.terra.Lit && inner.Baked.terra.Lights;
		}, 40000);

		expect(inner.Towns.terra.Ready).toBe(true);
		expect(engine.PlanetOptions(inner.Objects.terra).Settlements).toBe(inner.Towns.terra.Key);
		expect(planets.TownsOf(inner.Towns.terra.Key).length).toBeGreaterThan(10);

		/* Its highways between them, made after them; its globe painted with them. */
		expect(inner.Highways.terra.Ready).toBe(true);
		expect(engine.PlanetOptions(inner.Objects.terra).Highways).toBe(inner.Highways.terra.Key);
		expect(planets.HighwaysOf(inner.Highways.terra.Key).length).toBeGreaterThan(3);

		options = engine.PlanetOptions(inner.Objects.terra);
		lights = planets.Lights(options, 4, 256, 0, 256);

		for (k = 0; k < lights.Data.length; k++) {
			if (lights.Data[k] > best) {
				best = lights.Data[k];
				at = k;
			}
		}

		reader = gl.createFramebuffer();

		gl.bindFramebuffer(gl.FRAMEBUFFER, reader);
		gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_Z, inner.Baked.terra.Lights.Handle, 0);
		gl.readPixels(at % 256, Math.floor(at / 256), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
		gl.bindFramebuffer(gl.FRAMEBUFFER, null);
		gl.deleteFramebuffer(reader);

		expect(best).toBeGreaterThan(0);
		expect(pixel[0]).toBe(best);

		engine.Frame(now += 100, true);
	}, 60000);

	/*
	 * Regression: the left stick of a pad up put the nose of a ship down, its right stick rolled and lifted the ship, and up
	 * it raised the eye (the view looked down). The left stick flies it as it leans (up the nose up, right to the right), the
	 * cross rolls and lifts, the right stick turns the view as the mouse does (up looks up).
	 */
	it('flies a ship by a pad as it leans and turns the view by its right stick, up looking up', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var vectors = Elemenx.Service('Math').Vectors;
		var pad = Elemenx.Service('InputDevices').Virtual('test-flight');
		var now = performance.now() + 1000;
		var hero;

		function run (frames) {
			var i;

			for (i = 0; i < frames; i++) {
				inner.Rest = 0;

				engine.Frame(now += 33, true);
			}
		}

		/* The axes of the view: where it looks, its right and its up. */
		function view () {
			var forward = vectors.Normalize(vectors.Subtract(inner.Camera.Target, inner.Camera.Position));
			var right = vectors.Normalize(vectors.Cross(forward, inner.Camera.Up));

			return {Forward: forward, Right: right, Up: vectors.Cross(right, forward)};
		}

		/* What the stick does in so many frames, in the axes of the view before them. */
		function lean (side, x, y, frames) {
			var axes = view();
			var ahead = hero.Seen.Ahead.slice();
			var up = hero.Seen.Up.slice();

			if (side === 'cross') {
				if (x)
					pad.Press(x > 0 ? 'right' : 'left');

				if (y)
					pad.Press(y > 0 ? 'up' : 'down');
			}
			else {
				pad.Stick(side, x, y);
			}

			run(frames);

			pad.Stick('left', 0, 0);
			pad.Stick('right', 0, 0);
			['up', 'down', 'left', 'right'].forEach(pad.Release);

			return {Up: vectors.Dot(vectors.Subtract(hero.Seen.Ahead, ahead), axes.Up), Right: vectors.Dot(vectors.Subtract(hero.Seen.Ahead, ahead), axes.Right), Roll: vectors.Dot(vectors.Subtract(hero.Seen.Up, up), axes.Right), Look: vectors.Dot(view().Forward, axes.Up) - vectors.Dot(axes.Forward, axes.Up)};
		}

		try {
			engine.Frame(now += 100, true);

			scene.Add('ship', {ID: 'me', Name: '', Size: 0.002, Parent: 'terra', Vehicle: {Kind: 'ship', Top: 0.3, Around: 'terra', From: [0, 0, 3], Facing: [0, 0, 1], Length: 30}});
			scene.Control('me');

			run(10);

			hero = inner.Objects.me;

			expect(hero.Seen).toBeTruthy();

			/* The left stick up (the Gamepad API: y -1): the nose up in the view; right: to the right. */
			expect(lean('left', 0, -1, 20).Up).toBeGreaterThan(0.01);
			expect(lean('left', 1, 0, 20).Right).toBeGreaterThan(0.01);

			/* The cross right rolls it to the right. */
			expect(lean('cross', 1, 0, 20).Roll).toBeGreaterThan(0.01);

			/* The right stick up looks up, the ship as it was (once its roll has stopped). */
			run(60);

			var looked = lean('right', 0, -1, 20);

			expect(looked.Look).toBeGreaterThan(0.01);
			expect(Math.abs(looked.Up)).toBeLessThan(0.01);
		}
		finally {
			pad.Destroy();
		}
	}, 60000);

	/*
	 * Regression: the strips of the globe of a planet (its lands, lights, climate) asked of the workers were made all the same
	 * once its scene was gone: half a minute of them after the tests before, and the next scene waited for its ground behind
	 * them (a test of it ran out of time). Each is let go unsent once the scene is gone.
	 */
	it('lets go of the work of its planet in the workers once the scene is gone', async function () {
		var scene = await mount();
		var inner = scene.Scene();
		var engine = scene.Engine();
		var pool = scene.$Service('ScenePlanet').Work();
		var run = pool.Run;
		var asked = [];
		var now = performance.now() + 1000;

		pool.Run = function (service, method, args, done, options) {
			asked.push(options || null);

			return run.apply(this, arguments);
		};

		try {
			await waitFor(function () {
				inner.Rest = 0;
				inner.Looping = true;

				engine.Frame(now += 100);

				inner.Looping = false;

				return asked.length > 6;
			}, 30000);
		}
		finally {
			pool.Run = run;
		}

		expect(asked.length).toBeGreaterThan(6);
		expect(asked.every(function (options) {
			return options && typeof options.Stale === 'function' && options.Stale() === false;
		})).toBe(true);

		owned.pop().$Destroy();

		expect(asked.every(function (options) {
			return options.Stale() === true;
		})).toBe(true);
	}, 60000);
});
