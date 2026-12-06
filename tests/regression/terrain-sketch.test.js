import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadElemenx, resetDOM, unique, waitFor } from '../setup.js';
import { Use } from '../library.js';

var owned = [];

/* A ground of gentle noise to sketch over: its heights a few metres, no sea. */
var GROUND = {Size: 600, Height: 4, Water: 0, Scale: 300, Ridges: 0, Seed: 'sketch'};

function sketch (items, layer) {
	return {Layers: [Object.assign({ID: 'base', Visible: true, Strength: 1, Items: items}, layer || {})]};
}

describe('Contract: sketches over a ground of Terrain: brushes, lines and areas that change its heights and colors, made again only where they change', function () {
	var terrain;

	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneTerrainGenerator', 'service:SceneWorld', 'service:SceneLocations', 'Scene', 'SceneObject']);

		terrain = Elemenx.Service('SceneTerrainGenerator');
	});

	beforeEach(function () {
		resetDOM();
	});

	afterEach(function () {
		while (owned.length) owned.pop().$Destroy();
	});

	function both (items, layer) {
		return {Plain: terrain.Flat(GROUND), Sketched: terrain.Flat(Object.assign({}, GROUND, {Sketch: sketch(items, layer)}))};
	}

	/*
	 * Regression: each point of a square of the ground looked at all the items of its sketch (119 in the world of the showcase,
	 * 2 of them over a square of 47 m), five times a vertex: half the time of the square. A square now looks at the items over
	 * it alone (Within, of Prefetch), the very same heights.
	 */
	it('makes a square of the items over it alone, the very same heights as of all of them', function () {
		var items = [];
		var field;
		var made;
		var reads = 0;
		var far;
		var i;

		for (i = 0; i < 40; i++)
			items.push({ID: 'r' + i, Type: i % 2 ? 'raise' : 'lower', Points: [[-250 + (i % 8) * 70, -250 + Math.floor(i / 8) * 120]], Radius: 18, Amount: 2 + i % 3});

		field = terrain.Flat(Object.assign({}, GROUND, {Sketch: sketch(items)}));
		far = field.Sketch.Items[39];

		/* What the far item is asked of: its bounds, each time a point looks at it. */
		var bounds = far.Bounds;

		Object.defineProperty(far, 'Bounds', {get: function () {
			reads++;

			return bounds;
		}});

		made = field.Chunk(-250, -250, 46.875, 32);

		expect(reads).toBeLessThanOrEqual(2);

		/* The same heights as of every item, point by point (the 33 by 33 of its grid: its skirts after them hang lower). */
		field.Sketch.Within(null);

		for (i = 0; i < 33 * 33 * 3; i += 3)
			expect(made.Positions[i + 1]).toBe(field.Height(made.Positions[i] - 250, made.Positions[i + 2] - 250));

		/* A point out of the box looks at all of them. */
		field.Sketch.Within(-260, -260, -240, -240);

		expect(field.Height(110, 0)).toBe(terrain.Flat(Object.assign({}, GROUND, {Sketch: sketch(items)})).Height(110, 0));
	});

	it('raises and lowers along a stroke, flattens to a height and smooths, up to its radius and no farther', function () {
		var made = both([{ID: 'a', Type: 'raise', Points: [[0, 0], [40, 0]], Radius: 10, Amount: 5}, {ID: 'b', Type: 'lower', Points: [[0, 100]], Radius: 10, Amount: 3}, {ID: 'c', Type: 'flatten', Points: [[100, 0], [140, 0]], Radius: 12, Height: 9}]);
		var plain = made.Plain.Height;
		var drawn = made.Sketched.Height;

		expect(drawn(20, 0) - plain(20, 0)).toBeCloseTo(5, 6);
		expect(drawn(20, 5) - plain(20, 5)).toBeCloseTo(2.5, 6);
		expect(drawn(20, 11)).toBe(plain(20, 11));
		expect(drawn(0, 100) - plain(0, 100)).toBeCloseTo(-3, 6);
		expect(drawn(120, 0)).toBeCloseTo(9, 6);
		expect(drawn(-60, -60)).toBe(plain(-60, -60));
	});

	it('draws ridges, valleys and canyons along lines, a river whose bed goes down the way it flows, a level road and a cliff on one side', function () {
		var made = both([
			{ID: 'r', Type: 'ridge', Points: [[-200, -200], [-100, -200]], Width: 30, Height: 20},
			{ID: 'v', Type: 'valley', Points: [[-200, -100], [-100, -100]], Width: 30, Depth: 6},
			{ID: 'w', Type: 'river', Points: [[0, -200, 6], [0, -150, 8], [0, -100, 3]], Width: 6, Depth: 2, Bank: 5},
			{ID: 'd', Type: 'road', Points: [[100, -200], [200, -200]], Width: 8, Shoulder: 4},
			{ID: 'c', Type: 'cliff', Points: [[100, -100], [200, -100]], Width: 2, Height: 10, Reach: 30}
		]);
		var plain = made.Plain.Height;
		var drawn = made.Sketched.Height;

		expect(drawn(-150, -200) - plain(-150, -200)).toBeGreaterThan(15);
		expect(drawn(-150, -100) - plain(-150, -100)).toBeCloseTo(-6, 6);

		/* Its levels along the way never rise: 6, then 6 (not 8), then 3; the bed 2 under them, across all its width. */
		expect(drawn(0, -175)).toBeCloseTo(Math.min(plain(0, -175), 4), 6);
		expect(drawn(2.5, -125)).toBeLessThanOrEqual(Math.min(plain(2.5, -125), 6 - 2.5 * (2 / 2) + 0.01));
		expect(drawn(0, -100)).toBeCloseTo(Math.min(plain(0, -100), 1), 6);

		/* A road across: the same height on both of its sides. */
		expect(drawn(150, -197)).toBeCloseTo(drawn(150, -203), 6);

		/* The cliff stands up on the left of its way (going +X, that is -Z), not on its right. */
		expect(drawn(150, -105) - plain(150, -105)).toBeGreaterThan(8);
		expect(drawn(150, -95) - plain(150, -95)).toBeLessThan(1);
	});

	it('makes plateaus, basins, lakes, terraces, swamps, beaches, floodplains, dunes, erosion, mountains, craters and stamps', function () {
		var square = function (cx, cz, half) {
			return [[cx - half, cz - half], [cx + half, cz - half], [cx + half, cz + half], [cx - half, cz + half]];
		};
		var made = both([
			{ID: 'p', Type: 'plateau', Points: square(-200, 100, 30), Height: 25, Edge: 10},
			{ID: 'b', Type: 'basin', Points: square(-100, 100, 30), Depth: 5, Edge: 10},
			{ID: 'l', Type: 'lake', Points: square(0, 100, 30), Level: -1.5, Depth: 3, Edge: 10},
			{ID: 't', Type: 'terraces', Points: square(100, 100, 30), Step: 1, Edge: 5},
			{ID: 's', Type: 'swamp', Points: square(200, 100, 30), Level: 0.2, Edge: 5},
			{ID: 'e', Type: 'beach', Points: square(-200, 200, 30), Edge: 5},
			{ID: 'f', Type: 'floodplain', Points: square(-100, 200, 30), Level: 1, Edge: 5},
			{ID: 'u', Type: 'dunes', Points: square(0, 200, 30), Height: 3, Length: 20, Edge: 5},
			{ID: 'o', Type: 'erosion', Points: square(100, 200, 30), Amount: 4, Edge: 5},
			{ID: 'm', Type: 'mountain', At: [200, 250], Radius: 40, Height: 50},
			{ID: 'k', Type: 'crater', At: [-200, -260], Radius: 20, Depth: 8, Rim: 3},
			{ID: 'q', Type: 'stamp', At: [-60, -260], Size: 20, Height: 10, Data: {Side: 2, Heights: [1, 1, 1, 1]}}
		]);
		var plain = made.Plain.Height;
		var drawn = made.Sketched.Height;
		var x;
		var low = Infinity;
		var high = -Infinity;

		expect(drawn(-200, 100)).toBeCloseTo(25, 6);
		expect(drawn(-100, 100) - plain(-100, 100)).toBeCloseTo(-5, 6);
		expect(drawn(0, 100)).toBeLessThanOrEqual(-1.5);

		/* Terraces: steps of a metre, the height whole where a step is flat. */
		expect(Math.abs(drawn(100, 100) - Math.round(drawn(100, 100)))).toBeLessThan(0.3);
		expect(Math.abs(drawn(200, 100) - 0.2)).toBeLessThan(0.5);
		expect(drawn(-200, 200)).toBeLessThan(0.71);
		expect(Math.abs(drawn(-100, 200) - 1)).toBeLessThan(0.3);

		for (x = -25; x <= 25; x += 2) {
			low = Math.min(low, drawn(x, 200) - plain(x, 200));
			high = Math.max(high, drawn(x, 200) - plain(x, 200));
		}

		expect(high - low).toBeGreaterThan(1.5);
		expect(drawn(100, 200)).toBeLessThanOrEqual(plain(100, 200));
		expect(drawn(200, 250) - plain(200, 250)).toBeGreaterThan(20);
		expect(drawn(-200, -260) - plain(-200, -260)).toBeCloseTo(-8, 6);
		expect(drawn(-180, -260) - plain(-180, -260)).toBeCloseTo(3, 6);
		expect(drawn(-60, -260)).toBeCloseTo(10, 6);
	});

	it('keeps to its layers: one hidden draws nothing, its Strength weakens it; a mask freezes what it holds and holds back what comes after', function () {
		var raise = {ID: 'a', Type: 'raise', Points: [[0, 0]], Radius: 20, Amount: 8};
		var hidden = both([raise], {Visible: false});
		var half = both([raise], {Strength: 0.5});
		var masked = terrain.Flat(Object.assign({}, GROUND, {Sketch: {Layers: [{ID: 'keep', Items: [{ID: 'm', Type: 'mask', Points: [[-5, -5], [5, -5], [5, 5], [-5, 5]], Edge: 1}]}, {ID: 'later', Items: [raise]}]}}));
		var frozen = terrain.Flat(Object.assign({}, GROUND, {Sketch: sketch([raise, {ID: 'f', Type: 'mask', Points: [[-5, -5], [5, -5], [5, 5], [-5, 5]], Edge: 1, Heights: {Bounds: [-10, -10, 10, 10], Side: 2, Data: [2, 2, 2, 2]}}])}));
		var plain = hidden.Plain.Height;

		expect(hidden.Sketched.Height(0, 0)).toBe(plain(0, 0));
		expect(half.Sketched.Height(0, 0) - plain(0, 0)).toBeCloseTo(4, 6);
		expect(masked.Height(0, 0)).toBeCloseTo(plain(0, 0), 6);
		expect(masked.Height(15, 0) - plain(15, 0)).toBeGreaterThan(0.5);
		expect(frozen.Height(0, 0)).toBeCloseTo(2, 6);
	});

	it('tells the water it lays: a river a little wider than its bed under the levels of its way, a lake at its level', function () {
		var field = terrain.Flat(Object.assign({}, GROUND, {Sketch: sketch([{ID: 'w', Type: 'river', Points: [[0, -50, 6], [0, 0, 8], [0, 50, 3]], Width: 6, Depth: 2, Flow: 2.5}, {ID: 'l', Type: 'lake', Points: [[100, 0], [120, 0], [120, 20]], Level: 2}])}));
		var waters = field.Sketch.Waters();

		expect(waters[0]).toEqual({Kind: 'river', Points: [[0, -50, 6], [0, 0, 8], [0, 50, 3]], Width: 7.5, Flow: 2.5, Levels: [5.5, 5.5, 2.5]});
		expect(waters[1]).toEqual({Kind: 'lake', Points: [[100, 0, undefined], [120, 0, undefined], [120, 20, undefined]], Level: 2});

		/* Under the water the bed: the water stands over it. */
		expect(field.Height(0, -25)).toBeLessThan(waters[0].Levels[0]);
	});

	it('paints what it lays: the palette of a biome over an area, a road and the sand of a beach', function () {
		var palette = {Low: [0.9, 0.1, 0.1], High: [0.9, 0.1, 0.1], Rock: [0.9, 0.1, 0.1], Snow: [0.9, 0.1, 0.1], Sand: [0.9, 0.1, 0.1], Deep: [0.9, 0.1, 0.1]};
		var field = terrain.Flat(Object.assign({}, GROUND, {Sketch: sketch([{ID: 'b', Type: 'biome', Points: [[-20, -20], [20, -20], [20, 20], [-20, 20]], Edge: 2, Palette: palette}, {ID: 'r', Type: 'road', Points: [[100, -50], [100, 50]], Width: 6}])}));

		expect(terrain.Paint(field, 0, 0, 2, 0)).toEqual([0.9, 0.1, 0.1]);
		expect(terrain.Paint(field, 100, 0, field.Height(100, 0), 0)).toEqual([0.5, 0.42, 0.32]);
		expect(terrain.Paint(field, -100, -100, 2, 0)).not.toEqual([0.9, 0.1, 0.1]);
	});

	it('tells where two sketches differ, and its workers make the very squares the page makes', async function () {
		var before = sketch([{ID: 'a', Type: 'raise', Points: [[0, 0]], Radius: 10}, {ID: 'b', Type: 'raise', Points: [[100, 100]], Radius: 10}]);
		var after = sketch([{ID: 'a', Type: 'raise', Points: [[0, 0]], Radius: 10}, {ID: 'b', Type: 'raise', Points: [[200, 100]], Radius: 10}, {ID: 'c', Type: 'crater', At: [-150, 0], Radius: 20}]);
		var options = Object.assign({}, GROUND, {Sketch: after});
		var page = terrain.Piece('Flat', options, null, [190, 100, 40, 8]);
		var worked = null;

		expect(terrain.SketchChanged(before, after)).toEqual([[90, 90, 110, 110], [190, 90, 210, 110], [-178, -28, -122, 28]]);
		expect(terrain.SketchChanged(after, after)).toEqual([]);

		/* What grows on a model laid in (its Fill, its Plants) is no height: changed, no square of the ground made again. */
		var laid = Elemenx.Service('SceneLocations').Insert({Model: 'boulder', Extent: [40, 40], Plants: {Side: 3, Radius: 30, Cover: 'gICAgICAgICA'}}, 2);
		var refilled = JSON.parse(JSON.stringify(laid));

		refilled.Items[0].Fill = {Trees: {Density: 0}};
		refilled.Items[0].Plants = null;

		expect(terrain.SketchChanged({Layers: [laid]}, {Layers: [refilled]})).toEqual([]);

		refilled.Items[0].Low -= 1;

		expect(terrain.SketchChanged({Layers: [laid]}, {Layers: [refilled]}).length).toBeGreaterThan(0);

		terrain.Work().Run('SceneTerrainGenerator', 'Piece', ['Flat', options, null, [190, 100, 40, 8]], function (error, piece) {
			worked = error || piece;
		});

		await waitFor(function () {
			return worked;
		}, 10000);

		expect(Array.from(worked.Positions)).toEqual(Array.from(page.Positions));
	});

	it('makes its ground of the graphs of its Terrain (Graphs, as a world gives them), and of the library\'s again with none', async function () {
		var ready = null;
		var component = Elemenx.Component(unique('GraphsHost'), {$Template: '<div style="width: 320px; height: 200px"><Scene Paused="true" Quality="low" Labels="false" (ready)="Ready"><SceneObject ID="land" Kind="ground" Size="600" Height="4" Water="0" Scale="300" Ridges="0" Seed="sketch" /></Scene></div>', Ready: function (space) {
			ready = space;
		}})();
		var world = Elemenx.Service('SceneWorld').Library(Object.assign({}, GROUND, {Sketch: sketch([{ID: 'hill', Type: 'raise', Points: [[10, 0]], Radius: 12, Amount: 6}])}));
		var raise = JSON.parse(JSON.stringify(Elemenx.Resources('Blueprints', 'ElemenxGraphics/sketch/raise')));
		var plain = terrain.Flat(GROUND).Height(10, 0);
		var inner;
		var now = 1000;

		/* A raise of its own: twice as high. */
		raise.blocks.filter(function (one) {
			return one.type === 'Formula';
		})[0].properties[0].value = 'H + 2 * Amount * (0.5 + 0.5 * cos(min(1, max(0, (D) / max(0.000001, Radius))) * 3.141592653589793)) * S';

		owned.push(component);

		document.getElementById('mount').appendChild(component.$Element());

		await waitFor(function () {
			return ready;
		}, 30000);

		inner = ready.Scene();

		inner.Loop.Stop();

		function frame () {
			inner.Rest = 0;

			ready.Engine().Frame(now += 33);
		}

		ready.Change('land', {Traits: {Terrain: {World: world, Graphs: {'sketch/raise': raise}}}});

		frame();

		expect(inner.Ground.Field.Height(10, 0) - plain).toBeCloseTo(12, 4);

		ready.Change('land', {Traits: {Terrain: {World: world, Graphs: null}}});

		frame();

		expect(inner.Ground.Field.Height(10, 0) - plain).toBeCloseTo(6, 4);
	}, 90000);

	/*
	 * A model laid into a ground (an item insert of its sketch: a location of a model of a planet, SceneLocations.Insert): an
	 * object of the ground at its size, its lowest point at the base of its item; the field its floors where it is, the ground
	 * elsewhere (level under it, eased to its edge round it); gone with its ground. Regression: a location of a model was told and its model never laid.
	 */
	it('lays a model into a ground: its floors the ground where it is, the ground lowered under it, the model gone with the ground', async function () {
		var ready = null;
		var component = Elemenx.Component(unique('InsertHost'), {$Template: '<div style="width: 320px; height: 200px"><Scene Paused="true" Quality="low" Labels="false" (ready)="Ready"></Scene></div>', Ready: function (space) {
			ready = space;
		}})();
		var options = Object.assign({}, GROUND, {Sketch: {Layers: [Elemenx.Service('SceneLocations').Insert({Model: 'boulder', Size: 40, Extent: [40, 40]}, 2)]}});
		var plain = terrain.Flat(Elemenx.Service('SceneWorld').Make(Elemenx.Service('SceneWorld').Library(options)).Ground);
		var scene;
		var inner;
		var engine;
		var field;
		var model;
		var now = 1000;

		owned.push(component);

		document.getElementById('mount').appendChild(component.$Element());

		await waitFor(function () {
			return ready;
		}, 30000);

		scene = ready;
		inner = scene.Scene();
		engine = scene.Engine();

		inner.Loop.Stop();

		scene.Add('ground', {ID: 'land', World: Elemenx.Service('SceneWorld').Library(options)});

		await waitFor(function () {
			inner.Rest = 0;

			engine.Frame(now += 33);

			return inner.Ground && inner.Ground.Insert && inner.Objects['land-insert'];
		}, 60000);

		field = inner.Ground.Field;
		model = inner.Objects['land-insert'];

		/* Of the ground, at its size (metres), as high as it was laid. */
		expect(model.Parent).toBe('land');
		expect(model.Values.Model).toBe('boulder');
		expect(model.Size).toBe(40);
		expect(model.World[1]).toBeCloseTo(model.Traits.Insert.Y, 5);
		/* Its lowest point at the base told (2 m); its floor where it is; the ground under it level 3 m under that. */
		expect(field.Inserted.Base).toBe(2);
		expect(field.Height(0, 0)).toBeGreaterThan(field.Inserted.Base + 5);
		expect(plain.Height(0, 0)).toBeCloseTo(-1, 3);
		/*
		 * Of a Ground grid: the ground under it by the grid, not Low. Regression: a hill of the model with no top was a shaft down
		 * to the ground lowered under it, a hole of a floor a pit.
		 */
		expect(terrain.Flat(Elemenx.Service('SceneWorld').Make(Elemenx.Service('SceneWorld').Library(Object.assign({}, GROUND, {Sketch: {Layers: [Elemenx.Service('SceneLocations').Insert({Model: 'boulder', Size: 40, Extent: [40, 40], Ground: {Side: 3, Radius: 20, Heights: [0, 0, 0, 0, 6, 0, 0, 0, 0]}}, 2)]}}))).Ground).Height(0, 0)).toBeCloseTo(8, 1);
		/*
		 * In a hollow of its outline, a low corner of the model on the hull over it: the ground no lower than the ground round it (2 m: by its edge low there too).
		 * Regression: the ground went down to the level of the hull there (pits by the caves of Blood Gulch, of its ends at 0).
		 */
		expect(terrain.Flat(Elemenx.Service('SceneWorld').Make(Elemenx.Service('SceneWorld').Library(Object.assign({}, GROUND, {Sketch: {Layers: [Elemenx.Service('SceneLocations').Insert({Model: 'boulder', Size: 40, Outline: [[-60, -60, 10], [60, -60, 10], [60, 60, -60], [30, 60, 10], [0, -20, 10], [-30, 60, 10], [-60, 60, 10]]}, 2)]}}))).Ground).Height(0, 40)).toBeGreaterThan(plain.Height(0, 40) - 2);

		/*
		 * Out of its outline, on its Ground grid: the ground from the grid (eased there), not the level of the outline where nearest.
		 * Regression: by a low pass of a wall the ground behind it fell to its level in a step, a pit walled by the levels round.
		 */
		var graded = [0, 20].map(function (height) {
			var grid = {Side: 3, Radius: 60, Heights: [height, height, height, height, height, height, height, height, height]};

			return terrain.Flat(Elemenx.Service('SceneWorld').Make(Elemenx.Service('SceneWorld').Library(Object.assign({}, GROUND, {Sketch: {Layers: [Elemenx.Service('SceneLocations').Insert({Model: 'boulder', Size: 40, Outline: [[-30, -30, 10], [30, -30, 10], [30, 30, 10], [-30, 30, 10]], Ground: grid}, 2)]}}))).Ground).Height(0, 40);
		});

		expect(graded[1] - graded[0]).toBeGreaterThan(10);
		/* By its edge the ground at the top of the model there (0: of no Outline, the base), the ground as it is past Band. */
		expect(plain.Height(21, 0)).toBeCloseTo(2, 0);
		/* The ground as it is past it. */
		expect(field.Height(200, 0)).toBeCloseTo(plain.Height(200, 0), 5);
		expect(field.Walkable(200, 0)).toBe(true);

		/* Gone with its ground. */
		scene.Remove('land');

		await waitFor(function () {
			inner.Rest = 0;

			engine.Frame(now += 33);

			return !inner.Objects['land-insert'];
		}, 20000);
	}, 120000);

	/*
	 * Of a Ground grid, the land is left out under the floors of the model laid in (Field.Inserted.Cut, engine.InsertCut),
	 * drawn where it has none (out of its outline). Regression: the ground under it, where it rose past a floor or to the top
	 * of a wall, was seen through it: cones of rock out of the floor of Blood Gulch, stripes of it on its walls.
	 */
	it('leaves the land out under the floors of a model laid in of a Ground grid', async function () {
		var ready = null;
		var component = Elemenx.Component(unique('InsertCutHost'), {$Template: '<div style="width: 320px; height: 200px"><Scene Paused="true" Quality="low" Labels="false" (ready)="Ready"></Scene></div>', Ready: function (space) {
			ready = space;
		}})();
		var options = Object.assign({}, GROUND, {Sketch: {Layers: [Elemenx.Service('SceneLocations').Insert({Model: 'boulder', Size: 40, Extent: [40, 40], Ground: {Side: 3, Radius: 30, Heights: [0, 0, 0, 0, 0, 0, 0, 0, 0]}, GroundEdits: [{Mode: 'hide', Points: [[-22.5, -22.5]], Radius: 1.5}]}, 2)]}});
		var scene;
		var inner;
		var engine;
		var cut;
		var values;
		var now = 1000;

		owned.push(component);

		document.getElementById('mount').appendChild(component.$Element());

		await waitFor(function () {
			return ready;
		}, 30000);

		scene = ready;
		inner = scene.Scene();
		engine = scene.Engine();

		inner.Loop.Stop();

		scene.Add('ground', {ID: 'land', World: Elemenx.Service('SceneWorld').Library(options)});

		await waitFor(function () {
			inner.Rest = 0;

			engine.Frame(now += 33);

			return inner.Ground && inner.Ground.Insert && inner.Objects['land-insert'];
		}, 60000);

		cut = inner.Ground.Field.Inserted.Cut;
		values = engine.InsertCut(inner.Ground.Field);

		/* Its middle left out (the top of the boulder over the ground under it), none of it past the outline (20 m round). */
		expect(cut.Half).toBeGreaterThan(20);
		expect(cut.Data[Math.floor(cut.Side / 2) * cut.Side + Math.floor(cut.Side / 2)]).toBe(255);
		expect(cut.Data[Math.floor(cut.Side / 2) * cut.Side + 1]).toBe(0);
		/* Hidden by hand (hide of its GroundEdits): there too, past the corner of its outline where the boulder is not; the corner beside it not. */
		expect(cut.Data[Math.floor((-22.5 + cut.Half) / (2 * cut.Half / cut.Side)) * cut.Side + Math.floor((-22.5 + cut.Half) / (2 * cut.Half / cut.Side))]).toBe(255);
		expect(cut.Data[Math.floor((-22.5 + cut.Half) / (2 * cut.Half / cut.Side)) * cut.Side + Math.floor((22.5 + cut.Half) / (2 * cut.Half / cut.Side))]).toBe(0);
		expect(values.uInsertBox).toEqual([0, 0, cut.Half, 1]);
		expect(values.uInsertMask).toBe(cut.Texture);
		/* A field of no model laid in: none. */
		expect(engine.InsertCut({}).uInsertBox).toEqual([0, 0, 0, 0]);

		/*
		 * Its sketch changed (one more hide of its GroundEdits, at the corner beside): the model laid again into the field made
		 * anew, its cut as the Edits now leave it, the mask before let go. Regression: the new field had none of it, the model
		 * never laid again, the land drawn through its floors, nothing sown under it any more.
		 */
		var before = inner.Ground.Field;
		var at = Math.floor((-22.5 + cut.Half) / (2 * cut.Half / cut.Side)) * cut.Side + Math.floor((22.5 + cut.Half) / (2 * cut.Half / cut.Side));

		scene.Change('land', {Traits: {Terrain: {World: Elemenx.Service('SceneWorld').Library(Object.assign({}, GROUND, {Sketch: {Layers: [Elemenx.Service('SceneLocations').Insert({Model: 'boulder', Size: 40, Extent: [40, 40], Ground: {Side: 3, Radius: 30, Heights: [0, 0, 0, 0, 0, 0, 0, 0, 0]}, GroundEdits: [{Mode: 'hide', Points: [[-22.5, -22.5]], Radius: 1.5}, {Mode: 'hide', Points: [[22.5, -22.5]], Radius: 1.5}]}, 2)]}}))}}});

		await waitFor(function () {
			inner.Rest = 0;

			engine.Frame(now += 33);

			return inner.Ground.Field !== before && inner.Ground.Field.Inserted;
		}, 60000);

		expect(cut.Texture).toBe(null);
		expect(inner.Ground.Field.Inserted.Cut.Data[at]).toBe(255);
		expect(inner.Ground.Field.Height(0, 0)).toBeGreaterThan(inner.Ground.Field.Inserted.Base + 2);

		scene.Remove('land');
	}, 120000);

	/*
	 * The model of a ground about to come (PrefetchGround: a location of a model on the way down) fetched with no veil, so the
	 * ground does not wait for it under one when it comes. Regression: a veil of 10 s as Blood Gulch was entered, and one of
	 * 30 s for the model of the location beside seen in the ring.
	 */
	it('fetches the model of a ground about to come with no veil', async function () {
		var ready = null;
		var component = Elemenx.Component(unique('PrefetchHost'), {$Template: '<div style="width: 320px; height: 200px"><Scene Paused="true" Quality="low" Labels="false" (ready)="Ready"><SceneObject ID="land" Kind="ground" Size="200" Height="2" Water="0" Seed="prefetch" /></Scene></div>', Ready: function (space) {
			ready = space;
		}})();
		var name = '/models/ahead-' + unique('model') + '.glb';
		var engine;
		var inner;
		var prepared = 0;
		var prepare;

		owned.push(component);

		document.getElementById('mount').appendChild(component.$Element());

		await waitFor(function () {
			return ready;
		}, 30000);

		inner = ready.Scene();
		engine = ready.Engine();

		inner.Loop.Stop();

		prepare = engine.Prepare;
		engine.Prepare = function () {
			prepared++;

			return prepare.apply(this, arguments);
		};

		engine.PrefetchGround(Elemenx.Service('SceneWorld').Library(Object.assign({}, GROUND, {Sketch: {Layers: [Elemenx.Service('SceneLocations').Insert({Model: name, Extent: [40, 40]}, 2)]}})), [0, 50, 0]);

		expect(inner.Fetching[name]).toBe(true);
		expect(prepared).toBe(0);

		engine.Prepare = prepare;
	}, 60000);

	it('makes a ground again only where its sketch changed: the same ground, its squares there made again, what stands there set on it again', async function () {
		var ready = null;
		var component = Elemenx.Component(unique('SketchHost'), {$Template: '<div style="width: 320px; height: 200px"><Scene Paused="true" Quality="low" Labels="false" (ready)="Ready"><SceneObject ID="land" Kind="ground" Size="600" Height="4" Water="0" Scale="300" Ridges="0" Seed="sketch" /></Scene></div>', Ready: function (space) {
			ready = space;
		}})();
		var scene;
		var inner;
		var engine;
		var ground;
		var near;
		var far;
		var before;
		var now = 1000;

		owned.push(component);

		document.getElementById('mount').appendChild(component.$Element());

		/* Up to a minute for each wait (Regression: 20 s were not enough for the workers of the ground under the load of the whole suite). */
		await waitFor(function () {
			return ready;
		}, 30000);

		scene = ready;
		inner = scene.Scene();
		engine = scene.Engine();

		inner.Loop.Stop();

		scene.Add('unit', {ID: 'post', X: 10, Y: 0});
		scene.SetViewpoint({Target: [0, 2, 0], Yaw: 0, Pitch: 0.7, Distance: 60});

		await waitFor(function () {
			inner.Rest = 0;

			engine.Frame(now += 33);

			return Elemenx.Service('SceneTerrainGenerator').Work().Waiting() === 0 && Object.keys(inner.Ground.Nodes).length > 8;
		}, 60000);


		ground = inner.Ground;
		near = Object.keys(ground.Nodes).filter(function (key) {
			var node = ground.Nodes[key];

			return node.Size <= 75 && Math.abs(node.Center[0]) < node.Size && Math.abs(node.Center[2]) < node.Size;
		});
		far = Object.keys(ground.Nodes).filter(function (key) {
			var node = ground.Nodes[key];

			return node.Size <= 75 && Math.abs(node.Center[0] - 150) < 40;
		});
		before = {};

		Object.keys(ground.Nodes).forEach(function (key) {
			before[key] = ground.Nodes[key];
		});

		/*
		 * Regression: two changes before the squares of the first came (a mountain, then a river in the editor) left the squares
		 * asked for the first let go and never asked again: drawn as they were for good.
		 */
		scene.Change('land', {World: Elemenx.Service('SceneWorld').Library(Object.assign({}, GROUND, {Sketch: sketch([{ID: 'hill', Type: 'raise', Points: [[10, 0]], Radius: 12, Amount: 3}])}))});

		inner.Rest = 0;

		engine.Frame(now += 33);

		scene.Change('land', {World: Elemenx.Service('SceneWorld').Library(Object.assign({}, GROUND, {Sketch: sketch([{ID: 'hill', Type: 'raise', Points: [[10, 0]], Radius: 12, Amount: 6}])}))});

		inner.Rest = 0;

		engine.Frame(now += 33);

		/* The same ground, its field the sketched one, the squares under the hill made again, those far from it not. */
		expect(inner.Ground).toBe(ground);
		expect(inner.Ground.Field.Height(10, 0) - terrain.Flat(GROUND).Height(10, 0)).toBeCloseTo(6, 4);
		expect(near.length).toBeGreaterThan(0);
		expect(far.length).toBeGreaterThan(0);
		expect(far.every(function (key) {
			return ground.Nodes[key] && !ground.Nodes[key].Stale;
		})).toBe(true);
		expect(near.some(function (key) {
			return ground.Nodes[key] && ground.Nodes[key].Stale;
		})).toBe(true);

		await waitFor(function () {
			inner.Rest = 0;

			engine.Frame(now += 33);

			return near.every(function (key) {
				return !ground.Nodes[key] || !ground.Nodes[key].Stale;
			}) && Elemenx.Service('SceneTerrainGenerator').Work().Waiting() === 0;
		}, 60000);

		/* What is drawn now is of the new sketch, the square under the hill among it. */
		await waitFor(function () {
			var drawn = Object.keys(ground.Nodes).map(function (key) {
				return ground.Nodes[key];
			}).filter(function (node) {
				return node.Used === ground.Frame;
			});

			inner.Rest = 0;

			engine.Frame(now += 33);

			return drawn.length && drawn.every(function (node) {
				return !node.Stale;
			}) && drawn.some(function (node) {
				return Math.abs(node.Center[0] - 10) <= node.Size / 2 && Math.abs(node.Center[2]) <= node.Size / 2;
			});
		}, 60000);

		/* The squares far from the hill are the very ones they were; those under it, still drawn, new ones. */
		expect(far.every(function (key) {
			return ground.Nodes[key] === before[key];
		})).toBe(true);
		expect(near.filter(function (key) {
			return ground.Nodes[key];
		}).every(function (key) {
			return ground.Nodes[key] !== before[key];
		})).toBe(true);

		/* A change under all the view at once: more squares than the workers take in a frame, every one made again. */
		scene.Change('land', {World: Elemenx.Service('SceneWorld').Library(Object.assign({}, GROUND, {Sketch: sketch([{ID: 'hill', Type: 'raise', Points: [[10, 0]], Radius: 12, Amount: 6}, {ID: 'wide', Type: 'plateau', Points: [[-200, -200], [200, -200], [200, 200], [-200, 200]], Height: 1, Edge: 20}])}))});

		await waitFor(function () {
			var drawn = Object.keys(ground.Nodes).map(function (key) {
				return ground.Nodes[key];
			}).filter(function (node) {
				return node.Used === ground.Frame;
			});

			inner.Rest = 0;

			engine.Frame(now += 33);

			return drawn.length > 8 && drawn.every(function (node) {
				return !node.Stale;
			});
		}, 30000);

		scene.Change('land', {World: Elemenx.Service('SceneWorld').Library(Object.assign({}, GROUND, {Sketch: sketch([{ID: 'hill', Type: 'raise', Points: [[10, 0]], Radius: 12, Amount: 6}])}))});

		await waitFor(function () {
			inner.Rest = 0;

			engine.Frame(now += 33);

			return Elemenx.Service('SceneTerrainGenerator').Work().Waiting() === 0 && inner.Objects.post.World[1] > 4;
		}, 30000);

		/* What stands on the hill stands on it now. */
		expect(inner.Objects.post.World[1]).toBeCloseTo(inner.Ground.Field.Height(10, 0), 3);

		/* A river: its water drawn by the program of the sea, though this ground has no sea; gone with it. */
		var draw = engine.Renderer.Draw;
		var mesh = engine.Renderer.Mesh;
		var sea = 0;
		var flowing = null;
		var geometry = null;

		expect(inner.Ground.WaterMesh).toBe(null);

		scene.Change('land', {World: Elemenx.Service('SceneWorld').Library(Object.assign({}, GROUND, {Sketch: sketch([{ID: 'w', Type: 'river', Points: [[-40, 20], [0, 20], [40, 20]], Width: 6, Depth: 2, Flow: 0}, {ID: 'f', Type: 'river', Points: [[-40, -60], [-40, -20]], Width: 6, Depth: 2, Flow: 3}])}))});

		engine.Renderer.Draw = function (made, program, uniforms) {
			if (made === inner.Ground.WaterMesh) {
				sea++;
				flowing = uniforms.uFlow;
			}

			return draw.apply(this, arguments);
		};

		/* The geometry of the water: the way each point runs and its speed in its color. */
		engine.Renderer.Mesh = function (made) {
			if (made && made.Colors && made.UVs && !geometry && made.Normals[1] === 1)
				geometry = made;

			return mesh.apply(this, arguments);
		};

		try {
			inner.Rest = 0;

			engine.Frame(now += 33);
		}
		finally {
			engine.Renderer.Draw = draw;
			engine.Renderer.Mesh = mesh;
		}

		expect(inner.Ground.WaterMesh).not.toBe(null);
		expect(sea).toBe(1);
		expect(flowing).toBe(1);

		/* Down the river from its first point: +X along the level one at its slowest; +Z along the one of a Flow, at its speed. */
		var ways = [];
		var i;

		for (i = 0; i < geometry.Colors.length; i += 3)
			ways.push(geometry.Colors.slice(i, i + 3).map(function (value) {
				return Math.round(value * 100) / 100;
			}).join(','));

		/* The one of a Flow at its speed; the other by the fall of its bed, from 0.8 to 4 metres a second. */
		expect(ways.filter(function (way) {
			return way.indexOf('0,1,') === 0;
		}).every(function (way) {
			return way === '0,1,3';
		})).toBe(true);
		expect(ways.filter(function (way) {
			return way.indexOf('1,0,') === 0;
		}).every(function (way) {
			var speed = Number(way.split(',')[2]);

			return speed >= 0.8 && speed <= 4;
		})).toBe(true);
		expect(ways.every(function (way) {
			return way.indexOf('0,1,') === 0 || way.indexOf('1,0,') === 0;
		})).toBe(true);
		expect(ways.some(function (way) {
			return way.indexOf('1,0,') === 0;
		})).toBe(true);

		scene.Change('land', {World: Elemenx.Service('SceneWorld').Library(Object.assign({}, GROUND, {Sketch: null}))});

		inner.Rest = 0;

		engine.Frame(now += 33);

		expect(inner.Ground.WaterMesh).toBe(null);
	}, 240000);
});
