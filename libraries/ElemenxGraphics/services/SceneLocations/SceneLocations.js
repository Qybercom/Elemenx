/*
 * SceneLocations: the locations of a planet of ScenePlanet, each a cell of its surface (ScenePlanet.CellAt) that a scene
 * shows in detail, its neighbours beside it. They are told in the planet (the options of ScenePlanet.Make): LocationSize
 * (km, the side of a cell, 4), Grid (cube: squares of the faces of a cube, the usual; hex: hexagons of an icosahedron, 12
 * of them pentagons) and Locations {ID: location}, a location {ID (of its cell), Kind (generated: of the World of the
 * planet there; model: a file, Model its address), World (a World of its own, SceneWorld, when it was edited; else the one
 * of the planet there), Passages ([{Side (0 to 3: +X, +Z, -X, -Z of the location, as CellNeighbours; of a hex cell 0 to
 * 5 round it), At (0 to 1 along it), Kind (road, path, river, tunnel, gate), Width (metres), Mode (seamless: the
 * neighbour is walked into; passage: it is gone to through it), To (the ID of the neighbour)}]), Beyond (what is past a
 * side with no location told beside it, or with passages to it: cliff, wall, void, sea or far, the far ground of the
 * planet; far by default)}. A
 * cell with no location told is one of the planet as it is, generated.
 * - Location(planet, id): a location resolved: {ID, Cell, Place (CellPlace: Latitude, Longitude, Turn, Size, Points,
 *   Sides), Kind, Model, World (its own, or SceneWorld.Library of the planet there: a square ground round its outline
 *   (Extent), its step Border what is past the outline, its passages roads, rivers and gates out of it), Passages, Beyond,
 *   Sides ([{Side, To (the ID of the cell beside), Told (whether a location is told there), Passages}])}.
 *   Where its ground rises steep and high its sketch has caves (Caverns: up to two, a way into the rock and a hall) and its
 *   World sows what grows in them (dripstones, cave-floor, cave-crystals); a planet of Caves false has none.
 *   Its sketch is its own and what the cells round it have (Around): on both sides of an outline the ground is one.
 * - Owned(planet, id): what a cell has of its own, the same whichever location looks at it: {Place, Layers (its settlements,
 *   its highways cut at its outline, its caves), Ways (the roads of them over its ground alone)}.
 * - Around(planet, id): the sketch of a location with what the cells round it have, turned into its frame: {Sketch, Ways}.
 * - Bordered(planet, cell, place): the outline of a location as the step Border of SceneWorld takes it.
 * - Stamp(planet): what makes the ground of its locations what it is, as a text (Owned keeps by it).
 * - At(planet, latitude, longitude): the ID of the location of a point.
 * - Open(planet, id): the sides where a location may be added beside it (no location told there): [{Side, To}].
 * - Tell(planet, id, changes): the planet with a location told or changed (a copy); Forget(planet, id) with it gone.
 * - Passage(planet, id, passage): the planet with a passage added on a side of a location, and the same on the neighbour's
 *   side facing it (its At the other way along it), so both lead to each other.
 * - Insert(told, base): the layer of the sketch of a location of a model (Kind model: Model, Size, Turn, Outline [x, z, top]
 *   or Extent, Band): its model laid as it is into the ground of the planet, its lowest point at base (an item insert: the
 *   Scene lays it there, its floors the ground there; the cells of a ring draw it too), the ground under it level under
 *   it or, of a Ground grid ({Side, Radius, Heights} over its lowest point, in its own axes), by that grid (the ground in
 *   the place of a hole of a floor or a hill of no top), the ground round it meeting its edge all round, smoothly.
 *   InsertBase(planet, id, world, told): that base, of the ground there. InsertGrid(given, turn, at): a Ground grid turned
 *   and over at. The World of a location of a model has it.
 * - Bake(planet, id, side, given): the planet with the ground of a location baked into it (Baked of ScenePlanet.Make): its
 *   heights, edits and all, so the globe and the surface show it as it is; Forget lets it go too.
 * The same functions run in workers and in Node: they read no page.
 */
Elemenx.Service('SceneLocations', {
	$Meta: {
		Description: 'The locations of a planet: cells of its surface, each a scene in detail, their neighbours, passages between them and what is past their sides.',
		Methods: ['Location(planet, id)', 'Owned(planet, id)', 'Around(planet, id)', 'Bordered(planet, cell, place)', 'Stamp(planet)', 'At(planet, latitude, longitude)', 'Open(planet, id)', 'Tell(planet, id, changes)', 'Forget(planet, id)', 'Passage(planet, id, passage)', 'Bake(planet, id, side, given)', 'Insert(told, base)', 'InsertBase(planet, id, world, told)', 'InsertGrid(given, turn, at)', 'Hull(points)', 'Extent(place)', 'Kinds()', 'Beyonds()']
	},

	Kinds: function () {
		return ['road', 'path', 'river', 'tunnel', 'gate'];
	},

	Beyonds: function () {
		return ['far', 'cliff', 'wall', 'void', 'sea'];
	},

	/* The radius and the size of the cells of a planet, km. */
	Grid: function (planet) {
		return {Radius: Number(planet.Radius) || this.$Service('ScenePlanet').Defaults.Radius, Size: Number(planet.LocationSize) || 4, Kind: planet.Grid === 'hex' ? 'hex' : 'cube'};
	},

	/*
	 * The rivers of the planet (Rivers of ScenePlanet) through a location as a sketch of its ground: each a line of the type
	 * river along their way there (metres of the location, its level the level of the river, no higher than the ground of
	 * the planet there; Downhill false: each level as it is, the same in every location), as wide as it drains; undefined
	 * with none.
	 */
	Streams: function (planet, place) {
		var planets = this.$Service('ScenePlanet');
		var rivers = Array.isArray(planet.Rivers) ? planet.Rivers : planet.Rivers ? planets.RiversOf(planet.Rivers) : [];
		var site;
		var half = this.Extent(place) / 2;
		var middle = planets.Direction(place.Latitude, place.Longitude);
		var reach = (half * 3 + 30000) / (this.Grid(planet).Radius * 1000);
		var items = [];
		var courses;
		/* The cosine of how far from its middle a point of a river is kept: the location, half of it again and 2 km. */
		var near = Math.cos((half * 1.5 + 2000) / (this.Grid(planet).Radius * 1000));

		if (!rivers.length) return undefined;

		site = this.$Service('SceneTerrainGenerator').Site({Options: planet, Latitude: place.Latitude, Longitude: place.Longitude, Turn: place.Turn});
		courses = site.Planet.Courses();

		courses.forEach(function (river, number) {
			var run = [];
			var widths = [];

			function close () {
				if (run.length > 1)
					items.push({ID: 'river-' + number + '-' + items.length, Type: 'river', Points: run, Width: Math.max.apply(null, widths), Depth: 1.5, Bank: 8, Downhill: false});

				run = [];
				widths = [];
			}

			/* A point of its way as the planet bends it (RiverAt): the same in every location it crosses and on its globe. */
			function add (k, t) {
				var made = site.Planet.RiverAt(number, k, t);
				var at;

				/* Only as far as the location and some past it (its points are many: a run there and ended). */
				if (planets.Dot(made.Direction, middle) < near) {
					close();

					return;
				}

				at = site.Local(made.Direction);

				/*
				 * Its level no higher than the ground of the planet there: the level of the river of the planet is that of its
				 * grid with its hollows filled (a basin full to where it spills), far over the ground in a basin of mountains.
				 * Not made to go down only (Downhill false): each point of its own, the same in every location it crosses.
				 * Regression: a river through a basin had its water a kilometre over its bed, its bed dry, never cut.
				 */
				run.push([Math.round(at[0] * 10) / 10, Math.round(at[1] * 10) / 10, Math.min(made.Level, site.Planet.Elevation(made.Direction))]);
				widths.push(Math.round(planets.RiverWidth(made.Flow) * 1000));
			}

			/* The segments that pass near, each a point a tenth of a bend apart (a bend: eleven times its width); one run while they go on near. */
			var k;

			for (k = 0; k + 1 < river.Points.length; k++) {
				var a = river.Points[k];
				var b = river.Points[k + 1];
				var ab = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
				var t = Math.max(0, Math.min(1, ((middle[0] - a[0]) * ab[0] + (middle[1] - a[1]) * ab[1] + (middle[2] - a[2]) * ab[2]) / Math.max(1e-18, planets.Dot(ab, ab))));
				var q = [a[0] + ab[0] * t - middle[0], a[1] + ab[1] * t - middle[1], a[2] + ab[2] * t - middle[2]];
				var step;
				var count;
				var s;

				if (Math.sqrt(planets.Dot(q, q)) >= reach) {
					close();

					continue;
				}

				step = Math.max(0.03, planets.Rivers.Bend * planets.RiverWidth(Math.min(river.Flow[k], river.Flow[k + 1])) / 10);
				count = Math.max(1, Math.ceil((river.Along[k + 1] - river.Along[k]) / step));

				for (s = run.length ? 1 : 0; s <= count; s++)
					add(k, s / count);
			}

			close();
		});

		return items.length ? {Layers: [{ID: 'rivers', Name: 'Rivers', Items: items}]} : undefined;
	},

	/*
	 * The settlements of the planet (Settlements of ScenePlanet) a location has as a sketch of its ground: those whose points
	 * are in its cell, each an area of the type settlement round its point (metres of the location), as large as its kind (a
	 * city 900 m across its middle, a town 450, a village 180), whole though it goes over the outline (the locations beside
	 * have it too, Around); undefined with none. Its outline by its ground: out of its middle every way
	 * as far as the land is not under the sea, nor far over or under its middle (30 m and 6% of the way), nor steeper than
	 * 25% (on a coast, in a valley), and farther along a road through it (trunks: the sketch of Trunks), as a village along
	 * its road is; Slope (the rise of its ground over a metre) and Contour (radians: the way along the level of it) for its
	 * streets to go along a hillside; Lit, the share of its windows lit at night, of its kind (ScenePlanet.Kind).
	 */
	Towns: function (planet, place, trunks) {
		var planets = this.$Service('ScenePlanet');
		var towns = Array.isArray(planet.Settlements) ? planet.Settlements : planet.Settlements ? planets.TownsOf(planet.Settlements) : [];
		var half = this.Extent(place) / 2;
		var middle = planets.Direction(place.Latitude, place.Longitude);
		var reach = half * 2 / (this.Grid(planet).Radius * 1000);
		var roads = trunks && trunks.Layers ? trunks.Layers[0].Items : [];
		var grid = this.Grid(planet);
		var own = planets.CellAt(grid.Radius, grid.Size, middle, grid.Kind).ID;
		var items = [];
		var site;

		/* The ways of the roads near a point (radians), of each segment of them within so many metres of it. */
		function ways (at, within) {
			var found = [];

			roads.forEach(function (road) {
				var line = road.Points || [];
				var k;

				for (k = 0; k + 1 < line.length; k++) {
					var dx = line[k + 1][0] - line[k][0];
					var dz = line[k + 1][1] - line[k][1];
					var t = Math.max(0, Math.min(1, ((at[0] - line[k][0]) * dx + (at[1] - line[k][1]) * dz) / (dx * dx + dz * dz || 1)));
					if (Math.hypot(line[k][0] + dx * t - at[0], line[k][1] + dz * t - at[1]) < within)
						found.push(Math.atan2(dz, dx));
				}
			});

			return found;
		}

		towns.forEach(function (town, number) {
			var radius = planets.Kind(town.Kind).Core * 1000;
			var count = 24;
			var at;
			var points = [];
			var far = [];
			var i;

			if (Math.acos(Math.max(-1, Math.min(1, planets.Dot(town.Point, middle)))) > reach) return;

			/* Of the cell its point is in alone: one place for it, the same in every location that has it. */
			if (planets.CellAt(grid.Radius, grid.Size, town.Point, grid.Kind).ID !== own) return;

			site = site || this.$Service('SceneTerrainGenerator').Site({Options: planet, Latitude: place.Latitude, Longitude: place.Longitude, Turn: place.Turn});
			at = site.Local(town.Point);

			/* Within the location and the one beside: a large one whole, not cut by the outline. Regression: one by the outline was cut to 180 m. */
			var room = half * 2 - 60 - Math.max(Math.abs(at[0]), Math.abs(at[1]));

			radius = Math.min(radius, room);

			if (radius < 60) return;

			var height = function (x, z) {
				return site.Elevation(at[0] + x, at[1] + z);
			};
			var reachOf = radius * 0.5;
			var gx = (height(reachOf, 0) - height(-reachOf, 0)) / (2 * reachOf);
			var gz = (height(0, reachOf) - height(0, -reachOf)) / (2 * reachOf);
			var roadWays = ways(at, radius);
			var step = radius / 10;
			var ground = height(0, 0);

			for (i = 0; i < count; i++) {
				var turn = i / count * Math.PI * 2;
				var way = [Math.cos(turn), Math.sin(turn)];
				/* Along a road, half as far again: the houses go on along it. */
				var stretch = 1 + 0.6 * roadWays.reduce(function (most, one) {
					return Math.max(most, Math.pow(Math.abs(Math.cos(turn - one)), 8));
				}, 0);
				var limit = Math.min(room, radius * (1 + 0.12 * Math.sin(i * 2.3 + number)) * stretch);
				var stop = limit;
				var passed = [ground, ground];
				var r;

				for (r = step; r <= limit; r += step) {
					var here = height(way[0] * r, way[1] * r);

					if (here <= 0.5) {
						stop = r - step * 0.5;

						break;
					}

					/* Up a hillside or down into a valley: far over or under its middle, or steep over two steps. */
					if (Math.abs(here - ground) > 30 + r * 0.06 || Math.abs(here - passed[0]) / (2 * step) > 0.25) {
						stop = r - step;

						break;
					}

					passed = [passed[1], here];
				}

				far.push(Math.max(radius * 0.3, stop));
			}

			for (i = 0; i < count; i++) {
				var smoothed = far[(i + count - 1) % count] * 0.25 + far[i] * 0.5 + far[(i + 1) % count] * 0.25;
				var angle = i / count * Math.PI * 2;

				points.push([Math.round((at[0] + Math.cos(angle) * smoothed) * 10) / 10, Math.round((at[1] + Math.sin(angle) * smoothed) * 10) / 10]);
			}

			items.push({ID: 'settlement-' + number, Type: 'settlement', Points: points, Kind: town.Kind, Density: 0.6 + town.Size * 0.3, Lit: Number(planets.Kind(town.Kind).Lit) || 0, Seed: 'town-' + number, Slope: Math.round(Math.hypot(gx, gz) * 1000) / 1000, Contour: Math.round((Math.atan2(gz, gx) + Math.PI / 2) * 1000) / 1000});
		}, this);

		return items.length ? {Layers: [{ID: 'settlements', Name: 'Settlements', Items: items}]} : undefined;
	},

	/*
	 * The highways of the planet (Highways of ScenePlanet: a key or the list) through a location as a sketch of its ground:
	 * each a line of the type road (Trunk: true, Class) from where it comes into the location to where it leaves it (the
	 * same points of the planet for the location beside), in metres of the location, and a little past it; exact: cut at the
	 * outline (the location beside has the rest, Around); undefined with none.
	 */
	Trunks: function (planet, place, exact) {
		var planets = this.$Service('ScenePlanet');
		var roads = Array.isArray(planet.Highways) ? planet.Highways : planet.Highways ? planets.HighwaysOf(planet.Highways) : [];
		var half = this.Extent(place) / 2 - 1;
		var middle = planets.Direction(place.Latitude, place.Longitude);
		var near = Math.cos(400 / this.Grid(planet).Radius);
		var items = [];
		var site;

		/* Where a segment of the plane goes in and out of the outline (convex, its corners Points): its part inside, or null. */
		var outline = place.Points || [[-half, -half], [half, -half], [half, half], [-half, half]];
		var turn = 0;

		outline.forEach(function (point, index) {
			var next = outline[(index + 1) % outline.length];

			turn += point[0] * next[1] - next[0] * point[1];
		});

		function clip (a, b) {
			var t0 = 0;
			var t1 = 1;
			var d = [b[0] - a[0], b[1] - a[1]];
			var k;

			for (k = 0; k < outline.length; k++) {
				var p = outline[k];
				var q = outline[(k + 1) % outline.length];
				/* The inward normal of the side. */
				var n = turn > 0 ? [-(q[1] - p[1]), q[0] - p[0]] : [q[1] - p[1], -(q[0] - p[0])];
				var num = (a[0] - p[0]) * n[0] + (a[1] - p[1]) * n[1];
				var den = d[0] * n[0] + d[1] * n[1];

				if (den === 0) {
					if (num < 0)
						return null;

					continue;
				}

				if (den > 0) t0 = Math.max(t0, -num / den);
				else t1 = Math.min(t1, -num / den);

				if (t0 > t1)
					return null;
			}

			return [[a[0] + d[0] * t0, a[1] + d[1] * t0], [a[0] + d[0] * t1, a[1] + d[1] * t1], t0 > 0, t1 < 1];
		}

		/* A point a little past the outline along a way (its margin), so the ground round it has the road too. */
		function past (from, to) {
			var length = Math.hypot(to[0] - from[0], to[1] - from[1]) || 1;
			var reach = Math.min(200, half);

			return [to[0] + (to[0] - from[0]) / length * reach, to[1] + (to[1] - from[1]) / length * reach];
		}

		roads.forEach(function (road, number) {
			var run = [];

			function close () {
				if (run.length > 1)
					items.push({ID: 'trunk-' + number + '-' + items.length, Type: 'road', Trunk: true, Class: road.Class || 'road', Width: road.Class === 'highway' ? 14 : 9, Points: run.map(function (point) {
						return [Math.round(point[0] * 10) / 10, Math.round(point[1] * 10) / 10];
					})});

				run = [];
			}

			(road.Points || []).forEach(function (point, index) {
				var next = road.Points[index + 1];
				var part;

				if (!next || planets.Dot(point, middle) < near || planets.Dot(next, middle) < near) {
					close();

					return;
				}

				site = site || this.$Service('SceneTerrainGenerator').Site({Options: planet, Latitude: place.Latitude, Longitude: place.Longitude, Turn: place.Turn});
				part = clip(site.Local(point), site.Local(next));

				if (!part) {
					close();

					return;
				}

				/* Where it comes in: its point on the outline, and one past it. */
				if (!run.length)
					run.push.apply(run, part[2] && !exact ? [past(part[1], part[0]), part[0]] : [part[0]]);

				run.push(part[1]);

				/* It leaves: the run ends a little past the outline. */
				if (part[3]) {
					if (!exact)
						run.push(past(part[0], part[1]));

					close();
				}
			}, this);

			close();
		}, this);

		return items.length ? {Layers: [{ID: 'trunks', Name: 'Highways', Items: items}]} : undefined;
	},

	/*
	 * The caves of a location where its ground rises steep and high (hills, mountains), the same for the same place: up to two,
	 * each a mouth on a slope over 0.3 with 40 m of rise over it, a way of 120 to 260 m into the rock, level and a little down,
	 * bent, and a hall at its end (sketch items cave and hall); undefined with none. Planet Caves false: none.
	 */
	Caverns: function (planet, place) {
		var half = this.Extent(place) / 2;
		var site = this.$Service('SceneTerrainGenerator').Site({Options: planet, Latitude: place.Latitude, Longitude: place.Longitude, Turn: place.Turn});
		var seed = this.$Service('Math').PlaceRandom(place.Latitude, place.Longitude);
		var walls = String(planet.Seed === undefined ? this.$Service('ScenePlanet').Defaults.Seed : planet.Seed);
		var found = [];
		var items = [];
		var step = half * 1.4 / 8;
		var i;
		var k;

		if (planet.Caves === false) return undefined;

		function random (n) {
			return Math.abs(Math.sin((seed + n) * 91.345) * 47453.5453) % 1;
		}

		for (i = 0; i <= 8; i++) {
			for (k = 0; k <= 8; k++) {
				var x = -half * 0.7 + i * step + (random(i * 9 + k) - 0.5) * step * 0.6;
				var z = -half * 0.7 + k * step + (random(k * 9 + i + 100) - 0.5) * step * 0.6;
				var ground = site.Elevation(x, z);
				var gx = (site.Elevation(x + 30, z) - site.Elevation(x - 30, z)) / 60;
				var gz = (site.Elevation(x, z + 30) - site.Elevation(x, z - 30)) / 60;
				var slope = Math.hypot(gx, gz);
				var rise = slope > 0 ? site.Elevation(x + gx / slope * 120, z + gz / slope * 120) - ground : 0;
				if (ground > 2 && slope > 0.3 && rise > 40)
					found.push({X: x, Z: z, Y: ground, Way: [gx / slope, gz / slope], Score: rise * (0.6 + random(i * 31 + k * 7))});
			}
		}

		found.sort(function (a, b) {
			return b.Score - a.Score;
		});

		found.filter(function (one, index) {
			return !found.slice(0, index).some(function (other) {
				return Math.hypot(other.X - one.X, other.Z - one.Z) < 400;
			});
		}).slice(0, 2).forEach(function (one, number) {
			var length = 120 + random(number * 13 + 5) * 140;
			var bend = (random(number * 17 + 3) - 0.5) * 0.9;
			var floor = one.Y - 1.5;
			var side = [-one.Way[1], one.Way[0]];
			var points = [[one.X, one.Z, floor]];
			var n;

			for (n = 1; n <= 4; n++) {
				var t = n / 4;
				var aside = Math.sin(t * Math.PI) * bend * length * 0.35;

				points.push([one.X + one.Way[0] * length * t + side[0] * aside, one.Z + one.Way[1] * length * t + side[1] * aside, floor - t * length * 0.04]);
			}

			var end = points[points.length - 1];
			var radius = 9 + random(number + 50) * 6;
			var depth = site.Elevation(end[0], end[1]) - end[2] - 3;

			/* Its seed of its own (that of the ground of the planet): the same walls in every location that has it. */
			items.push({ID: 'cave-' + number, Type: 'cave', Points: points, Width: 5 + random(number + 40) * 2, Rough: 0.6, Mouth: 0, Seed: walls + '-cave-cave-' + number});

			/* Its hall only where the rock over it is thick enough to hold it. */
			if (depth > radius + 4)
				items.push({ID: 'cave-hall-' + number, Type: 'hall', At: [end[0], end[1]], Radius: radius, Depth: depth});
		});

		return items.length ? {Layers: [{ID: 'caves', Name: 'Caves', Items: items}]} : undefined;
	},

	/*
	 * What a cell of a planet has of its own, in metres of its place, the same whichever location looks at it: {Place, Layers
	 * (of its sketch: its settlements (Towns), its highways cut at its outline (Trunks exact), its caves (Caverns)), Ways
	 * (the roads of them, made by the step Roads of SceneWorld over its ground alone: [{ID, Class, Points}])}. A cell told
	 * with a World or a model of its own has none. Kept for a planet of the same Stamp, the same location told there and the
	 * same cells told (its sides open by them). Regression: kept for the very object of a planet, one a Scene makes at each
	 * frame, it was made again each time, a location of a ring a tenth of a second.
	 */
	Owned: function (planet, id) {
		var stamp = this.Stamp(planet);
		var planets = this.$Service('ScenePlanet');
		var worlds = this.$Service('SceneWorld');
		var grid = this.Grid(planet);
		var cell = this.Cell(id);
		var told = (planet.Locations || {})[id] || null;
		var key = id + ':' + JSON.stringify(told) + ':' + Object.keys(planet.Locations || {}).join(',');
		var place = planets.CellPlace(grid.Radius, cell);
		var options = Object.assign({}, planet);
		var kept = this.OwnedKept[stamp];
		var trunks;
		var layers;
		var made;
		var ways = [];

		if (!kept) {
			/* A few planets kept (an editor changes one at each step). */
			if (Object.keys(this.OwnedKept).length > 3)
				this.OwnedKept = {};

			kept = this.OwnedKept[stamp] = {};
		}

		if (kept[key])
			return kept[key];

		delete options.Locations;
		delete options.Baked;

		if (told && (told.World || told.Kind === 'model')) {
			kept[key] = {Place: place, Layers: [], Ways: []};

			return kept[key];
		}

		trunks = this.Trunks(options, place, true);
		layers = [this.Towns(options, place, trunks), trunks, this.Caverns(options, place)].filter(Boolean).map(function (sketch) {
			return sketch.Layers[0];
		});

		/* Its roads: of its settlements, its highways and its passages, over its ground alone (no net of what is beside it). */
		if (options.LocationRoads !== false && (layers.some(function (layer) {
			return layer.ID === 'settlements' || layer.ID === 'trunks';
		}) || told && (told.Passages || []).length)) {
			made = worlds.Make(worlds.Library({Size: this.Extent(place), Planet: {Options: options, Latitude: place.Latitude, Longitude: place.Longitude, Turn: place.Turn}, Sketch: layers.length ? {Layers: layers} : undefined, Border: this.Bordered(planet, cell, place), Roads: true}));

			made.Things.forEach(function (thing) {
				if (thing.Kind === 'road')
					ways.push({ID: thing.ID.replace(/^world-/, ''), Class: thing.Values.Type, Points: thing.Values.Points});
			});
		}

		kept[key] = {Place: place, Layers: layers, Ways: ways};

		return kept[key];
	},

	OwnedKept: {},

	/*
	 * What makes the ground of the locations of a planet what it is, as a text: its options but its locations told and what is
	 * baked into it (and what a field works out of them, BiomeList, ReliefSources). Its rivers, settlements and highways
	 * come by keys once made: the same planet with them is another.
	 */
	Stamp: function (planet) {
		var given = planet || {};

		return JSON.stringify(given, function (key, value) {
			return this === given && (key === 'Locations' || key === 'Baked') || key === 'BiomeList' || key === 'ReliefSources' ? undefined : value;
		});
	},

	/*
	 * The sketch of a location with what the cells round it have (Owned), each turned into its frame by the points of the
	 * planet, and the rivers through it (Streams): {Sketch (undefined with none), Ways (the roads of them all)}. What is the
	 * same point of the planet is the same in each location that has it: on both sides of an outline the ground is one.
	 * Of the items of a cell beside, those that come near its square (their IDs of that cell: cell:item).
	 */
	Around: function (planet, id) {
		var self = this;
		var planets = this.$Service('ScenePlanet');
		var terrain = this.$Service('SceneTerrainGenerator');
		var grid = this.Grid(planet);
		var cell = this.Cell(id);
		var own = this.Owned(planet, id);
		var place = own.Place;
		var options = Object.assign({}, planet);
		var middle = planets.Direction(place.Latitude, place.Longitude);
		var reach = this.Extent(place) / 2 + 100;
		var here = null;
		var layers = [];
		var named = {};
		var ways = own.Ways.slice();
		var seen = {};
		var rivers;

		delete options.Locations;
		delete options.Baked;

		function layer (from) {
			if (!named[from.ID]) {
				named[from.ID] = {ID: from.ID, Name: from.Name, Items: []};

				layers.push(named[from.ID]);
			}

			return named[from.ID];
		}

		/* Whether what goes through points comes near its square: the box of them over it (a long way past a corner too). */
		function near (points) {
			var box = [Infinity, Infinity, -Infinity, -Infinity];

			points.forEach(function (point) {
				box = [Math.min(box[0], point[0]), Math.min(box[1], point[1]), Math.max(box[2], point[0]), Math.max(box[3], point[1])];
			});

			return box[0] < reach && box[1] < reach && box[2] > -reach && box[3] > -reach;
		}

		/* What a cell beside has, turned into this frame: a point of theirs here, what more it has ([x, z, level]) kept. */
		function bring (other, theirs) {
			var there = terrain.Site({Options: options, Latitude: theirs.Place.Latitude, Longitude: theirs.Place.Longitude, Turn: theirs.Place.Turn});

			function moved (point) {
				var at = here.Local(there.Direction(point[0], point[1]));

				return [at[0], at[1]].concat(point.slice(2));
			}

			theirs.Layers.forEach(function (one) {
				one.Items.forEach(function (item) {
					var made = Object.assign({}, item);
					var from;
					var to;

					if (item.Points)
						made.Points = item.Points.map(moved);

					if (item.At)
						made.At = moved(item.At);

					if (!near(made.Points || [made.At])) return;

					/* Its way along its level, turned as its frame is to this one. */
					if (item.Contour !== undefined && item.Points && item.Points.length) {
						from = moved(item.Points[0]);
						to = moved([item.Points[0][0] + Math.cos(item.Contour) * 10, item.Points[0][1] + Math.sin(item.Contour) * 10]);
						made.Contour = Math.round(Math.atan2(to[1] - from[1], to[0] - from[0]) * 1000) / 1000;
					}

					/* A settlement is one of the planet (its ID its own); what else, of its cell. */
					if (item.Type !== 'settlement')
						made.ID = other.ID + ':' + item.ID;

					layer(one).Items.push(made);
				});
			});

			theirs.Ways.forEach(function (way) {
				var points = way.Points.map(moved);
				if (near(points))
					ways.push({ID: other.ID + ':' + way.ID, Class: way.Class, Points: points});
			});
		}

		rivers = this.Streams(options, place);

		if (rivers)
			layer(rivers.Layers[0]).Items = rivers.Layers[0].Items.slice();

		own.Layers.forEach(function (one) {
			layer(one).Items = layer(one).Items.concat(one.Items);
		});

		/* The cells round it: those beside and theirs, as far as one beside on a diagonal. */
		seen[id] = true;

		planets.CellNeighbours(grid.Radius, grid.Size, cell).forEach(function (side) {
			[side].concat(planets.CellNeighbours(grid.Radius, grid.Size, side)).forEach(function (other) {
				var at;
				var theirs;

				if (seen[other.ID]) return;

				seen[other.ID] = true;
				at = planets.CellPlace(grid.Radius, other);

				if (Math.acos(Math.max(-1, Math.min(1, planets.Dot(planets.Direction(at.Latitude, at.Longitude), middle)))) * grid.Radius > grid.Size * 1.6) return;

				theirs = self.Owned(planet, other.ID);

				if (!theirs.Layers.length && !theirs.Ways.length) return;

				here = here || terrain.Site({Options: options, Latitude: place.Latitude, Longitude: place.Longitude, Turn: place.Turn});

				bring(other, theirs);
			});
		});

		layers = layers.filter(function (one) {
			return one.Items.length;
		});

		return {Sketch: layers.length ? {Layers: layers} : undefined, Ways: ways};
	},

	/* The outline of a location as the step Border of SceneWorld takes it: what is past it, its passages, its sides open. */
	Bordered: function (planet, cell, place) {
		var planets = this.$Service('ScenePlanet');
		var grid = this.Grid(planet);
		var told = (planet.Locations || {})[cell.ID] || null;
		var passages = told && told.Passages || [];
		/* The sides with a location told beside and no passage on them: past them is that location all along, not what is past the outline. */
		var open = [];

		planets.CellNeighbours(grid.Radius, grid.Size, cell).forEach(function (other, side) {
			var through = passages.some(function (passage) {
				return passage.Side === side;
			});
			if ((planet.Locations || {})[other.ID] && !through)
				open.push(side);
		});

		return {Points: place.Points, Sides: place.Sides, Beyond: told && told.Beyond || 'far', Passages: passages, Open: open};
	},

	/* The sketch of the ground of a location of a planet: its rivers (Streams), its settlements (Towns), its highways (Trunks) and its caves (Caverns); undefined with none. */
	Sketch: function (planet, place) {
		var trunks = this.Trunks(planet, place);
		var layers = [this.Streams(planet, place), this.Towns(planet, place, trunks), trunks, this.Caverns(planet, place)].filter(Boolean).map(function (sketch) {
			return sketch.Layers[0];
		});

		return layers.length ? {Layers: layers} : undefined;
	},

	/* The side of the square ground of a location: its outline and a margin round it to see what is past it, metres. */
	Extent: function (place) {
		var far = 0;

		place.Points.forEach(function (point) {
			far = Math.max(far, Math.abs(point[0]), Math.abs(point[1]));
		});

		return Math.ceil(far * 2 + this.Margin * 2);
	},

	Margin: 240,

	/* A cell of its ID (of either grid). */
	Cell: function (id) {
		return this.$Service('ScenePlanet').CellOf(id);
	},

	At: function (planet, latitude, longitude) {
		var planets = this.$Service('ScenePlanet');
		var grid = this.Grid(planet);

		return planets.CellAt(grid.Radius, grid.Size, planets.Direction(latitude, longitude), grid.Kind).ID;
	},

	Location: function (planet, id) {
		var planets = this.$Service('ScenePlanet');
		var grid = this.Grid(planet);
		var cell = this.Cell(id);
		var told = (planet.Locations || {})[id] || null;
		var place = planets.CellPlace(grid.Radius, cell);
		var options = Object.assign({}, planet);
		var passages = told && told.Passages || [];
		var neighbours = planets.CellNeighbours(grid.Radius, grid.Size, cell);

		/* The ground of a location is of the planet as it is: not of the locations baked into it (its own among them). */
		delete options.Locations;
		delete options.Baked;

		/* Its sketch (of a World not told) with what the cells round it have, and with caves in it what grows in them. */
		var around = told && told.World ? null : this.Around(planet, id);
		var sketch = around ? around.Sketch : null;
		var caved = !!sketch && sketch.Layers.some(function (layer) {
			return layer.ID === 'caves';
		});


		var made = this;

		/* The World of the planet there (of what is told of it): of a location of a model, with its model laid into it (Insert). */
		function worldOf (layers) {
			return made.$Service('SceneWorld').Library({Size: made.Extent(place), Planet: {Options: options, Latitude: place.Latitude, Longitude: place.Longitude, Turn: place.Turn}, Sketch: layers ? {Layers: layers} : undefined, Scatters: caved ? [{Kind: 'dripstones'}, {Kind: 'cave-floor'}, {Kind: 'cave-crystals'}] : undefined, Border: made.Bordered(planet, cell, place), Roads: options.LocationRoads === false ? undefined : around ? {Ways: around.Ways} : true});
		}

		var world = told && told.World || worldOf(sketch ? sketch.Layers : null);

		if (told && told.Kind === 'model' && told.Model && !told.World)
			world = worldOf((sketch ? sketch.Layers : []).concat([this.Insert(told, this.InsertBase(planet, id, world, told))]));

		return {
			ID: cell.ID,
			Cell: cell,
			Place: place,
			Kind: told && told.Kind || 'generated',
			Model: told && told.Model || '',
			Told: !!told,
			World: world,
			Passages: passages,
			Beyond: told && told.Beyond || 'far',
			Sides: neighbours.map(function (other, side) {
				return {Side: side, To: other.ID, Told: !!(planet.Locations || {})[other.ID], Passages: passages.filter(function (passage) {
					return passage.Side === side;
				})};
			})
		};
	},

	/*
	 * The layer of the sketch of a location of a model (Kind model): its model (Model, scaled by Size, turned by Turn
	 * degrees) laid as it is in the middle of the ground of the planet (an item insert: the ground of the scene is the
	 * floors of the model there), its lowest point at base (metres; 0 when not told). Its outline: Outline when told
	 * (points round its middle, [x, z, top] of the model at its size: top the height of the model there over its lowest
	 * point; a map of a game is no square), else the square of Extent ([width, depth], 300 by 300), its top 0. The ground
	 * under it level under its lowest point (Low: base less 3 m), and round it the ground going to the top of the model by
	 * each point of its outline, smoothly over Band (120 m): the ground meets its edge all round, higher or lower as the
	 * ground there is (the sketch type insert). Nothing wild grows under it (a mask of Wild: seen through the holes of a
	 * map); what the sketch places there, and its Plants, grow on the model.
	 */
	Insert: function (told, base) {
		var extent = told.Extent || [300, 300];
		var turn = (Number(told.Turn) || 0) * Math.PI / 180;
		var at = Number(base) || 0;
		var w = extent[0] / 2;
		var d = extent[1] / 2;
		var given = told.Outline && told.Outline.length > 2 ? told.Outline : [[-w, -d, 0], [w, -d, 0], [w, d, 0], [-w, d, 0]];
		/* Turned as the model is (as a Facing turns: x to (cos, -sin), z to (sin, cos)). */
		var points = given.map(function (point) {
			return [Math.round((point[0] * Math.cos(turn) + point[1] * Math.sin(turn)) * 100) / 100, Math.round((point[1] * Math.cos(turn) - point[0] * Math.sin(turn)) * 100) / 100];
		});
		/*
		 * The heights of its edge for the ground round it: by the points of its hull (the smallest convex outline round it), each
		 * the top of the model there, eased with the two beside it. Of a convex line the nearest point goes on smoothly all round
		 * it: by the outline itself, where its nearest piece changed (by a hollow of it) the ground stepped. Regression: walls and
		 * shelves of earth round the model, the tops of points side by side 15 m apart.
		 */
		var hull = this.Hull(given.map(function (point, index) {
			return [points[index][0], points[index][1], Number(point[2]) || 0];
		}));
		/* By the edge itself (within Near, 30 m), the top of the model by each point of its outline: the ground meets it there. */
		var levels = given.map(function (point, index) {
			var before = Number(given[(index + given.length - 1) % given.length][2]) || 0;
			var after = Number(given[(index + 1) % given.length][2]) || 0;

			return Math.round((at + (before + (Number(point[2]) || 0) * 2 + after) / 4) * 100) / 100;
		});
		var hullLevels = hull.map(function (point, index) {
			return Math.round((at + (hull[(index + hull.length - 1) % hull.length][2] + point[2] * 2 + hull[(index + 1) % hull.length][2]) / 4) * 100) / 100;
		});

		/*
		 * The ground under it (Ground: {Side, Radius, Heights}: a grid of Side by Side round its middle, Radius metres each way,
		 * of heights over its lowest point; turned as it is): under its floors, and where it has none (a hole in a floor, a hill
		 * of no top), where the top of what is round it is, the ground in the place of what it has not. Regression: the hills
		 * of a map with no top over them were shafts down to the ground lowered under it, a hole of the floor a white pit.
		 * GroundEdits: what is changed of it by hand, apart from it (its item's Edits, SceneTerrainGenerator.InsertEdited):
		 * raise, lower, smooth of its heights, hide and show of the land under the model.
		 */
		var grid = told.Ground && told.Ground.Side > 1 ? this.InsertGrid(told.Ground, turn, at) : null;
		/*
		 * What grows on it (Plants: {Side, Radius, Cover}: a grid of Side by Side round its middle in its own axes, Radius metres
		 * each way, Cover a byte a cell in base64: how green and flat its top is there, of the colours of its textures; turned
		 * as it is: Turn) and how thick (Fill: {Grass, Bushes, Trees}, SceneScatter): grass where it is green, bushes by the
		 * edges of the green, rare trees in the middle of it, on the model itself (SceneTerrainGenerator.InsertCover).
		 */
		var plants = told.Plants && told.Plants.Side > 1 && told.Plants.Cover ? {Side: Math.round(Number(told.Plants.Side)), Radius: Number(told.Plants.Radius) || 1, Cover: String(told.Plants.Cover), Turn: turn} : null;

		return {ID: 'insert', Name: 'insert', Visible: true, Strength: 1, Items: [
			{ID: 'insert', Type: 'insert', Points: points, Hull: hull.map(function (point) {
				return [point[0], point[1]];
			}).concat([[hull[0][0], hull[0][1]]]), HullLevels: hullLevels.concat([hullLevels[0]]), Levels: levels, Near: 30, Ramp: 2, Data: grid, Edits: Array.isArray(told.GroundEdits) ? told.GroundEdits : [], Side: grid ? grid.Side : 2, GridRadius: grid ? grid.Radius : 0, Low: Math.round((at - (Number(told.Under) || 3)) * 100) / 100, Band: Number(told.Band) || 120, Base: at, Model: told.Model, Size: Number(told.Size) || 1, Turn: Number(told.Turn) || 0, Plants: plants, Fill: told.Fill && typeof told.Fill === 'object' ? told.Fill : null},
			/*
			 * After it: a mask holds back what comes after it, not what came before; of what grows, only what grows wild (Wild):
			 * what the sketch places there grows on the model.
			 */
			{ID: 'insert-mask', Type: 'mask', Points: points, Edge: 1, Wild: true}
		]};
	},

	/*
	 * A grid of the ground under a model of its own heights ({Side, Radius, Heights} over its lowest point, in its own axes)
	 * turned by turn (radians, as a Facing) and over at: {Side, Radius, Heights} of the location (a bigger Radius when turned,
	 * the corners of no point of it at its edge, nearest).
	 */
	InsertGrid: function (given, turn, at) {
		var side = Math.round(Number(given.Side));
		var radius = Number(given.Radius) || 1;
		var reach = Math.abs(turn) > 1e-6 ? radius * (Math.abs(Math.cos(turn)) + Math.abs(Math.sin(turn))) : radius;
		var c = Math.cos(turn);
		var s = Math.sin(turn);
		var heights = [];
		var i;
		var j;

		for (j = 0; j < side; j++) {
			for (i = 0; i < side; i++) {
				var x = -reach + i * reach * 2 / (side - 1);
				var z = -reach + j * reach * 2 / (side - 1);
				/* Of the axes of the model: back by its turn (a Facing turns x to (cos, -sin), z to (sin, cos)). */
				var u = Math.round((x * c - z * s + radius) / (radius * 2) * (side - 1));
				var v = Math.round((x * s + z * c + radius) / (radius * 2) * (side - 1));

				u = Math.max(0, Math.min(side - 1, u));
				v = Math.max(0, Math.min(side - 1, v));

				heights.push(Math.round((at + (Number(given.Heights[v * side + u]) || 0)) * 100) / 100);
			}
		}

		return {Side: side, Radius: reach, Heights: heights};
	},

	/* The convex hull of points ([x, z, ...]: the others kept), round in the order of the points (Andrew's monotone chain). */
	Hull: function (points) {
		var sorted = points.slice().sort(function (a, b) {
			return a[0] - b[0] || a[1] - b[1];
		});
		var lower = [];
		var upper = [];
		var i;

		function cross (o, a, b) {
			return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
		}

		for (i = 0; i < sorted.length; i++) {
			while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], sorted[i]) <= 0)
				lower.pop();

			lower.push(sorted[i]);
		}

		for (i = sorted.length - 1; i >= 0; i--) {
			while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], sorted[i]) <= 0)
				upper.pop();

			upper.push(sorted[i]);
		}

		return lower.slice(0, -1).concat(upper.slice(0, -1));
	},

	/*
	 * Where the model of a location of a model stands on the ground of the planet there (its World of no model: world): the
	 * height of its lowest point, so that the top of the model by each point of its outline meets the ground 25 m out of
	 * it (the median of the ground less its top there); once a location of a planet.
	 */
	InsertBase: function (planet, id, world, told) {
		var kept = this.InsertKept = this.InsertKept || {};
		var key = this.Stamp(planet) + '|' + id + '|' + JSON.stringify(told);
		var turn = (Number(told.Turn) || 0) * Math.PI / 180;
		var field;
		var list;

		if (kept[key] !== undefined) return kept[key];

		if (Object.keys(kept).length > 16)
			this.InsertKept = kept = {};

		field = this.$Service('SceneTerrainGenerator').Flat(this.$Service('SceneWorld').Make(world).Ground);
		list = (told.Outline && told.Outline.length > 2 ? told.Outline : [[0, 0, 0]]).map(function (point) {
			var far = Math.hypot(point[0], point[1]) || 1;
			var x = point[0] * (far + 25) / far;
			var z = point[1] * (far + 25) / far;

			return field.Height(x * Math.cos(turn) + z * Math.sin(turn), z * Math.cos(turn) - x * Math.sin(turn)) - (Number(point[2]) || 0);
		}).sort(function (a, b) {
			return a - b;
		});

		kept[key] = Math.round(list[Math.floor(list.length / 2)] * 100) / 100;

		return kept[key];
	},

	Open: function (planet, id) {
		return this.Location(planet, id).Sides.filter(function (side) {
			return !side.Told;
		}).map(function (side) {
			return {Side: side.Side, To: side.To};
		});
	},

	Tell: function (planet, id, changes) {
		var made = JSON.parse(JSON.stringify(planet || {}));

		made.Locations = made.Locations || {};
		made.Locations[id] = Object.assign({ID: id, Kind: 'generated', Passages: [], Beyond: 'far'}, made.Locations[id] || {}, changes || {});

		return made;
	},

	Forget: function (planet, id) {
		var made = JSON.parse(JSON.stringify(planet || {}));
		if (made.Locations)
			delete made.Locations[id];

		if (made.Baked)
			delete made.Baked[id];

		return made;
	},

	/*
	 * The planet with a location baked into it: the heights of its ground as its World makes it (edits and all), Side by
	 * Side over its square (64), or heights given ({Side, Heights}: of a model), so the globe, the surface seen from the air
	 * and the horizon of the locations beside show it as it is.
	 */
	Bake: function (planet, id, side, given) {
		var location = this.Location(planet, id);
		var made = JSON.parse(JSON.stringify(planet || {}));
		var count = Math.max(2, Math.round(Number(given && given.Side || side) || 64));
		var heights = given && given.Heights ? Array.prototype.slice.call(given.Heights) : [];
		var ground;
		var field;
		var size;
		var row;
		var column;

		if (!heights.length) {
			ground = this.$Service('SceneWorld').Make(location.World).Ground;
			field = this.$Service('SceneTerrainGenerator').Flat(ground);
			size = ground.Size;

			for (row = 0; row < count; row++) {
				for (column = 0; column < count; column++)
					heights.push(Math.round(field.Height(-size / 2 + column * size / (count - 1), -size / 2 + row * size / (count - 1)) * 10) / 10);
			}
		}

		made.Baked = made.Baked || {};
		made.Baked[id] = {Latitude: location.Place.Latitude, Longitude: location.Place.Longitude, Turn: location.Place.Turn, Size: given && given.Size || size || this.Extent(location.Place), Side: count, Heights: heights, Edge: this.Margin};

		return made;
	},

	Passage: function (planet, id, passage) {
		var location = this.Location(planet, id);
		var side = location.Sides[passage.Side];
		var other;
		var back;
		var made;
		var given = {Side: Number(passage.Side), At: Math.max(0, Math.min(1, Number(passage.At) || 0.5)), Kind: passage.Kind || 'path', Width: Number(passage.Width) || 4, Mode: passage.Mode === 'passage' ? 'passage' : 'seamless', To: side.To};

		made = this.Tell(planet, id, {Passages: location.Passages.concat([given])});

		/* The neighbour's side that faces this one, and the passage on it, along it the other way. */
		other = this.Location(made, side.To);
		back = other.Sides.filter(function (each) {
			return each.To === id;
		})[0];

		if (back)
			made = this.Tell(made, side.To, {Passages: other.Passages.concat([{Side: back.Side, At: 1 - given.At, Kind: given.Kind, Width: given.Width, Mode: given.Mode, To: id}])});

		return made;
	}
});
