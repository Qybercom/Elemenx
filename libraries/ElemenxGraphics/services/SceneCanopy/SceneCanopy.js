/*
 * SceneCanopy: a ground seen from above, as a picture: its lands' layers (SceneBiomes.Layers: grass, undergrowth, crowns)
 * over its ground, drawn by the card into a texture of a region (metres of a ground, x and z), each texel as large as it is
 * given (the finer, the more of each crown is seen; the coarser, their mean). Where each part of a land grows is the graph
 * of its rule (SceneSower: the library graph of scatter, or its own Graph) made GLSL, its chance of a thing (Random)
 * taken as the part of the things there: the patches of a wood where the very same rule sows its trees.
 * - Parts(names): the parts of the lands named (their index the land's in a map of lands), each with the graph of where it
 *   grows (Presence): {Key, Lands: [{Name, Ground, Layers}], Parts: [{Land, Layer, Rule, Shape, Fill, Height, Radius, Color,
 *   Graph}]}, made once for the same names.
 * - Presence(rule): the graph of where a rule grows and how thick (results Grow, 1 or 0, and Keep, the part of its things
 *   that come there of its chance: 1 - Clumps of its clumps in the library graph), of its graph with its Random taken out;
 *   a graph that reads Random otherwise, at a chance of a half; null of a rule of no graph to sow by (Under, Fixed).
 * - Grows(names, land, x, z, place): the parts of each layer there in the page ({Grass, Under, Crowns}, 0 to 1, as the card
 *   works them out: of the same graphs), place {Height, Slope, Free (0 to 1: what roads and houses leave), Water}.
 * - Draw(renderer, target, request): draws a region into a target (RGBA of 8 bits): rgb its color (the root of it: squared
 *   when read), a the height of what stands over its ground (64 m 1). request {Lands (names), Origin ([x, z], metres: its
 *   corner of the least x and z, the bottom row of the target), Size (metres a side), Place (a texture: height, slope, free,
 *   water a texel; null: flat, free, dry), Land (a texture of the index of the land a texel, its red of 0 to 255, or the
 *   index of one land), Ground (a texture of the color of the ground under it, or null: the Ground of its land), Out (0 its
 *   color; 1 the part of each layer, r grass, g undergrowth, b crowns; 2 how much its crowns hide, its pattern: in r; 3 what
 *   stands over its ground alone, to lay over another: rgb its color times how much it hides (the root of it), a that), Packed
 *   (a texture of PlanetInputs in the place of Place and Land), Free (a texture of where it grows: its red, Free), Texel
 *   (metres a texel, for Size), Rect ([x, y, width, height] texels of the target: that part of it alone, Origin its corner)}.
 * - Clipmap(renderer, options): rings of such pictures round a point, drawn again only where it moves (see it below);
 *   Levels (7) of the clipmaps of a scene, ReadGLSL(levels, out) the GLSL of reading one, OverGLSL(levels) of laying what
 *   grows over the ground of a planet (canopyOver) or of a location (canopyLaid).
 * - PlanetInputs(renderer, planet, frame): what a planet is under a flat place of it, worked out by the card, for a Clipmap.
 * - SiteWays(site, reach): the same round a site of a flat ground, as a sowing keeps it free (Wild of SceneSower).
 * - PlanetWays(planet, frame, reach) and Free(renderer, rect, size, shapes): where nothing grows (rivers, highways,
 *   settlements, roads), drawn into a mask of a part of a clipmap (Free of Draw: its red where it grows).
 * The same graphs and numbers as the page, in floats of 32 bits.
 */
Elemenx.Service('SceneCanopy', {
	$Meta: {
		Description: 'A ground seen from above: grass, undergrowth and crowns of its lands over it, drawn by the card into a texture.',
		Methods: ['Parts(names)', 'Presence(rule)', 'Grows(names, land, x, z, place)', 'Draw(renderer, target, request)', 'Clipmap(renderer, options)', 'ReadGLSL(levels, out)', 'OverGLSL(levels)', 'PlanetInputs(renderer, planet, frame)', 'PlanetWays(planet, frame, reach)', 'SiteWays(site, reach)', 'Free(renderer, rect, size, shapes)']
	},

	/* How many levels a clipmap has (Clipmap), and so the shaders of the grounds of planets read (OverGLSL). */
	Levels: 7,

	/* How many parts of all lands a picture holds at most (its uniforms). */
	MostParts: 48,

	/* The inputs of the graph of a rule: what a texel gives it. */
	Inputs: {X: 'at.x', Z: 'at.y', Height: 'place.x', Slope: 'place.y', Moisture: '0.5', Temperature: '0.5', Other: '0.5', Random: '0.5'},

	Presence: function (rule) {
		var blueprints = this.$Service('Blueprints');
		var sower = this.$Service('SceneSower');
		var graph;
		var random;
		var keep = null;
		var other;

		if (!rule || rule.Under || rule.Fixed || rule.Rows || rule.Line) return null;

		graph = rule.Graph ? typeof rule.Graph === 'string' ? JSON.parse(rule.Graph) : rule.Graph : sower.LibraryScatter(rule);
		graph = JSON.parse(JSON.stringify(blueprints.Read(graph)));

		function input (name) {
			return graph.blocks.filter(function (block) {
				return block.type === 'Input' && (block.properties || []).some(function (property) {
					return property.key === 'Name' && property.value === name;
				});
			})[0] || null;
		}

		function number (id, value) {
			graph.blocks.push({id: id, type: 'Number', x: 0, y: 0, properties: [{key: 'Value', value: value}]});

			return id + '-out-Value';
		}

		random = input('Random');
		other = input('Other');

		/*
		 * Its chance compared with what comes there (Random <= keep, keep >= Random): that test made true (0 <= keep), what it
		 * is compared with a result of its own (Keep): the part of the things that come there.
		 */
		if (random) {
			var uses = graph.links.filter(function (link) {
				return link.p1 === random.id + '-out-Value';
			});
			var compares = uses.map(function (link) {
				var block = graph.blocks.filter(function (one) {
					return link.p2.indexOf(one.id + '-in-') === 0;
				})[0];
				var operator = block && block.type === 'Compare' ? ((block.properties || []).filter(function (property) {
					return property.key === 'Operator';
				})[0] || {}).value : null;
				var side = link.p2.slice(link.p2.lastIndexOf('-in-') + 4);

				return block && (operator === '<=' || operator === '<') && side === 'A' || block && (operator === '>=' || operator === '>') && side === 'B' ? {Link: link, Block: block, Other: side === 'A' ? 'B' : 'A'} : null;
			});

			if (compares.length === 1 && compares[0]) {
				var found = compares[0];
				var against = graph.links.filter(function (link) {
					return link.p2 === found.Block.id + '-in-' + found.Other;
				})[0];

				found.Link.p1 = number('canopy-zero', found.Other === 'B' ? 0 : 1);

				if (against) {
					graph.blocks.push({id: 'canopy-keep', type: 'Result', x: 0, y: 0, properties: [{key: 'Key', value: 'Keep'}]});
					graph.links.push({id: 'canopy-keep-link', p1: against.p1, p2: 'canopy-keep-in-Value', kind: 'value'});

					keep = true;
				}
			}

			/* Read otherwise: at a chance of a half. */
			graph.links.filter(function (link) {
				return link.p1 === random.id + '-out-Value';
			}).forEach(function (link) {
				link.p1 = number('canopy-half-' + link.id, 0.5);
			});
		}

		if (other) {
			graph.links.filter(function (link) {
				return link.p1 === other.id + '-out-Value';
			}).forEach(function (link) {
				link.p1 = number('canopy-other-' + link.id, 0.5);
			});
		}

		if (!keep) {
			graph.blocks.push({id: 'canopy-keep', type: 'Result', x: 0, y: 0, properties: [{key: 'Key', value: 'Keep'}]});
			graph.links.push({id: 'canopy-keep-link', p1: number('canopy-one', 1), p2: 'canopy-keep-in-Value', kind: 'value'});
		}

		/* What a graph sows of no Grow: everywhere. */
		if (!graph.blocks.some(function (block) {
			return block.type === 'Result' && (block.properties || []).some(function (property) {
				return property.key === 'Key' && property.value === 'Grow';
			});
		})) {
			graph.blocks.push({id: 'canopy-grow', type: 'Result', x: 0, y: 0, properties: [{key: 'Key', value: 'Grow'}]});
			graph.links.push({id: 'canopy-grow-link', p1: number('canopy-yes', 1), p2: 'canopy-grow-in-Value', kind: 'value'});
		}

		/* Its Grow a number (a shader gives numbers): 1 where it grows, else 0. */
		graph.blocks.filter(function (block) {
			return block.type === 'Result' && (block.properties || []).some(function (property) {
				return property.key === 'Key' && property.value === 'Grow';
			});
		}).forEach(function (result, index) {
			var into = graph.links.filter(function (link) {
				return link.p2 === result.id + '-in-Value';
			})[0];
			var id = 'canopy-select-' + index;

			if (!into) return;

			graph.blocks.push({id: id, type: 'Select', x: 0, y: 0, properties: []});
			graph.links.push({id: id + '-test', p1: into.p1, p2: id + '-in-Test', kind: 'value'});
			graph.links.push({id: id + '-a', p1: number(id + '-one', 1), p2: id + '-in-A', kind: 'value'});
			graph.links.push({id: id + '-b', p1: number(id + '-none', 0), p2: id + '-in-B', kind: 'value'});

			into.p1 = id + '-out-Out';
		});

		/* Only Grow and Keep of its results (Size, Turn, Shape are not of a picture). */
		graph.blocks = graph.blocks.filter(function (block) {
			return block.type !== 'Result' || (block.properties || []).some(function (property) {
				return property.key === 'Key' && (property.value === 'Grow' || property.value === 'Keep');
			});
		});
		graph.links = graph.links.filter(function (link) {
			return graph.blocks.some(function (block) {
				return link.p2.indexOf(block.id + '-in-') === 0;
			});
		});

		return graph;
	},

	Parts: function (names) {
		var self = this;
		var biomes = this.$Service('SceneBiomes');
		var key = (names || []).join(',');
		var made;

		this.Made = this.Made || {};

		if (this.Made[key])
			return this.Made[key];

		made = {Key: key, Lands: [], Parts: []};

		(names || []).forEach(function (name, index) {
			var land = biomes.Get(name);
			var layers = biomes.Layers(name);
			var graphs = {};

			made.Lands.push({Name: name, Ground: layers ? layers.Ground : null, Layers: layers});

			if (!layers) return;

			['Grass', 'Under', 'Crowns'].forEach(function (layer) {
				layers[layer].Parts.forEach(function (part) {
					var rule = part.Rule >= 0 ? Object.assign({ID: part.Seed}, land.Scatter[part.Rule]) : null;
					var graph;

					if (part.Rule >= 0 && graphs[part.Rule] === undefined)
						graphs[part.Rule] = self.Presence(rule);

					graph = part.Rule >= 0 ? graphs[part.Rule] : null;

					if (part.Rule >= 0 && !graph) return;

					made.Parts.push({Land: index, Layer: layer, Rule: part.Rule, Shape: part.Shape, Patch: part.Patch, Fill: part.Fill, Height: part.Height, Radius: part.Radius, Color: part.Color || layers[layer].Color || layers.Ground || [0.2, 0.3, 0.1], Graph: graph});
				});
			});
		});

		made.Parts = made.Parts.slice(0, this.MostParts);
		this.Made[key] = made;

		return made;
	},

	/* The functions of numbers of each graph (made once for a graph): Run(parameters, inputs) of the page, GLSL of the card. */
	Function: function (graph) {
		var blueprints = this.$Service('Blueprints');
		var text = JSON.stringify(graph);
		var made;

		this.Functions = this.Functions || {};

		if (!this.Functions[text]) {
			made = blueprints.NumericCode(graph, {});
			this.Functions[text] = {Run: new Function('B', 'M', 'N', made.Source)(blueprints, this.$Service('Math'), this.$Service('Noise')), Shader: null};
		}

		return this.Functions[text];
	},

	Grows: function (names, land, x, z, place) {
		var self = this;
		var made = this.Parts(names);
		var given = Object.assign({Height: 10, Slope: 0, Free: 1, Water: 0}, place || {});
		var bare = {Grass: 1, Under: 1, Crowns: 1};

		made.Parts.forEach(function (part) {
			var grows = 1;
			var keep = 1;
			var got;

			if (part.Land !== land) return;

			if (part.Graph) {
				got = self.Function(part.Graph).Run({}, {X: x, Z: z, Height: given.Height, Slope: given.Slope, Moisture: 0.5, Temperature: 0.5, Other: 0.5, Random: 0.5}) || {};
				grows = got.Grow === undefined ? 1 : Number(got.Grow) > 0.5 ? 1 : 0;
				keep = got.Keep === undefined ? 1 : Math.max(0, Math.min(1, Number(got.Keep)));
			}

			bare[part.Layer] *= 1 - grows * keep * part.Fill * given.Free * (1 - given.Water);
		});

		return {Grass: 1 - bare.Grass, Under: 1 - bare.Under, Crowns: 1 - bare.Crowns};
	},

	/* The GLSL of the lands named: canopyGrows(land, at, place) (the part of each layer, vec3) and its parts' uniforms. */
	Source: function (names) {
		var shaders = this.$Service('BlueprintShaders');
		var chunks = this.$Service('Renderer').Chunks;
		var made = this.Parts(names);
		var inputs = this.Inputs;
		var text = [];
		var calls = [];
		var seen = {};

		made.Parts.forEach(function (part, index) {
			var glsl;
			var call;

			if (!part.Graph) {
				calls.push('\tif (land == ' + part.Land + ') bare.' + {Grass: 'x', Under: 'y', Crowns: 'z'}[part.Layer] + ' *= 1.0 - uParts[' + index + '].x * free;');

				return;
			}

			glsl = shaders.NumericGLSL(part.Graph, {});

			if (!seen[glsl.Need]) {
				seen[glsl.Need] = true;

				text.push(chunks[glsl.Need]);
			}

			call = glsl.Name + '(' + glsl.Inputs.map(function (one) {
				return inputs[one.Name] || '0.0';
			}).join(', ') + ')';

			calls.push('\tif (land == ' + part.Land + ') {');
			calls.push('\t\t' + (glsl.Keys.length > 1 ? 'vec' + glsl.Keys.length : 'float') + ' got = ' + call + ';');
			calls.push('\t\tfloat grows = ' + (glsl.Keys.indexOf('Grow') >= 0 ? (glsl.Keys.length > 1 ? 'got[' + glsl.Keys.indexOf('Grow') + ']' : 'got') + ' > 0.5 ? 1.0 : 0.0' : '1.0') + ';');
			calls.push('\t\tfloat keep = ' + (glsl.Keys.indexOf('Keep') >= 0 ? 'clamp(' + (glsl.Keys.length > 1 ? 'got[' + glsl.Keys.indexOf('Keep') + ']' : 'got') + ', 0.0, 1.0)' : '1.0') + ';');
			calls.push('\t\tbare.' + {Grass: 'x', Under: 'y', Crowns: 'z'}[part.Layer] + ' *= 1.0 - grows * keep * uParts[' + index + '].x * free;');
			calls.push('\t}');
		});

		return {Key: made.Key, Count: made.Parts.length, Text: text.join('\n') + [
			'',
			'uniform vec4 uParts[' + this.MostParts + '];',
			'vec3 canopyGrows(int land, vec2 at, vec4 place) {',
			'\tvec3 bare = vec3(1.0);',
			'\tfloat free = clamp(place.z, 0.0, 1.0) * (1.0 - clamp(place.w, 0.0, 1.0));'
		].join('\n') + '\n' + calls.join('\n') + '\n\treturn vec3(1.0) - bare;\n}\n'};
	},

	/* The program of the lands named, made once for a renderer. */
	Program: function (renderer, names) {
		var kept = this.Programs = this.Programs || (typeof WeakMap === 'function' ? new WeakMap() : null);
		var mine = kept.get(renderer) || {};
		var source;

		kept.set(renderer, mine);

		/* Its source made only for a program not made yet. Regression: made again for each tile baked (gigabytes of text). */
		if (mine[this.Parts(names).Key])
			return mine[this.Parts(names).Key];

		source = this.Source(names);

		if (!mine[source.Key])
			mine[source.Key] = renderer.Program(this.$Service('Renderer').Shaders.Quad, [
				'#version 300 es',
				'precision highp float;',
				'precision highp int;',
				this.$Service('Noise').GLSLChunk(['enx_hash3']),
				source.Text,
				'uniform vec2 uOrigin;',
				'uniform vec2 uSize;',
				'uniform vec2 uCorner;',
				'uniform vec2 uTexels;',
				'uniform sampler2D uPlace;',
				'uniform float uPlaced;',
				'uniform float uPacked;',
				'uniform sampler2D uFree;',
				'uniform float uFreed;',
				'uniform sampler2D uLand;',
				'uniform float uLandOne;',
				'uniform sampler2D uGround;',
				'uniform float uGrounded;',
				'uniform vec3 uLandGround[16];',
				/* Of each land and layer: its color (rgb) and its height (a, m); its radius of a crown (uLayerRadius). */
				'uniform vec4 uLayers[48];',
				'uniform float uLayerRadius[48];',
				'uniform int uOut;',
				'uniform float uFoot;',
				'layout(location = 0) out vec4 outValue;',
				/* A number of 0 to 1 of a cell and a seed (whole numbers): the hash of the Kernel of Noise. */
				'float canopyHash(vec2 cell, float seed) {',
				'\treturn enx_hash3(vec3(cell, seed), vec3(0.0));',
				'}',
				/*
				 * How much of a texel crowns of a radius hide, there as their part is: a crown in a cell of 1.6 radii as its chance
				 * of the cell's says, its middle moved within it; the nearest of the nine cells round it. x how much it hides of
				 * the texel (its edge as wide as a texel), y its height there of its top (0 to 1, a dome).
				 */
				/*
				 * canopyLit: how the dome of the highest crown there is lit (0 to 1) by a light from above and aside, set by
				 * canopyCrowns. Regression: lit by its height alone, each crown was a flat island of light in the middle.
				 */
				'float canopyLit = 0.7;',
				'vec2 canopyCrowns(vec2 at, float radius, float part, float foot, float seed) {',
				'\tfloat cell = radius * 1.6;',
				'\tvec2 base = floor(at / cell);',
				'\tfloat hide = 0.0;',
				'\tfloat top = 0.0;',
				'\tcanopyLit = 0.7;',
				'\tfor (int j = -1; j <= 1; j++) {',
				'\t\tfor (int i = -1; i <= 1; i++) {',
				'\t\t\tvec2 c = base + vec2(float(i), float(j));',
				'\t\t\tfloat h = canopyHash(c, seed);',
				'\t\t\tif (h > part) continue;',
				'\t\t\tvec2 middle = (c + 0.25 + 0.5 * vec2(canopyHash(c, seed + 1.0), canopyHash(c, seed + 2.0))) * cell;',
				'\t\t\tfloat r = radius * (0.8 + 0.4 * canopyHash(c, seed + 3.0));',
				'\t\t\tfloat d = length(at - middle);',
				'\t\t\tfloat edge = max(foot * 0.75, r * 0.05);',
				'\t\t\thide = max(hide, 1.0 - smoothstep(r - edge, r + edge, d));',
				'\t\t\tfloat dome = sqrt(max(0.0, 1.0 - d * d / (r * r)));',
				'\t\t\tif (dome > top) canopyLit = clamp(dot(normalize(vec3((at - middle) / r, dome).xzy), normalize(vec3(-0.45, 0.8, 0.4))), 0.0, 1.0);',
				'\t\t\ttop = max(top, dome);',
				'\t\t}',
				'\t}',
				'\treturn vec2(hide, top);',
				'}',
				this.PointSource(),
				'void main() {',
				'\tvec3 parts;',
				'\tvec2 crown;',
				'\tvec4 cover;',
				/* Its texel as large as the picture's (uFoot): drawn finer to be taken the mean of (Draw), its crowns as the picture's are. */
				'\tvec4 one = canopyAt((gl_FragCoord.xy - uCorner) / uTexels, uFoot, parts, crown, cover);',
				'\tif (uOut == 1) outValue = vec4(parts, 1.0);',
				'\telse if (uOut == 2) outValue = vec4(crown, 0.0, 1.0);',
				'\telse if (uOut == 3) outValue = vec4(sqrt(clamp(cover.rgb, 0.0, 1.0)), clamp(cover.a, 0.0, 1.0));',
				'\telse outValue = vec4(sqrt(clamp(one.rgb, 0.0, 1.0)), clamp(one.a / 64.0, 0.0, 1.0));',
				'}'
			].join('\n'));

		return mine[source.Key];
	},

	/* The mean of k by k texels of a picture drawn finer (uSamples): of their colors (squared, then its root again) and their heights. */
	MeanProgram: function (renderer) {
		var kept = this.Means = this.Means || (typeof WeakMap === 'function' ? new WeakMap() : null);
		if (!kept.get(renderer))
			kept.set(renderer, renderer.Program(this.$Service('Renderer').Shaders.Quad, [
				'#version 300 es',
				'precision highp float;',
				'precision highp int;',
				'uniform sampler2D uFine;',
				'uniform vec2 uCorner;',
				'uniform int uSamples;',
				'layout(location = 0) out vec4 outValue;',
				'void main() {',
				'\tivec2 corner = ivec2(gl_FragCoord.xy - uCorner) * uSamples;',
				'\tvec4 sum = vec4(0.0);',
				'\tfor (int k = 0; k < uSamples * uSamples; k++) {',
				'\t\tvec4 one = texelFetch(uFine, corner + ivec2(k - (k / uSamples) * uSamples, k / uSamples), 0);',
				'\t\tsum += vec4(one.rgb * one.rgb, one.a);',
				'\t}',
				'\tsum /= float(uSamples * uSamples);',
				'\toutValue = vec4(sqrt(sum.rgb), sum.a);',
				'}'
			].join('\n')));

		return kept.get(renderer);
	},

	/*
	 * The function of a point of a region (canopyAt: its color, rgb, and the height over its ground, a, m; its parts and
	 * crowns out, and what grows there alone, to lay over another ground: its color times how much of it it hides, rgb, and
	 * that, a).
	 */
	PointSource: function () {
		return [
			'vec4 canopyAt(vec2 uv, float foot, out vec3 parts, out vec2 shown, out vec4 cover) {',
			'\tvec2 at = uOrigin + uv * uSize;',
			'\tvec4 place = uPlaced > 0.5 ? textureLod(uPlace, uv, 0.0) : vec4(10.0, 0.0, 1.0, 0.0);',
			'\tint land = uLandOne >= 0.0 ? int(uLandOne + 0.5) : int(textureLod(uLand, uv, 0.0).r * 255.0 + 0.5);',
			/* Packed (of a planet, PlanetInputs): its height, slope and water filtered, its land of the nearest texel. */
			'\tif (uPacked > 0.5) {',
			'\t\tivec2 size = textureSize(uPlace, 0);',
			/* Of a point moved within a cell by chance: the bounds of its lands ragged, not steps of its cells. */
			'\t\tvec2 moved = uv + (vec2(canopyHash(floor(at), 5.0), canopyHash(floor(at), 6.0)) - 0.5) / vec2(size);',
			'\t\tvec4 near = texelFetch(uPlace, clamp(ivec2(moved * vec2(size)), ivec2(0), size - 1), 0);',
			'\t\tplace = vec4(place.x, place.y, 1.0, place.w);',
			'\t\tland = int(near.z + 0.5);',
			'\t}',
			/* What its ways and settlements leave of it (Free): nothing grows on a road, a river, in a village and its fields. */
			'\tif (uFreed > 0.5) place.z *= textureLod(uFree, uv, 0.0).r;',
			'\tparts = canopyGrows(land, at, place);',
			'\tint l = min(land, 15);',
			'\tvec3 ground = uGrounded > 0.5 ? textureLod(uGround, uv, 0.0).rgb : uLandGround[l];',
			'\tvec4 grass = uLayers[l * 3];',
			'\tvec4 under = uLayers[l * 3 + 1];',
			'\tvec4 crowns = uLayers[l * 3 + 2];',
			'\tfloat crownRadius = max(0.5, uLayerRadius[l * 3 + 2]);',
			'\tfloat underRadius = max(0.3, uLayerRadius[l * 3 + 1]);',
			/* Crowns seen one by one while one is over a texel and a half wide; farther their mean (how much they hide, a dome's mean height). */
			'\tfloat seen = 1.0 - smoothstep(crownRadius * 0.35, crownRadius * 0.9, foot);',
			'\tvec2 crown = seen > 0.0 ? canopyCrowns(at, crownRadius, parts.z, foot, 10.0 + float(l) * 8.0) : vec2(parts.z, 0.66);',
			'\tfloat crownLit = seen > 0.0 ? canopyLit : 0.7;',
			'\tfloat hides = mix(parts.z, crown.x, seen);',
			'\tfloat dome = mix(0.66, crown.y, seen);',
			'\tfloat seenUnder = 1.0 - smoothstep(underRadius * 0.35, underRadius * 0.9, foot);',
			'\tvec2 bush = seenUnder > 0.0 ? canopyCrowns(at, underRadius, parts.y, foot, 14.0 + float(l) * 8.0) : vec2(parts.y, 0.66);',
			'\tfloat underHides = mix(parts.y, bush.x, seenUnder);',
			/* The ground, its grass over it, the undergrowth, the crowns; under the crowns their shade (as thick as they are). */
			'\tvec3 color = mix(ground, grass.rgb, parts.x);',
			'\tcolor = mix(color, under.rgb * mix(0.85, 0.75 + 0.35 * bush.y, seenUnder), underHides);',
			'\tcolor *= 1.0 - 0.45 * parts.z * (1.0 - hides);',
			/* A crown lit on its side to the light, in shade on the other (canopyLit), as dark at its rim; the mean as before. */
			'\tvec3 leaves = crowns.rgb * mix(0.88, (0.67 + 0.645 * crownLit) * (0.82 + 0.18 * crown.y), seen);',
			'\tcolor = mix(color, leaves, hides);',
			'\tshown = vec2(hides, crown.y);',
			/*
			 * What stands over its ground over nothing: each over what is under it, its color times how much it hides (the shade
			 * a black one); not its grass (a ground it is laid on has its own, in its own colors). Regression: the grass of a land
			 * laid over the picture of a planet, brighter than its own, a salad green over every slope with no trees.
			 */
			'\tvec3 under3 = under.rgb * mix(0.85, 0.75 + 0.35 * bush.y, seenUnder);',
			'\tfloat shade = 0.45 * parts.z * (1.0 - hides);',
			'\tcover = vec4(0.0);',
			'\tcover = vec4(under3 * underHides + cover.rgb * (1.0 - underHides), underHides + cover.a * (1.0 - underHides));',
			'\tcover = vec4(cover.rgb * (1.0 - shade), shade + cover.a * (1.0 - shade));',
			'\tcover = vec4(leaves * hides + cover.rgb * (1.0 - hides), hides + cover.a * (1.0 - hides));',
			'\treturn vec4(color, max(hides * crowns.a * dome, underHides * under.a * 0.66));',
			'}'
		].join('\n');
	},

	Draw: function (renderer, target, request) {
		var made = this.Parts(request.Lands || []);
		var program = this.Program(renderer, request.Lands || []);
		var parts = new Array(this.MostParts * 4).fill(0);
		var layers = new Array(48 * 4).fill(0);
		var radius = new Array(48).fill(0);
		var grounds = new Array(48).fill(0);
		var quad = this.Quad || {};
		var patch = Infinity;
		var crowns = Infinity;
		var rect = request.Rect || [0, 0, target.Width, target.Height];
		var foot;
		var size;
		var samples;
		var fine;
		var blank;

		made.Parts.forEach(function (part, index) {
			parts[index * 4] = part.Fill;

			if (part.Graph)
				patch = Math.min(patch, part.Patch || 60);
		});

		/*
		 * Points of a texel: one while it is under an eighth of its finest patch and under a third of a crown it draws one by
		 * one (seen under 0.9 of its radius), up to 4 by 4 (a picture of the parts or of the crowns alone, Out 1 or 2: one). Regression: of the patches
		 * alone, crowns of 9 m in texels of 4 m were a grid of moire.
		 */
		foot = request.Texel || request.Size / Math.max(1, rect[2]);
		size = [foot * rect[2], foot * rect[3]];

		made.Lands.forEach(function (land) {
			['Under', 'Crowns'].forEach(function (key) {
				var radius = land.Layers && land.Layers[key].Cover > 0 ? land.Layers[key].Radius : 0;
				if (radius > 0 && foot < radius * 0.9)
					crowns = Math.min(crowns, radius / 3);
			});
		});

		samples = request.Out === 1 || request.Out === 2 ? 1 : Math.max(1, Math.min(4, Math.ceil(foot / Math.min(patch / 8, crowns))));

		made.Lands.slice(0, 16).forEach(function (land, index) {
			var ground = land.Ground || [0.3, 0.3, 0.25];

			grounds.splice(index * 3, 3, ground[0], ground[1], ground[2]);

			['Grass', 'Under', 'Crowns'].forEach(function (key, k) {
				var layer = land.Layers ? land.Layers[key] : null;
				var color = layer && layer.Color || ground;

				layers.splice((index * 3 + k) * 4, 4, color[0], color[1], color[2], layer ? layer.Height : 0);

				radius[index * 3 + k] = layer ? layer.Radius : 0;
			});
		});

		/* Its quad and a texture of nothing (what is not given), made once for a renderer. */
		if (!quad.Mesh || quad.Renderer !== renderer)
			this.Quad = quad = {Renderer: renderer, Mesh: renderer.Mesh({Positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], Indices: [0, 1, 2, 0, 2, 3]}), Blank: renderer.Texture({Width: 1, Height: 1, Data: new Uint8Array([0, 0, 0, 0])}, {Nearest: true})};

		blank = quad.Blank;

		/* Drawn k times finer into a picture of its own (kept for a size), then the mean of each k by k of it. */
		fine = samples > 1 ? this.Fine(renderer, rect[2] * samples, rect[3] * samples) : target;

		fine.Begin();

		if (fine === target)
			renderer.Viewport(rect[0], rect[1], rect[2], rect[3]);

		renderer.Draw(quad.Mesh, program, {uOrigin: request.Origin, uSize: size, uCorner: fine === target ? [rect[0], rect[1]] : [0, 0], uTexels: fine === target ? [rect[2], rect[3]] : [fine.Width, fine.Height], uFoot: foot, uPlace: request.Packed || request.Place || blank, uPlaced: request.Packed || request.Place ? 1 : 0, uPacked: request.Packed ? 1 : 0, uFree: request.Free || blank, uFreed: request.Free ? 1 : 0, uLand: typeof request.Land === 'number' ? blank : request.Land || blank, uLandOne: typeof request.Land === 'number' ? request.Land : -1, uGround: request.Ground || blank, uGrounded: request.Ground ? 1 : 0, uLandGround: grounds, uLayers: layers, uLayerRadius: radius, uParts: parts, uOut: request.Out || 0}, {Depth: false, DepthWrite: false, Cull: 'none'});

		fine.End();

		if (fine !== target) {
			target.Begin();

			renderer.Viewport(rect[0], rect[1], rect[2], rect[3]);

			renderer.Draw(quad.Mesh, this.MeanProgram(renderer), {uFine: fine.Textures[0], uSamples: samples, uCorner: [rect[0], rect[1]]}, {Depth: false, DepthWrite: false, Cull: 'none'});

			target.End();
		}

		return target;
	},

	/*
	 * Rings of pictures round a point (a clipmap): Levels levels of Side texels a side, the finest Finest metres a texel, each
	 * next twice as coarse, all round the point given to Update (its window moved by Step texels at a time), the layers of
	 * one array of textures (Texture: one sampler of a shader). A texel of a level is kept where its world index is modulo
	 * Side (the picture wraps round), so a window moved is drawn again only in the strips it comes to, Budget texels an
	 * Update at most (the finest first), in tiles of Tile texels a side at most, its mipmaps made again once. options {Lands,
	 * Levels (7), Side (1024), Finest (0.5), Step (32), Budget (262144), Tile (256), Out (of Draw: 3, what grows alone, by
	 * default), Ready (a function: false while its inputs cannot be drawn), Inputs (function (level, [x, z, width, height] metres,
	 * texel) -> {Land, Place, Packed, Ground} of Draw for that part; none:
	 * Land 0, flat)}. Returns {Levels [{Target, Texel, Wanted ([x, z] world texel of its window's corner), Shown ([x0, z0,
	 * x1, z1] metres of what is drawn of it, null of none), Queue}], Texture, Update(x, z) ({Baked, Waiting}: texels),
	 * Values() (the uniforms of GLSL), GLSL() (canopyRead(at, foot) of a shader: as Out drew it, its colors squared back
	 * (Out 3: rgb what grows times how much of the ground it hides, a that; 0: rgb its color, a its height, m), none of a
	 * point no level shows), Bytes (of the card), Destroy()}.
	 */
	Clipmap: function (renderer, options) {
		var self = this;
		var settings = Object.assign({Lands: [], Levels: this.Levels, Side: 1024, Finest: 0.5, Step: 32, Budget: 262144, Tile: 256, Inputs: null, Ready: null, Out: 3}, options || {});
		var side = settings.Side;
		var gl = renderer.GL;
		var levels = [];
		var handle = gl.createTexture();
		var mips = Math.floor(Math.log(side) / Math.LN2) + 1;
		var aslant = gl.getExtension('EXT_texture_filter_anisotropic');
		var drawn = false;
		var made;
		var i;

		/*
		 * All its levels one array of textures (one sampler of a shader: a ground shader has few left), wrapped round (REPEAT),
		 * of mipmaps made once an Update that drew.
		 */
		gl.bindTexture(gl.TEXTURE_2D_ARRAY, handle);
		gl.texStorage3D(gl.TEXTURE_2D_ARRAY, mips, gl.RGBA8, side, side, settings.Levels);
		gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
		gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
		gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_S, gl.REPEAT);
		gl.texParameteri(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_WRAP_T, gl.REPEAT);

		/* Seen aslant (canopyGrows): read along the pixel, up to 8 texels of its long side (where the card can). */
		if (aslant)
			gl.texParameterf(gl.TEXTURE_2D_ARRAY, aslant.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(aslant.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));

		gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);

		/* A level as a target Draw draws into: its layer of the array. */
		function layer (index) {
			var frame = gl.createFramebuffer();

			gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
			gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, handle, 0, index);
			gl.bindFramebuffer(gl.FRAMEBUFFER, null);

			return {
				Width: side,
				Height: side,
				Frame: frame,
				Begin: function () {
					gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
					gl.viewport(0, 0, side, side);
				},
				End: function () {
					gl.bindFramebuffer(gl.FRAMEBUFFER, null);
					gl.viewport(0, 0, renderer.Width, renderer.Height);
				},
				/* Its texels read back at once (RGBA bytes, rows from the bottom): for a test. */
				Read: function (index, callback) {
					var data = new Uint8Array(side * side * 4);

					gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
					gl.readPixels(0, 0, side, side, gl.RGBA, gl.UNSIGNED_BYTE, data);
					gl.bindFramebuffer(gl.FRAMEBUFFER, null);

					callback(null, data);
				}
			};
		}

		for (i = 0; i < settings.Levels; i++)
			levels.push({Target: layer(i), Texel: settings.Finest * Math.pow(2, i), Wanted: null, Shown: null, Queue: []});

		function mod (value) {
			return (value % side + side) % side;
		}

		/* A part of the world (texel indices) to draw: as many tiles as it is cut into, none past a wrap of the picture. */
		function queue (level, x, z, width, height) {
			var a;
			var b;

			for (b = z; b < z + height; b += Math.min(settings.Tile, z + height - b, side - mod(b))) {
				for (a = x; a < x + width; a += Math.min(settings.Tile, x + width - a, side - mod(a)))
					level.Queue.push([a, b, Math.min(settings.Tile, x + width - a, side - mod(a)), Math.min(settings.Tile, z + height - b, side - mod(b))]);
			}
		}

		function shown (level) {
			return [level.Wanted[0] * level.Texel, level.Wanted[1] * level.Texel, (level.Wanted[0] + side) * level.Texel, (level.Wanted[1] + side) * level.Texel];
		}

		made = {Levels: levels, Texture: {Handle: handle}, Bytes: Math.round(side * side * 4 * 4 / 3) * settings.Levels};

		made.Update = function (x, z) {
			var budget = settings.Budget;
			var baked = 0;
			var waiting = 0;

			levels.forEach(function (level) {
				var step = settings.Step;
				var wanted = [Math.floor((Math.floor(x / level.Texel) - side / 2) / step) * step, Math.floor((Math.floor(z / level.Texel) - side / 2) / step) * step];
				var old = level.Wanted;
				var dx;
				var dz;
				var from;
				var to;

				if (old && old[0] === wanted[0] && old[1] === wanted[1]) return;

				level.Wanted = wanted;

				/* Moved farther than it is wide (or the first time): all of it again, none of it shown till then. */
				if (!old || Math.abs(wanted[0] - old[0]) >= side || Math.abs(wanted[1] - old[1]) >= side) {
					level.Queue = [];
					level.Shown = null;

					queue(level, wanted[0], wanted[1], side, side);

					return;
				}

				dx = wanted[0] - old[0];
				dz = wanted[1] - old[1];

				/* The columns it comes to (all its rows), then the rows it comes to (the columns it had and has). */
				if (dx > 0) queue(level, old[0] + side, wanted[1], dx, side);
				else if (dx < 0) queue(level, wanted[0], wanted[1], -dx, side);

				from = Math.max(old[0], wanted[0]);
				to = Math.min(old[0], wanted[0]) + side;

				if (dz > 0) queue(level, from, old[1] + side, to - from, dz);
				else if (dz < 0) queue(level, from, wanted[1], to - from, -dz);

				/* What it showed and still holds, while the strips are drawn. */
				if (level.Shown)
					level.Shown = [Math.max(level.Shown[0], wanted[0] * level.Texel), Math.max(level.Shown[1], wanted[1] * level.Texel), Math.min(level.Shown[2], (wanted[0] + side) * level.Texel), Math.min(level.Shown[3], (wanted[1] + side) * level.Texel)];
			});

			/* Its inputs not ready yet (a program the card makes behind what is drawn): nothing drawn now. */
			if (settings.Ready && !settings.Ready())
				budget = 0;

			/*
			 * Nor while the card makes the program of its lands (Renderer.Ready: of the card in the background where it can).
			 * Regression: its first Draw waited for the card to make it, the page still for 16 s of a ship coming down at 4 km.
			 */
			if (budget > 0 && renderer.Ready && !renderer.Ready(self.Program(renderer, settings.Lands)))
				budget = 0;

			levels.forEach(function (level, index) {
				while (level.Queue.length && budget > 0) {
					var part = level.Queue.shift();
					var metres = [part[0] * level.Texel, part[1] * level.Texel, part[2] * level.Texel, part[3] * level.Texel];
					var given = settings.Inputs ? settings.Inputs(index, metres, level.Texel) || {} : {};

					self.Draw(renderer, level.Target, {Lands: settings.Lands, Origin: [metres[0], metres[1]], Texel: level.Texel, Rect: [mod(part[0]), mod(part[1]), part[2], part[3]], Land: given.Land === undefined ? 0 : given.Land, Place: given.Place || null, Packed: given.Packed || null, Free: given.Free || null, Ground: given.Ground || null, Out: settings.Out});

					drawn = true;

					budget -= part[2] * part[3];

					baked += part[2] * part[3];
				}

				if (!level.Queue.length && level.Wanted)
					level.Shown = shown(level);

				waiting += level.Queue.reduce(function (sum, part) {
					return sum + part[2] * part[3];
				}, 0);
			});

			if (drawn) {
				gl.bindTexture(gl.TEXTURE_2D_ARRAY, handle);
				gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
				gl.bindTexture(gl.TEXTURE_2D_ARRAY, null);

				drawn = false;
			}

			return {Baked: baked, Waiting: waiting};
		};

		/* The uniforms of GLSL: its levels (an array), what of each is shown (metres; none: an empty window), its texel. */
		made.Values = function () {
			var values = {uCanopyMaps: made.Texture, uCanopyShown: [], uCanopyTexel: [], uCanopySide: side};

			levels.forEach(function (level) {
				values.uCanopyShown.push.apply(values.uCanopyShown, level.Shown || [1e9, 1e9, -1e9, -1e9]);
				values.uCanopyTexel.push(level.Texel);
			});

			return values;
		};

		made.GLSL = function () {
			return self.ReadGLSL(settings.Levels, settings.Out);
		};

		made.Destroy = function () {
			levels.forEach(function (level) {
				gl.deleteFramebuffer(level.Target.Frame);
			});

			gl.deleteTexture(handle);
		};

		return made;
	},

	/*
	 * The GLSL that reads a clipmap of so many levels (Out of its pictures: 3 what grows alone): its uniforms (Values of the
	 * clipmap) and canopyRead(at, foot): the finest level that shows a point two texels in from its edge, of a texel no
	 * less than a half of foot (m a pixel there: its mipmaps the rest), its last eighth fading into the next; rgb its color
	 * (squared back) as Out drew them. Of no level: all 0 (nothing laid over).
	 */
	ReadGLSL: function (levels, out) {
		var lines = ['precision highp sampler2DArray;', 'uniform sampler2DArray uCanopyMaps;', 'uniform vec4 uCanopyShown[' + levels + '];', 'uniform float uCanopyTexel[' + levels + '];', 'uniform float uCanopySide;'];

		/*
		 * canopyGrads: canopyDx, canopyDy (m a pixel across and down, of the place; canopyGrows set them) read the levels as
		 * the card reads a texture seen aslant (its anisotropic filter), else by foot alone. Regression: past a ridge, the
		 * crowns of the land of a location seen aslant were one flat band (the pixel long one way took the mipmap of its length).
		 */
		lines.push('bool canopyGrads = false;');
		lines.push('vec2 canopyDx = vec2(0.0);');
		lines.push('vec2 canopyDy = vec2(0.0);');
		lines.push('float canopyAcross = 1e6;');
		lines.push('float canopyAlong = 1e6;');
		lines.push('vec4 canopyLevel(int k, vec2 at, float foot) {');
		lines.push('\tfloat size = uCanopySide * uCanopyTexel[k];');
		lines.push('\tvec4 got = canopyGrads ? textureGrad(uCanopyMaps, vec3(at / size, float(k)), canopyDx / size, canopyDy / size) : textureLod(uCanopyMaps, vec3(at / size, float(k)), max(0.0, log2(max(foot, 1e-6) / uCanopyTexel[k])));');
		lines.push('\treturn vec4(got.rgb * got.rgb, ' + (out === 3 ? 'got.a' : 'got.a * 64.0') + ');');
		lines.push('}');
		/* canopyShown: how much of the point the last canopyRead found in its levels (0 to 1: the rest none). */
		lines.push('float canopyShown;');
		/* canopyTexel: the texel (m) of the levels it read, as much as each was read. */
		lines.push('float canopyTexel;');
		lines.push('vec4 canopyRead(vec2 at, float foot) {');
		lines.push('\tvec4 sum = vec4(0.0);');
		lines.push('\tfloat total = 0.0;');
		lines.push('\tcanopyTexel = 0.0;');
		lines.push('\tfor (int k = 0; k < ' + levels + '; k++) {');
		lines.push('\t\tvec4 s = uCanopyShown[k];');
		lines.push('\t\tfloat t = uCanopyTexel[k];');
		lines.push('\t\tif (t < foot * 0.5 || at.x < s.x + t * 2.0 || at.y < s.y + t * 2.0 || at.x > s.z - t * 2.0 || at.y > s.w - t * 2.0) continue;');
		lines.push('\t\tfloat edge = min(min(at.x - s.x, s.z - at.x), min(at.y - s.y, s.w - at.y)) / (s.z - s.x);');
		/* What is laid over (Out 3) fades out at the edge of the coarsest level too: no line where it ends. */
		lines.push('\t\tfloat w = (1.0 - total) * (k == ' + (out === 3 ? -1 : levels - 1) + ' ? 1.0 : smoothstep(0.0, 0.125, edge));');
		lines.push('\t\tif (w <= 0.0) continue;');
		lines.push('\t\tsum += canopyLevel(k, at, foot) * w;');
		lines.push('\t\tcanopyTexel += t * w;');
		lines.push('\t\ttotal += w;');
		lines.push('\t\tif (total >= 0.999) break;');
		lines.push('\t}');
		lines.push('\tcanopyShown = total;');
		lines.push('\tcanopyTexel = total > 0.0 ? canopyTexel / total : 0.0;');
		lines.push(out === 3 ? '\treturn sum;' : '\treturn total > 0.0 ? sum / total : vec4(0.0);');
		lines.push('}');
		/*
		 * canopyGrows(at, foot, dx, dy): canopyRead of a point seen aslant, dx and dy the derivatives of at (taken by the
		 * caller before any branch of its pixels), a level by the short side of the pixel (no less than an eighth of its long one).
		 */
		lines.push('vec4 canopyGrows(vec2 at, float foot, vec2 dx, vec2 dy) {');
		lines.push('\tcanopyDx = dx;');
		lines.push('\tcanopyDy = dy;');
		lines.push('\tfloat along = max(length(canopyDx), length(canopyDy));');
		lines.push('\tfloat across = min(length(canopyDx), length(canopyDy));');
		lines.push('\tcanopyGrads = true;');
		lines.push('\tvec4 got = canopyRead(at, min(foot, max(across, along * 0.125)));');
		lines.push('\tcanopyGrads = false;');
		lines.push('\tcanopyAcross = across;');
		lines.push('\tcanopyAlong = along;');
		lines.push('\treturn got;');
		lines.push('}');
		/*
		 * canopyShade(at): the light and shade of crowns where its levels are coarser than a crown (past 2 km of the eye: no
		 * crown in a texel of 8 m) and a pixel is not: blobs of the size of crowns, 1 on the mean, coming in from a texel of 3 to
		 * 7 m, softer as a pixel grows from 2 to 16 m across (6 to 48 along). Regression: past the second level the wood of a location was
		 * a flat band between its crowns near and its surface far.
		 */
		lines.push('float canopyHash(vec2 p) {');
		lines.push('\tvec3 q = fract(vec3(p.xyx) * 0.1031);');
		lines.push('\tq += dot(q, q.yzx + 33.33);');
		lines.push('\treturn fract((q.x + q.y) * q.z);');
		lines.push('}');
		lines.push('float canopyBlobs(vec2 p) {');
		lines.push('\tvec2 i = floor(p);');
		lines.push('\tvec2 f = fract(p);');
		lines.push('\tf = f * f * (3.0 - 2.0 * f);');
		lines.push('\treturn mix(mix(canopyHash(i), canopyHash(i + vec2(1.0, 0.0)), f.x), mix(canopyHash(i + vec2(0.0, 1.0)), canopyHash(i + vec2(1.0, 1.0)), f.x), f.y);');
		lines.push('}');
		lines.push('float canopyShade(vec2 at) {');
		lines.push('\tfloat d = smoothstep(3.0, 7.0, canopyTexel) * (1.0 - smoothstep(2.0, 16.0, canopyAcross)) * (1.0 - smoothstep(6.0, 48.0, canopyAlong));');
		lines.push('\tif (d <= 0.0) return 1.0;');
		lines.push('\tfloat n = canopyBlobs(at / 5.0) * 0.65 + canopyBlobs(at / 2.3 + 17.0) * 0.35;');
		lines.push('\treturn mix(1.0, mix(0.72, 1.28, smoothstep(0.25, 0.75, n)), d);');
		lines.push('}');
		/*
		 * canopyLeaves(at): the leaves of a crown, its tufts lit and the gaps between them dark (of 1.2 and 0.5 m), 1 on the
		 * mean, coming in as a pixel is less than 2 m across (6 along) and whole by 0.3 m. Regression: the crowns of a wood
		 * past its plants were flat islands of one color each.
		 */
		lines.push('float canopyLeaves(vec2 at) {');
		lines.push('\tfloat d = (1.0 - smoothstep(0.3, 2.0, canopyAcross)) * (1.0 - smoothstep(1.0, 6.0, canopyAlong));');
		lines.push('\tif (d <= 0.0) return 1.0;');
		lines.push('\tfloat n = canopyBlobs(at / 1.2 + 31.0) * 0.65 + canopyBlobs(at / 0.5 + 47.0) * 0.35;');
		lines.push('\treturn mix(1.0, mix(0.8, 1.18, smoothstep(0.3, 0.72, n)), d);');
		lines.push('}');

		return lines.join('\n');
	},

	/*
	 * What grows laid over the ground of a planet in its shader (a clipmap of so many levels of Out 3, round a flat place of
	 * it: uCanopyMiddle, uCanopyX, uCanopyNorth of its frame, uCanopyRadius m; uCanopyOn 0: none): canopyOver(albedo, way
	 * (of the body), foot (m a pixel), far (m from the eye), open (0 where nothing grows: water, fields, houses)), its color
	 * over the albedo as much as it hides, coming in from uCanopyFrom.x to .y metres from the eye; canopyLaid(albedo, at
	 * ([x, z] of the place, metres: of a ground of the location, uCanopyEye the eye there), foot, far, open, power, tint)
	 * the same, its colors to the power (2.2: of a shader that lights colors made linear, the land of a location; 1 as they
	 * are) times tint: as bright as the plants drawn near are in that shader's light (uCanopyLandTint of the land of a
	 * location, uCanopyGroundTint of the ground of a planet: canopyOver). canopyOver(albedo, way, foot, far, open, cover,
	 * land): past the levels of its clipmap (or with none: uCanopyOn 0), where uCanopyMean, their mean: the crowns of its
	 * land (uCanopyCrowns: of the index of the Lands of its planet) as thick as its woods (cover), the shade in their gaps;
	 * one color of a wood at every height, its clipmap near.
	 */
	OverGLSL: function (levels) {
		return [this.ReadGLSL(levels, 3),
			'uniform float uCanopyOn;',
			'uniform vec3 uCanopyMiddle;',
			'uniform vec3 uCanopyX;',
			'uniform vec3 uCanopyNorth;',
			'uniform float uCanopyRadius;',
			'uniform vec2 uCanopyFrom;',
			'uniform vec3 uCanopyEye;',
			'uniform vec3 uCanopyLandTint;',
			'uniform vec3 uCanopyGroundTint;',
			'vec3 canopyLaid(vec3 albedo, vec2 at, float foot, float far, float open, float power, vec3 tint) {',
			'\tvec2 dx = dFdx(at);',
			'\tvec2 dy = dFdy(at);',
			'\tif (uCanopyOn < 0.5 || open <= 0.0) return albedo;',
			'\tvec4 grows = canopyGrows(at, foot, dx, dy);',
			'\tfloat laid = open * smoothstep(uCanopyFrom.x, uCanopyFrom.y, far);',
			'\tvec3 color = grows.a > 0.0 ? min(pow(grows.rgb / grows.a * canopyShade(at) * canopyLeaves(at), vec3(power)) * tint, vec3(1.0)) : vec3(0.0);',
			'\treturn albedo * (1.0 - grows.a * laid) + color * grows.a * laid;',
			'}',
			'uniform float uCanopyMean;',
			'uniform vec3 uCanopyCrowns[16];',
			'vec3 canopyOver(vec3 albedo, vec3 way, float foot, float far, float open, float cover, int land) {',
			'\tvec4 grows = vec4(0.0);',
			'\tfloat shown = 0.0;',
			'\tvec3 q = way * (uCanopyRadius / max(1e-6, dot(way, uCanopyMiddle)));',
			'\tvec2 at = vec2(dot(q, uCanopyX), -dot(q, uCanopyNorth));',
			'\tvec2 dx = dFdx(at);',
			'\tvec2 dy = dFdy(at);',
			'\tif (open <= 0.0) return albedo;',
			'\tcanopyTexel = 0.0;',
			'\tif (uCanopyOn > 0.5) {',
			'\t\tgrows = canopyGrows(at, foot, dx, dy);',
			'\t\tshown = canopyShown;',
			'\t}',
			/* The light and shade of crowns (canopyShade) past its levels too: their mean as of a level of 64 m. */
			'\tcanopyAcross = min(length(dx), length(dy));',
			'\tcanopyAlong = max(length(dx), length(dy));',
			'\tcanopyTexel = canopyTexel * shown + 64.0 * (1.0 - shown);',
			/* Past its levels: their mean, the crowns of its land as thick as its woods (cover), the shade in their gaps. */
			'\tif (uCanopyMean > 0.5 && shown < 1.0 && land >= 0 && land < 16 && cover > 0.0) {',
			'\t\tfloat a = clamp(cover, 0.0, 1.0);',
			'\t\tgrows += vec4(uCanopyCrowns[land] * 0.88 * a, a + 0.45 * a * (1.0 - a) * (1.0 - a)) * (1.0 - shown);',
			'\t}',
			'\tfloat laid = open * smoothstep(uCanopyFrom.x, uCanopyFrom.y, far);',
			'\tvec3 color = grows.a > 0.0 ? min(grows.rgb / grows.a * canopyShade(at) * canopyLeaves(at) * uCanopyGroundTint, vec3(1.0)) : vec3(0.0);',
			'\treturn albedo * (1.0 - grows.a * laid) + color * grows.a * laid;',
			'}'
		].join('\n');
	},

	/*
	 * What a planet is under a flat place of it (a location: frame {Middle, X, North} of its body, Radius m: the point
	 * Middle R + X x - North z of x, z metres), worked out by the card of its graphs (ScenePictures.Source): {Lands (the names
	 * of its lands, in the order of their indices), Ready() (its programs made: the card makes them behind what is drawn),
	 * Inputs(level, [x, z, width, height], texel) (of a Clipmap: a texture of cells of four of its texels, 4 m at least, RGBA
	 * of floats of 16 bits: height m, slope (its rise a metre), the index of its land, water 1 or 0; {Packed} of it),
	 * Destroy()}; null of a planet no shader is made of. No rivers nor what was edited of it in it: the relief of its graphs
	 * alone. Its heights first (a cell round it more), then of them its slopes, its climate and its lands: its relief once a
	 * cell. Regression: of its slope of two heights more, three of the relief in a program, the card made it for four
	 * minutes (one 26 s).
	 */
	PlanetInputs: function (renderer, planet, frame) {
		var source = this.$Service('ScenePictures').Source(planet);
		var described = planet.Shader ? planet.Shader() : null;
		var kept = this.Planets = this.Planets || (typeof WeakMap === 'function' ? new WeakMap() : null);
		var quadVertex = this.$Service('Renderer').Shaders.Quad;
		var shared = ['uniform vec3 uMiddle;', 'uniform vec3 uX;', 'uniform vec3 uNorth;', 'uniform float uRadiusM;', 'uniform vec2 uOrigin;', 'uniform vec2 uCell;', 'layout(location = 0) out vec4 outValue;', 'vec3 placeWay(vec2 at) { return normalize(uMiddle * uRadiusM + uX * at.x - uNorth * at.y); }'];
		var mine;
		var targets = {};
		var quad;

		if (!source || !described) return null;

		mine = kept.get(renderer) || {};

		kept.set(renderer, mine);

		/* Its targets of floats are drawn into only with this (else a target of nothing, no error). */
		renderer.GL.getExtension('EXT_color_buffer_float');

		if (!mine.Planet || mine.Planet.Planet !== planet) {
			mine.Planet = {Planet: planet};

			/* Its heights and land of each cell, a cell round them more (uOrigin: the middle of the first cell within). */
			mine.Planet.Heights = renderer.Program(quadVertex, ['#version 300 es', 'precision highp float;', 'precision highp int;', source.Text].concat(shared, [
				'void main() {',
				'\tRaised none;',
				'\tRaised made = planetRaise(placeWay(uOrigin + (gl_FragCoord.xy - 1.5) * uCell), vec3(1e30, 0.0, 0.0), 0.0, false, none);',
				'\toutValue = vec4(made.Height, made.Land, 0.0, 1.0);',
				'}'
			]).join('\n'), true);

			/* Of them: its slope, its climate, its land. */
			mine.Planet.Pack = renderer.Program(quadVertex, ['#version 300 es', 'precision highp float;', 'precision highp int;', source.Text, source.Climate].concat(shared, [
				'uniform sampler2D uHeights;',
				'uniform float uRelief;',
				'void main() {',
				'\tivec2 c = ivec2(gl_FragCoord.xy) + 1;',
				'\tvec4 here = texelFetch(uHeights, c, 0);',
				'\tfloat height = here.x;',
				'\tfloat east = texelFetch(uHeights, c + ivec2(1, 0), 0).x - texelFetch(uHeights, c - ivec2(1, 0), 0).x;',
				'\tfloat south = texelFetch(uHeights, c + ivec2(0, 1), 0).x - texelFetch(uHeights, c - ivec2(0, 1), 0).x;',
				'\tfloat slope = length(vec2(east / uCell.x, south / uCell.y)) * 0.5;',
				'\tbool land = height > 0.0;',
				'\tvec4 climate = planetClimate(placeWay(uOrigin + (gl_FragCoord.xy - 0.5) * uCell), height, here.y);',
				'\tfloat weights[cLands];',
				'\tint biome = land ? planetBiomes(height / uRelief, climate.y, clamp((climate.x + 25.0) / 60.0, 0.0, 1.0), weights) : 0;',
				'\toutValue = vec4(height, land ? slope : 0.0, float(max(biome, 0)), land ? 0.0 : 1.0);',
				'}'
			]).join('\n'), true);
		}

		return {
			Lands: (planet.Lands || []).map(function (land) {
				return land.Name;
			}),
			Ready: function () {
				return renderer.Ready(mine.Planet.Heights) && renderer.Ready(mine.Planet.Pack);
			},
			Inputs: function (level, rect, texel) {
				var size = Math.max(4, (texel || 1) * 4);
				var width = Math.max(2, Math.round(rect[2] / size));
				var height = Math.max(2, Math.round(rect[3] / size));
				var cell = [rect[2] / width, rect[3] / height];
				var key = width + 'x' + height;
				var values = {uMiddle: frame.Middle, uX: frame.X, uNorth: frame.North, uRadiusM: frame.Radius, uOrigin: [rect[0] + cell[0] / 2, rect[1] + cell[1] / 2], uCell: cell, uRelief: described.Relief};
				var made = targets[key] = targets[key] || {Heights: renderer.Target(width + 2, height + 2, {Exact: true}), Packed: renderer.Target(width, height, {Float: true})};

				if (!quad)
					quad = renderer.Mesh({Positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], Indices: [0, 1, 2, 0, 2, 3]});

				made.Heights.Begin();

				renderer.Draw(quad, mine.Planet.Heights, values, {Depth: false, DepthWrite: false, Cull: 'none'});

				made.Heights.End();

				made.Packed.Begin();

				renderer.Draw(quad, mine.Planet.Pack, Object.assign({uHeights: made.Heights.Textures[0]}, values), {Depth: false, DepthWrite: false, Cull: 'none'});

				made.Packed.End();

				return {Packed: made.Packed.Textures[0]};
			},
			Destroy: function () {
				Object.keys(targets).forEach(function (key) {
					targets[key].Heights.Destroy();
					targets[key].Packed.Destroy();
				});

				if (quad)
					quad.Destroy();
			}
		};
	},

	/*
	 * Where nothing grows of a planet round a flat place of it (frame as PlanetInputs has it), reach km round its middle, in
	 * metres of it: {Lines: [{Points ([[x, z]...]), Half (m)}], Discs: [{At ([x, z]), Radius, Soft (m)}]}: its rivers (their
	 * beds as they bend, as wide as their channels), its highways (16 m) and its settlements (their houses and their fields).
	 */
	PlanetWays: function (planet, frame, reach) {
		var planets = this.$Service('ScenePlanet');
		var radius = frame.Radius;
		var near = Math.cos(reach / (radius / 1000));
		var made = {Lines: [], Discs: []};
		var options = planet.Options || {};
		var highways = Array.isArray(options.Highways) ? options.Highways : typeof options.Highways === 'string' ? planets.HighwaysOf(options.Highways) : [];

		function within (way) {
			return way[0] * frame.Middle[0] + way[1] * frame.Middle[1] + way[2] * frame.Middle[2] > near;
		}

		function local (way) {
			var along = Math.max(1e-6, way[0] * frame.Middle[0] + way[1] * frame.Middle[1] + way[2] * frame.Middle[2]);
			var q = [way[0] * radius / along, way[1] * radius / along, way[2] * radius / along];

			return [q[0] * frame.X[0] + q[1] * frame.X[1] + q[2] * frame.X[2], -(q[0] * frame.North[0] + q[1] * frame.North[1] + q[2] * frame.North[2])];
		}

		/* Its rivers as they bend: a point each 100 m of each segment near. */
		(planet.Courses ? planet.Courses() : []).forEach(function (course, index) {
			var k;

			for (k = 0; k + 1 < course.Points.length; k++) {
				var a = course.Points[k];
				var b = course.Points[k + 1];
				var length = Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) * radius / 1000;
				var steps = Math.max(2, Math.ceil(length / 0.1));
				var points = [];
				var widest = 0;
				var s;

				if (!within(a) && !within(b)) continue;

				for (s = 0; s <= steps; s++) {
					var on = planet.RiverAt(index, k, s / steps);
					if (!on)
						continue;

					points.push(local(on.Direction));

					widest = Math.max(widest, planets.RiverChannel(on.Flow) * 1000 / 2);
				}

				if (points.length > 1)
					made.Lines.push({Points: points, Half: widest + 3});
			}
		});

		highways.forEach(function (road) {
			var points = (road.Points || []).filter(within).map(local);
			if (points.length > 1)
				made.Lines.push({Points: points, Half: 8});
		});

		/* Its settlements: their houses and their fields round them, as its pictures have them (PatchPicture). */
		(planet.Towns ? planet.Towns(frame.Middle) : []).forEach(function (town) {
			var kind = planets.Kind(town.Kind);
			var fields = kind.Fields * (0.7 + town.Size * 0.6);

			if (!within(town.Point)) return;

			made.Discs.push({At: local(town.Point), Radius: Math.max(kind.Core * (0.8 + town.Size * 0.4) * 1.1, fields * 0.6) * 1000, Soft: fields * 150});
		});

		return made;
	},

	/*
	 * Where nothing grows wild of a planet round a place of it (site: Planet of the options of a flat ground: {Options,
	 * Latitude, Longitude, Turn}), reach km round it, as a sowing keeps it free (SceneSower: Wild of Free): {Areas (its
	 * settlements as polygons of 24 sides), Lines ([{Points, Reach}]: its rivers and highways)}, in metres of the place, the
	 * same as the clipmap round it leaves bare (PlanetWays). Made once for a site (its options the same object).
	 */
	SiteWays: function (site, reach) {
		var planets = this.$Service('ScenePlanet');
		var kept = this.Sites = this.Sites || (typeof WeakMap === 'function' ? new WeakMap() : null);
		var mine = site && typeof site === 'object' ? kept.get(site) : null;
		var planet;
		var middle;
		var east;
		var north;
		var turn;
		var ways;

		if (!site || !site.Options)
			return {Areas: [], Lines: []};

		if (mine && mine.Reach === reach) return mine.Ways;

		planet = planets.Planet(site.Options);
		middle = planets.Direction(Number(site.Latitude) || 0, Number(site.Longitude) || 0);
		east = Math.abs(middle[1]) > 0.9999 ? [0, 0, -1] : planets.Unit([middle[2], 0, -middle[0]]);
		north = [middle[1] * east[2] - middle[2] * east[1], middle[2] * east[0] - middle[0] * east[2], middle[0] * east[1] - middle[1] * east[0]];
		turn = (Number(site.Turn) || 0) * Math.PI / 180;

		/* The frame of the place as a location has it: its +X and its north turned by its Turn. */
		ways = this.PlanetWays(planet, {Middle: middle, X: [0, 1, 2].map(function (k) {
			return east[k] * Math.cos(turn) + north[k] * Math.sin(turn);
		}), North: [0, 1, 2].map(function (k) {
			return -east[k] * Math.sin(turn) + north[k] * Math.cos(turn);
		}), Radius: planet.Radius * 1000}, reach);

		mine = {Reach: reach, Ways: {Areas: ways.Discs.map(function (disc) {
			var points = [];
			var k;

			for (k = 0; k < 24; k++)
				points.push([disc.At[0] + Math.cos(k * Math.PI / 12) * disc.Radius, disc.At[1] + Math.sin(k * Math.PI / 12) * disc.Radius]);

			return points;
		}), Lines: ways.Lines.map(function (line) {
			return {Points: line.Points, Reach: line.Half};
		})}};

		kept.set(site, mine);

		return mine.Ways;
	},

	/*
	 * Where nothing grows of a part of a clipmap ([x, z, width, height] metres, size [width, height] texels), of its shapes
	 * ({Lines, Discs} as PlanetWays gives them, a ground's roads too): a texture of a target kept for that size, its red 1
	 * where it grows, 0 where a shape holds all of a texel (as much as it holds of it between); null of none in it.
	 */
	Free: function (renderer, rect, size, shapes) {
		var kept = this.Frees = this.Frees || (typeof WeakMap === 'function' ? new WeakMap() : null);
		var mine = kept.get(renderer) || {Targets: {}};
		var texel = rect[2] / Math.max(1, size[0]);
		var positions = [];
		var uvs = [];
		var colors = [];
		var indices = [];
		var key = size[0] + 'x' + size[1];
		var target;
		var mesh;

		kept.set(renderer, mine);

		/* A quad of four corners (metres), each its numbers of the shape: what is across it (UV) and its kind (Color). */
		function quad (corners, across, kind) {
			var first = positions.length / 3;

			corners.forEach(function (corner, index) {
				positions.push((corner[0] - rect[0]) / rect[2] * 2 - 1, (corner[1] - rect[1]) / rect[3] * 2 - 1, 0);
				uvs.push(across[index][0], across[index][1]);
				colors.push(kind[0], kind[1], kind[2]);
			});

			indices.push(first, first + 1, first + 2, first, first + 2, first + 3);
		}

		function touches (x0, z0, x1, z1, pad) {
			return Math.max(x0, x1) + pad >= rect[0] && Math.min(x0, x1) - pad <= rect[0] + rect[2] && Math.max(z0, z1) + pad >= rect[1] && Math.min(z0, z1) - pad <= rect[1] + rect[3];
		}

		((shapes && shapes.Lines) || []).forEach(function (line) {
			var pad = line.Half + texel * 2;
			var k;

			for (k = 0; k + 1 < line.Points.length; k++) {
				var a = line.Points[k];
				var b = line.Points[k + 1];
				var dx = b[0] - a[0];
				var dz = b[1] - a[1];
				var length = Math.sqrt(dx * dx + dz * dz) || 1;
				var ux = dx / length;
				var uz = dz / length;

				if (!touches(a[0], a[1], b[0], b[1], pad)) continue;

				/* As long again as it is wide at each end: no gap where two of a line meet at an angle. */
				quad([[a[0] - ux * pad - uz * pad, a[1] - uz * pad + ux * pad], [a[0] - ux * pad + uz * pad, a[1] - uz * pad - ux * pad], [b[0] + ux * pad + uz * pad, b[1] + uz * pad - ux * pad], [b[0] + ux * pad - uz * pad, b[1] + uz * pad + ux * pad]], [[pad, 0], [-pad, 0], [-pad, 0], [pad, 0]], [0, line.Half, 0]);
			}
		});

		((shapes && shapes.Discs) || []).forEach(function (disc) {
			var pad = disc.Radius + disc.Soft + texel * 2;
			var x = disc.At[0];
			var z = disc.At[1];
			if (!touches(x, z, x, z, pad)) return;

			quad([[x - pad, z - pad], [x + pad, z - pad], [x + pad, z + pad], [x - pad, z + pad]], [[-pad, -pad], [pad, -pad], [pad, pad], [-pad, pad]], [1, disc.Radius, disc.Soft]);
		});

		if (!indices.length) return null;

		if (!mine.Program)
			mine.Program = renderer.Program([
				'#version 300 es',
				'in vec3 aPosition;',
				'in vec2 aUV;',
				'in vec3 aColor;',
				'out vec2 vAcross;',
				'out vec3 vKind;',
				'void main() { vAcross = aUV; vKind = aColor; gl_Position = vec4(aPosition.xy, 0.0, 1.0); }'
			].join('\n'), [
				'#version 300 es',
				'precision highp float;',
				'in vec2 vAcross;',
				'in vec3 vKind;',
				'uniform float uTexel;',
				'layout(location = 0) out vec4 outValue;',
				/* A line: how far across it; a disc: how far from its middle; as much of the texel as it holds (its edge a texel wide, softer as Soft is). */
				'void main() {',
				'\tfloat far = vKind.x > 0.5 ? length(vAcross) : abs(vAcross.x);',
				'\tfloat soft = max(uTexel, vKind.z);',
				'\toutValue = vec4(0.0, 0.0, 0.0, 1.0 - smoothstep(vKind.y - soft * 0.5, vKind.y + soft * 0.5, far));',
				'}'
			].join('\n'));

		target = mine.Targets[key] = mine.Targets[key] || renderer.Target(size[0], size[1]);
		mesh = renderer.Mesh({Positions: new Float32Array(positions), UVs: new Float32Array(uvs), Colors: new Float32Array(colors), Indices: new Uint32Array(indices)});

		target.Begin();

		renderer.Clear([1, 1, 1, 1]);

		renderer.Draw(mesh, mine.Program, {uTexel: texel}, {Depth: false, DepthWrite: false, Cull: 'none', Blend: 'alpha'});

		target.End();

		mesh.Destroy();

		return target.Textures[0];
	},

	/* A picture to draw k times finer into, kept for its size (one at a time: the last one let go). */
	Fine: function (renderer, width, height) {
		var kept = this.Kept;
		if (kept && kept.Renderer === renderer && kept.Target.Width === width && kept.Target.Height === height) return kept.Target;

		if (kept && kept.Renderer === renderer)
			kept.Target.Destroy();

		this.Kept = {Renderer: renderer, Target: renderer.Target(width, height, {Nearest: true})};

		return this.Kept.Target;
	}
});
