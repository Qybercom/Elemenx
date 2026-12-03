/*
 * ScenePictures: the ground of a planet worked out by the card, as ScenePlanet works it out (its graphs made GLSL: the plate,
 * the land, the relief, the valley of a river): for a page only, in a scene; a planet of what a shader does not do (Shader of
 * its ScenePlanet: Supported) is left to ScenePlanet. The numbers are of 32 bits: the same as its own to a few centimetres
 * of height, not to the bit.
 * - Source(planet): the GLSL of a planet (ScenePlanet planet: Shader()), made once for it: {Text (its relief:
 *   planetRaise(p, river, edit, near, centre) gives Raised {Height, Land, Tectonic}; near: a point a few hundred metres from
 *   centre, its plate and land of it), Climate (planetClimate(p, height, land): Celsius, Moisture, its wind; planetBiomes:
 *   its lands as BiomeOf picks them)}; null when it cannot be.
 * - Ready(renderer, planet): whether the card draws its pictures now: its programs made behind what is drawn (begun at the
 *   first ask; tens of seconds the first time, at once of the cache of the browser after).
 * - Picture(renderer, field, square, callback, keep, sides): the picture of a square, as PatchPicture makes it (see it below);
 *   sides: what a worker found of the page for it (ScenePlanet.PatchSides).
 * - Heights(renderer, field, square, callback): the heights of a square of a face ([face, u, v, extent, n], margin texels more
 *   round it: square[5]) on a grid of (n + 2 margin) a side, worked out by the card and read back: callback(error,
 *   {Side, Margin, Height (Float32Array, metres), Slope, Land}).
 */
Elemenx.Service('ScenePictures', {
	$Meta: {
		Description: 'The ground of a planet worked out by the card, as ScenePlanet works it out, its graphs made GLSL.',
		Methods: ['Source(planet)', 'Ready(renderer, planet)', 'Picture(renderer, field, square, callback, keep, sides)', 'Heights(renderer, field, square, callback)', 'Raise(renderer, field, square, given)']
	},

	/* The inputs of a point (all else is of the planet: its numbers as they are, its lists). */
	Point: ['PX', 'PY', 'PZ', 'EX', 'EY', 'EZ', 'NX', 'NY', 'NZ', 'Land', 'Boundary', 'Push', 'Oceanic', 'Small', 'Level', 'Height', 'WLand', 'WSea', 'PaintRaise', 'PaintRift', 'PaintRiver', 'RiverFar', 'RiverFlow', 'RiverLevel', 'Latitude', 'Band', 'Upwind', 'WindEast', 'WindNorth', 'PaintTemperature', 'PaintMoisture'],

	/* A number of JavaScript as a float of GLSL: whole ones with a point, the rest as they are (an exponent is GLSL too). */
	Float: function (value) {
		var number = Number(value) || 0;
		var text = String(number);

		if (!isFinite(number))
			return number > 0 ? '1e30' : '-1e30';

		return /[.e]/.test(text) ? text : text + '.0';
	},

	/*
	 * The valley of a river with the river given (RiverFar, RiverFlow, RiverLevel: the nearest one, worked out by the page for
	 * each texel): its block River, of a list of all of them near (too long for a shader), made three inputs.
	 */
	Unlisted: function (graph) {
		var copy = JSON.parse(JSON.stringify(graph));
		var rivers = copy.blocks.filter(function (block) {
			return block.type === 'River';
		});

		rivers.forEach(function (river, index) {
			copy.blocks = copy.blocks.filter(function (block) {
				return block !== river;
			});
			copy.links = copy.links.filter(function (link) {
				return link.p2.indexOf(river.id + '-in-') !== 0;
			});

			['Far', 'Flow', 'Level'].forEach(function (key) {
				var id = 'unlisted-' + index + '-' + key;

				copy.blocks.push({id: id, type: 'Input', x: river.x, y: river.y, properties: [{key: 'Name', value: 'River' + key}]});
				copy.links.forEach(function (link) {
					if (link.p1 === river.id + '-out-' + key)
						link.p1 = id + '-out-Value';
				});
			});
		});

		return copy;
	},

	Source: function (planet) {
		var self = this;
		var shaders = this.$Service('BlueprintShaders');
		var chunks = this.$Service('Renderer').Chunks;
		var described;
		var made;
		var relief = [];
		var climate = [];
		var lines = relief;
		var calls = {};

		this.Sources = this.Sources || (typeof WeakMap === 'function' ? new WeakMap() : null);

		if (this.Sources && this.Sources.has(planet)) return this.Sources.get(planet);

		/* Asked of the planet only when not made yet (Regression: its graphs read and copied again at each ask, 700 MB of garbage on the ground). */
		described = planet.Shader ? planet.Shader() : null;

		if (!described || !described.Supported) {
			if (this.Sources)
				this.Sources.set(planet, null);

			return null;
		}

		try {
			['Tectonic', 'Land', 'Relief', 'Valley', 'Wind', 'Upwind', 'Climate'].forEach(function (name) {
				var graph = name === 'Valley' ? self.Unlisted(described.Graphs[name]) : described.Graphs[name];
				var glsl = shaders.NumericGLSL(graph, self.$Service('ScenePlanet').ReliefLists);
				var values = {};

				/* Its climate in a part of its own (a shader of the heights alone has none of it). */
				if (name === 'Wind')
					lines = climate;

				described.Args[name].Inputs.forEach(function (input, index) {
					values[input] = described.Args[name].Values[index];
				});

				lines.push(chunks[glsl.Need]);

				/* Its call: the inputs of a point by their names, the numbers and the lists of the planet as constants. */
				calls[name] = glsl.Name + '(' + glsl.Inputs.map(function (input) {
					var value = values[input.Name];

					if (self.Point.indexOf(input.Name) !== -1) return input.Name;

					if (input.Type === 'floats') {
						var constant = 'c' + name + input.Name;

						lines.push('const rt_floats ' + constant + ' = rt_floats(float[RT_CAP](' + (function () {
							var list = (value || []).slice(0);
							var all = [];
							var i;

							for (i = 0; i < 256; i++)
								all.push(self.Float(i < list.length ? list[i] : 0));

							return all.join(', ');
						})() + '), ' + Math.min(256, (value || []).length) + ');');

						if ((value || []).length > 256)
							throw new Error('Elemenx ScenePictures: a list of ' + name + ' is too long for a shader');

						return constant;
					}

					return self.Float(value);
				}).join(', ') + ')';
			});
		}
		catch (error) {
			made = null;

			if (this.Sources)
				this.Sources.set(planet, made);

			return made;
		}

		relief.push(
			'const float cOceanic[' + Math.max(1, described.Oceanic.length) + '] = float[](' + (described.Oceanic.length ? described.Oceanic : [0]).map(self.Float).join(', ') + ');',
			'const float cLevel = ' + self.Float(described.Level) + ';',
			'const float cRadius = ' + self.Float(described.Radius) + ';',
			'struct Raised { float Height; float Land; vec4 Tectonic; };',
			/* The plate of a point: its ID, the next one, how far to it (km), how they meet. */
			'vec4 planetTectonic(vec3 p) { float PX = p.x; float PY = p.y; float PZ = p.z; return vec4(' + calls.Tectonic + '); }',
			'float planetLand(vec3 p, float Oceanic) { float PX = p.x; float PY = p.y; float PZ = p.z; float Level = cLevel; float WLand = 0.0; float WSea = 0.0; return float(' + calls.Land + '); }',
			/* river: the nearest river (Far km, 1e30 with none; Flow; Level). */
			'Raised planetRaise(vec3 p, vec3 river, float edit, bool near, Raised centre) {',
			'	Raised made;',
			'	vec4 tectonic = near ? centre.Tectonic : planetTectonic(p);',
			'	float Oceanic = cOceanic[int(tectonic.x + 0.5)];',
			'	float Land = near && centre.Land > 0.2 ? centre.Land : planetLand(p, Oceanic);',
			'	float PX = p.x; float PY = p.y; float PZ = p.z;',
			'	float Boundary = tectonic.z; float Push = tectonic.w; float Small = 0.0; float Level = 0.0;',
			'	vec3 east = normalize(abs(p.y) > 0.999 ? vec3(1.0, 0.0, 0.0) : vec3(p.z, 0.0, -p.x));',
			'	vec3 north = cross(p, east);',
			'	float EX = east.x; float EY = east.y; float EZ = east.z; float NX = north.x; float NY = north.y; float NZ = north.z;',
			'	float PaintRaise = 0.0; float PaintRift = 0.0; float PaintRiver = 0.0;',
			'	float Height = float(' + calls.Relief + ');',
			/* Over the sea: no lower than a metre, down a valley where a river is near. */
			'	if (Land > 0.0) {',
			'		if (river.x < 1e29) {',
			'			float RiverFar = river.x; float RiverFlow = river.y; float RiverLevel = river.z;',
			'			Height = float(' + calls.Valley + ');',
			'		}',
			'		Height = max(1.0, Height);',
			'	}',
			/* What was changed of it (a planet of data: its layer Edit), over all of it. */
			'	made.Height = Height + edit; made.Land = Land; made.Tectonic = tectonic;',
			'	return made;',
			'}',
			'vec3 planetFace(int face, float u, float v) {',
			'	if (face == 0) return vec3(1.0, -v, -u);',
			'	if (face == 1) return vec3(-1.0, -v, u);',
			'	if (face == 2) return vec3(u, 1.0, v);',
			'	if (face == 3) return vec3(u, -1.0, -v);',
			'	if (face == 4) return vec3(u, -v, 1.0);',
			'	return vec3(-u, -v, -1.0);',
			'}'
		);

		climate.push(
			/*
			 * Its climate, as Sample of ScenePlanet: its winds, where its wind comes from, its warmth and its moisture: vec4
			 * (Celsius, Moisture, the wind east and north, m/s). Nothing painted (a planet of strokes is left to the page).
			 */
			'vec4 planetClimate(vec3 p, float Height, float Land) {',
			'	float PX = p.x; float PY = p.y; float PZ = p.z;',
			'	float Latitude = asin(clamp(p.y, -1.0, 1.0));',
			'	float Band = abs(Latitude) * 180.0 / 3.141592653589793;',
			'	vec3 east = abs(p.y) > 0.9999 ? vec3(0.0, 0.0, -1.0) : normalize(cross(vec3(0.0, 1.0, 0.0), p));',
			'	vec3 north = normalize(cross(p, east));',
			'	float EX = east.x; float EY = east.y; float EZ = east.z; float NX = north.x; float NY = north.y; float NZ = north.z;',
			'	float Level = cLevel; float PaintTemperature = 0.0; float PaintMoisture = 0.0;',
			'	vec2 wind = vec2(' + calls.Wind + ');',
			'	float WindEast = wind.x; float WindNorth = wind.y;',
			'	float Upwind = float(' + calls.Upwind + ');',
			'	vec2 made = vec2(' + calls.Climate + ');',
			'	return vec4(made.x, made.y, wind.x, wind.y);',
			'}',
			this.BiomeGLSL(described.Lands)
		);

		made = {Text: relief.join('\n'), Climate: climate.join('\n')};

		if (this.Sources)
			this.Sources.set(planet, made);

		return made;
	},

	/*
	 * The lands of a planet as BiomeOf of SceneTerrainGenerator picks them, in GLSL: planetBiomes(height (a part of its
	 * Relief), moisture, warmth, weights) fills the weight of each land (summing to 1, softly where ranges meet; none holds:
	 * the nearest alone) and gives the index of the first of the greatest.
	 */
	BiomeGLSL: function (lands) {
		var self = this;
		var count = Math.max(1, lands.length);
		var keys = ['Height', 'Moisture', 'Temperature'];
		var soft = {Height: 0.03, Moisture: 0.04, Temperature: 0.04};
		var lines = ['const int cLands = ' + count + ';', 'int planetBiomes(float height, float moisture, float temperature, out float weights[' + count + ']) {', '	vec3 values = vec3(height, moisture, temperature);', '	float sum = 0.0; float reach = -1e30; int nearest = 0; float weight; float near; float part; float deepest; float d;'];

		function bound (value, fallback) {
			return value === null || value === undefined ? fallback : self.Float(value);
		}

		lands.forEach(function (land, index) {
			lines.push('	weight = 0.0; near = -1e30;');

			(land.Climate || []).forEach(function (envelope) {
				lines.push('	deepest = 1e30; part = 1.0;');

				keys.forEach(function (key, axis) {
					var range = envelope[key];
					var low = bound(range && range[0], '-1e30');
					var high = bound(range && range[1], '1e30');

					lines.push('	d = min(values[' + axis + '] - ' + low + ', ' + high + ' - values[' + axis + ']) / ' + self.Float(soft[key]) + '; deepest = min(deepest, d); part *= clamp(d + 0.5, 0.0, 1.0);');
				});

				lines.push('	weight = max(weight, part); near = max(near, deepest);');
			});

			lines.push('	weights[' + index + '] = weight; sum += weight;', '	if (near > reach) { reach = near; nearest = ' + index + '; }');
		});

		if (!lands.length)
			lines.push('	weights[0] = 0.0;');

		lines.push('	if (sum <= 0.0) {', '		for (int i = 0; i < cLands; i++) weights[i] = i == nearest ? 1.0 : 0.0;', '		return nearest;', '	}');

		/* One that takes the place of others where it holds (Over): theirs less by as much as it holds. */
		lands.forEach(function (land, index) {
			if (!Array.isArray(land.Over)) return;

			lands.forEach(function (other, at) {
				if (land.Over.indexOf(other.Name) >= 0)
					lines.push('	if (weights[' + index + '] > 0.0) weights[' + at + '] *= 1.0 - min(1.0, weights[' + index + ']);');
			});
		});

		lines.push('	sum = 0.0;', '	for (int i = 0; i < cLands; i++) { if (weights[i] <= 1e-6) weights[i] = 0.0; sum += weights[i]; }', '	int best = 0;', '	for (int i = 0; i < cLands; i++) { weights[i] /= sum; if (weights[i] > weights[best]) best = i; }', '	return best;', '}');

		return lines.join('\n');
	},

	/*
	 * The program of the heights of a planet (a square's grid, a texel each), made once for it: one call of the relief in it
	 * (a shader of three would take three times as long to make). uPass 0: each texel raised, Height, Land and half its plate
	 * in the left half, the rest of its plate in the right; 1: the points Reach km east (the left half) and north (the right)
	 * of each, near it (its plate and land of uCentre). One color out: regression: of two (the plate apart) ANGLE on D3D11
	 * made the shader again at its first draw, in the thread of the card that draws all (made behind, it is made for the
	 * first color alone): no frame for 33 s as a ship came down to 600 m in Orbit.
	 */
	HeightsProgram: function (renderer, planet) {
		var source = this.Source(planet);
		var kept = this.Programs = this.Programs || (typeof WeakMap === 'function' ? new WeakMap() : null);
		var mine;

		if (!source)
			return null;

		mine = kept.get(renderer) || {};

		kept.set(renderer, mine);

		if (!mine.Heights || mine.Heights.Planet !== planet)
			mine.Heights = {Planet: planet, Program: renderer.Program(this.$Service('Renderer').Shaders.Quad, [
				'#version 300 es',
				'precision highp float;',
				'precision highp int;',
				source.Text,
				'uniform int uFace;',
				'uniform int uPass;',
				'uniform int uSide;',
				'uniform vec2 uCorner;',
				'uniform float uStep;',
				'uniform float uReach;',
				'uniform sampler2D uRiver;',
				'uniform sampler2D uCentre;',
				'layout(location = 0) out vec4 outValue;',
				'void main() {',
				'	ivec2 at = ivec2(gl_FragCoord.xy);',
				'	int part = at.x / uSide;',
				'	ivec2 cell = ivec2(at.x - part * uSide, at.y);',
				'	vec3 p = normalize(planetFace(uFace, uCorner.x + float(cell.x) * uStep, uCorner.y + float(cell.y) * uStep));',
				'	vec4 river = texelFetch(uRiver, cell, 0);',
				'	Raised centre;',
				'	vec3 q = p;',
				'	if (uPass == 1) {',
				'		vec4 a = texelFetch(uCentre, cell, 0);',
				'		vec4 b = texelFetch(uCentre, ivec2(cell.x + uSide, cell.y), 0);',
				'		centre.Height = a.x; centre.Land = a.y; centre.Tectonic = vec4(a.z, a.w, b.x, b.y);',
				'		vec3 east = abs(p.y) > 0.9999 ? vec3(0.0, 0.0, -1.0) : normalize(cross(vec3(0.0, 1.0, 0.0), p));',
				'		vec3 north = normalize(cross(p, east));',
				'		q = normalize(p + (part == 0 ? east : north) * (uReach / cRadius));',
				'	}',
				'	Raised made = planetRaise(q, river.xyz, river.w, uPass == 1, centre);',
				'	outValue = uPass == 0 && part == 1 ? vec4(made.Tectonic.z, made.Tectonic.w, 0.0, 0.0) : vec4(made.Height, made.Land, made.Tectonic.x, made.Tectonic.y);',
				'}'
			].join('\n'), true)};

		return mine.Heights.Program;
	},

	/*
	 * The heights of a square drawn by the card, its targets kept for what reads them after (Picture): {Side, Margin, Step,
	 * Corner, Target (two squares wide: Height, Land, its plate in the left, the rest of its plate in the right), Beside (the
	 * heights east, the left half, and north, the right), River (the texture of its rivers), Quad, Destroy()}; null for a
	 * planet no shader is made of.
	 */
	Raise: function (renderer, field, square, given) {
		var planet = field.Planet;
		var terrain = this.$Service('SceneTerrainGenerator');
		var program = this.HeightsProgram(renderer, planet);
		var face = square[0];
		var n = Math.max(2, Math.round(square[4]));
		var margin = square[5] || 0;
		var side = n + margin * 2;
		var step = square[3] / (n - 1);
		var corner = [square[1] - square[3] / 2 - margin * step, square[2] - square[3] / 2 - margin * step];
		var river = given && given.length === side * side * 4 ? null : new Float32Array(side * side * 4);
		var made;
		var i;
		var k;

		if (!program) return null;

		/* The nearest river of each point, as the page has it (Far 1e30: none): of the worker (given), else found here. */
		if (given && given.length === side * side * 4) {
			river = given;
		}
		else {
			for (k = 0; k < side; k++) {
				for (i = 0; i < side; i++) {
					var near = planet.River(terrain.Face(face, corner[0] + i * step, corner[1] + k * step));
					var o = (k * side + i) * 4;

					river[o] = near ? near.Far : 1e30;
					river[o + 1] = near ? near.Flow : 0;
					river[o + 2] = near ? near.Level : 0;
					river[o + 3] = planet.EditAt ? planet.EditAt(terrain.Face(face, corner[0] + i * step, corner[1] + k * step)) : 0;
				}
			}
		}

		made = {Side: side, Margin: margin, Step: step, Corner: corner, Face: face};
		made.River = renderer.Texture({Width: side, Height: side, Data: river}, {Float: true, Nearest: true});
		made.Quad = renderer.Mesh({Positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], Indices: [0, 1, 2, 0, 2, 3]});
		/* Its targets kept for the next square of the size (made once: a target a square was most of what a picture cost the page). */
		made.Target = this.Kept(renderer, 'centre:' + side, function () {
			return renderer.Target(side * 2, side, {Exact: true});
		});
		made.Beside = this.Kept(renderer, 'beside:' + side, function () {
			return renderer.Target(side * 2, side, {Exact: true});
		});

		made.Target.Begin();

		renderer.Draw(made.Quad, program, {uFace: face, uPass: 0, uSide: side, uCorner: corner, uStep: step, uReach: 0.3, uRiver: made.River, uCentre: made.River}, {Depth: false, DepthWrite: false, Cull: 'none'});

		made.Target.End();

		made.Beside.Begin();

		renderer.Draw(made.Quad, program, {uFace: face, uPass: 1, uSide: side, uCorner: corner, uStep: step, uReach: 0.3, uRiver: made.River, uCentre: made.Target.Textures[0]}, {Depth: false, DepthWrite: false, Cull: 'none'});

		made.Beside.End();

		made.Destroy = function () {

			if (made.River.Destroy)
				made.River.Destroy();

			made.Quad.Destroy();
		};

		return made;
	},

	Heights: function (renderer, field, square, callback) {
		var raised = this.Raise(renderer, field, square);
		var side;
		var margin;
		var target;
		var beside;

		if (!raised) {
			callback(new Error('Elemenx ScenePictures: no shader of the ground of this planet'));

			return;
		}

		side = raised.Side;
		margin = raised.Margin;
		target = raised.Target;
		beside = raised.Beside;

		/* Both read at once: the targets are the next square's as soon as they are asked of the card. */
		var got = [];

		[target, beside].forEach(function (one, index) {
			one.Read(0, function (error, data) {
				got[index] = error || data;

				if (got[0] && got[1])
					finish();
			});
		});

		function finish () {
			var centre = got[0];
			var near = got[1];
			var failed = centre instanceof Error ? centre : near instanceof Error ? near : null;
			var made = null;
			var j;

			if (!failed) {
				made = {Side: side, Margin: margin, Height: new Float32Array(side * side), Slope: new Float32Array(side * side), Land: new Float32Array(side * side)};

				for (j = 0; j < side * side; j++) {
					var row = Math.floor(j / side);
					var column = j - row * side;
					var height = centre[(row * side * 2 + column) * 4];
					var east = near[(row * side * 2 + column) * 4];
					var north = near[(row * side * 2 + side + column) * 4];

					made.Height[j] = height;
					made.Land[j] = centre[(row * side * 2 + column) * 4 + 1];
					/* How steep, as Slope of ScenePlanet: none over the sea. */
					made.Slope[j] = height <= 0 ? 0 : Math.sqrt((east - height) * (east - height) + (north - height) * (north - height)) / 300;
				}
			}

			done(failed, made);
		}

		function done (error, made) {
			raised.Destroy();

			callback(error || null, made);
		}
	},

	/* A graph of the far ground with the Results of these keys alone (a function of GLSL gives four at most). */
	Keyed: function (graph, keys) {
		var copy = JSON.parse(JSON.stringify(graph));
		var gone = copy.blocks.filter(function (block) {
			var key = block.type === 'Result' ? ((block.properties || []).filter(function (one) {
				return one.key === 'Key';
			})[0] || {}).value : null;

			return block.type === 'Result' && keys.indexOf(key) === -1;
		}).map(function (block) {
			return block.id;
		});

		copy.blocks = copy.blocks.filter(function (block) {
			return gone.indexOf(block.id) === -1;
		});
		copy.links = copy.links.filter(function (link) {
			return !gone.some(function (id) {
				return link.p2.indexOf(id + '-in-') === 0;
			});
		});

		return copy;
	},

	/*
	 * How a texel looks of the graph of the far ground of a planet (GroundFarGraph, or the library's), in GLSL: the lines
	 * that set R, G, B, Water, Trees, Farm, Built, Dune and Snow of the inputs of PatchPicture, each a local of their names.
	 */
	LookGLSL: function (planet) {
		var self = this;
		var shaders = this.$Service('BlueprintShaders');
		var chunks = this.$Service('Renderer').Chunks;
		var given = (planet.Options || {}).GroundFarGraph;
		var graph = typeof given === 'string' ? Elemenx.Resources('Blueprints', given) : given || Elemenx.Resources('Blueprints', 'ElemenxGraphics/shader/ground-far');
		var functions = [];
		var calls = [];

		this.$Service('ScenePlanet').PictureKeys.forEach(function (keys, index) {
			var made = shaders.NumericGLSL(self.Keyed(graph, keys), {});
			var call = made.Name + '(' + made.Inputs.map(function (input) {
				return input.Name;
			}).join(', ') + ')';

			functions.push(chunks[made.Need]);

			if (made.Keys.length === 1) {
				calls.push('	' + made.Keys[0] + ' = float(' + call + ');');
			}
			else {
				calls.push('	vec4 look' + index + ' = vec4(' + call + (made.Keys.length === 4 ? '' : made.Keys.length === 3 ? ', 0.0' : ', 0.0, 0.0') + ');');

				made.Keys.forEach(function (key, at) {
					calls.push('	' + key + ' = look' + index + '.' + 'xyzw'.charAt(at) + ';');
				});
			}
		});

		return {Functions: functions.join('\n'), Calls: calls.join('\n')};
	},

	/*
	 * The woods of a land (PatchPicture: by the rules its biome sows trees by), in GLSL: planetWoods(biome, height, slope,
	 * celsius), 0 to 1.
	 */
	WoodsGLSL: function (lands) {
		var self = this;
		var trees = ['pine', 'oak', 'birch', 'palm', 'spruce', 'willow', 'cypress', 'fir', 'aspen', 'sequoia', 'poplar', 'chestnut', 'alder', 'linden', 'acacia', 'apple', 'peach', 'apricot', 'cherry', 'sweet-cherry'];
		var lines = ['float planetWoods(int biome, float height, float slope, float celsius) {', '	float bare = 1.0; float part;'];

		lands.forEach(function (land, index) {
			var rules = (land.Scatter || []).map(function (rule) {
				var share = (rule.Shapes || []).filter(function (shape) {
					return trees.indexOf(shape) >= 0;
				}).length / Math.max(1, (rule.Shapes || []).length);
				var text = '		part = ' + self.Float(share * (rule.Cover === undefined ? 0.5 : Number(rule.Cover)) * Math.min(1, (Number(rule.Density) || 0) / 3)) + ';';

				if (rule.MaxSlope !== undefined)
					text += ' part *= 1.0 - smoothstep(' + self.Float(Number(rule.MaxSlope) * 0.6) + ', ' + self.Float(Number(rule.MaxSlope)) + ', slope);';

				if (rule.MaxHeight !== undefined)
					text += ' part *= 1.0 - smoothstep(' + self.Float(Number(rule.MaxHeight)) + ', ' + self.Float(Number(rule.MaxHeight) * 3 + 20) + ', height);';

				return text + ' bare *= 1.0 - clamp(part, 0.0, 1.0);';
			});

			lines.push('	if (biome == ' + index + ') {');

			lines = lines.concat(rules);

			lines.push('	}');
		});

		/* The tree line: none where the year is colder than 0 degrees on the mean (they thin out from 5). */
		lines.push('	return (1.0 - bare) * (1.0 - smoothstep(5.0, 0.0, celsius));', '}');

		return lines.join('\n');
	},

	/* The color of the low ground of each land (Ground.Low of it, as Color of ScenePlanet has it). */
	LowsGLSL: function (lands) {
		var self = this;
		var count = Math.max(1, lands.length);

		return 'const vec3 cLows[' + count + '] = vec3[](' + (lands.length ? lands : [{}]).map(function (land) {
			var low = land.Ground && land.Ground.Low || [0.3, 0.5, 0.22];

			return 'vec3(' + low.map(self.Float).join(', ') + ')';
		}).join(', ') + ');';
	},

	/*
	 * The program of the picture of a square (as PatchPicture makes it), made once for a planet: of the heights drawn
	 * (uCentre: Height, Land; uBeside: the heights east and north of each, for its slope), of what the page finds of each
	 * texel (uRivers: river Far, Flow, its channel, its valley; uDwelt: fields and houses round the settlements, their Use,
	 * the kind; uArid: its sand and its stone, a highway Far), the four pictures of bytes: Color (and Water), Normal (and
	 * Trees), Use (Farm, Built, the kind, Dune), and Snow, Closed, the land (its index, 255 none): one of them a draw (uOut
	 * 0 to 3), as one color out is all ANGLE on D3D11 makes behind what is drawn (see HeightsProgram).
	 */
	PictureProgram: function (renderer, planet) {
		var source = this.Source(planet);
		var kept = this.Programs = this.Programs || (typeof WeakMap === 'function' ? new WeakMap() : null);
		var scene = this.$Service('ScenePlanet');
		var kinds = this.$Service('SceneTerrainGenerator').SettlementKinds;
		var names = Object.keys(kinds);
		var lands = planet.Lands || [];
		var mine;
		var look;

		if (!source)
			return null;

		mine = kept.get(renderer) || {};

		kept.set(renderer, mine);

		if (mine.Picture && mine.Picture.Planet === planet) return mine.Picture.Program;

		look = this.LookGLSL(planet);

		mine.Picture = {Planet: planet, Kinds: names, Program: renderer.Program(this.$Service('Renderer').Shaders.Quad, [
			'#version 300 es',
			'precision highp float;',
			'precision highp int;',
			source.Text,
			source.Climate,
			this.WoodsGLSL(lands),
			this.LowsGLSL(lands),
			look.Functions,
			'const vec3 cRoofs[' + names.length + '] = vec3[](' + names.map(function (name) {
				return 'vec3(' + scene.Kind(name).Roofs.map(this.Float).join(', ') + ')';
			}, this).join(', ') + ');',
			'uniform int uFace;',
			'uniform int uMargin;',
			'uniform int uSide;',
			'uniform vec2 uCorner;',
			'uniform float uStep;',
			'uniform float uTexel;',
			'uniform float uKm;',
			'uniform float uRelief;',
			'uniform sampler2D uCentre;',
			'uniform sampler2D uBeside;',
			'uniform sampler2D uRivers;',
			'uniform sampler2D uDwelt;',
			'uniform sampler2D uArid;',
			'uniform int uOut;',
			'layout(location = 0) out vec4 outPicture;',
			'float heightAt(ivec2 g) { return texelFetch(uCentre, clamp(g, ivec2(0), ivec2(uSide - 1)), 0).x; }',
			'vec3 pointAt(ivec2 g) { return normalize(planetFace(uFace, uCorner.x + float(g.x) * uStep, uCorner.y + float(g.y) * uStep)); }',
			'vec3 lifted(ivec2 g) { return pointAt(g) * (cRadius + max(0.0, heightAt(g)) / 1000.0); }',
			/* How much of the sky the land round it hides: 8 ways, the highest rise 1, 2, 4 and 8 texels off, the mean of their sines. */
			'float closure(ivec2 g) {',
			'	float low = max(0.0, heightAt(g)); float sum = 0.0;',
			'	for (int way = 0; way < 8; way++) {',
			'		ivec2 w = ivec2(way == 0 || way == 1 || way == 7 ? 1 : way == 2 || way == 6 ? 0 : -1, way == 1 || way == 2 || way == 3 ? 1 : way == 0 || way == 4 ? 0 : -1);',
			'		float across = length(vec2(w)) * uTexel * 1000.0; float most = 0.0;',
			'		for (int s = 1; s <= 8; s *= 2) most = max(most, (max(0.0, heightAt(g + w * s)) - low) / (across * float(s)));',
			'		sum += most / sqrt(1.0 + most * most);',
			'	}',
			'	return sum / 8.0;',
			'}',
			'void main() {',
			'	ivec2 at = ivec2(gl_FragCoord.xy);',
			'	ivec2 g = at + ivec2(uMargin);',
			'	vec3 up = pointAt(g);',
			'	float height = heightAt(g);',
			'	float dx = (heightAt(g + ivec2(1, 0)) - heightAt(g - ivec2(1, 0))) / 2.0;',
			'	float dy = (heightAt(g + ivec2(0, 1)) - heightAt(g - ivec2(0, 1))) / 2.0;',
			'	float rise = sqrt(dx * dx + dy * dy);',
			'	float east = texelFetch(uBeside, g, 0).x;',
			'	float north = texelFetch(uBeside, ivec2(g.x + uSide, g.y), 0).x;',
			'	float slope = height <= 0.0 ? 0.0 : sqrt((east - height) * (east - height) + (north - height) * (north - height)) / 300.0;',
			'	bool coast = height <= 0.0 || heightAt(g + ivec2(1, 0)) <= 0.0 || heightAt(g - ivec2(1, 0)) <= 0.0 || heightAt(g + ivec2(0, 1)) <= 0.0 || heightAt(g - ivec2(0, 1)) <= 0.0;',
			'	bool land = height > 0.0;',
			'	vec4 climate = planetClimate(up, height, texelFetch(uCentre, g, 0).y);',
			'	float Celsius = climate.x; float Moisture = climate.y;',
			'	float weights[cLands];',
			'	int biome = land ? planetBiomes(height / uRelief, Moisture, clamp((Celsius + 25.0) / 60.0, 0.0, 1.0), weights) : -1;',
			/* Its normal of the heights round it, lifted; the sea level. */
			'	vec3 a = lifted(g + ivec2(1, 0)); vec3 b = lifted(g - ivec2(1, 0)); vec3 c = lifted(g + ivec2(0, 1)); vec3 d = lifted(g - ivec2(0, 1));',
			'	vec3 made = normalize(cross(c - d, a - b));',
			'	if (dot(made, up) < 0.0) made = -made;',
			'	if (height <= 0.0) made = up;',
			/* The colors of its land (its lands mixed as Color has them) and of its sea, of a picture, at 20 degrees. */
			'	vec3 low = vec3(0.3, 0.5, 0.22);',
			'	if (land) {',
			'		int second = 0; for (int i = 0; i < cLands; i++) if (i != biome && weights[i] > 0.0) second++;',
			'		if (second > 0) { low = vec3(0.0); for (int i = 0; i < cLands; i++) low += cLows[i] * weights[i]; } else low = cLows[biome];',
			'	}',
			'	vec3 landColor = low;',
			'	float t = min(1.0, max(0.0, height) / 4500.0);',
			'	landColor = landColor + (vec3(0.5, 0.45, 0.4) - landColor) * t * 0.7;',
			'	t = clamp((max(0.0, height) - 1800.0) / 2400.0, 0.0, 1.0); t = t * t * (3.0 - 2.0 * t) * 0.75;',
			'	landColor = landColor + (vec3(0.38, 0.34, 0.3) - landColor) * t;',
			'	float deep = min(-1.0, height);',
			'	vec3 seaColor = deep <= -2000.0 ? mix(vec3(0.03, 0.09, 0.27), vec3(0.04, 0.12, 0.32), clamp((deep + 7000.0) / 5000.0, 0.0, 1.0)) : deep <= -200.0 ? mix(vec3(0.04, 0.12, 0.32), vec3(0.1, 0.3, 0.52), clamp((deep + 2000.0) / 1800.0, 0.0, 1.0)) : mix(vec3(0.1, 0.3, 0.52), vec3(0.3, 0.6, 0.7), clamp((deep + 200.0) / 200.0, 0.0, 1.0));',
			/* What the page found of it: its river, where people live, its sand and its stone, its highway. */
			'	vec4 rivers = texelFetch(uRivers, at, 0);',
			'	vec4 dwelt = texelFetch(uDwelt, at, 0);',
			'	vec4 arid = texelFetch(uArid, at, 0);',
			'	float Dry = land ? (1.0 - smoothstep(0.1, 0.3, Moisture)) * smoothstep(4.0, 14.0, Celsius) : 0.0;',
			'	float Land = land ? 1.0 : 0.0; float Coast = coast ? 1.0 : 0.0; float Height = height; float Rise = rise; float Slope = slope;',
			'	float Erg = Dry > 0.0 ? arid.x : 0.0; float Stone = Dry > 0.0 ? arid.y : 0.0;',
			'	float LandR = landColor.x; float LandG = landColor.y; float LandB = landColor.z;',
			'	float SeaR = seaColor.x; float SeaG = seaColor.y; float SeaB = seaColor.z;',
			'	float Built = land ? dwelt.y * (1.0 - smoothstep(0.2, 0.35, slope)) : 0.0;',
			'	float Farm = land ? dwelt.x * (1.0 - smoothstep(0.07, 0.16, slope)) * smoothstep(0.18, 0.32, Moisture) * smoothstep(0.0, 7.0, Celsius) * (1.0 - dwelt.y) : 0.0;',
			'	vec3 roof = cRoofs[int(dwelt.w + 0.5)];',
			'	float RoofR = roof.x; float RoofG = roof.y; float RoofB = roof.z;',
			'	bool river = land && rivers.x < 1e29;',
			'	float River = river ? 1.0 : 0.0; float Flow = river ? rivers.y : 0.0; float Far = river ? rivers.x : 0.0; float Width = river ? rivers.z : 0.0; float Plain = river ? rivers.w : 1.0;',
			'	float StreamR = ' + this.Float(scene.Rivers.Color[0]) + '; float StreamG = ' + this.Float(scene.Rivers.Color[1]) + '; float StreamB = ' + this.Float(scene.Rivers.Color[2]) + ';',
			'	bool road = land && arid.z < 1e29;',
			'	float Road = road ? 1.0 : 0.0; float Along = road ? arid.z : 0.0;',
			'	float HighwayR = ' + this.Float(scene.Rivers.Highway[0]) + '; float HighwayG = ' + this.Float(scene.Rivers.Highway[1]) + '; float HighwayB = ' + this.Float(scene.Rivers.Highway[2]) + ';',
			'	float Texel = uTexel;',
			'	float Woods = land && biome >= 0 ? planetWoods(biome, height, slope, Celsius) : 0.0;',
			'	float R; float G; float B; float Water; float Trees; float Dune; float Snow;',
			look.Calls,
			'	if (uOut == 0) outPicture = vec4(clamp(R, 0.0, 1.0), clamp(G, 0.0, 1.0), clamp(B, 0.0, 1.0), clamp(Water, 0.0, 1.0));',
			'	else if (uOut == 1) outPicture = vec4(made * 0.5 + 0.5, clamp(Trees, 0.0, 1.0));',
			'	else if (uOut == 2) outPicture = vec4(clamp(Farm, 0.0, 1.0), clamp(Built, 0.0, 1.0), dwelt.z, clamp(Dune, 0.0, 1.0));',
			'	else outPicture = vec4(clamp(Snow, 0.0, 1.0), min(1.0, closure(g)), biome >= 0 ? float(biome) / 255.0 : 1.0, 1.0);',
			'}'
		].join('\n'), true)};

		return mine.Picture.Program;
	},

	/*
	 * A target of a renderer kept by a name (made of make the first time): read back with no wait, a target is free again
	 * once its Read is asked (the card does what it is told in order), the next square draws into it.
	 */
	Kept: function (renderer, name, make) {
		var kept = this.Targets = this.Targets || (typeof WeakMap === 'function' ? new WeakMap() : null);
		var mine = kept.get(renderer) || {};

		kept.set(renderer, mine);

		if (!mine[name])
			mine[name] = make();

		return mine[name];
	},

	/*
	 * Whether the card can draw the pictures of a planet now: its programs made behind what is drawn (made at the first
	 * ask; minutes on a slow card), true once both are; false for a planet no shader is made of.
	 */
	Ready: function (renderer, planet) {
		var heights;
		var picture;

		try {
			heights = this.HeightsProgram(renderer, planet);
			picture = heights ? this.PictureProgram(renderer, planet) : null;
		}
		catch (error) {
			return false;
		}

		return !!(heights && picture && renderer.Ready(heights) && renderer.Ready(picture));
	},

	/* What the page finds of each texel of a square (ScenePlanet.PatchSides, made here when no worker made it). */
	Sides: function (field, square, margin) {
		return this.$Service('ScenePlanet').PatchSides(field, square[0], square[1], square[2], square[3], square[4], margin);
	},

	/*
	 * The picture of a square of a face of the globe of a field of a planet (as PatchPicture of ScenePlanet: [face, u, v,
	 * extent, n]) worked out by the card: callback(error, {Size, Color, Normal, Use, Snow, Closed, Biomes (an index into
	 * Lands, 255 none), Lands (the names of the lands of the planet)}), the textures of the card with it (Textures: Color,
	 * Normal, Use, More) when keep (the caller lets them go: Release()).
	 */
	Picture: function (renderer, field, square, callback, keep, given) {
		var self = this;
		var planet = field.Planet;
		var program = this.PictureProgram(renderer, planet);
		var n = Math.max(2, Math.round(square[4]));
		var sides = given || null;
		var raised;
		var textures;
		var targets;
		var got = [];
		var count = 0;

		if (!program) {
			callback(new Error('Elemenx ScenePictures: no shader of the ground of this planet'));

			return;
		}

		/* What the page finds of it: of a worker (given: PatchSides of a margin of 8), else made here. */
		sides = sides || this.Sides(field, square, 8);
		raised = this.Raise(renderer, field, square.slice(0, 5).concat([sides.Margin]), sides.Grid);
		textures = ['Rivers', 'Dwelt', 'Arid'].map(function (key) {
			return renderer.Texture({Width: n, Height: n, Data: sides[key]}, {Float: true, Nearest: true});
		});
		/* A target a picture (one color out a draw: see PictureProgram). */
		targets = [0, 1, 2, 3].map(function (index) {
			return keep ? renderer.Target(n, n) : self.Kept(renderer, 'picture:' + n + ':' + index, function () {
				return renderer.Target(n, n);
			});
		});

		targets.forEach(function (target, index) {
			target.Begin();

			renderer.Draw(raised.Quad, program, {uOut: index, uFace: square[0], uMargin: raised.Margin, uSide: raised.Side, uCorner: raised.Corner, uStep: raised.Step, uTexel: raised.Step * Math.PI / 4 * field.Radius, uKm: Math.PI / 4 * field.Radius, uRelief: planet.Shader().Relief, uCentre: raised.Target.Textures[0], uBeside: raised.Beside.Textures[0], uRivers: textures[0], uDwelt: textures[1], uArid: textures[2]}, {Depth: false, DepthWrite: false, Cull: 'none'});

			target.End();
		});

		targets.forEach(function (target, index) {
			target.Read(0, function (error, data) {
				got[index] = error || data;
				count++;

				if (count === 4)
					finish();
			});
		});

		function finish () {
			var failed = got.filter(function (one) {
				return one instanceof Error;
			})[0];
			var made = null;
			var j;

			raised.Destroy();

			textures.forEach(function (texture) {
				if (texture.Destroy)
					texture.Destroy();
			});

			if (!failed) {
				made = {Size: n, Color: got[0], Normal: got[1], Use: got[2], Snow: new Uint8Array(n * n), Closed: new Uint8Array(n * n), Biomes: new Uint8Array(n * n), Lands: (planet.Lands || []).map(function (land) {
					return land.Name;
				})};

				for (j = 0; j < n * n; j++) {
					made.Snow[j] = got[3][j * 4];
					made.Closed[j] = got[3][j * 4 + 1];
					made.Biomes[j] = got[3][j * 4 + 2];
				}
			}

			if (made && keep) {
				made.Textures = targets.map(function (target) {
					return target.Textures[0];
				});
				made.Release = function () {
					targets.forEach(function (target) {
						target.Destroy();
					});
				};
			}
			else if (keep) {
				targets.forEach(function (target) {
					target.Destroy();
				});
			}

			callback(failed || null, made);
		}

		return self;
	}
});
