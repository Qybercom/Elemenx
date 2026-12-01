/*
 * The lands of a game: what a ground looks like and what grows on it, and the places people made on it.
 * - Names(), Has(name), Get(name), Define(name, biome): a biome is {Ground: {Sand, Low, High, Rock, Snow, Deep, Road}
 *   ([r, g, b], 0 to 1, each by what it is the color of; the others stay the ones of the ground; Materials: {the same
 *   parts: the material of SceneMaterials each is made of}), Scatter: [rules of the
 *   trait Scatter], Grass: {rule of the trait Grass, or null}, Climate: where it is on a ground of lands by their climate
 *   (Biomes of SceneTerrainGenerator.Flat): {Height, Moisture, Temperature}, or a list of them, each a range [from, to]
 *   (null: no end; Height in parts of the top of the ground, the others 0 to 1)}. temperate, taiga, tundra, desert,
 *   savanna, swamp (their climates hold every one, none twice), alien (none: it is a land of its own); the lands of the
 *   worlds where nothing lives, none of grass or woods (scorched-, hydrocarbon-, dust-, frozen-, barren- plains and highlands,
 *   dunes and shores, ridges, maria: what Scene gives a ground of the kind of world of its air, Envelope Habitat); data of the
 *   resources (resources/biomes, ElemenxGraphics/biomes/<name>): an Application gives one of that name in its place.
 * - Layers(biome, name): a land as it looks from above, layers over its ground: {Ground, Grass, Under, Crowns}, each layer
 *   {Cover, Color, Height, Radius, Parts}; each shape of its Scatter (its grass too) in the layer of its height (under 1 m
 *   grass, under 8 m undergrowth, crowns over that; a rule's Layer: grass, under, crowns), as thick as its rule sows it, of
 *   the leaves of its species (SceneFlora). What a picture of it from far is made of.
 * - Check(list, field): whether lands by their climate cover a ground and its heights as they should: the gaps of their
 *   climates in each band of heights, lands the ground never reaches, lands it never has, the part of it of no land.
 * - Village(field, {X, Y, Houses, Radius, Seed, Shapes, Graph}) lays out a village on a ground (SceneTerrainGenerator.Flat), a
 *   graph of a layout (LayoutBlueprints; blueprints/layout/village, else Graph): {Objects (specs
 *   for Scene.Add), Roads ([[x, z]...], one way to each house and one out of it), Center}. It keeps to what is level
 *   and dry, and moves to the nearest such place when its own is not.
 * The same functions run in Node: they read no page.
 */
Elemenx.Service('SceneBiomes', {
	$Meta: {
		Description: 'The lands of a game: the colors of a ground, what grows on it, and villages laid out on it.',
		Methods: ['Names()', 'Has(name)', 'Get(name)', 'Define(name, biome)', 'Layers(biome, name)', 'Check(list, field)', 'Village(field, options)']
	},

	$Provides: {Seeded: {Kinds: ['village']}},

	$OnCreate: function () {
		var self = this;

		/* A village is a kind of the Seeded Service, made again of the options of its ground and its own. */
		this.$Service('Seeded').Define('village', {
			Version: 1,
			Make: function (params) {
				return self.Village(self.$Service('SceneTerrainGenerator').Flat(params.Terrain || {}), params);
			}
		});

		/*
		 * Its lands: data of its resources (resources/biomes, named ElemenxGraphics/biomes/<name>), in their Order; one an
		 * Application gives of that name takes its place.
		 */
		this.Registry = {};

		Elemenx.Resources('Data').filter(function (name) {
			return name.indexOf('ElemenxGraphics/biomes/') === 0;
		}).map(function (name) {
			return {Name: name.substring('ElemenxGraphics/biomes/'.length), Data: Elemenx.Resources('Data', name)};
		}).sort(function (a, b) {
			return (a.Data.Order || 0) - (b.Data.Order || 0);
		}).forEach(function (item) {
			delete item.Data.Order;

			self.Registry[item.Name] = item.Data;
		});
	},

	Names: function () {
		this.$Provide('Biomes');

		return Object.keys(this.Registry);
	},

	Has: function (name) {
		return !!this.Get(name);
	},

	/* A land declared by a Service ($Provides: {Biomes: {Biomes: [...]}}) makes it first. */
	Get: function (name) {
		if (!this.Registry[name])
			this.$Provide('Biomes', name);

		return this.Registry[name] || null;
	},

	Define: function (name, biome) {
		this.Registry[name] = biome;

		return this;
	},

	/*
	 * How a land looks from above, as layers over its ground (what a picture of it from far is made of): Ground (its Low
	 * color), Grass, Under and Crowns, each {Cover (the part of the ground it hides, 0 to 1), Color (its mean, null with none
	 * of a color known), Height and Radius (metres, its mean, by how much of the ground each part hides), Parts}. A part is
	 * a shape of a rule of its Scatter (rocks, Type rock, none; nor a rule of a cave, Under): {Rule (its index), Shape, Seed
	 * (of its rule as it is sown: land-<name>-<index> but its own), Cover, Patch, Clumps (its rule's, as the graph of
	 * scatter takes them: where it grows), Share (of the shapes of its rule), Fill (the part of where it grows its crowns
	 * hide), Height, Radius (of its crown), Color}; its Grass a part of Shape grass too. A part goes in its layer by its
	 * height: under 1 m Grass, under 8 m Under, Crowns over that; a rule's Layer (grass, under, crowns) puts all of it there.
	 * A shape of SceneFlora is as high as its species (its mean, by the Size of its rule), its crown as wide as its Width,
	 * of its leaves' color; another as large as its model (SceneModels Size), of no color. biome: a land or its name; null
	 * of no such land.
	 */
	Layers: function (biome, name) {
		var land = typeof biome === 'string' ? this.Get(biome) : biome;
		var own = typeof biome === 'string' ? biome : name || '';
		var flora = this.$Service('SceneFlora');
		var models = this.$Service('SceneModels');
		var made = {Ground: null, Grass: null, Under: null, Crowns: null};
		var parts = {Grass: [], Under: [], Crowns: []};
		var grass;

		if (!land)
			return null;

		function color (value) {
			var text;

			if (Array.isArray(value))
				return value.slice(0, 3).map(Number);

			if (typeof value !== 'string') return null;

			text = value.charAt(0) === '#' ? value.slice(1) : value;

			if (text.length === 3)
				text = text.charAt(0) + text.charAt(0) + text.charAt(1) + text.charAt(1) + text.charAt(2) + text.charAt(2);

			if (!/^[0-9a-f]{6}$/i.test(text)) return null;

			return [parseInt(text.slice(0, 2), 16) / 255, parseInt(text.slice(2, 4), 16) / 255, parseInt(text.slice(4, 6), 16) / 255];
		}

		/* What a shape is: {Height, Radius, Color} at its own size; null of a rock or of none known. */
		function shapeOf (shape) {
			var far = flora && !flora.ElemenxDeferred && flora.Far ? flora.Far(shape) : null;
			var info = models && !models.ElemenxDeferred && models.Info ? models.Info(shape) : null;
			var preset;

			if (far)
				return {Height: far.Height, Radius: far.Width * far.Height, Color: far.Color.slice(0, 3)};

			/* A species of stalks (a fern, a reed): no proxy of it, as high and as wide as its species, of its leaves. */
			preset = flora && !flora.ElemenxDeferred && flora.Presets && flora.Presets[shape] ? flora.Preset(shape) : null;

			if (preset)
				return {Height: (preset.Height[0] + preset.Height[1]) / 2, Radius: Math.max(0.2, preset.Crown.Width * (preset.Height[0] + preset.Height[1]) / 2), Color: preset.Leaves.Color.slice(0, 3)};

			if (!info || info.Type === 'rock') return null;

			return {Height: info.Size, Radius: info.Size * 0.5, Color: null};
		}

		function layerOf (rule, height) {
			var given = String(rule.Layer || '').toLowerCase();
			if (given === 'grass') return 'Grass';
			if (given === 'under') return 'Under';
			if (given === 'crowns') return 'Crowns';

			return height < 1 ? 'Grass' : height < 8 ? 'Under' : 'Crowns';
		}

		(land.Scatter || []).forEach(function (rule, index) {
			var shapes = [].concat(rule.Shapes || 'pine');
			var scale = rule.Size || [0.8, 1.3];
			var grow = (Number(scale[0]) + Number(scale[1])) / 2;
			var counted = {};

			if (rule.Under) return;

			shapes.forEach(function (shape) {
				counted[shape] = (counted[shape] || 0) + 1;
			});

			Object.keys(counted).forEach(function (shape) {
				var seen = shapeOf(shape);
				var share = counted[shape] / shapes.length;
				var height;
				var radius;
				/* Things on 100 square metres, of this shape. */
				var each;

				if (!seen) return;

				height = seen.Height * grow;
				radius = seen.Radius * grow;
				each = Number(rule.Density === undefined ? 4 : rule.Density) * share / 100;

				parts[layerOf(rule, height)].push({Rule: index, Shape: shape, Seed: String(rule.Seed === undefined ? rule.ID === undefined ? 'land-' + own + '-' + index : rule.ID : rule.Seed), Cover: rule.Cover === undefined ? 1 : Number(rule.Cover), Patch: Number(rule.Patch) || 60, Clumps: Math.min(1, Number(rule.Clumps) || 0), Share: share, Fill: 1 - Math.exp(-each * Math.PI * radius * radius), Height: height, Radius: radius, Color: seen.Color});
			});
		});

		/* Its grass of blades: as thick as its Density (1 hides the ground), as high as its Height, of its Color. */
		grass = land.Grass;

		if (grass)
			parts.Grass.push({Rule: -1, Shape: 'grass', Seed: '', Cover: 1, Patch: 60, Clumps: 0, Share: 1, Fill: Math.max(0, Math.min(1, grass.Density === undefined ? 1 : Number(grass.Density))), Height: Number(grass.Height) || 0.6, Radius: 0.1, Color: color(grass.Color)});

		made.Ground = land.Ground && color(land.Ground.Low) || null;

		Object.keys(parts).forEach(function (key) {
			var bare = 1;
			var weight = 0;
			var tint = [0, 0, 0];
			var tinted = 0;
			var height = 0;
			var radius = 0;

			parts[key].forEach(function (part) {
				var hides = part.Cover * part.Fill;

				bare *= 1 - Math.max(0, Math.min(1, hides));
				weight += hides;
				height += part.Height * hides;
				radius += part.Radius * hides;

				if (part.Color) {
					tint = [tint[0] + part.Color[0] * hides, tint[1] + part.Color[1] * hides, tint[2] + part.Color[2] * hides];
					tinted += hides;
				}
			});

			made[key] = {Cover: 1 - bare, Color: tinted > 0 ? [tint[0] / tinted, tint[1] / tinted, tint[2] / tinted] : null, Height: weight > 0 ? height / weight : 0, Radius: weight > 0 ? radius / weight : 0, Parts: parts[key]};
		});

		return made;
	},

	/*
	 * Whether lands by their climate cover a ground as they should (list: the Biomes of a ground; field: a ground of
	 * SceneTerrainGenerator.Flat, or null to look at the climate alone). {Problems: [{Type, Message, Biome, Heights}],
	 * Share ({name: the part of the ground it holds}), Gap (the part none holds), Heights ({name: [lowest, highest]} where
	 * it is, parts of the Top)}. Types: range (a range that is empty: Of, its key), gap (heights where a climate has no land: Heights
	 * [from, to], Moisture and Temperature the ranges of it), unreachable (a land whose heights the ground never has),
	 * unused (a land nowhere on the ground) and uncovered (a part of the ground of no land: Part, in hundredths).
	 */
	Check: function (list, field) {
		var terrain = this.$Service('SceneTerrainGenerator');
		var biomes = terrain.Biomes({Biomes: list || []}) || [];
		var problems = [];
		var share = {};
		var heights = {};
		var low = -0.2;
		var high = 1;
		var count = 0;
		var gaps = 0;
		var bands = {};
		var side = 48;
		var i;
		var j;
		var h;
		var m;
		var t;

		function range (value) {
			return value && value[0] !== null && value[0] !== undefined && value[1] !== null && value[1] !== undefined && Number(value[0]) >= Number(value[1]);
		}

		biomes.forEach(function (biome) {
			share[biome.Name] = 0;

			biome.Climate.forEach(function (envelope) {
				['Height', 'Moisture', 'Temperature'].forEach(function (key) {
					if (range(envelope[key]))
						problems.push({Type: 'range', Biome: biome.Name, Of: key, Message: biome.Name + ': its ' + key + ' ' + envelope[key][0] + ' to ' + envelope[key][1] + ' holds nothing'});
				});
			});
		});

		/* The ground as it is: the lands at its points, the heights it has. */
		if (field) {
			low = Infinity;
			high = -Infinity;

			for (i = 0; i < side; i++) {
				for (j = 0; j < side; j++) {
					var x = ((i + 0.5) / side - 0.5) * field.Size;
					var z = ((j + 0.5) / side - 0.5) * field.Size;
					var weather = field.Climate(x, z);
					var part = field.Height(x, z) / Math.max(1, field.Top);
					var lands = terrain.BiomeOf(biomes, part, weather.Moisture, weather.Temperature);

					low = Math.min(low, part);
					high = Math.max(high, part);
					count++;

					if (lands.Gap) {
						gaps++;

						continue;
					}

					lands.List.forEach(function (land) {
						share[land.Name] += land.Weight;
						heights[land.Name] = heights[land.Name] || [Infinity, -Infinity];
						heights[land.Name][0] = Math.min(heights[land.Name][0], part);
						heights[land.Name][1] = Math.max(heights[land.Name][1], part);
					});
				}
			}

			Object.keys(share).forEach(function (name) {
				share[name] /= count;
			});
		}

		/* Each band of heights the ground has, through all its climates: where no land is. */
		for (h = Math.floor(low * 20) / 20; h < high; h += 0.05) {
			for (m = 0.025; m < 1; m += 0.05) {
				for (t = 0.025; t < 1; t += 0.05) {
					if (terrain.BiomeOf(biomes, h + 0.025, m, t).Gap) {
						var key = h.toFixed(2);

						bands[key] = bands[key] || {Heights: [h, h + 0.05], Moisture: [m, m], Temperature: [t, t]};
						bands[key].Moisture = [Math.min(bands[key].Moisture[0], m - 0.025), Math.max(bands[key].Moisture[1], m + 0.025)];
						bands[key].Temperature = [Math.min(bands[key].Temperature[0], t - 0.025), Math.max(bands[key].Temperature[1], t + 0.025)];
					}
				}
			}
		}

		/* Bands one over the other with the same gap are one gap. */
		Object.keys(bands).sort(function (a, b) {
			return Number(a) - Number(b);
		}).reduce(function (merged, key) {
			var band = bands[key];
			var last = merged[merged.length - 1];

			if (last && Math.abs(last.Heights[1] - band.Heights[0]) < 1e-6 && last.Moisture.join() === band.Moisture.join() && last.Temperature.join() === band.Temperature.join()) last.Heights = [last.Heights[0], band.Heights[1]];
			else merged.push({Heights: band.Heights.slice(), Moisture: band.Moisture, Temperature: band.Temperature});

			return merged;
		}, []).forEach(function (band) {
			problems.push({Type: 'gap', Heights: band.Heights, Moisture: band.Moisture, Temperature: band.Temperature, Message: 'Heights ' + band.Heights[0].toFixed(2) + ' to ' + band.Heights[1].toFixed(2) + ' of the top have no land where Moisture is ' + band.Moisture[0].toFixed(2) + ' to ' + band.Moisture[1].toFixed(2) + ' and Temperature ' + band.Temperature[0].toFixed(2) + ' to ' + band.Temperature[1].toFixed(2)});
		});

		if (field) {
			biomes.forEach(function (biome) {
				var reached = biome.Climate.some(function (envelope) {
					var given = envelope.Height;
					var from = given && given[0] !== null && given[0] !== undefined ? Number(given[0]) : -Infinity;
					var to = given && given[1] !== null && given[1] !== undefined ? Number(given[1]) : Infinity;

					return to >= low && from <= high;
				});

				if (!reached) problems.push({Type: 'unreachable', Biome: biome.Name, Message: biome.Name + ': the ground has none of its heights (it goes from ' + low.toFixed(2) + ' to ' + high.toFixed(2) + ' of its top)'});
				else if (!share[biome.Name]) problems.push({Type: 'unused', Biome: biome.Name, Message: biome.Name + ': nowhere on the ground, its climate is not there'});
			});

			if (gaps)
				problems.push({Type: 'uncovered', Part: Math.round(gaps / count * 100), Message: Math.round(gaps / count * 100) + '% of the ground is of no land'});
		}

		return {Problems: problems, Share: share, Gap: count ? gaps / count : 0, Heights: heights};
	},

	/* The numbers of a seed, always the same. */
	Random: function (seed) {
		return this.$Service('Random').Seeded(String(seed));
	},

	/* Whether a point can take a building: dry and level, round it too. */
	Level: function (field, x, z, reach) {
		return [[0, 0], [reach, 0], [-reach, 0], [0, reach], [0, -reach]].every(function (step) {
			return field.Height(x + step[0], z + step[1]) > 1 && field.Slope(x + step[0], z + step[1]) < 0.16;
		});
	},

	/*
	 * A village laid out on a ground: a graph of a layout (Graph of its options, else blueprints/layout/village of
	 * LayoutBlueprints: its place, its houses round its middle, the road out of it).
	 */
	Village: function (field, options) {
		var settings = options || {};
		var made = this.$Service('LayoutBlueprints').Make(settings.Graph || 'ElemenxGraphics/layout/village', {}, {Field: field, X: Number(settings.X) || 0, Y: Number(settings.Y) || 0, Seed: settings.Seed === undefined ? 'village' : settings.Seed, Radius: Number(settings.Radius) || 30, Count: Number(settings.Houses) || 8, Shapes: settings.Shapes || null});

		return {Objects: made.Objects || [], Roads: made.Roads || [], Center: made.Center};
	}
});
