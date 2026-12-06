import { beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';

var canopy;
var renderer;

/* A region drawn and read back: its texels, RGBA of 0 to 1, row by row from its bottom. */
async function drawn (request, side) {
	var target = renderer.Target(side, side);

	canopy.Draw(renderer, target, request);

	var data = await new Promise(function (done, fail) {
		target.Read(0, function (error, bytes) {
			if (error) fail(error);
			else done(bytes);
		});
	});

	target.Destroy();

	return Array.from(data, function (value) {
		return value / 255;
	});
}

/* The mean of each channel of the texels of a picture. */
function mean (texels) {
	var sum = [0, 0, 0, 0];
	var i;

	for (i = 0; i < texels.length; i += 4) {
		sum[0] += texels[i];
		sum[1] += texels[i + 1];
		sum[2] += texels[i + 2];
		sum[3] += texels[i + 3];
	}

	return sum.map(function (value) {
		return value / (texels.length / 4);
	});
}

describe('Contract: SceneCanopy, a ground seen from above drawn by the card', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneCanopy', 'service:ScenePlanet', 'service:ScenePictures', 'service:Blueprints', 'service:SceneBiomes', 'service:SceneFlora', 'service:SceneModels', 'service:SceneSower', 'service:SceneTerrainGenerator', 'service:BlueprintShaders', 'service:Renderer', 'service:Meshes', 'service:Noise', 'service:Math', 'service:Random', 'service:Workers']);

		canopy = Elemenx.Service('SceneCanopy');
		renderer = Elemenx.Service('Renderer').Create(document.createElement('canvas'), {Antialias: false});
	});

	/*
	 * Where a rule grows, of its graph with its chance taken out: the part of its things that come to a place is the part of
	 * the chances (Random of 0 to 1) its own graph lets grow there.
	 */
	it('tells where a rule grows and how thick of its own graph, its chance taken out', function () {
		var sower = Elemenx.Service('SceneSower');
		var rule = {ID: 'canopy-clumps', Shapes: ['oak'], Density: 3, Cover: 0.5, Patch: 40, Clumps: 0.7};
		var graph = canopy.Presence(rule);
		var compiled = sower.Compile([rule])[0];
		var run = canopy.Function(graph).Run;
		var original = new Function('B', 'M', 'N', compiled.Source)(Elemenx.Service('Blueprints'), Elemenx.Service('Math'), Elemenx.Service('Noise'));
		var checked = 0;
		var x;
		var z;

		for (x = 3; x < 400; x += 37) {
			for (z = 5; z < 400; z += 41) {
				var got = run({}, {X: x, Z: z, Height: 10, Slope: 0, Moisture: 0.5, Temperature: 0.5, Other: 0.5, Random: 0.5});
				var grows = 0;
				var k;

				for (k = 0; k < 200; k++)
					grows += Number(original({}, {X: x, Z: z, Height: 10, Slope: 0, Moisture: 0.5, Temperature: 0.5, Other: 0.5, Random: (k + 0.5) / 200}).Grow) > 0.5 ? 1 : 0;

				expect(Math.abs((Number(got.Grow) > 0.5 ? 1 : 0) * Number(got.Keep) - grows / 200)).toBeLessThan(0.006);

				checked++;
			}
		}

		expect(checked).toBeGreaterThan(100);
		expect(canopy.Presence({Under: 'floor', Shapes: ['rock']})).toBe(null);
	});

	/* The part of each layer the card works out is the page's: of the same graphs, at every texel of a region. */
	it('works out the part of each layer on the card as the page does', async function () {
		var lands = ['temperate', 'rainforest'];
		var side = 64;
		var texels = await drawn({Lands: lands, Origin: [-200, 300], Size: 640, Land: 0, Out: 1}, side);
		var off = 0;
		var any = [0, 0, 0];
		var i;
		var j;

		for (j = 0; j < side; j++) {
			for (i = 0; i < side; i++) {
				var page = canopy.Grows(lands, 0, -200 + (i + 0.5) / side * 640, 300 + (j + 0.5) / side * 640);
				var o = (j * side + i) * 4;
				if (Math.abs(texels[o] - page.Grass) > 0.02 || Math.abs(texels[o + 1] - page.Under) > 0.02 || Math.abs(texels[o + 2] - page.Crowns) > 0.02)
					off++;

				any = [any[0] + page.Grass, any[1] + page.Under, any[2] + page.Crowns];
			}
		}

		/* A float of the card and a number of the page part only at the edge of a patch, now and then. */
		expect(off).toBeLessThan(side * side * 0.01);
		expect(any[0]).toBeGreaterThan(0);
		expect(any[2]).toBeGreaterThan(side * side * 0.1);
	});

	/* Its program of lands made once: drawn again, no source of it made again. Regression: made for each tile baked, gigabytes of text. */
	it('makes the source of the program of its lands once, not for each drawing', function () {
		var lands = ['temperate', 'rainforest'];
		var source = canopy.Source;
		var made = 0;
		var first = canopy.Program(renderer, lands);

		canopy.Source = function () {
			made++;

			return source.apply(this, arguments);
		};

		try {
			expect(canopy.Program(renderer, lands)).toBe(first);
			expect(canopy.Program(renderer, lands.slice())).toBe(first);
		}
		finally {
			canopy.Source = source;
		}

		expect(made).toBe(0);
	});

	/*
	 * A rainforest from above is its crowns, high, of the green of their leaves; a steppe its grass, nothing standing. Drawn
	 * coarse, a texel is the mean of the same drawn fine: crowns too small to be seen their mean, not another color.
	 */
	it('draws a wood as its crowns and a steppe as its grass, a coarse texel the mean of the fine ones', async function () {
		var layers = Elemenx.Service('SceneBiomes').Layers('rainforest');
		var wood = mean(await drawn({Lands: ['rainforest'], Origin: [0, 0], Size: 256, Land: 0}, 256));
		var steppe = mean(await drawn({Lands: ['steppe'], Origin: [0, 0], Size: 256, Land: 0}, 256));
		var grass = Elemenx.Service('SceneBiomes').Layers('steppe').Grass.Color;
		var fine = await drawn({Lands: ['temperate'], Origin: [1000, 1000], Size: 512, Land: 0}, 512);
		var coarse = await drawn({Lands: ['temperate'], Origin: [1000, 1000], Size: 512, Land: 0}, 16);
		var pattern = mean(await drawn({Lands: ['rainforest'], Origin: [0, 0], Size: 256, Land: 0, Out: 2}, 256));
		var parts = mean(await drawn({Lands: ['rainforest'], Origin: [0, 0], Size: 256, Land: 0, Out: 1}, 256));
		var worst = 0;
		var i;
		var j;
		var c;

		/* Its color the root of it: squared, the leaves of its crowns, darker in their shade. */
		[0, 1, 2].forEach(function (k) {
			expect(wood[k] * wood[k]).toBeLessThan(layers.Crowns.Color[k] * 1.25);
			expect(wood[k] * wood[k]).toBeGreaterThan(layers.Crowns.Color[k] * 0.5);
			expect(Math.abs(steppe[k] * steppe[k] - grass[k])).toBeLessThan(0.05);
		});
		expect(wood[3] * 64).toBeGreaterThan(8);
		expect(steppe[3]).toBeLessThan(0.02);

		/* The crowns drawn one by one hide as much as their part says. */
		expect(Math.abs(pattern[0] - parts[2])).toBeLessThan(0.12);

		for (j = 0; j < 16; j++) {
			for (i = 0; i < 16; i++) {
				var sum = [0, 0, 0];
				var y;
				var x;

				for (y = 0; y < 32; y++) {
					for (x = 0; x < 32; x++) {
						var o = ((j * 32 + y) * 512 + i * 32 + x) * 4;

						for (c = 0; c < 3; c++)
							sum[c] += fine[o + c] * fine[o + c];
					}
				}

				for (c = 0; c < 3; c++)
					worst = Math.max(worst, Math.abs(Math.sqrt(sum[c] / 1024) - coarse[(j * 16 + i) * 4 + c]));
			}
		}

		expect(worst).toBeLessThan(0.08);

		/*
		 * What stands over its ground alone (Out 3), laid over its ground with its grass (as much as it grows there), is the
		 * picture of it all: a ground it is laid on has its own grass.
		 */
		var land = Elemenx.Service('SceneBiomes').Layers('temperate');
		var ground = land.Ground || [0.3, 0.3, 0.25];
		var over = await drawn({Lands: ['temperate'], Origin: [1000, 1000], Size: 64, Land: 0, Out: 3}, 64);
		var layers = await drawn({Lands: ['temperate'], Origin: [1000, 1000], Size: 64, Land: 0, Out: 1}, 64);
		var whole = await drawn({Lands: ['temperate'], Origin: [1000, 1000], Size: 64, Land: 0}, 64);
		var off = 0;

		for (i = 0; i < 64 * 64; i++) {
			for (c = 0; c < 3; c++) {
				var base = ground[c] * (1 - layers[i * 4]) + land.Grass.Color[c] * layers[i * 4];
				if (Math.abs(Math.sqrt(base * (1 - over[i * 4 + 3]) + over[i * 4 + c] * over[i * 4 + c]) - whole[i * 4 + c]) > 0.02)
					off++;
			}
		}

		expect(off).toBe(0);
	});

	/*
	 * Nothing drawn while the card makes the program of its lands (Renderer.Ready false), all then. Regression: its first Draw
	 * waited for the card to make it, the page still for 16 s of a ship coming down at 4 km.
	 */
	it('draws no picture while the card makes the program of its lands, waiting for nothing', function () {
		var clipmap = canopy.Clipmap(renderer, {Lands: ['temperate'], Levels: 2, Side: 32, Finest: 2, Step: 8, Budget: 1e9, Tile: 32});
		var ready = renderer.Ready;
		var asked = 0;
		var first;

		renderer.Ready = function () {
			asked++;

			return false;
		};

		try {
			first = clipmap.Update(0, 0);
		}
		finally {
			renderer.Ready = ready;
		}

		expect(asked).toBeGreaterThan(0);
		expect(first.Baked).toBe(0);
		expect(first.Waiting).toBeGreaterThan(0);
		expect(clipmap.Update(0, 0).Baked).toBe(first.Waiting);

		clipmap.Destroy();
	});

	/*
	 * Rings of pictures round a point: each level as the region of its window drawn at once (its texels where their world
	 * index is modulo its side), moved by the strips it comes to alone; a shader reads the finest level that shows a point.
	 */
	it('keeps levels of pictures round a point, drawn again only in the strips a move brings, read by a shader', async function () {
		var side = 64;
		var clipmap = canopy.Clipmap(renderer, {Lands: ['temperate'], Levels: 3, Side: side, Finest: 2, Step: 8, Budget: 1e9, Tile: 32});
		var first = clipmap.Update(0, 0);
		var moved;

		/* A level read back unwrapped, against its window drawn at once. */
		async function same (level) {
			var wanted = level.Wanted;
			var stored = await new Promise(function (done) {
				level.Target.Read(0, function (error, data) {
					done(data);
				});
			});
			var direct = await drawn({Lands: ['temperate'], Origin: [wanted[0] * level.Texel, wanted[1] * level.Texel], Size: side * level.Texel, Land: 0, Out: 3}, side);
			var worst = 0;
			var i;
			var j;
			var c;

			for (j = 0; j < side; j++) {
				for (i = 0; i < side; i++) {
					var at = ((((wanted[1] + j) % side + side) % side) * side + ((wanted[0] + i) % side + side) % side) * 4;

					for (c = 0; c < 4; c++)
						worst = Math.max(worst, Math.abs(stored[at + c] / 255 - direct[(j * side + i) * 4 + c]));
				}
			}

			return worst;
		}

		expect(first).toEqual({Baked: 3 * side * side, Waiting: 0});
		expect(clipmap.Levels.map(function (level) {
			return level.Texel;
		})).toEqual([2, 4, 8]);

		for (var k = 0; k < 3; k++)
			expect(await same(clipmap.Levels[k])).toBeLessThan(2.5 / 255);

		/* 40 m east and 70 m south: the finest moves by 16 and 32 texels, the next by 8 and 16, the coarsest by 8 and 8. */
		moved = clipmap.Update(40, -70);

		expect(moved.Waiting).toBe(0);
		expect(moved.Baked).toBeLessThan(side * side * 3 * 0.75);
		expect(moved.Baked).toBeGreaterThan(0);

		for (k = 0; k < 3; k++) {
			expect(clipmap.Levels[k].Shown).toEqual([clipmap.Levels[k].Wanted[0] * clipmap.Levels[k].Texel, clipmap.Levels[k].Wanted[1] * clipmap.Levels[k].Texel, (clipmap.Levels[k].Wanted[0] + side) * clipmap.Levels[k].Texel, (clipmap.Levels[k].Wanted[1] + side) * clipmap.Levels[k].Texel]);
			expect(await same(clipmap.Levels[k])).toBeLessThan(2.5 / 255);
		}

		/* A shader of canopyRead: at a texel's middle in the finest level, its very color and cover; out of all of them, nothing. */
		var vertex = ['#version 300 es', 'in vec3 aPosition;', 'void main() { gl_Position = vec4(aPosition.xy, 0.0, 1.0); }'].join('\n');
		var read = renderer.Program(vertex, ['#version 300 es', 'precision highp float;', clipmap.GLSL(), 'uniform vec2 uAt[4];', 'layout(location = 0) out vec4 outValue;', 'void main() { vec4 got = canopyRead(uAt[int(gl_FragCoord.x)], 0.5); outValue = vec4(sqrt(got.rgb), got.a); }'].join('\n'));
		var out = renderer.Target(4, 1);
		var quad = renderer.Mesh({Positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], Indices: [0, 1, 2, 0, 2, 3]});
		var finest = clipmap.Levels[0];
		var points = [[finest.Wanted[0] + 20.5, finest.Wanted[1] + 30.5], [finest.Wanted[0] + 33.5, finest.Wanted[1] + 21.5], [finest.Wanted[0] + 40.5, finest.Wanted[1] + 40.5]].map(function (texel) {
			return [texel[0] * finest.Texel, texel[1] * finest.Texel];
		}).concat([[1e6, 1e6]]);
		var stored = await new Promise(function (done) {
			finest.Target.Read(0, function (error, data) {
				done(data);
			});
		});

		out.Begin();

		renderer.Draw(quad, read, Object.assign(clipmap.Values(), {uAt: [].concat.apply([], points)}), {Depth: false, Cull: 'none'});

		out.End();

		var got = await new Promise(function (done) {
			out.Read(0, function (error, data) {
				done(data);
			});
		});

		points.slice(0, 3).forEach(function (point, index) {
			var at = ((((Math.floor(point[1] / 2)) % side + side) % side) * side + ((Math.floor(point[0] / 2)) % side + side) % side) * 4;

			for (var c = 0; c < 4; c++)
				expect(Math.abs(got[index * 4 + c] - stored[at + c])).toBeLessThanOrEqual(3);
		});

		expect(Array.from(got.slice(12, 16))).toEqual([0, 0, 0, 0]);
		expect(clipmap.Bytes).toBe(Math.round(side * side * 4 * 4 / 3) * 3);

		out.Destroy();
		quad.Destroy();
		clipmap.Destroy();
	});

	/*
	 * Seen aslant: canopyGrows reads as canopyRead where the pixel is square; canopyShade gives crowns light and shade where
	 * the levels are coarser than a crown and the pixel is not, 1 on the mean, none where a level shows them or the pixel is
	 * big. Regression: past the second level the wood of a location was a flat band between its crowns near and its surface far.
	 */
	it('reads its levels aslant and shades crowns where its levels are coarser than a crown', async function () {
		var side = 64;
		var clipmap = canopy.Clipmap(renderer, {Lands: ['temperate'], Levels: 3, Side: side, Finest: 2, Step: 8, Budget: 1e9, Tile: 32});
		var vertex = ['#version 300 es', 'in vec3 aPosition;', 'void main() { gl_Position = vec4(aPosition.xy, 0.0, 1.0); }'].join('\n');
		var quad = renderer.Mesh({Positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], Indices: [0, 1, 2, 0, 2, 3]});
		var out = renderer.Target(64, 2);
		var program;
		var got;
		var finest;

		clipmap.Update(0, 0);

		finest = clipmap.Levels[0];

		/* Row 0: canopyGrows and canopyRead at the same points (a square pixel of 2 m); row 1: canopyShade of uShade (texel, across, along), or canopyLeaves (uLeaves 1). */
		program = renderer.Program(vertex, ['#version 300 es', 'precision highp float;', clipmap.GLSL(), 'uniform vec2 uFrom;', 'uniform vec3 uShade;', 'uniform float uLeaves;', 'layout(location = 0) out vec4 outValue;', 'void main() {', '\tvec2 at = uFrom + vec2(gl_FragCoord.x * 3.7, 11.0);', '\tif (gl_FragCoord.y < 1.0) {', '\t\tvec4 a = canopyGrows(at, 2.0, vec2(2.0, 0.0), vec2(0.0, 2.0));', '\t\tvec4 b = canopyRead(at, 2.0);', '\t\toutValue = vec4(sqrt(a.g), a.a, sqrt(b.g), b.a);', '\t\treturn;', '\t}', '\tcanopyTexel = uShade.x;', '\tcanopyAcross = uShade.y;', '\tcanopyAlong = uShade.z;', '\toutValue = vec4((uLeaves > 0.5 ? canopyLeaves(at * 0.37) : canopyShade(at * 7.3)) * 0.5, 0.0, 0.0, 1.0);', '}'].join('\n'));

		async function draw (shade, leaves) {
			out.Begin();

			renderer.Draw(quad, program, Object.assign(clipmap.Values(), {uFrom: [finest.Wanted[0] * finest.Texel + 8, finest.Wanted[1] * finest.Texel + 8], uShade: shade, uLeaves: leaves ? 1 : 0}), {Depth: false, Cull: 'none'});

			out.End();

			return new Promise(function (done) {
				out.Read(0, function (error, data) {
					done(data);
				});
			});
		}

		function shades (data) {
			var list = [];

			for (var i = 0; i < 64; i++)
				list.push(data[(64 + i) * 4] / 255 * 2);

			return list;
		}

		got = await draw([8, 1, 1]);

		for (var i = 0; i < 64; i++) {
			expect(Math.abs(got[i * 4] - got[i * 4 + 2])).toBeLessThanOrEqual(2);
			expect(Math.abs(got[i * 4 + 1] - got[i * 4 + 3])).toBeLessThanOrEqual(2);
		}

		/* Coarse levels, a pixel of a metre: crowns light and shade, round 1. */
		var coarse = shades(got);
		var mean = coarse.reduce(function (sum, value) {
			return sum + value;
		}, 0) / coarse.length;

		expect(Math.max.apply(null, coarse) - Math.min.apply(null, coarse)).toBeGreaterThan(0.25);
		expect(Math.abs(mean - 1)).toBeLessThan(0.08);

		/* A level that shows crowns, or a pixel of 20 m across: none. */

		for (var shade of [[2, 1, 1], [8, 20, 20], [8, 1, 60]]) {
			shades(await draw(shade)).forEach(function (value) {
				expect(Math.abs(value - 1)).toBeLessThan(0.01);
			});
		}

		/* The leaves of a crown: tufts and gaps round 1 where a pixel is a quarter of a metre; none where it is 4 m. */
		var leaves = shades(await draw([1, 0.25, 0.25], true));
		var middle = leaves.reduce(function (sum, value) {
			return sum + value;
		}, 0) / leaves.length;

		expect(Math.max.apply(null, leaves) - Math.min.apply(null, leaves)).toBeGreaterThan(0.3);
		expect(Math.abs(middle - 1)).toBeLessThan(0.1);

		shades(await draw([1, 4, 4], true)).forEach(function (value) {
			expect(Math.abs(value - 1)).toBeLessThan(0.01);
		});

		out.Destroy();
		quad.Destroy();
		clipmap.Destroy();
	});

	/*
	 * Where nothing grows (Free): a road and a village of a part hold the texels they cover, none round them; drawn with it,
	 * no crowns there. Regression: the roads and villages of a location past the plants near were under the crowns.
	 */
	it('keeps the roads and the settlements of a part free of what grows', async function () {
		var shapes = {Lines: [{Points: [[0, 32], [64, 32]], Half: 4}], Discs: [{At: [16, 10], Radius: 6, Soft: 0}]};
		var free = canopy.Free(renderer, [0, 0, 64, 64], [64, 64], shapes);
		var out = renderer.Target(64, 64);
		var copy = renderer.Program(['#version 300 es', 'in vec3 aPosition;', 'void main() { gl_Position = vec4(aPosition.xy, 0.0, 1.0); }'].join('\n'), ['#version 300 es', 'precision highp float;', 'uniform sampler2D uFree;', 'layout(location = 0) out vec4 outValue;', 'void main() { outValue = texelFetch(uFree, ivec2(gl_FragCoord.xy), 0); }'].join('\n'));
		var quad = renderer.Mesh({Positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], Indices: [0, 1, 2, 0, 2, 3]});
		var mask;
		var parts;

		expect(canopy.Free(renderer, [1000, 1000, 64, 64], [64, 64], shapes)).toBe(null);

		out.Begin();

		renderer.Draw(quad, copy, {uFree: free}, {Depth: false, Cull: 'none'});

		out.End();

		mask = await new Promise(function (done) {
			out.Read(0, function (error, data) {
				done(data);
			});
		});

		function at (x, z) {
			return mask[(z * 64 + x) * 4];
		}

		/* On the road (8 m wide about z 32), in the village (6 m round 16, 10): nothing; 3 m past them all. */
		expect([at(5, 32), at(40, 30), at(60, 34), at(16, 10), at(19, 12)]).toEqual([0, 0, 0, 0, 0]);
		expect([at(5, 39), at(40, 24), at(16, 2), at(26, 10), at(50, 50)]).toEqual([255, 255, 255, 255, 255]);

		parts = await drawn({Lands: ['rainforest'], Origin: [0, 0], Size: 64, Land: 0, Out: 1, Free: free}, 64);

		expect(parts[(32 * 64 + 40) * 4 + 2]).toBe(0);
		expect(parts[(10 * 64 + 16) * 4 + 2]).toBe(0);
		expect([50, 52, 54, 56, 58, 60].reduce(function (sum, z) {
			return sum + parts[(z * 64 + 50) * 4 + 2];
		}, 0) / 6).toBeGreaterThan(0.5);

		out.Destroy();
		quad.Destroy();
	});

	/*
	 * What a planet is under a flat place of it, worked out by the card: its heights as the page has them (to a few metres:
	 * floats of 32 bits, no rivers), the sea where it is under nought, its lands as the page picks them nearly everywhere.
	 */
	it('works out what a planet is under a place on the card: its heights, its sea and its lands', async function () {
		var planets = Elemenx.Service('ScenePlanet');
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var field = terrain.Sphere({Planet: {Seed: 'terra', Ocean: 0.55, Radius: 6371}});
		var planet = field.Planet;
		/* A place of land, high enough for its lands to change round it. */
		var middle = [[8, -40], [20, 10], [40, 60], [-10, 120], [50, -100], [30, -80], [-30, -60], [10, 20], [45, 10]].map(function (place) {
			return planets.Direction(place[0], place[1]);
		}).filter(function (way) {
			return planet.Elevation(way) > 300;
		})[0];
		var east = planets.Unit([middle[2], 0, -middle[0]]);
		var north = [middle[1] * east[2] - middle[2] * east[1], middle[2] * east[0] - middle[0] * east[2], middle[0] * east[1] - middle[1] * east[0]];
		var inputs = canopy.PlanetInputs(renderer, planet, {Middle: middle, X: east, North: north, Radius: 6371000});
		var rect = [-20000, -20000, 40000, 40000];
		var given;
		var copy = renderer.Program(['#version 300 es', 'in vec3 aPosition;', 'void main() { gl_Position = vec4(aPosition.xy, 0.0, 1.0); }'].join('\n'), ['#version 300 es', 'precision highp float;', 'uniform sampler2D uPacked;', 'layout(location = 0) out vec4 outValue;', 'void main() { outValue = texelFetch(uPacked, ivec2(gl_FragCoord.xy), 0); }'].join('\n'));
		var exact;
		var quad = renderer.Mesh({Positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], Indices: [0, 1, 2, 0, 2, 3]});
		var data;
		var side;
		var worst = 0;
		var agree = 0;
		var land = 0;
		var sea = 0;
		var wrong = [];
		var i;
		var j;

		expect(inputs.Lands).toEqual(planet.Lands.map(function (one) {
			return one.Name;
		}));

		await new Promise(function (done) {
			(function wait () {
				if (inputs.Ready()) done();
				else setTimeout(wait, 50);
			})();
		});

		/* A part of 40 km at texels of 500 m: cells of 2 km, 20 a side. */
		given = inputs.Inputs(0, rect, 500);
		side = 20;
		exact = renderer.Target(side, side, {Exact: true});

		exact.Begin();

		renderer.Draw(quad, copy, {uPacked: given.Packed}, {Depth: false, Cull: 'none'});

		exact.End();

		data = await new Promise(function (done) {
			exact.Read(0, function (error, floats) {
				done(floats);
			});
		});

		for (j = 0; j < side; j++) {
			for (i = 0; i < side; i++) {
				var x = rect[0] + (i + 0.5) * rect[2] / side;
				var z = rect[1] + (j + 0.5) * rect[3] / side;
				var way = planets.Unit([middle[0] * 6371000 + east[0] * x - north[0] * z, middle[1] * 6371000 + east[1] * x - north[1] * z, middle[2] * 6371000 + east[2] * x - north[2] * z]);
				var cpu = planet.Elevation(way);
				var o = (j * side + i) * 4;

				worst = Math.max(worst, Math.abs(cpu - data[o]));

				if (cpu > 1) {
					land++;

					if (planet.Lands[Math.round(data[o + 2])].Name === planet.Sample(way).Biome)
						agree++;

					if (data[o + 3] !== 0)
						wrong.push([i, j, Math.round(cpu), Math.round(data[o]), data[o + 3]]);
				}
				else if (cpu < -1) {
					sea++;

					if (data[o + 3] !== 1)
						wrong.push([i, j, Math.round(cpu), Math.round(data[o]), data[o + 3]]);
				}
			}
		}

		expect(wrong.slice(0, 6)).toEqual([]);
		expect(worst).toBeLessThan(5);
		expect(land).toBeGreaterThan(20);
		expect(agree / land).toBeGreaterThan(0.9);

		/* Where nothing grows of it round the place (PlanetWays): its settlements near in metres of the place, each where it is. */
		var ways = canopy.PlanetWays(planet, {Middle: middle, X: east, North: north, Radius: 6371000}, 40);
		var towns = planet.Towns(middle).filter(function (town) {
			return town.Far < 40;
		});

		expect(Array.isArray(ways.Lines)).toBe(true);
		expect(ways.Discs.length).toBe(towns.length);

		ways.Discs.forEach(function (disc, index) {
			expect(Math.hypot(disc.At[0], disc.At[1]) / 1000).toBeCloseTo(towns[index].Far, 0);
			expect(disc.Radius).toBeGreaterThan(100);
		});
		ways.Lines.forEach(function (line) {
			line.Points.forEach(function (point) {
				expect(Math.hypot(point[0], point[1])).toBeLessThan(60000);
			});
		});

		/* The same round a site of a ground (SiteWays), as a sowing keeps it: each settlement a polygon round it, its ways lines. */
		var place = planets.LatLon(middle);
		var site = canopy.SiteWays({Options: {Seed: 'terra', Ocean: 0.55, Radius: 6371}, Latitude: place[0], Longitude: place[1], Turn: 0}, 40);

		expect(site.Areas.length).toBe(ways.Discs.length);
		expect(site.Lines.length).toBe(ways.Lines.length);

		site.Areas.forEach(function (points, index) {
			expect(points.length).toBe(24);
			expect(points.reduce(function (sum, point) {
				return sum + point[0];
			}, 0) / 24).toBeCloseTo(ways.Discs[index].At[0], -1);
		});

		exact.Destroy();
		quad.Destroy();
		inputs.Destroy();
	}, 600000);
});
