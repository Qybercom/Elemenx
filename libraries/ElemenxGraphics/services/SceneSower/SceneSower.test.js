import { beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';

var sower;

/* A ground of a sketch: a forest, a fence, a clearing and a road; and the rules a Scatter gives of it. */
function world () {
	var options = {Size: 400, Height: 20, Water: 0, Scale: 200, Ridges: 0.1, Rock: false, Snow: false, Seed: 'sower', Sketch: {Layers: [{ID: 'l', Visible: true, Strength: 1, Items: [
		{ID: 'woods', Type: 'forest', Points: [[-150, -150], [0, -150], [0, 0], [-150, 0]], Strength: 1},
		{ID: 'glade', Type: 'clearing', Points: [[-90, -90], [-60, -90], [-60, -60], [-90, -60]], Strength: 1},
		{ID: 'way', Type: 'road', Points: [[-200, 20], [200, 20]], Width: 6, Strength: 1}
	]}]}};
	var rules = [
		{ID: 'groves', Shapes: ['oak', 'birch', 'bush'], Density: 0.8, Cover: 0.45, Patch: 40, MaxSlope: 0.25},
		{ID: 'sketch-woods', Seed: 'woods', Shapes: ['pine', 'oak'], Density: 2.5, Clumps: 0.3, Passability: 0.6, Cover: 1, MinHeight: 0.2, MaxSlope: 0.6, Area: options.Sketch.Layers[0].Items[0].Points},
		{ID: 'sketch-fence', Seed: 'fence', Shapes: ['fence'], Spacing: 2, Passability: 0, Fit: true, Cover: 1, MinHeight: 0.2, MaxSlope: 2, Line: [[0, 60], [150, 60]]}
	];
	var models = {};

	['oak', 'birch', 'bush', 'pine', 'fence'].forEach(function (name) {
		var keys = [];
		var v;

		for (v = 0; v < 16; v++)
			keys.push(name + '~' + (v % 3));

		models[name] = {Size: name === 'fence' ? 2 : 6, Keys: keys};
	});

	return {Options: options, Rules: rules, Models: models, Free: {Areas: [[[-90, -90], [-60, -90], [-60, -60], [-90, -60]]], Lines: [{Points: [[-200, 20], [200, 20]], Reach: 4}]}};
}

function job (given, field) {
	return {Key: 'sower-test', Options: field ? null : given.Options, Field: field || null, Roads: null, Kept: ['-10:-10'], Rules: given.Rules, Free: given.Free, Models: given.Models, Size: 48, Squares: [{X: -144, Z: -144}, {X: -96, Z: -96}, {X: 0, Z: 48}, {X: 144, Z: 144}]};
}

/* What a job sowed, as plain numbers: the same in a worker and in the page. */
function plain (result) {
	return {Things: result.Things, Blocked: result.Blocked.slice().sort(), Squares: result.Squares.map(function (square) {
		var lists = {};

		Object.keys(square.Lists).sort().forEach(function (key) {
			lists[key] = {Count: square.Lists[key].Count, Places: Array.from(square.Lists[key].Places), Extra: Array.from(square.Lists[key].Extra)};
		});

		return {X: square.X, Z: square.Z, Center: square.Center, Lists: lists};
	})};
}

describe('Contract: SceneSower, what a Scatter sows, in workers', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneSower', 'service:SceneTerrainGenerator', 'service:SceneBiomes', 'service:Blueprints', 'service:Workers', 'service:Math']);

		sower = Elemenx.Service('SceneSower');
	});

	/* Regression: one ground kept, each job of another key (the ground of the scene and the cells round it) made its own again. */
	it('keeps the grounds of the last keys asked, a job of a key asked before taking its ground as it was', function () {
		var given = world();
		var field = Elemenx.Service('SceneTerrainGenerator').Field('Flat', given.Options);
		var first = sower.Ground(Object.assign({}, job(given, field), {Key: 'kept-a'}));
		var other = sower.Ground(Object.assign({}, job(given, field), {Key: 'kept-b'}));

		expect(other).not.toBe(first);
		expect(sower.Ground(Object.assign({}, job(given, field), {Key: 'kept-a'}))).toBe(first);
		expect(sower.Ground(Object.assign({}, job(given, field), {Key: 'kept-b'}))).toBe(other);
	});

	/*
	 * A model laid into the ground (Surface: the top of it where it covers the land, SceneSower.Surfaced): what is sown there
	 * stands on its top, in a worker as in the page; past what it covers, on the ground. Regression: the plants of a model
	 * laid in stood on the ground lowered under it, out of sight.
	 */
	it('sows on the top of a model laid into the ground where it covers it, on the ground past it; a Fixed thing by its Scale', function () {
		var given = world();
		var field = Elemenx.Service('SceneTerrainGenerator').Field('Flat', given.Options);
		var top = new Float32Array(100 * 100);
		var rule = {ID: 'sketch-insert/bushes', Cover: 1, Fixed: [{X: -20, Z: -20, Model: 'bush', Scale: 0.5}, {X: 20, Z: -20, Model: 'bush'}]};
		var result;
		var places = [];
		var surfaced;
		var i;

		/* Its top 37 m high where x < 0, none where x >= 0. */
		for (i = 0; i < top.length; i++)
			top[i] = i % 100 < 50 ? 37 : NaN;

		result = sower.Sow({Key: 'sower-surface', Options: given.Options, Field: null, Roads: null, Kept: [], Rules: [rule], Free: {Areas: [], Lines: []}, Models: given.Models, Size: 48, Surface: {X: 0, Z: 0, Half: 50, Side: 100, Top: top}, Squares: [{X: -48, Z: -48}, {X: 0, Z: -48}]});

		result.Squares.forEach(function (square) {
			Object.keys(square.Lists).forEach(function (key) {
				for (i = 0; i < square.Lists[key].Places.length; i += 4)
					places.push(Array.from(square.Lists[key].Places.subarray(i, i + 4)));
			});
		});

		places.sort(function (one, other) {
			return one[0] - other[0];
		});

		expect(places.length).toBe(2);
		expect(places[0][1]).toBeCloseTo(37 - 0.05, 4);
		expect(places[0][3]).toBeCloseTo(3, 4);
		expect(places[1][1]).toBeCloseTo(field.Height(20, -20) - 0.05, 4);
		expect(places[1][3]).toBeCloseTo(6, 4);

		/* Its Height and Slope: of the top where it covers the land (level there), of the ground elsewhere. */
		surfaced = sower.Surfaced(field, {X: 0, Z: 0, Half: 50, Side: 100, Top: top});

		expect(surfaced.Height(-20, 10)).toBeCloseTo(37, 4);
		expect(surfaced.Slope(-20, 10)).toBeCloseTo(0, 4);
		expect(surfaced.Height(20, 10)).toBe(field.Height(20, 10));
		expect(surfaced.Height(-120, 10)).toBe(field.Height(-120, 10));
	});

	it('sows by the rules: the things of each model in their squares, none where the sketch keeps the ground free, the way stopped where they stand', function () {
		var given = world();
		var result = sower.Sow(job(given, Elemenx.Service('SceneTerrainGenerator').Field('Flat', given.Options)));
		var woods = result.Squares[0].Lists;
		var glade = result.Squares[1];
		var fence = result.Squares[2].Lists;
		var inside;

		expect(result.Things).toBeGreaterThan(50);
		expect(Object.keys(woods).some(function (key) {
			return key.indexOf('pine') === 0;
		})).toBe(true);

		/* Nothing in the clearing. */
		inside = Object.keys(glade.Lists).some(function (key) {
			var places = glade.Lists[key].Places;
			var i;

			for (i = 0; i < places.length; i += 4) {
				if (places[i] > -90 && places[i] < -60 && places[i + 2] > -90 && places[i + 2] < -60) return true;
			}

			return false;
		});

		expect(inside).toBe(false);

		/* The fence a piece every 2 metres along its line, each as long as the step. */
		expect(fence['fence~0'] || fence['fence~1'] || fence['fence~2']).toBeTruthy();
		expect(Object.keys(fence).filter(function (key) {
			return key.indexOf('fence') === 0;
		}).reduce(function (sum, key) {
			return sum + fence[key].Count;
		}, 0)).toBe(24);
		expect(result.Blocked.length).toBeGreaterThan(0);
	});

	/*
	 * What grows wild (a rule of a land: Biome) keeps off where Wild keeps the ground free (the fields of a settlement of a
	 * planet, its rivers), what a sketch places there all the same. Regression: the trees sown near stood where the ground
	 * far off showed the fields of a village.
	 */
	it('keeps what grows wild off the ground Wild keeps free, what a sketch places there all the same', function () {
		var keep = sower.Keeping({Areas: [], Lines: [], Wild: {Areas: [[[0, 0], [40, 0], [40, 40], [0, 40]]], Lines: [{Points: [[100, 0], [100, 40]], Reach: 5}]}}, {X: 0, Z: 0}, 48);
		var none = sower.Keeping({Areas: [], Lines: []}, {X: 0, Z: 0}, 48);

		expect(sower.Free({Biome: 'rainforest'}, 20, 20, keep)).toBe(false);
		expect(sower.Free({Biome: 'rainforest'}, 98, 20, sower.Keeping({Wild: {Areas: [], Lines: [{Points: [[100, 0], [100, 40]], Reach: 5}]}}, {X: 96, Z: 0}, 48))).toBe(false);
		expect(sower.Free({Biome: 'rainforest'}, 60, 20, keep)).toBe(true);
		expect(sower.Free({ID: 'sketch-garden'}, 20, 20, keep)).toBe(true);
		expect(sower.Free({Biome: 'rainforest'}, 20, 20, none)).toBe(true);
	});

	/*
	 * A tree stands on its roots: where the ground slopes it is a little into it, as far as its roots reach (a twentieth of
	 * its size, 0.6 m at most), so none of them hangs over the ground below it; on level ground as it was, a fence too.
	 */
	/* The land of a place kept for its places asked again, no more than so many: the same land asked again, kept or not. */
	it('keeps the lands of the places it sowed no more than twenty thousand, the same land of a place kept or not', function () {
		var asked = 0;
		var ground = {Field: {Biome: function (x, z) {
			asked++;

			return {List: x % 2 ? [{Name: 'forest', Weight: 1}] : [{Name: 'grassland', Weight: 0.5}, {Name: 'forest', Weight: 0.5}]};
		}}};
		var first = [];
		var i;

		for (i = 0; i < 50; i++)
			first.push(sower.Land(ground, [i * 3.25, i * 1.5]));

		expect(sower.Land(ground, [3.25, 1.5])).toBe(first[1]);
		expect(asked).toBe(50);

		for (i = 0; i < 45000; i++)
			sower.Land(ground, [1000 + i * 0.5, 7]);

		expect(Object.keys(ground.Lands).length).toBeLessThanOrEqual(20000);

		for (i = 0; i < 50; i++)
			expect(sower.Land(ground, [i * 3.25, i * 1.5])).toBe(first[i]);
	});

	it('sows a rule Under on the floor and the roof of a tunnel under a hill, none on the hill over it nor under the sky', function () {
		var options = {Size: 400, Height: 40, Water: 0, Seed: 'hill', Scale: 90, Carves: [{Type: 'tunnel', Points: [[-60, 0, 3], [60, 0, 3]], Radius: 3, Flat: 0.5}]};
		var field = Elemenx.Service('SceneTerrainGenerator').Field('Flat', options);
		var models = {stalactite: {Size: 2, Keys: ['stalactite~0']}, stalagmite: {Size: 1.5, Keys: ['stalagmite~0']}};
		var rules = [{ID: 'roof', Shapes: ['stalactite'], Under: 'ceiling', Density: 40, Blocks: false}, {ID: 'floor', Shapes: ['stalagmite'], Under: 'floor', Density: 40, Blocks: false}];
		var result = sower.Sow({Key: 'sower-under', Field: field, Rules: rules, Models: models, Size: 48, Squares: [{X: -24, Z: -24}, {X: 120, Z: 120}]});
		var heights = {stalactite: [], stalagmite: []};

		result.Squares.forEach(function (square) {
			Object.keys(square.Lists).forEach(function (key) {
				var places = square.Lists[key].Places;
				var i;

				for (i = 0; i < places.length; i += 4) {
					heights[key.split('~')[0]].push(places[i + 1]);

					/* In the tunnel, across it no farther than its width. */
					expect(Math.abs(places[i + 2])).toBeLessThan(3.2);
				}
			});
		});

		/*
		 * Its floor 0.7 of 3 under its axis at 3 (up its round sides by the walls), its roof up to 3 over it: things on each,
		 * the hill over it at more than 9.
		 */
		expect(heights.stalagmite.length).toBeGreaterThan(5);
		expect(heights.stalactite.length).toBeGreaterThan(5);

		heights.stalagmite.forEach(function (y) {
			expect(y).toBeGreaterThan(0.4);
			expect(y).toBeLessThan(3);
		});
		heights.stalactite.forEach(function (y) {
			expect(y).toBeGreaterThan(3.5);
			expect(y).toBeLessThan(6.5);
		});

		/* Out under the sky nothing of them. */
		expect(result.Squares[1].Lists).toEqual({});
	});

	it('sets a tree a little into the ground where it slopes, as far as its roots reach; level ground and a line as they were', function () {
		var given = world();
		var field = Elemenx.Service('SceneTerrainGenerator').Field('Flat', given.Options);
		var result = sower.Sow(job(given, field));
		var checked = 0;

		result.Squares.forEach(function (square) {
			Object.keys(square.Lists).forEach(function (key) {
				var places = square.Lists[key].Places;
				var i;

				for (i = 0; i < places.length; i += 4) {
					var ground = field.Height(places[i], places[i + 2]) - 0.05;
					var sunk = key.indexOf('fence') === 0 ? 0 : Math.min(0.6, field.Slope(places[i], places[i + 2]) * places[i + 3] * 0.06);

					expect(places[i + 1]).toBeCloseTo(ground - sunk, 4);

					if (sunk > 0.002)
						checked++;
				}
			});
		});

		expect(checked).toBeGreaterThan(5);
	});

	it('sows the same things in a worker as in the page, the field made there of its options, the context shared once', async function () {
		var given = world();
		var here = plain(sower.Sow(job(given, Elemenx.Service('SceneTerrainGenerator').Field('Flat', given.Options))));
		var pool = sower.Work();
		var there;

		expect(pool.Inline()).toBe(false);

		there = await new Promise(function (done, failed) {
			pool.Share('sow:test', job(given, null));

			pool.Run('SceneSower', 'Sow', [{Context: 'sow:test', Squares: job(given, null).Squares}], function (error, result) {
				if (error) failed(error);
				else done(result);
			});
		});

		expect(there.Squares[0].Lists[Object.keys(there.Squares[0].Lists)[0]].Places instanceof Float32Array).toBe(true);
		expect(plain(there)).toEqual(here);
	});

	it('sows the rules of a land by its climate only in that land, mingled where lands meet, the same in a worker', async function () {
		var options = {Size: 1200, Height: 60, Water: 0.2, Seed: 'two lands', Biomes: [{Biome: 'hot', Climate: {Temperature: [0.5, null]}}, {Biome: 'cold', Climate: {Temperature: [null, 0.5]}}]};
		var field = Elemenx.Service('SceneTerrainGenerator').Field('Flat', options);
		var squares = [];
		var given;
		var here;
		var there;
		var pool = sower.Work();
		var seen = {palm: 0, pine: 0};
		var x;
		var z;

		for (x = -576; x < 576; x += 96) {
			for (z = -576; z < 576; z += 96)
				squares.push({X: x, Z: z});
		}

		given = {Key: 'sower-lands', Options: options, Field: null, Roads: null, Kept: [], Free: {Areas: [], Lines: []}, Size: 48, Squares: squares, Models: {palm: {Size: 6, Keys: ['palm~0']}, pine: {Size: 6, Keys: ['pine~0']}}, Rules: [
			{ID: 'land-hot-0', Biome: 'hot', Shapes: ['palm'], Density: 0.6, MinHeight: 0, MaxSlope: 2},
			{ID: 'land-cold-0', Biome: 'cold', Shapes: ['pine'], Density: 0.6, MinHeight: 0, MaxSlope: 2}
		]};
		here = sower.Sow(Object.assign({}, given, {Options: null, Field: field}));

		here.Squares.forEach(function (square) {
			Object.keys(square.Lists).forEach(function (key) {
				var places = square.Lists[key].Places;
				var name = key.split('~')[0];
				var i;

				for (i = 0; i < places.length; i += 4) {
					var lands = field.Biome(places[i], places[i + 2]).List.map(function (land) {
						return land.Name;
					});

					seen[name]++;

					expect(lands).toContain(name === 'palm' ? 'hot' : 'cold');
				}
			});
		});

		expect(seen.palm).toBeGreaterThan(20);
		expect(seen.pine).toBeGreaterThan(20);

		there = await new Promise(function (done, failed) {
			pool.Run('SceneSower', 'Sow', [Object.assign({}, given, {Options: field.Options})], function (error, result) {
				if (error) failed(error);
				else done(result);
			});
		});

		expect(plain(there)).toEqual(plain(here));
	});

	it('sows a rule of a graph: its library graph the very same things as the rule, a graph of its own its sizes, turns and shapes, in a worker too', async function () {
		var blueprints = Elemenx.Service('Blueprints');
		var given = world();
		var field = Elemenx.Service('SceneTerrainGenerator').Field('Flat', given.Options);
		var rules = [
			{ID: 'groves', Shapes: ['oak', 'birch', 'bush'], Density: 0.8, Cover: 0.45, Patch: 40, MaxSlope: 0.25},
			{ID: 'thick', Seed: 'thick', Shapes: ['pine', 'oak'], Density: 2.5, Clumps: 0.6, Patch: 30, MinHeight: 0.2, MaxHeight: 15, MaxSlope: 0.6}
		];
		var drawn = sower.Compile(rules.map(function (rule) {
			return Object.assign({}, rule, {Graph: sower.LibraryScatter(rule)});
		}));
		var plainJob = Object.assign({}, job(given, field), {Rules: rules});
		var graphJob = Object.assign({}, job(given, field), {Rules: drawn});
		var own = blueprints.Create('generator', {name: 'Own'});
		var wet = blueprints.Add(own, 'Input', {properties: {Name: 'Moisture'}});
		var big = blueprints.Add(own, 'Number', {properties: {Value: 2.5}});
		var quarter = blueprints.Add(own, 'Number', {properties: {Value: 0.25}});
		var one = blueprints.Add(own, 'Number', {properties: {Value: 1}});
		var test = blueprints.Add(own, 'Compare', {properties: {Operator: '>='}});
		var results = ['Grow', 'Size', 'Turn', 'Shape'].map(function (key) {
			return blueprints.Add(own, 'Result', {properties: {Key: key}});
		});
		var mine;
		var sown;
		var there;

		expect(drawn[0].Source).toBeTruthy();
		expect(drawn[0].Graph).toBeUndefined();
		expect(plain(sower.Sow(graphJob))).toEqual(plain(sower.Sow(plainJob)));

		/* Grows where it is wet enough, twice and a half as large, turned a quarter of a radian, all of its second shape. */
		blueprints.Link(own, [wet.id, 'Value'], [test.id, 'A']);
		blueprints.Link(own, [quarter.id, 'Value'], [test.id, 'B']);
		blueprints.Link(own, [test.id, 'Out'], [results[0].id, 'Value']);
		blueprints.Link(own, [big.id, 'Value'], [results[1].id, 'Value']);
		blueprints.Link(own, [quarter.id, 'Value'], [results[2].id, 'Value']);
		blueprints.Link(own, [one.id, 'Value'], [results[3].id, 'Value']);

		mine = sower.Compile([{ID: 'mine', Shapes: ['pine', 'oak'], Density: 1.5, Graph: own}]);
		sown = sower.Sow(Object.assign({}, job(given, field), {Rules: mine}));

		expect(sown.Things).toBeGreaterThan(10);

		sown.Squares.forEach(function (square) {
			Object.keys(square.Lists).forEach(function (key) {
				var list = square.Lists[key];
				var i;

				expect(key.indexOf('oak')).toBe(0);

				for (i = 0; i < list.Count; i++) {
					expect(list.Places[i * 4 + 3]).toBeCloseTo(6 * 2.5, 4);
					expect(list.Extra[i * 4]).toBeCloseTo(0.25, 6);
					expect(field.Climate(list.Places[i * 4], list.Places[i * 4 + 2]).Moisture).toBeGreaterThanOrEqual(0.25);
				}
			});
		});

		there = await new Promise(function (done, failed) {
			sower.Work().Run('SceneSower', 'Sow', [Object.assign({}, job(given, null), {Rules: mine})], function (error, result) {
				if (error) failed(error);
				else done(result);
			});
		});

		expect(plain(there)).toEqual(plain(sown));
	});

	/* Regression: the height, the slope, the cover and the clumps of a rule of no graph were written out again in Chance beside its library graph. */
	it('sows a rule of no graph by its library graph only: Compile gives it its code, Chance has no tests of its own', function () {
		var given = world();
		var field = Elemenx.Service('SceneTerrainGenerator').Field('Flat', given.Options);
		var rule = {ID: 'groves', Shapes: ['oak'], Density: 0.8, Cover: 0.45, Patch: 40, MaxSlope: 0.25};
		var made = sower.Compile([rule, {ID: 'cave', Shapes: ['rock'], Under: 'floor'}]);
		var ground = sower.Ground(Object.assign({}, job(given, field), {Rules: [rule]}));
		var keep = {Areas: [], Lines: []};

		expect(made[0].Source).toBeTruthy();
		expect(made[0].Graph).toBeUndefined();
		expect(made[1].Source).toBeUndefined();
		expect(sower.Chance(made[0], [-140, -100], ground, null, keep)).toBe(field.Height(-140, -100));
		expect(function () {
			sower.Chance(rule, [-140, -100], ground, null, keep);
		}).toThrow('a rule is sown as Compile made it in the page');

		/*
		 * The same numbers again: the very source, its graph not read again (Regression: each rule of a location read and
		 * hashed its graph again as the ship came in, more than a second of the page).
		 */
		var blueprints = Elemenx.Service('Blueprints');
		var read = blueprints.Read;
		var reads = 0;

		blueprints.Read = function () {
			reads++;

			return read.apply(this, arguments);
		};

		try {
			expect(sower.Compile([Object.assign({}, rule, {Shapes: ['birch']})])[0].Source).toBe(made[0].Source);
		}
		finally {
			blueprints.Read = read;
		}

		expect(reads).toBe(0);
		expect(sower.Compile([Object.assign({}, rule, {Cover: 0.5})])[0].Source).not.toBe(made[0].Source);

		/*
		 * A Cover of 1 and no clumps: its seed tells nothing (only the noise of its patches and clumps is of it), one source for
		 * every seed. Made apart, rules of two seeds grow the very same things; of a Cover under 1 they do not.
		 */
		function grows (values) {
			var compiled;

			sower.Compiled = {};
			compiled = sower.Compile([Object.assign({ID: 'line', Shapes: ['lamp'], MinHeight: -1000, MaxSlope: 2}, values)])[0];

			return Array.from({length: 200}, function (none, index) {
				var place = [-180 + (index % 20) * 18, -180 + Math.floor(index / 20) * 36];

				return sower.Grown(compiled, place, field.Height(place[0], place[1]), field).Grow;
			});
		}

		expect(grows({Seed: 'a', Cover: 1})).toEqual(grows({Seed: 'b', Cover: 1}));
		expect(grows({Seed: 'a', Cover: 0.5})).not.toEqual(grows({Seed: 'b', Cover: 0.5}));

		sower.Compiled = {};

		expect(sower.Compile([{ID: 'a', Cover: 1}])[0].Source).toBe(sower.Compile([{ID: 'b', Cover: 1}])[0].Source);
		expect(sower.Compile([{ID: 'a', Cover: 0.5}])[0].Source).not.toBe(sower.Compile([{ID: 'b', Cover: 0.5}])[0].Source);
	});

	/* Regression: a line of short pieces (the way of a road, a point every 2 m) had nothing on it when its step was longer than a piece. */
	/* Regression: a large rock stood by a street, its center off it and half of it over the sidewalk. */
	it('keeps the whole of a large thing off a road, not only its place', function () {
		var given = world();
		var result;
		var count = 0;

		given.Rules = [{ID: 'boulders', Shapes: ['rock'], Density: 6, Size: [1, 1], MaxSlope: 1}];
		given.Models = {rock: {Size: 8, Keys: ['rock~0']}};
		result = sower.Sow(Object.assign(job(given, Elemenx.Service('SceneTerrainGenerator').Field('Flat', given.Options)), {Squares: [{X: -48, Z: 0}, {X: 0, Z: 0}, {X: 48, Z: 0}]}));

		result.Squares.forEach(function (square) {
			Object.keys(square.Lists).forEach(function (key) {
				var places = square.Lists[key].Places;
				var i;

				for (i = 0; i < places.length; i += 4) {
					count++;

					expect(Math.abs(places[i + 2] - 20)).toBeGreaterThanOrEqual(4 + places[i + 3] / 2 - 0.01);
				}
			});
		});

		expect(count).toBeGreaterThan(5);
	});

	it('places the things of a line every step of it, whatever its pieces, the same from its start in every square', function () {
		var line = [];
		var rule;
		var all = [];
		var x;

		for (x = 0; x <= 200; x += 2)
			line.push([x, 10 + Math.sin(x / 30) * 5]);

		rule = {Line: line, Spacing: 28};

		[0, 48, 96, 144, 192].forEach(function (from) {
			[-48, 0].forEach(function (z) {
				all = all.concat(sower.Places(rule, {X: from, Z: z}, function (a) {
					return a;
				}, 48));
			});
		});

		expect(all.length).toBe(7);

		all.sort(function (a, b) {
			return a[0] - b[0];
		}).forEach(function (place, index) {
			if (index)
				expect(Math.abs(place[0] - all[index - 1][0])).toBeGreaterThan(25);
		});

		expect(all[0][0]).toBeCloseTo(13.9, 0);
	});
});
