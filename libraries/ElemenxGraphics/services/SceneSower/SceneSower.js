/*
 * SceneSower: what the Scatter of a Scene sows in a square of a ground, worked out off the main thread (Work(): the
 * workers of Workers.Pool) or in the page, the same things for the same seed either way.
 * - Sow(job) sows squares of a ground by its rules: job {Squares ([{X, Z}]), Context (what they share: itself, or the
 *   name a worker keeps it under by Share of Workers)}; a job without a Context is its context too. A context is {Key (of
 *   the ground and the rules: a worker makes the field once for it), Options (of the field of the ground,
 *   SceneTerrainGenerator.Flat), Roads (painted on it), Kept (the cells of 4 by 4 where a house of a village stands:
 *   ['x:z']), Rules (of Scatter, of a biome, of a sketch: Shapes, Density, Size, MinHeight, MaxHeight, MaxSlope, Cover,
 *   Patch, Clumps, Seed, Passability, Blocks, Reach, Grid, Area, Line, Rows, Spacing, Gap, Way, Fit, Gates ([{X, Z, Radius}]: a line is open there), Fixed ([{X, Z, Turn, Model, Variant, Size (metres) or Scale (of its own size)}]), Biome (the
 *   land of a ground of lands by their climate it grows in), Under (floor or ceiling: on the floor or the roof of a cave under
 *   the ground of a volume, Under(field, place, ceiling), none under the sky), Source (of a graph, below), Parameters (of its graph)), Free
 *   ({Areas, Lines}: where the sketch keeps the ground free; Wild {Areas, Lines}: where what grows wild does not, a rule of
 *   a land: Biome), Models ({name: {Size, Keys (the Key of SceneModels.Make of
 *   each of 16 variants)}}), Size (of a square, 48), Surface (the top of a model laid into the ground, Surfaced: what grows
 *   there stands on it), and in the page Field (the field itself, not made again)}. It gives
 *   {Squares: [{X, Z, Lists ({key: {Places, Extra (Float32Array, four numbers a thing), Count, Reach}}), Center}], Blocked
 *   (the cells of 2 by 2 what was sown stops the way through), Things}.
 * - A rule of a graph: Graph, a generator of Blueprints that tells where a thing grows and how, in place of MinHeight,
 *   MaxHeight, MaxSlope, Cover and Clumps. Inputs X, Z, Height, Slope, Moisture, Temperature (of the climate of the
 *   ground), Random and Other (numbers of 0 to 1 of the place); results Grow (true, or a number over 0.5), Size (in sizes of
 *   its model), Turn (radians), Shape (the index of one of its Shapes), each left to the rule when it is not there.
 *   Compile(rules), in the page, makes each graph JavaScript (Source) for a worker; LibraryScatter(rule) the graph of a
 *   rule as it is sown with none, the very same things: what an editor starts from; LibraryValues(rule) the numbers it is
 *   filled with (the source of a rule of none kept by them: made once for the same numbers).
 * - Work(): the pool of its workers, made once.
 * The same functions run in Node: they read no page.
 */
Elemenx.Service('SceneSower', {
	$Meta: {
		Description: 'What the Scatter of a Scene sows in squares of a ground, worked out in workers: the same things for the same seed.',
		Methods: ['Sow(job)', 'Under(field, place, ceiling)', 'Surfaced(field, surface)', 'Compile(rules)', 'LibraryScatter(rule)', 'LibraryValues(rule)', 'LibraryKey(values)', 'Work()']
	},

	/* The workers of the sowing: the field of the ground made as the page makes it, the noise and the chances of Models. */
	/*
	 * The workers that sow. What goes to them is made ready in the page first, whoever sends it: the rules of a job or of a
	 * context made by Compile, the code of its ground shared (ShareGround); a worker makes no code.
	 */
	Work: function () {
		var self = this;
		var pool = this.$Service('Workers').Pool('SceneSower', {Math: true, Noise: true, Random: true, Pathfinding: true, Blueprints: true, Geometry: true, ScenePlanet: true, SceneTerrainGenerator: true, LayoutBlueprints: true, SceneSower: true}, 2);
		var run;
		var share;

		function ready (data) {
			if (!data || typeof data !== 'object') return;

			if (data.Rules)
				data.Rules = self.Compile(data.Rules);

			self.$Service('SceneTerrainGenerator').ShareGround(pool, data.Options, true);
		}

		if (pool.SowReady || pool.Inline()) return pool;

		pool.SowReady = true;
		run = pool.Run;
		share = pool.Share;

		pool.Run = function (service, method, args) {
			(args || []).forEach(ready);

			return run.apply(pool, arguments);
		};

		pool.Share = function (key, data) {
			ready(data);

			return share.apply(pool, arguments);
		};

		return pool;
	},

	/* The numbers of a seed, as SceneModels.Random gives them: the same things for the same seed in a worker and in the page. */
	Random: function (text) {
		return this.$Service('Random').Seeded(text);
	},

	Source: function (names) {
		return this.$Service('Workers').Source(this, names);
	},

	/* The field of the ground of a job, made once for its Key (in a worker, kept for the next jobs), with its roads painted. */
	Ground: function (job) {
		/*
		 * The grounds of the last few keys (the ground of the scene and those of the cells round it, their jobs one after
		 * another). Regression: one kept, each job of another made its own again.
		 */
		var grounds = this.Grounds = this.Grounds || [];
		var made = this.Made = this.Made || {};
		var field;
		var kept;
		var i;

		if (made.Key === job.Key) return made;

		for (i = 0; i < grounds.length; i++) {
			if (grounds[i].Key === job.Key) {
				this.Made = grounds[i];

				return this.Made;
			}
		}

		/* In the page the field of the ground is given as it is: it is not made again. */
		field = job.Field || this.$Service('SceneTerrainGenerator').Field('Flat', job.Options);
		kept = {};

		(job.Kept || []).forEach(function (cell) {
			kept[cell] = true;
		});

		if (!job.Field && job.Roads && job.Roads.length)
			field = Object.assign(Object.create(field), {Roads: job.Roads});

		/* A model laid into the ground (Surface): what grows on it stands on its top, not on the ground under it. */
		if (!job.Field && job.Surface)
			field = this.Surfaced(field, job.Surface);

		this.Made = {Key: job.Key, Field: field, Kept: kept, Boxes: {}};

		grounds.push(this.Made);

		if (grounds.length > 12)
			grounds.shift();

		return this.Made;
	},

	Within: function (points, x, z) {
		var inside = false;
		var i;
		var j;

		for (i = 0, j = points.length - 1; i < points.length; j = i++) {
			if (points[i][1] > z !== points[j][1] > z && x < (points[j][0] - points[i][0]) * (z - points[i][1]) / (points[j][1] - points[i][1]) + points[i][0])
				inside = !inside;
		}

		return inside;
	},

	Near: function (points, x, z, reach) {
		var i;

		for (i = 0; i + 1 < points.length; i++) {
			var ax = points[i][0];
			var az = points[i][1];
			var dx = points[i + 1][0] - ax;
			var dz = points[i + 1][1] - az;
			var t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
			if (Math.hypot(ax + dx * t - x, az + dz * t - z) < reach) return true;
		}

		return false;
	},

	/* The bounds of a list of points, a reach round them. */
	Box: function (points, reach) {
		var made = {X0: Infinity, Z0: Infinity, X1: -Infinity, Z1: -Infinity};

		points.forEach(function (point) {
			made.X0 = Math.min(made.X0, point[0]);
			made.Z0 = Math.min(made.Z0, point[1]);
			made.X1 = Math.max(made.X1, point[0]);
			made.Z1 = Math.max(made.Z1, point[1]);
		});

		return {X0: made.X0 - reach, Z0: made.Z0 - reach, X1: made.X1 + reach, Z1: made.Z1 + reach};
	},

	/* Whether a square is within the reach of the area or the line of a rule: a rule of a sketch sows only round its own place. */
	Touches: function (rule, square, size) {
		var points = rule.Area || rule.Line;
		var bounds;

		if (!points || !points.length) return true;

		bounds = this.Box(points, 8 + (Number(rule.Spacing) || 0) + (Number(rule.Gap) || 0));

		return square.X + size >= bounds.X0 && square.X <= bounds.X1 && square.Z + size >= bounds.Z0 && square.Z <= bounds.Z1;
	},

	/* What keeps a square free: the areas and the lines of the sketch that reach it. */
	Keeping: function (free, square, size) {
		var self = this;

		function reaches (points, reach) {
			var bounds = self.Box(points, reach);

			return square.X + size >= bounds.X0 && square.X <= bounds.X1 && square.Z + size >= bounds.Z0 && square.Z <= bounds.Z1;
		}

		function kept (one) {
			return {Areas: (one.Areas || []).filter(function (points) {
				return reaches(points, 0);
			}), Lines: (one.Lines || []).filter(function (line) {
				return reaches(line.Points, line.Reach);
			})};
		}

		return Object.assign(kept(free), {Wild: kept(free.Wild || {})});
	},

	/*
	 * Nothing of any rule grows where the sketch keeps the ground free; the things of a line stand on its way all the same.
	 * Radius: how far the thing reaches round its place (a large rock): none of it on a road. What grows wild (a rule of a
	 * land: Biome) none where its Wild keeps the ground free too (the fields of a settlement of a planet, its rivers and
	 * highways: SceneCanopy.SiteWays), what a sketch places there all the same (its gardens, its orchards).
	 */
	Free: function (rule, x, z, keep, radius) {
		var self = this;
		var wild = keep.Wild;

		if (rule.Line) return true;

		function free (one) {
			return !one.Areas.some(function (points) {
				return self.Within(points, x, z);
			}) && !one.Lines.some(function (line) {
				return self.Near(line.Points, x, z, line.Reach + (radius || 0));
			});
		}

		return free(keep) && !(rule.Biome && wild && !free(wild));
	},

	/*
	 * A field with the top of a model laid into it over its ground (surface {X, Z, Half, Side, Top}: a grid of Side by Side
	 * round X, Z, Half metres each way, of the heights of the top of the model where it covers the ground, NaN where it does
	 * not; Scene: Field.Inserted.Cut): its Height and its Slope there of that top, elsewhere of the ground. In the page the
	 * field of the scene is so already.
	 */
	Surfaced: function (field, surface) {
		var made = Object.create(field);
		var top = surface.Top;
		var side = surface.Side;
		var half = surface.Half;

		function on (x, z) {
			var u = (x - surface.X + half) / (2 * half) * side - 0.5;
			var v = (z - surface.Z + half) / (2 * half) * side - 0.5;
			var i = Math.floor(u);
			var j = Math.floor(v);
			var a;
			var b;
			var c;
			var d;

			if (i < 0 || j < 0 || i >= side - 1 || j >= side - 1) return null;

			a = top[j * side + i];
			b = top[j * side + i + 1];
			c = top[(j + 1) * side + i];
			d = top[(j + 1) * side + i + 1];

			/* By the edge of what it covers: its nearest cell, none of the ground under it mixed in. */
			if (a !== a || b !== b || c !== c || d !== d) {
				a = top[Math.round(v) * side + Math.round(u)];

				return a === a ? a : null;
			}

			u -= i;
			v -= j;

			return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
		}

		made.Height = function (x, z) {
			var found = on(x, z);

			return found === null ? field.Height.apply(field, arguments) : found;
		};

		made.Slope = function (x, z) {
			var here = on(x, z);
			var e = 2 * half / side;
			var dx;
			var dz;

			if (here === null)
				return field.Slope.apply(field, arguments);

			dx = (made.Height(x + e, z) - made.Height(x - e, z)) / (2 * e);
			dz = (made.Height(x, z + e) - made.Height(x, z - e)) / (2 * e);

			return 1 - 1 / Math.sqrt(1 + dx * dx + dz * dz);
		};

		return made;
	},

	/* Where a building stands: the lowest of its corners, so no corner of it hangs over the ground. */
	Footing: function (field, one) {
		var half = [(one.Width || 0) / 2, (one.Depth || 0) / 2];
		var c = Math.cos(one.Turn || 0);
		var s = Math.sin(one.Turn || 0);
		var low = field.Height(one.X, one.Z);

		[[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (corner) {
			var x = corner[0] * half[0];
			var z = corner[1] * half[1];

			low = Math.min(low, field.Height(one.X + c * x + s * z, one.Z + c * z - s * x));
		});

		return low;
	},

	/* The cells of 2 by 2 a building of that width and depth covers, turned as it stands. */
	Footprint: function (x, z, turn, width, depth) {
		var cells = [];
		var c = Math.cos(turn || 0);
		var s = Math.sin(turn || 0);
		var u;
		var v;

		for (u = -width / 2; u <= width / 2; u += 1.5) {
			for (v = -depth / 2; v <= depth / 2; v += 1.5)
				cells.push(Math.floor((x + c * u + s * v) / 2) + ':' + Math.floor((z + c * v - s * u) / 2));
		}

		return cells;
	},

	/* The places of a rule of a sketch in a square: in rows over its area, a piece at each step of its line, or none. */
	Places: function (rule, square, random, size) {
		var places = [];
		var spacing = Math.max(0.3, Number(rule.Spacing) || 2);
		var points = rule.Line;
		var way;
		var i;

		/* Things at their places: the buildings of lots, the towers and the gates of walls. */
		if (rule.Fixed) {
			return rule.Fixed.filter(function (one) {
				return one.X >= square.X && one.X < square.X + size && one.Z >= square.Z && one.Z < square.Z + size;
			}).map(function (one) {
				return [one.X, one.Z, one.Turn || 0, one.Model, one];
			});
		}

		if (rule.Rows) {
			var gap = Math.max(0.3, Number(rule.Gap) || spacing);
			var angle = (Number(rule.Way) || 0) * Math.PI / 180;
			var c = Math.cos(angle);
			var s = Math.sin(angle);
			var reach = size * 0.75;
			var cx = square.X + size / 2;
			var cz = square.Z + size / 2;
			var u;
			var v;

			/* The rows of the whole ground, fixed to its origin: the squares next to each other meet in them. */
			var u0 = Math.floor((cx * c + cz * s - reach) / spacing);
			var v0 = Math.floor((-cx * s + cz * c - reach) / gap);

			for (v = v0; v * gap < -cx * s + cz * c + reach; v++) {
				for (u = u0; u * spacing < cx * c + cz * s + reach; u++) {
					var x = u * spacing * c - v * gap * s;
					var z = u * spacing * s + v * gap * c;
					if (x >= square.X && x < square.X + size && z >= square.Z && z < square.Z + size)
						places.push([x + random(-0.08, 0.08) * spacing, z + random(-0.08, 0.08) * spacing, -angle]);
				}
			}

			return places;
		}

		if (!points)
			return places;

		/*
		 * Along the line: the same steps from its start whatever square (a piece at the middle of each step), each piece turned
		 * along its way, over as many of its points as a step crosses (a line of short pieces: the way of a road).
		 */
		var walked = 0;
		var next = spacing / 2;

		for (i = 0; i + 1 < points.length; i++) {
			var dx = points[i + 1][0] - points[i][0];
			var dz = points[i + 1][1] - points[i][1];
			var length = Math.hypot(dx, dz);

			way = Math.atan2(-dz, dx);

			for (; next <= walked + length && length > 0; next += spacing) {
				var px = points[i][0] + dx * (next - walked) / length;
				var pz = points[i][1] + dz * (next - walked) / length;

				/* A wall leaves the way of its gates open. */
				var gated = (rule.Gates || []).some(function (gate) {
					return Math.hypot(gate.X - px, gate.Z - pz) < (Number(gate.Radius) || 5);
				});
				if (!gated && px >= square.X && px < square.X + size && pz >= square.Z && pz < square.Z + size)
					places.push([px, pz, way]);
			}

			walked += length;
		}

		return places;
	},

	/*
	 * The land of a place of a ground of lands by their climate (Biomes): where they meet, one of them by their parts, the
	 * same for the same place, so their things mingle at the edge. Kept for the place.
	 */
	Land: function (ground, place) {
		var key = place[0] + ':' + place[1];
		var lands;
		var pick;
		var i;

		/*
		 * Kept for places asked again, no more than 20 000 of them: begun again past that. Regression: kept for every place
		 * ever sown of a ground, tens of megabytes in each worker, growing for as long as the ground was.
		 */
		if (!ground.Lands || ground.LandsCount >= 20000) {
			ground.Lands = {};
			ground.LandsCount = 0;
		}

		if (ground.Lands[key] !== undefined) return ground.Lands[key];

		ground.LandsCount++;

		lands = ground.Field.Biome(place[0], place[1]).List;
		pick = this.$Service('Math').PlaceRandom(place[0], place[1], true);

		for (i = 0; i < lands.length - 1 && pick >= lands[i].Weight; i++)
			pick -= lands[i].Weight;

		ground.Lands[key] = lands[i] ? lands[i].Name : '';

		return ground.Lands[key];
	},

	/*
	 * Rules with a graph (Graph: a generator of Blueprints) made ready to sow, in the page: each with the source of its graph made
	 * JavaScript (Source), its graph left out, so a worker runs it with no Blueprints of its own. Rules without one as they are.
	 */
	Compile: function (rules) {
		var self = this;
		var blueprints = this.$Service('Blueprints');

		return (rules || []).map(function (rule) {
			var made;
			var copy;
			var library;

			if (rule.Source || rule.Under || rule.Fixed) return rule;

			/*
			 * A rule of no graph sows by the library graph (LibraryScatter): its own numbers, the one source of them, kept by them
			 * (Regression: each rule read its graph and hashed it again for the code kept, a second and more for a location).
			 */
			library = rule.Graph ? null : 'library:' + JSON.stringify(self.LibraryKey(self.LibraryValues(rule))) + JSON.stringify(rule.Parameters || {});
			self.Compiled = self.Compiled || {};

			if (library && self.Compiled[library] !== undefined) {
				copy = Object.assign({}, rule, {Source: self.Compiled[library]});

				delete copy.Graph;

				return copy;
			}

			if (!rule.Graph)
				rule = Object.assign({}, rule, {Graph: self.LibraryScatter(rule)});

			/* Of numbers: typed, its parameters those it runs with (Blueprints.NumericCode); else its Code. */
			made = blueprints.NumericCode && blueprints.NumericCode(typeof rule.Graph === 'string' ? JSON.parse(rule.Graph) : rule.Graph, rule.Parameters || {}) || blueprints.Code(typeof rule.Graph === 'string' ? JSON.parse(rule.Graph) : rule.Graph);
			copy = Object.assign({}, rule, {Source: made ? made.Source : null});

			if (library)
				self.Compiled[library] = copy.Source;

			delete copy.Graph;

			return copy;
		});
	},

	/*
	 * What the graph of a rule says of a place: its inputs X, Z, Height, Slope, Moisture and Temperature (of the climate of the
	 * ground), Random and Other (two numbers of 0 to 1 of the place, the same for the same place); its results Grow (whether a
	 * thing grows there: true, or a number over 0.5), Size (in sizes of its model), Turn (radians) and Shape (the index of one
	 * of its Shapes), each left to the rule when it does not tell it. Parameters of the rule are those of the graph.
	 */
	Grown: function (rule, place, height, field) {
		var x = place[0];
		var z = place[1];
		var growers = this.Growers = this.Growers || {};
		var run = growers[rule.Source] = growers[rule.Source] || new Function('B', 'M', 'N', rule.Source)(this.$Service('Blueprints'), this.$Service('Math'), this.$Service('Noise'));
		var inputs = {X: x, Z: z, Height: height, Random: this.$Service('Math').PlaceRandom(x, z), Other: this.$Service('Math').PlaceRandom(x, z, true)};
		var weather = null;
		var made;

		/* What costs is read only when the graph reads it. */
		function climate () {
			weather = weather || (field.Climate ? field.Climate(x, z) : {Moisture: 0.5, Temperature: 0.5});

			return weather;
		}

		Object.defineProperty(inputs, 'Slope', {enumerable: true, get: function () {
			return field.Slope(x, z);
		}});
		Object.defineProperty(inputs, 'Moisture', {enumerable: true, get: function () {
			return climate().Moisture;
		}});
		Object.defineProperty(inputs, 'Temperature', {enumerable: true, get: function () {
			return climate().Temperature;
		}});

		made = run(rule.Parameters || {}, inputs) || {};

		return {Grow: made.Grow === undefined ? true : Number(made.Grow) > 0.5, Size: made.Size, Turn: made.Turn, Shape: made.Shape};
	},

	/*
	 * The graph of a rule as the sowing tells it with none (a generator of Blueprints for Graph of a rule): its heights
	 * (MinHeight, MaxHeight), its slope (MaxSlope), its patches (Cover, Patch) and its clumps (Clumps) as blocks, Grow of them
	 * all; the very same things grow of it. What an editor starts from to make a rule of its own.
	 */
	LibraryScatter: function (rule) {
		var blueprints = this.$Service('Blueprints');

		return blueprints.Fill(blueprints.Read(Elemenx.Resources('Blueprints', 'ElemenxGraphics/scatter')), this.LibraryValues(rule));
	},

	/*
	 * The numbers of the library graph that tell what it grows: its Seed is only that of the noise of its patches (Cover) and
	 * its clumps (Clumps), none with a Cover of 1 and no clumps: one source then for every seed. Regression: each thing of a
	 * street (220 of a town) made a source of its own as the ship came in, nearly two seconds of the page.
	 */
	LibraryKey: function (values) {
		return values.Cover >= 1 && values.Clumps <= 0 ? Object.assign({}, values, {Seed: '*'}) : values;
	},

	/* The numbers of a rule its library graph is filled with (LibraryScatter). */
	LibraryValues: function (rule) {
		var given = rule || {};

		/* Its tests that are not told hold everywhere: no MaxHeight, a Cover of 1, no Clumps. */
		return {
			Seed: String(given.Seed === undefined ? given.ID : given.Seed),
			MinHeight: given.MinHeight === undefined ? 1 : Number(given.MinHeight),
			MaxHeight: given.MaxHeight === undefined ? 1000000000 : Number(given.MaxHeight),
			MaxSlope: given.MaxSlope === undefined ? 0.3 : Number(given.MaxSlope),
			Cover: given.Cover === undefined ? 1 : Number(given.Cover),
			Patch: Number(given.Patch) || 60,
			Clumps: Math.min(1, Number(given.Clumps) || 0)
		};
	},

	/* The height a thing of a rule stands at, at a place; null where it does not grow. */
	Chance: function (rule, place, ground, noise, keep) {
		var terrain = this.$Service('SceneTerrainGenerator');
		var field = ground.Field;
		var height = field.Height(place[0], place[1]);

		if (ground.Kept[Math.floor(place[0] / 4) + ':' + Math.floor(place[1] / 4)]) return null;
		if (rule.Area && !this.Within(rule.Area, place[0], place[1])) return null;
		if (!this.Free(rule, place[0], place[1], keep)) return null;
		if (field.Roads && terrain.OnRoad(field, place[0], place[1], 3)) return null;
		if (rule.Biome && field.Biomes && this.Land(ground, place) !== rule.Biome) return null;

		/* Under: on the floor or the roof of a cave under the ground, none under the sky. */
		if (rule.Under)
			return this.Under(field, place, rule.Under === 'ceiling');

		/*
		 * The rest its graph tells (Grown): its own, or the library graph of its numbers (Compile). Regression: the height, the
		 * slope, the cover and the clumps of a rule of no graph were written out again here beside that graph.
		 */
		if (rule.Source) return height;

		throw new Error('Elemenx SceneSower: a rule is sown as Compile made it in the page, and this one was not: ' + (rule.Kind || rule.ID || ''));
	},

	/*
	 * The floor (or with ceiling the roof) of the highest hollow under the rock of a ground with a volume at a place: from
	 * the top of what its carves may change down, the first air over rock (rock over air), rock somewhere over it up to its
	 * height; null with none. A roof a little over it: what hangs there is set a little into it.
	 */
	Under: function (field, place, ceiling) {
		var volume = field.Volume;
		var top;
		var span;
		var roofed;
		var y;

		if (!volume)
			return null;

		top = volume.Ground(place[0], place[1]);
		span = volume.Span(place[0], place[1], top, 0, true);

		if (!span)
			return null;

		/*
		 * Over what the carves may change it is its height: rock up to it. Regression: begun in the air of a hall higher than
		 * that, no roof was found over it, and nothing grew in the cave but at its mouth.
		 */
		roofed = top > span[1];
		y = Math.min(span[1], top) - 0.25;

		/* A roof over that, in air there: up to where the rock begins. */
		if (ceiling && roofed && volume.Density(place[0], y, place[1]) <= 0) {
			while (y < top && volume.Density(place[0], y, place[1]) <= 0)
				y += 0.25;

			return y < top ? y - 0.075 : null;
		}

		for (; y > span[0]; y -= 0.25) {
			var here = volume.Density(place[0], y, place[1]) > 0;
			var below = volume.Density(place[0], y - 0.25, place[1]) > 0;

			if (here) {
				roofed = true;

				if (ceiling && !below) return y + 0.05;
			}
			else if (below && roofed && !ceiling) {
				return y - 0.125;
			}
		}

		return null;
	},

	Sow: function (job) {
		var self = this;
		/* What the squares share: told in the job, or kept by a worker under its name (Workers, Share). */
		var context = typeof job.Context === 'string' ? this.$Shared(job.Context) : job.Context || job;
		var ground = this.Ground(context);
		var field = ground.Field;
		var math = this.$Service('Math');
		var size = Number(context.Size) || 48;
		var blocked = {};
		var things = 0;
		var noises = {};

		/* Rules not made by Compile (a direct call): made here, once; the code of a graph is kept by its key (NumericCode). */
		if (context.Rules.some(function (rule) {
			return !rule.Source && !rule.Under && !rule.Fixed;
		}))
			context.Rules = this.Compile(context.Rules);

		var squares = job.Squares.map(function (square) {
			var lists = {};
			var keep = self.Keeping(context.Free || {}, square, size);
			var made = {X: square.X, Z: square.Z, Lists: {}};
			var low = Infinity;
			var high = -Infinity;

			context.Rules.filter(function (rule) {
				return self.Touches(rule, square, size);
			}).forEach(function (rule) {
				var seed = String(rule.Seed === undefined ? rule.ID : rule.Seed);
				var random = self.Random(seed + ':' + square.X + ':' + square.Z);
				var noise = noises[seed] = noises[seed] || math.Noise(seed);
				var shapes = [].concat(rule.Shapes || 'pine');
				var count = Number(rule.Density === undefined ? 4 : rule.Density) * size * size / 100;
				var scale = rule.Size || [0.8, 1.3];
				var grid = Number(rule.Grid) || 0;
				var fixed;
				var i;

				/* Tiles of ready models: a cell each, turned by quarters, all of a square. */
				if (grid)
					count = Math.ceil(size / grid) * Math.ceil(size / grid);

				/* Rows and lines of a sketch: their own places, each with its turn. */
				fixed = rule.Rows || rule.Line || rule.Fixed ? self.Places(rule, square, random, size) : null;

				if (fixed)
					count = fixed.length;

				for (i = 0; i < count; i++) {
					var place = fixed ? fixed[i] : grid ? [Math.ceil(square.X / grid) * grid + (i % Math.ceil(size / grid)) * grid, Math.ceil(square.Z / grid) * grid + Math.floor(i / Math.ceil(size / grid)) * grid] : [square.X + random(0, size), square.Z + random(0, size)];
					var name = rule.Fixed ? place[3] : shapes[Math.floor(random(0, shapes.length))];
					var variant = rule.Fixed ? place[4].Variant || 0 : Math.floor(random(0, 16));
					var height = rule.Fixed ? self.Footing(field, place[4]) : self.Chance(rule, place, ground, noise, keep);
					var grown = height !== null && rule.Source && !rule.Fixed ? self.Grown(rule, place, height, field) : null;
					var info;
					var key;
					var list;
					var tone;
					var large;
					var turn;

					if (grown && !grown.Grow) continue;

					if (grown && grown.Shape !== undefined && isFinite(grown.Shape))
						name = shapes[((Math.floor(Number(grown.Shape)) % shapes.length) + shapes.length) % shapes.length];

					info = context.Models[name];

					if (height === null || !info) continue;

					/* What was changed of it by hand (context Edits by its own key: its rule and its place, a tenth of a metre). */
					var own = (rule.ID || '') + ':' + Math.round(place[0] * 10) + ':' + Math.round(place[1] * 10);
					var edit = context.Edits ? context.Edits[own] : null;

					tone = random(0.86, 1.1);

					/* A piece that joins the next (a fence, a hedge, a wall) is as long as the step; the others as their Size says. */
					large = fixed && rule.Fit ? Number(rule.Spacing) : rule.Fixed ? place[4].Size || info.Size * (Number(place[4].Scale) || 1) : fixed && rule.Line ? info.Size : info.Size * random(Number(scale[0]), Number(scale[1]));
					turn = fixed ? place[2] : grid ? Math.floor(random(0, 4)) * Math.PI / 2 : random(0, Math.PI * 2);

					/* What a graph tells of its size and its turn, over the chance. */
					if (grown && grown.Size !== undefined && isFinite(grown.Size))
						large = info.Size * Number(grown.Size);

					if (grown && grown.Turn !== undefined && isFinite(grown.Turn))
						turn = Number(grown.Turn);

					/* A thing as large as it came out reaches past its place: none of it on a road or a street. */
					if (!rule.Fixed && !self.Free(rule, place[0], place[1], keep, large * 0.5)) continue;

					/* The chances of it all taken, so what comes after it is the same whatever was done to it. */
					var green = tone * random(0.94, 1.04);
					var blue = tone * random(0.92, 1);
					var at = [place[0], place[1]];

					if (edit) {
						/* Taken away: its chance of a way through it taken too, as it would have been. */
						if (edit.Remove) {
							if (!(rule.Fixed && place[4].Width) && rule.Passability !== undefined)
								random(0, 1);

							continue;
						}

						if (edit.Model && context.Models[edit.Model]) {
							name = edit.Model;
							info = context.Models[name];
						}

						if (edit.X !== undefined)
							at[0] = Number(edit.X);

						if (edit.Z !== undefined)
							at[1] = Number(edit.Z);

						if (edit.Turn !== undefined)
							turn = Number(edit.Turn);

						if (edit.Size !== undefined)
							large = Number(edit.Size);

						if (edit.X !== undefined || edit.Z !== undefined)
							height = field.Height(at[0], at[1]) + 0.05;
					}

					/*
					 * A tree (a thing over 2 m, not of a line nor a building) a little into the ground where it slopes, as far as its
					 * roots reach (a twentieth of its size): none of them hangs over the ground below it.
					 */
					if (!rule.Fixed && !(fixed && rule.Line) && !rule.Under && info.Size > 2)
						height -= Math.min(0.6, field.Slope(at[0], at[1]) * large * 0.06);

					key = info.Keys[variant % info.Keys.length];
					list = lists[key] = lists[key] || {Places: [], Extra: [], Keys: []};

					list.Places.push(at[0], height - 0.05, at[1], large);

					low = Math.min(low, height - 0.05);
					high = Math.max(high, height - 0.05);

					list.Extra.push(turn, tone, green, blue);
					list.Keys.push(own);

					list.Reach = rule.Reach ? Number(rule.Reach) : 0;

					/*
					 * A building stops the way over all of its ground; the others as their Passability tells, how many of them leave a
					 * way through (1 all, 0 none); a piece of a line stops all along it.
					 */
					if (rule.Fixed && place[4].Width) {
						self.Footprint(place[0], place[1], place[2], place[4].Width, place[4].Depth).forEach(function (cell) {
							blocked[cell] = true;
						});
					}
					else if (rule.Passability !== undefined ? random(0, 1) >= Number(rule.Passability) : rule.Blocks !== false && rule.Blocks !== 'false' && info.Size > 2) {
						[-0.5, -0.25, 0, 0.25, 0.5].forEach(function (along) {
							var reach = fixed && rule.Line ? info.Size * along : 0;

							blocked[Math.floor((place[0] + Math.cos(place[2] || 0) * reach) / 2) + ':' + Math.floor((place[1] - Math.sin(place[2] || 0) * reach) / 2)] = true;
						});
					}

					things++;
				}
			});

			Object.keys(lists).forEach(function (key) {
				made.Lists[key] = {Places: new Float32Array(lists[key].Places), Extra: new Float32Array(lists[key].Extra), Count: lists[key].Places.length / 4, Reach: lists[key].Reach, Keys: lists[key].Keys};
			});

			made.Center = [square.X + size / 2, field.Height(square.X + size / 2, square.Z + size / 2), square.Z + size / 2];

			/* The heights of what it holds ([lowest, highest]): in a cave under a hill far under the ground in its middle. */
			if (low <= high)
				made.Span = [low, high];

			return made;
		});

		return {Squares: squares, Blocked: Object.keys(blocked), Things: things};
	}
});
