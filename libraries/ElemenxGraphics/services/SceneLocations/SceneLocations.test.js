import { beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';

var locations;
var planets;

describe('Contract: SceneLocations, the locations of a planet: cells of its surface, their neighbours and passages', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneLocations', 'service:ScenePlanet', 'service:SceneWorld', 'service:SceneTerrainGenerator', 'service:SceneBiomes', 'service:SceneSower', 'service:SceneRoads', 'service:Workers']);

		locations = Elemenx.Service('SceneLocations');
		planets = Elemenx.Service('ScenePlanet');
	});

	it('finds the location of a point, its place, its sides and its World: the ground of the planet there', function () {
		var planet = {Seed: 'map', Radius: 6371, LocationSize: 4, Ocean: 0.5};
		var id = locations.At(planet, 12.3, 45.6);
		var location = locations.Location(planet, id);
		var made = Elemenx.Service('SceneWorld').Make(location.World);
		var field = Elemenx.Service('SceneTerrainGenerator').Flat(made.Ground);
		var sample = planets.Planet(Object.assign({BiomeList: made.Ground.Planet.Options.BiomeList}, planet)).Sample(planets.Direction(location.Place.Latitude, location.Place.Longitude));

		expect(location.ID).toBe(id);
		expect(location.Kind).toBe('generated');
		expect(location.Told).toBe(false);
		expect(location.Sides.length).toBe(4);
		expect(location.Beyond).toBe('far');
		expect(made.Ground.Size).toBe(locations.Extent(location.Place));
		expect(made.Ground.Size).toBeGreaterThan(location.Place.Size + 400);
		expect(field.Height(0, 0)).toBeCloseTo(sample.Elevation, 6);

		/* The point is in it: the location of its middle is itself. */
		expect(locations.At(planet, location.Place.Latitude, location.Place.Longitude)).toBe(id);
	});

	/*
	 * A location of a model: its model laid into the ground of the planet there (an item insert of its sketch): its lowest
	 * point where its top meets the ground round it (InsertBase), the ground under it level under it (Low), round it going to
	 * the top of the model by each point of its outline (Levels), and farther by the points of its hull (HullLevels: of a
	 * convex line the ground does not step); nothing grown under it (a mask, after it). Regression: a location of a model was
	 * laid deeper or higher than the ground round it, boulders round it.
	 */
	it('lays the model of a location of a model into the ground of the planet, the ground round it meeting its edge', function () {
		var planet = {Seed: 'map', LocationSize: 4};
		var id = locations.At(planet, -20, 100);
		var outline = [[100, 0, 30], [40, 10, 10], [0, 50, 20], [-100, 0, 40], [0, -50, 20]];
		var told = locations.Tell(planet, id, {Kind: 'model', Model: 'places/gulch.glb', Size: 0.7, Turn: 90, Outline: outline});
		var location = locations.Location(told, id);
		var layer = location.World.blocks.filter(function (block) {
			return block.type === 'Sketch';
		})[0].properties.filter(function (one) {
			return one.key === 'Sketch';
		})[0].value.Layers.filter(function (one) {
			return one.ID === 'insert';
		})[0];
		var insert = layer.Items[0];
		var base = locations.InsertBase(told, id, locations.Location(planet, id).World, told.Locations[id]);
		var made;

		expect(layer.Items.map(function (item) {
			return item.Type;
		})).toEqual(['insert', 'mask']);
		expect(insert).toMatchObject({Model: 'places/gulch.glb', Size: 0.7, Turn: 90, Base: base, Low: Math.round((base - 3) * 100) / 100, Band: 120});
		/* Its outline turned by 90 degrees: x of the model to (cos, -sin), (100, 0) to (0, -100). */
		expect(insert.Points[0][0]).toBeCloseTo(0, 5);
		expect(insert.Points[0][1]).toBeCloseTo(-100, 5);
		expect(insert.Levels[0]).toBeCloseTo(base + (20 + 30 * 2 + 10) / 4, 1);
		/* Its hull round it (the hollow point (40, 10) not on it), closed, a height by each point. */
		expect(insert.Hull.length).toBe(5);
		expect(insert.Hull[0]).toEqual(insert.Hull[4]);
		expect(insert.HullLevels.length).toBe(5);
		expect(layer.Items[1].Points).toEqual(insert.Points);

		/* Its base: the median of the ground 25 m out of its outline less the top of the model there. */
		made = Elemenx.Service('SceneTerrainGenerator').Flat(Elemenx.Service('SceneWorld').Make(locations.Location(planet, id).World).Ground);

		expect(base).toBeCloseTo(outline.map(function (point) {
			var far = Math.hypot(point[0], point[1]);
			var x = point[0] * (far + 25) / far;
			var z = point[1] * (far + 25) / far;

			return made.Height(z, -x) - point[2];
		}).sort(function (a, b) {
			return a - b;
		})[2], 1);

		/* Of no Ground grid: none, the ground under it at Low. */
		expect(insert.Data).toBeNull();
		expect(insert.GridRadius).toBe(0);

		/*
		 * Of a Ground grid (its own axes, over its lowest point): turned as the model is and over the base. Regression: a hill of the
		 * model with no top was a shaft down to the ground under it, a hole of a floor a pit.
		 */
		var grid = locations.InsertGrid({Side: 3, Radius: 10, Heights: [0, 0, 0, 0, 0, 5, 0, 0, 0]}, Math.PI / 2, 100);

		expect(grid.Side).toBe(3);
		expect(grid.Radius).toBeCloseTo(10, 5);
		/* The point (10, 0) of the model turned by 90 degrees to (0, -10): the middle of the first row. */
		expect(grid.Heights).toEqual([100, 105, 100, 100, 100, 100, 100, 100, 100]);
		/* Turned by 45 degrees: wider, its corners at the nearest point of it. */
		expect(locations.InsertGrid({Side: 3, Radius: 10, Heights: [0, 0, 0, 0, 0, 0, 0, 0, 0]}, Math.PI / 4, 0).Radius).toBeCloseTo(10 * Math.SQRT2, 5);

		told = locations.Tell(planet, id, {Kind: 'model', Model: 'places/gulch.glb', Size: 0.7, Turn: 90, Outline: outline, Ground: {Side: 3, Radius: 10, Heights: [0, 0, 0, 0, 0, 5, 0, 0, 0]}});
		insert = locations.Insert(told.Locations[id], 100).Items[0];

		expect(insert.Data).toEqual(grid);
		expect(insert.Side).toBe(3);
		expect(insert.GridRadius).toBeCloseTo(10, 5);
		expect(insert.Edits).toEqual([]);

		/* What is changed of its ground by hand (GroundEdits): its Edits, apart from its grid (SceneTerrainGenerator.InsertEdited). */
		var edits = [{Mode: 'raise', Points: [[0, 0]], Radius: 5, Amount: 2}, {Mode: 'hide', Points: [[3, 0], [6, 0]], Radius: 2}];

		expect(locations.Insert(Object.assign({}, told.Locations[id], {GroundEdits: edits}), 100).Items[0].Edits).toEqual(edits);
		expect(locations.Insert(Object.assign({}, told.Locations[id], {GroundEdits: edits}), 100).Items[0].Data).toEqual(grid);

		/*
		 * What grows on it (Plants: its cover grid, turned as it is) and how thick (Fill), on its item; its mask keeps only what
		 * grows wild off it (Wild): what the sketch places grows on the model.
		 */
		var green = locations.Insert(Object.assign({}, told.Locations[id], {Plants: {Side: 3, Radius: 10, Cover: 'AAAAAAAAAAAA'}, Fill: {Trees: {Density: 0}}}), 100);

		expect(green.Items[0].Plants).toEqual({Side: 3, Radius: 10, Cover: 'AAAAAAAAAAAA', Turn: Math.PI / 2});
		expect(green.Items[0].Fill).toEqual({Trees: {Density: 0}});
		expect(green.Items[1]).toMatchObject({Type: 'mask', Wild: true});
		expect(insert.Plants).toBe(null);
		expect(insert.Fill).toBe(null);

		/* Of no Outline: the square of its Extent, at the base told; a location generated has none. */
		expect(locations.Insert({Model: 'a.glb', Extent: [40, 20]}, 5).Items[0].Points).toEqual([[-20, -10], [20, -10], [20, 10], [-20, 10]]);
		expect(JSON.stringify(locations.Location(planet, id).World)).not.toContain('"insert"');
	});

	it('tells locations, the sides still open beside them, and passages that lead both ways', function () {
		var planet = {Seed: 'map', LocationSize: 4};
		var id = locations.At(planet, -20, 100);
		var told = locations.Tell(planet, id, {Kind: 'model', Model: 'places/fort.glb', Beyond: 'wall'});
		var location = locations.Location(told, id);
		var east = location.Sides[0].To;
		var linked;
		var other;

		expect(planet.Locations).toBeUndefined();
		expect(location).toMatchObject({Kind: 'model', Model: 'places/fort.glb', Beyond: 'wall', Told: true});
		expect(locations.Open(told, id).length).toBe(4);

		linked = locations.Passage(locations.Tell(told, east, {}), id, {Side: 0, At: 0.3, Kind: 'road', Width: 8});
		other = locations.Location(linked, east);

		expect(locations.Open(linked, id).map(function (side) {
			return side.Side;
		})).toEqual([1, 2, 3]);
		expect(locations.Location(linked, id).Sides[0].Passages).toEqual([{Side: 0, At: 0.3, Kind: 'road', Width: 8, Mode: 'seamless', To: east}]);
		expect(other.Passages.length).toBe(1);
		expect(other.Passages[0]).toMatchObject({To: id, Kind: 'road', Width: 8, Mode: 'seamless'});
		expect(other.Passages[0].At).toBeCloseTo(0.7, 9);
		expect(other.Sides[other.Passages[0].Side].To).toBe(id);

		expect(locations.Forget(linked, east).Locations[east]).toBeUndefined();
	});

	it('lays its locations out in hexagons too: six sides, passages on them both ways', function () {
		var planet = {Seed: 'map', LocationSize: 4, Grid: 'hex'};
		var id = locations.At(planet, 30, -40);
		var location = locations.Location(planet, id);
		var other;
		var linked;

		expect(id.charAt(0)).toBe('h');
		expect(location.Sides.length).toBe(6);
		expect(location.Place.Points.length).toBe(6);
		expect(locations.At(planet, location.Place.Latitude, location.Place.Longitude)).toBe(id);

		linked = locations.Passage(planet, id, {Side: 4, At: 0.25, Kind: 'gate', Width: 6});
		other = locations.Location(linked, location.Sides[4].To);

		expect(other.Passages[0]).toMatchObject({To: id, Kind: 'gate'});
		expect(other.Passages[0].At).toBeCloseTo(0.75, 9);
		expect(other.Sides[other.Passages[0].Side].To).toBe(id);
	});

	it('makes what is past its outline: a cliff falls, a passage keeps its way open with a road to the middle, a wall stands with a gate, a side with a location beside and no passage stays open', async function () {
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var worlds = Elemenx.Service('SceneWorld');
		var planet = {Seed: 'border', LocationSize: 4, Ocean: 0.2};
		var id = locations.At(planet, 20, 10);
		var plain = locations.Location(planet, id);
		var cliff = locations.Passage(locations.Tell(planet, id, {Beyond: 'cliff'}), id, {Side: 0, At: 0.5, Kind: 'road', Width: 8});
		var location = locations.Location(cliff, id);
		var side = location.Place.Sides[0];
		var middle = [(side[0] + side[2]) / 2, (side[1] + side[3]) / 2];
		var other = location.Place.Sides[2];
		var far = [(other[0] + other[2]) / 2 * 1.04, (other[1] + other[3]) / 2 * 1.04];
		var base = terrain.Flat(worlds.Make(plain.World).Ground);
		var built = worlds.Make(location.World);
		var made = built.Ground;
		var field = terrain.Flat(made);
		var all = built.Things.filter(function (thing) {
			return thing.Kind === 'road';
		});
		/* Its own road; the one of the passage back on the side of the neighbour comes in too, of that cell (Around). */
		var roads = all.filter(function (thing) {
			return thing.ID.indexOf(':') === -1;
		});
		var walled;
		var wall;

		/* Past the side with no passage it falls; inside it is the planet as it is; the passage keeps its way. */
		expect(field.Height(far[0], far[1])).toBeLessThan(base.Height(far[0], far[1]) - 200);
		expect(field.Height(0, 0)).toBeCloseTo(base.Height(0, 0), 3);
		expect(field.Border.Distance(far[0], far[1])).toBeGreaterThan(0);
		expect(field.Border.Gap(middle[0] * 1.03, middle[1] * 1.03)).toBe(1);
		/* Its road (Roads): from past its side along the ground to the middle, a road of the location. */
		expect(roads.length).toBe(1);
		expect(roads[0].Values.Type).toBe('gravel');
		expect(Math.hypot(roads[0].Values.Points[0][0] - middle[0], roads[0].Values.Points[0][1] - middle[1])).toBeGreaterThan(100);
		expect(roads[0].Values.Points[roads[0].Values.Points.length - 1]).toEqual([0, 0]);
		expect(all.length).toBe(2);
		expect(all[1].ID.indexOf('world-' + location.Sides[0].To + ':')).toBe(0);

		/* Regression: the workers of the ground and of what grows on it had no Border, and made no ground of such a location. */
		for (var pool of [terrain.Work(), Elemenx.Service('SceneSower').Work(), Elemenx.Service('SceneRoads').Work()]) {
			var piece = await new Promise(function (done, failed) {
				pool.Run('SceneTerrainGenerator', 'Piece', ['Flat', made, null, [far[0], far[1], 64, 8]], function (error, result) {
					if (error) failed(error);
					else done(result);
				});
			});

			expect(Array.from(piece.Positions)).toEqual(Array.from(new Float32Array(field.Chunk(far[0], far[1], 64, 8).Positions)));
		}

		/* A wall with a gate in it; told the neighbour, that side has no wall and nothing falls past it. */
		walled = locations.Passage(locations.Tell(planet, id, {Beyond: 'wall'}), id, {Side: 1, At: 0.5, Kind: 'gate', Width: 6});
		walled = locations.Tell(walled, locations.Location(walled, id).Sides[3].To, {});
		wall = worlds.Make(locations.Location(walled, id).World).Ground.Sketch.Layers[0].Items.filter(function (item) {
			return item.Type === 'citywall';
		});

		expect(wall.map(function (item) {
			return item.ID;
		})).toEqual(['border-wall-0', 'border-wall-1', 'border-wall-2']);
		expect(wall[0].Gates).toEqual([]);
		expect(wall[1].Gates[0]).toMatchObject({Model: 'gate', Radius: 6});
	});

	it('bakes an edited location into the planet: its globe and its surface show the edit, the location beside and its own ground are as they were', function () {
		var planets = Elemenx.Service('ScenePlanet');
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var worlds = Elemenx.Service('SceneWorld');
		var planet = {Seed: 'bake', LocationSize: 4, Ocean: 0.2, Radius: 6371};
		var id = locations.At(planet, 20, 10);
		var plain = locations.Location(planet, id);
		var place = plain.Place;
		var options = Object.assign({}, planet);
		var edited;
		var baked;
		var middle = planets.Direction(place.Latitude, place.Longitude);
		var far = planets.Direction(place.Latitude + 0.2, place.Longitude);
		var before = planets.Make(planet);
		var after;
		var field;

		/* A mountain of 900 metres drawn in its middle. */
		edited = locations.Tell(planet, id, {World: worlds.Library({Size: locations.Extent(place), Planet: {Options: options, Latitude: place.Latitude, Longitude: place.Longitude, Turn: place.Turn}, Sketch: {Layers: [{ID: 'edit', Items: [{ID: 'peak', Type: 'mountain', At: [0, 0], Radius: 600, Height: 900}]}]}})});
		field = terrain.Flat(worlds.Make(locations.Location(edited, id).World).Ground);
		baked = locations.Bake(edited, id, 65);
		after = planets.Make(baked);

		expect(baked.Baked[id]).toMatchObject({Side: 65, Size: locations.Extent(place)});
		expect(after.Elevation(middle)).toBeCloseTo(field.Height(0, 0), 0);
		expect(after.Elevation(middle)).toBeGreaterThan(before.Elevation(middle) + 600);
		expect(after.Elevation(far)).toBe(before.Elevation(far));
		expect(planets.Sphere(Object.assign({}, baked)).Elevation(middle) * 1000).toBeCloseTo(field.Height(0, 0), 0);

		/* The location beside and the ground of the location itself are made of the planet as it is, not of what was baked. */
		expect(terrain.Flat(worlds.Make(locations.Location(baked, plain.Sides[0].To).World).Ground).Height(0, 0)).toBe(terrain.Flat(worlds.Make(locations.Location(planet, plain.Sides[0].To).World).Ground).Height(0, 0));
		expect(terrain.Flat(worlds.Make(locations.Location(baked, id).World).Ground).Height(0, 0)).toBe(field.Height(0, 0));
		expect(locations.Forget(baked, id).Baked[id]).toBeUndefined();
	});

	/* A settlement of the planet in a location: an area of the type settlement of its kind round its point, within the location. */
	it('has the settlements of its planet as settlements of its sketch, round their points and within it', function () {
		var planet = {Seed: 'towns', Radius: 6371, LocationSize: 4, Ocean: 0.3};
		var id = locations.At(planet, 30, 40);
		var place = locations.Location(planet, id).Place;
		var middle = planets.Direction(place.Latitude, place.Longitude);
		var town = {Point: middle, Size: 0.5, Kind: 'town'};
		var far = {Point: planets.Direction(-30, -140), Size: 1, Kind: 'city'};
		var location = locations.Location(Object.assign({}, planet, {Settlements: [town, far]}), id);
		var layer = Elemenx.Service('SceneWorld').Make(location.World).Ground.Sketch.Layers.filter(function (one) {
			return one.ID === 'settlements';
		})[0];
		var half = locations.Extent(place) / 2;

		expect(layer.Items.length).toBe(1);
		expect(layer.Items[0].Type).toBe('settlement');
		expect(layer.Items[0].Kind).toBe('town');

		layer.Items[0].Points.forEach(function (point) {
			expect(Math.hypot(point[0], point[1])).toBeLessThan(600);
			expect(Math.max(Math.abs(point[0]), Math.abs(point[1]))).toBeLessThan(half);
		});

		expect(locations.Towns(planet, place)).toBeUndefined();
	});

	/*
	 * Caves where the ground of a location rises steep and high: a way into the rock from a mouth on the slope, a hall at its
	 * end under rock enough; what grows in caves sown in its World; its ground hollow there. None on the gentle land.
	 */
	it('digs caves into the mountains of a location, a hall at the end of each, and sows what grows in them; none on gentle land', function () {
		var planet = {Seed: 'towns', Radius: 6371, LocationSize: 4, Ocean: 0.3};
		var location = locations.Location(planet, locations.At(planet, 30, 40));
		var gentle = locations.Location(planet, locations.At(planet, -43, 106));
		var caves = locations.Caverns(planet, location.Place);
		var site = Elemenx.Service('SceneTerrainGenerator').Site({Options: planet, Latitude: location.Place.Latitude, Longitude: location.Place.Longitude, Turn: location.Place.Turn});
		var made = Elemenx.Service('SceneWorld').Make(location.World);
		var field = Elemenx.Service('SceneTerrainGenerator').Flat(made.Ground);
		var cave;
		var mouth;
		var inner;

		expect(caves).toBeTruthy();
		expect(locations.Caverns(planet, gentle.Place)).toBeUndefined();
		expect(locations.Caverns(Object.assign({}, planet, {Caves: false}), location.Place)).toBeUndefined();

		cave = caves.Layers[0].Items.filter(function (item) {
			return item.Type === 'cave';
		})[0];
		mouth = cave.Points[0];
		inner = cave.Points[cave.Points.length - 1];

		/* Its mouth just under the slope, its end deep in the rock, the way into the hill. */
		expect(Math.abs(site.Elevation(mouth[0], mouth[1]) - mouth[2])).toBeLessThan(3);
		expect(site.Elevation(inner[0], inner[1]) - inner[2]).toBeGreaterThan(10);

		/* Its World: the caves cut in its ground, hollow along the way, and what grows in them sown there. */
		expect(field.Volume).toBeTruthy();
		expect(field.Density(inner[0], inner[2], inner[1])).toBeLessThan(0);
		expect(made.Things.map(function (thing) {
			return thing.Kind;
		})).toEqual(expect.arrayContaining(['dripstones', 'cave-floor', 'cave-crystals']));
	});

	/* Its outline by its ground: farther along a road through it; the rise of its ground and the way along the level of it. */
	it('stretches a settlement along a road through it, and tells the slope of its ground and the way along its level', function () {
		/* A place of gentle land (on the mountains of 30, 40 the ground is too steep for it to grow any way). */
		var planet = {Seed: 'towns', Radius: 6371, LocationSize: 4, Ocean: 0.3};
		var id = locations.At(planet, -43, 106);
		var place = locations.Location(planet, id).Place;
		var middle = planets.Direction(place.Latitude, place.Longitude);
		var given = Object.assign({}, planet, {Settlements: [{Point: middle, Size: 0.5, Kind: 'village'}]});
		var site = Elemenx.Service('SceneTerrainGenerator').Site({Options: given, Latitude: place.Latitude, Longitude: place.Longitude, Turn: place.Turn});
		var at = site.Local(middle);
		var trunks = {Layers: [{Items: [{Type: 'road', Points: [[at[0] - 2000, at[1]], [at[0] + 2000, at[1]]]}]}]};
		var free = locations.Towns(given, place).Layers[0].Items[0];
		var along = locations.Towns(given, place, trunks).Layers[0].Items[0];

		function reach (item, way) {
			return Math.max.apply(null, item.Points.map(function (point) {
				return Math.abs(way ? point[0] - at[0] : point[1] - at[1]);
			}));
		}

		expect(reach(along, true)).toBeGreaterThan(reach(free, true) * 1.3);
		expect(reach(along, false)).toBeLessThan(reach(free, false) * 1.15);
		expect(free.Slope).toBeGreaterThanOrEqual(0);
		expect(Number.isFinite(free.Contour)).toBe(true);

		/* Along the level: the ground of the same height a little either way of its middle along Contour, rising across it. */
		var d = 60;
		var level = Math.abs(site.Elevation(at[0] + Math.cos(free.Contour) * d, at[1] + Math.sin(free.Contour) * d) - site.Elevation(at[0] - Math.cos(free.Contour) * d, at[1] - Math.sin(free.Contour) * d));
		var across = Math.abs(site.Elevation(at[0] - Math.sin(free.Contour) * d, at[1] + Math.cos(free.Contour) * d) - site.Elevation(at[0] + Math.sin(free.Contour) * d, at[1] - Math.cos(free.Contour) * d));

		expect(level).toBeLessThanOrEqual(across + 1e-6);
	});

	/*
	 * A highway of the planet through a location: a road of its sketch from where it comes in to where it leaves, at the very
	 * point of the planet where the location beside takes it on; its road (Roads) along the ground between them.
	 */
	/*
	 * A river of the planet whose level is far over the ground (the level of its grid with a basin filled to where it spills):
	 * in a location its water no higher than the ground of the planet there, its bed cut under it, each level of its own point
	 * (the same in the location beside). Regression: its water a kilometre over its dry bed, never cut.
	 */
	it('lays a river of its planet in its bed though the planet tells it far over the ground, the same level in the location beside', function () {
		var planet = {Seed: 'basin', Radius: 6371, LocationSize: 4, Ocean: 0.3};
		var id = locations.At(planet, 30, 40);
		var place = locations.Location(planet, id).Place;
		var east = locations.Location(planet, id).Sides[0].To;
		var there = locations.Location(planet, east).Place;
		var a = planets.Direction(place.Latitude, place.Longitude);
		var b = planets.Direction(there.Latitude, there.Longitude);
		var from = planets.Unit([a[0] * 2 - b[0], a[1] * 2 - b[1], a[2] * 2 - b[2]]);
		var to = planets.Unit([b[0] * 2 - a[0], b[1] * 2 - a[1], b[2] * 2 - a[2]]);
		var told = Object.assign({}, planet, {Rivers: [{Points: [from, to], Flow: [4000, 4000], Level: [9000, 8990]}]});
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var site = terrain.Site({Options: told, Latitude: place.Latitude, Longitude: place.Longitude, Turn: place.Turn});
		var other = terrain.Site({Options: told, Latitude: there.Latitude, Longitude: there.Longitude, Turn: there.Turn});
		var mine = locations.Streams(told, place).Layers[0].Items[0];
		var theirs = locations.Streams(told, there).Layers[0].Items[0];
		var field = terrain.Flat({Size: 400, Sketch: {Layers: [{ID: 'rivers', Items: [mine]}]}});
		var shared = 0;

		expect(mine.Downhill).toBe(false);

		mine.Points.forEach(function (point) {
			var ground = site.Planet.Elevation(site.Direction(point[0], point[1]));

			expect(point[2]).toBeLessThan(8000);
			/* Its place kept to a decimetre: the ground there to some millimetres. */
			expect(point[2]).toBeCloseTo(Math.min(9000, ground), 1);
		});

		/* The same point of the planet in both: the same level. */
		mine.Points.forEach(function (point) {
			var p = site.Direction(point[0], point[1]);

			theirs.Points.forEach(function (one) {
				if (Math.acos(Math.min(1, planets.Dot(p, other.Direction(one[0], one[1])))) * 6371000 < 0.5) {
					shared++;

					expect(one[2]).toBeCloseTo(point[2], 6);
				}
			});
		});

		expect(shared).toBeGreaterThan(3);

		/* Downhill false: its water at its levels as they are, eased by those beside; else each no higher than those before it. */
		function waterOf (downhill) {
			var item = {ID: 'r', Type: 'river', Points: [[0, 0, 10], [50, 0, 10], [100, 0, 30], [150, 0, 30], [200, 0, 10]], Width: 8, Depth: 2, Downhill: downhill};

			return terrain.Flat({Size: 400, Sketch: {Layers: [{ID: 'rivers', Items: [item]}]}}).Sketch.Waters()[0].Levels;
		}

		expect(waterOf(false)[2]).toBeGreaterThan(waterOf(false)[1]);
		expect(waterOf(undefined)[2]).toBe(waterOf(undefined)[1]);
		expect(field.Sketch.Waters()[0].Levels.length).toBe(mine.Points.length);
	});

	it('has the highways of its planet as roads of its sketch, meeting those of the location beside at their border', function () {
		var planet = {Seed: 'trunks', Radius: 6371, LocationSize: 4, Ocean: 0.3};
		var id = locations.At(planet, 30, 40);
		var place = locations.Location(planet, id).Place;
		var east = locations.Location(planet, id).Sides[0].To;
		var there = locations.Location(planet, east).Place;
		var a = planets.Direction(place.Latitude, place.Longitude);
		var b = planets.Direction(there.Latitude, there.Longitude);
		var far = [b[0] * 2 - a[0], b[1] * 2 - a[1], b[2] * 2 - a[2]];
		var back = [a[0] * 2 - b[0], a[1] * 2 - b[1], a[2] * 2 - b[2]];
		var told = Object.assign({}, planet, {Highways: [{Points: [planets.Unit(back), planets.Unit(far)], Class: 'highway'}]});
		var mine = locations.Trunks(told, place).Layers[0].Items;
		var theirs = locations.Trunks(told, there).Layers[0].Items;
		var site = Elemenx.Service('SceneTerrainGenerator').Site({Options: planet, Latitude: place.Latitude, Longitude: place.Longitude, Turn: place.Turn});
		var other = Elemenx.Service('SceneTerrainGenerator').Site({Options: planet, Latitude: there.Latitude, Longitude: there.Longitude, Turn: there.Turn});
		/* On the outline: the point before the last of one, the second of the other (each runs a little past it). */
		var leaves = mine[0].Points[mine[0].Points.length - 2];
		var comes = theirs[0].Points[1];
		var made;

		expect(mine.length).toBe(1);
		expect(mine[0]).toMatchObject({Type: 'road', Trunk: true, Class: 'highway', Width: 14});

		/* The same point of the planet, where one leaves and the other comes in. */
		var p = site.Direction(leaves[0], leaves[1]);
		var q = other.Direction(comes[0], comes[1]);

		expect(Math.acos(Math.min(1, planets.Dot(p, q))) * 6371000).toBeLessThan(5);

		/* Its road a highway of the location. */
		made = Elemenx.Service('SceneWorld').Make(locations.Location(told, id).World);

		/* Its own, and the pieces of it in the cells beside that come near it, of those cells (Around). */
		expect(made.Things.filter(function (thing) {
			return thing.Kind === 'road' && thing.Values.Type === 'highway' && thing.ID.indexOf(':') === -1;
		}).length).toBe(1);
		expect(made.Things.filter(function (thing) {
			return thing.Kind === 'road' && thing.Values.Type === 'highway' && thing.ID.indexOf(':') !== -1;
		}).map(function (thing) {
			return [east, locations.Location(planet, id).Sides[2].To].filter(function (cell) {
				return thing.ID.indexOf('world-' + cell + ':') === 0;
			})[0];
		}).sort()).toEqual([east, locations.Location(planet, id).Sides[2].To].sort());
		expect(locations.Trunks(planet, place)).toBeUndefined();
	});
	/*
	 * One ground on both sides of an outline: the location and the one beside it the same at each point of the planet the two
	 * have (the margin past the outline of each): its height, its land, the look of its sketch, a settlement on the outline
	 * and the roads, those of each cell (Owned) in both. Regression: a town on the outline was made by each location of its
	 * own (cut by its outline: a metre of height and its ground apart), the roads of each a net of their own, so the ground
	 * changed under the hero as he crossed.
	 */
	it('makes one ground on both sides of an outline: the same heights, lands, looks, settlements and roads at each point of the planet', function () {
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var worlds = Elemenx.Service('SceneWorld');
		var plain = {Seed: 'towns', Radius: 6371, LocationSize: 4, Ocean: 0.3};
		var id = locations.At(plain, -43, 106);
		var a = locations.Location(plain, id);
		var b = locations.Location(plain, a.Sides[0].To);
		var pa = planets.Direction(a.Place.Latitude, a.Place.Longitude);
		var pb = planets.Direction(b.Place.Latitude, b.Place.Longitude);
		var far = [pb[0] * 2 - pa[0], pb[1] * 2 - pa[1], pb[2] * 2 - pa[2]];
		var back = [pa[0] * 2 - pb[0], pa[1] * 2 - pb[1], pa[2] * 2 - pb[2]];
		/* A town on the outline (its point a little into the cell beside) and a highway across it. */
		var town = planets.Unit([pa[0] * 0.48 + pb[0] * 0.52, pa[1] * 0.48 + pb[1] * 0.52, pa[2] * 0.48 + pb[2] * 0.52]);
		var planet = Object.assign({}, plain, {Settlements: [{Point: town, Size: 0.5, Kind: 'town'}], Highways: [{Points: [planets.Unit(back), planets.Unit(far)], Class: 'highway'}]});
		var mine = locations.Location(planet, id);
		var theirs = locations.Location(planet, mine.Sides[0].To);
		var madeA = worlds.Make(mine.World);
		var madeB = worlds.Make(theirs.World);
		var fa = terrain.Flat(madeA.Ground);
		var fb = terrain.Flat(madeB.Ground);
		var sa = terrain.Site({Options: plain, Latitude: mine.Place.Latitude, Longitude: mine.Place.Longitude, Turn: mine.Place.Turn});
		var sb = terrain.Site({Options: plain, Latitude: theirs.Place.Latitude, Longitude: theirs.Place.Longitude, Turn: theirs.Place.Turn});
		var edge = mine.Place.Sides[0];
		var out = [(edge[0] + edge[2]) / 2, (edge[1] + edge[3]) / 2];
		var length = Math.hypot(out[0], out[1]);
		var worst = 0;
		var lands = 0;
		var looks = 0;
		var t;
		var off;

		function names (biome) {
			return biome ? biome.List.map(function (one) {
				return one.Name;
			}).join() : '';
		}

		function look (field, x, z) {
			var seen = field.Sketch ? field.Sketch.Look(x, z) : null;

			return seen ? seen.Material + ':' + Math.round(seen.Tint * 100) : '';
		}

		out = [out[0] / length, out[1] / length];

		for (t = 0.02; t < 0.99; t += 0.024) {
			for (off = -200; off <= 200; off += 50) {
				var x = edge[0] + (edge[2] - edge[0]) * t + out[0] * off;
				var z = edge[1] + (edge[3] - edge[1]) * t + out[1] * off;
				var there = sb.Local(sa.Direction(x, z));

				worst = Math.max(worst, Math.abs(fa.Height(x, z) - fb.Height(there[0], there[1])));

				if (names(fa.Biome(x, z)) !== names(fb.Biome(there[0], there[1])))
					lands++;

				if (look(fa, x, z) !== look(fb, there[0], there[1]))
					looks++;
			}
		}

		expect(worst).toBeLessThan(0.01);
		expect(lands).toBe(0);
		expect(looks).toBe(0);

		/* The settlement in both, whole, at the same points of the planet. */
		var townA = madeA.Ground.Sketch.Layers.filter(function (layer) {
			return layer.ID === 'settlements';
		})[0].Items[0];
		var townB = madeB.Ground.Sketch.Layers.filter(function (layer) {
			return layer.ID === 'settlements';
		})[0].Items[0];

		expect(townA.ID).toBe(townB.ID);
		expect(townA.Points.length).toBe(townB.Points.length);

		townA.Points.forEach(function (point, index) {
			var there = sb.Local(sa.Direction(point[0], point[1]));

			expect(Math.hypot(there[0] - townB.Points[index][0], there[1] - townB.Points[index][1])).toBeLessThan(0.05);
		});

		/* The roads of a cell in both: its own in it, of that cell in the one beside, along the same points of the planet. */
		function roads (made) {
			return made.Things.filter(function (thing) {
				return thing.Kind === 'road';
			});
		}

		var own = roads(madeA).filter(function (road) {
			return road.ID.indexOf(':') === -1;
		});

		expect(own.length).toBeGreaterThan(0);

		own.forEach(function (road) {
			var copy = roads(madeB).filter(function (other) {
				return other.ID === 'world-' + id + ':' + road.ID.replace(/^world-/, '');
			})[0];

			expect(copy).toBeTruthy();
			expect(copy.Values.Type).toBe(road.Values.Type);

			road.Values.Points.forEach(function (point, index) {
				var there = sb.Local(sa.Direction(point[0], point[1]));

				expect(Math.hypot(there[0] - copy.Values.Points[index][0], there[1] - copy.Values.Points[index][1])).toBeLessThan(0.05);
			});
		});
	});

	/*
	 * The World of a location the same text each time it is made: its links of ids of their own (SceneWorld), not of the time.
	 * Regression: another text each time, the ground of every location a ship came down to made again a few seconds after.
	 */
	it('makes the World of a location the same each time', function () {
		var plain = {Seed: 'terra', Radius: 6371, Ocean: 0.62};
		var id = null;
		var first = '';
		var lat;
		var lon;

		/* A location of lands of more than one scatter of things, chained by links (SceneWorld). */
		for (lat = -30; lat <= 30 && !id; lat += 6) {
			for (lon = 0; lon < 360 && !id; lon += 24) {
				var at = locations.At(plain, lat, lon);
				var text = JSON.stringify(locations.Location(plain, at).World || null);

				if (text.indexOf('scatter-2') !== -1) {
					id = at;
					first = text;
				}
			}
		}

		/* Made again (of a copy of its planet: none kept), its links as before. */
		expect(id).toBeTruthy();
		expect(first).toContain('"link-scatter-2"');
		expect(JSON.stringify(locations.Location(Object.assign({}, plain), id).World)).toBe(first);
	});

	/*
	 * What a cell has of its own (Owned): its settlements, its highways cut at its outline, its caves, the roads of them,
	 * kept for the planet; Around: its own and what the cells round it have of the same, turned into its frame, of their
	 * cells (cell:item); a settlement is of one cell alone. SceneWorld Roads Ways: roads made before laid as they are.
	 */
	it('tells what a cell has of its own and what a location has of the cells round it, and lays roads made before as they are', function () {
		var worlds = Elemenx.Service('SceneWorld');
		var plain = {Seed: 'towns', Radius: 6371, LocationSize: 4, Ocean: 0.3};
		var id = locations.At(plain, -43, 106);
		var a = locations.Location(plain, id);
		var east = a.Sides[0].To;
		var pa = planets.Direction(a.Place.Latitude, a.Place.Longitude);
		var pb = planets.Direction(locations.Location(plain, east).Place.Latitude, locations.Location(plain, east).Place.Longitude);
		var town = planets.Unit([pa[0] * 0.45 + pb[0] * 0.55, pa[1] * 0.45 + pb[1] * 0.55, pa[2] * 0.45 + pb[2] * 0.55]);
		var planet = Object.assign({}, plain, {Settlements: [{Point: town, Size: 0.5, Kind: 'village'}]});
		var mine = locations.Owned(planet, id);
		var theirs = locations.Owned(planet, east);
		var around = locations.Around(planet, id);
		var laid;

		/* The village is of the cell its point is in: not of this one, of the one beside, and kept. */
		expect(mine.Layers.some(function (layer) {
			return layer.ID === 'settlements';
		})).toBe(false);
		expect(theirs.Layers[0].ID).toBe('settlements');
		expect(theirs.Layers[0].Items[0]).toMatchObject({ID: 'settlement-0', Type: 'settlement', Kind: 'village'});
		/* Its windows lit at night as its kind's are (Lit of ScenePlanet.Kind). Regression: none, the towns of a planet were dark at night. */
		expect(planets.Kind('village').Lit).toBeGreaterThan(0);
		expect(theirs.Layers[0].Items[0].Lit).toBe(planets.Kind('village').Lit);
		expect(locations.Owned(planet, east)).toBe(theirs);
		expect(theirs.Ways.length).toBe(0);

		/* This location has it of the cell beside, its ID its own. */
		expect(around.Sketch.Layers.filter(function (layer) {
			return layer.ID === 'settlements';
		})[0].Items.map(function (item) {
			return item.ID;
		})).toEqual(['settlement-0']);

		/* Roads made before: laid as they are, its sketch as it was told. */
		laid = worlds.Make(worlds.Library({Size: 400, Seed: 'ways', Roads: {Ways: [{ID: 'given', Class: 'country', Points: [[-150, 0], [150, 20]]}]}}));

		expect(laid.Things.filter(function (thing) {
			return thing.Kind === 'road';
		})).toEqual([{ID: 'world-given', Kind: 'road', Values: {Type: 'country', Points: [[-150, 0], [150, 20]], Structures: true}}]);
	});
});
