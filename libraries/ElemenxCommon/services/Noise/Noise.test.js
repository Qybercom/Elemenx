import { beforeAll, describe, expect, it } from 'vitest';
import { cdp } from 'vitest/browser';
import { loadElemenx } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';

var noise;

/* Points of space, the same every run. */
function points (count, spread) {
	var list = [];
	var i;

	for (i = 0; i < count; i++)
		list.push([Math.sin(i * 12.9898) * spread, Math.cos(i * 4.1414) * spread * 0.5, Math.sin(i * 78.233 + 1) * spread]);

	return list;
}

describe('Contract: Noise, the noise of space by any algorithm, the same in a shader', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:Noise', 'service:Math', 'service:Renderer']);

		noise = Elemenx.Service('Noise');
	});

	it('is Math.Noise to the bit as value noise with fbm or ridged octaves, the same seed giving the same numbers', function () {
		var math = Elemenx.Service('Math').Noise('ground');
		var fbm = noise.Make({Type: 'value', Seed: 'ground', Fractal: 'fbm', Octaves: 6});
		var ridged = noise.Make({Type: 'value', Seed: 'ground', Fractal: 'ridged', Octaves: 5});

		points(50, 300).forEach(function (p) {
			expect(fbm.At(p[0], p[1], p[2])).toBe(math.Fbm(p[0], p[1], p[2], 6));
			expect(ridged.At(p[0], p[1], p[2])).toBe(math.Ridge(p[0], p[1], p[2], 5));
		});
	});

	/*
	 * Regression: simplex noise made arrays and a function at each point, half the time of the picture of a square of a
	 * planet (some 650 ms each); made of none now, it must give the very numbers it gave, warped or not.
	 */
	it('gives the very numbers of simplex noise it gave before it made no arrays, warped and ridged as well', function () {
		function simplexBefore (x, y, z) {
			var G3 = 1 / 6;
			var s = (x + y + z) * (1 / 3);
			var i = Math.floor(x + s);
			var j = Math.floor(y + s);
			var k = Math.floor(z + s);
			var t = (i + j + k) * G3;
			var x0 = x - (i - t);
			var y0 = y - (j - t);
			var z0 = z - (k - t);
			var total = 0;
			var order = x0 >= y0 ? y0 >= z0 ? [1, 0, 0, 1, 1, 0] : x0 >= z0 ? [1, 0, 0, 1, 0, 1] : [0, 0, 1, 1, 0, 1] : y0 < z0 ? [0, 0, 1, 0, 1, 1] : x0 < z0 ? [0, 1, 0, 0, 1, 1] : [0, 1, 0, 1, 1, 0];

			[[0, 0, 0, 0], [order[0], order[1], order[2], G3], [order[3], order[4], order[5], 2 * G3], [1, 1, 1, 3 * G3]].forEach(function (corner) {
				var dx = x0 - corner[0] + corner[3];
				var dy = y0 - corner[1] + corner[3];
				var dz = z0 - corner[2] + corner[3];
				var falloff = 0.6 - dx * dx - dy * dy - dz * dz;

				if (falloff > 0) {
					falloff *= falloff;
					total += falloff * falloff * noise.Gradient(noise.Hash(i + corner[0], j + corner[1], k + corner[2]), dx, dy, dz);
				}
			});

			return Math.max(0, Math.min(1, total * 16 + 0.5));
		}

		var ridged = noise.Make({Type: 'simplex', Seed: 'ranges', Fractal: 'ridged', Octaves: 7, Gain: 0.5, Warp: {Amount: 0.5, Scale: 0.4, Octaves: 2}});
		var whole = noise.Whole({Type: 'simplex', Seed: 'ranges', Fractal: 'ridged', Octaves: 7, Gain: 0.5, Warp: {Amount: 0.5, Scale: 0.4, Octaves: 2}});
		var made = [];

		function octaves (x, y, z, count, fractal) {
			var total = 0;
			var amplitude = 0.5;
			var weight = 0;
			var octave;

			for (octave = 0; octave < count; octave++) {
				var n = simplexBefore(x, y, z);

				if (fractal === 'ridged')
					n = 1 - Math.abs(n * 2 - 1);

				total += n * amplitude;
				weight += amplitude;
				x = x * whole.Lacunarity + whole.Shift[0];
				y = y * whole.Lacunarity + whole.Shift[1];
				z = z * whole.Lacunarity + whole.Shift[2];
				amplitude *= whole.Gain;
			}

			return total / weight;
		}

		points(2000, 40).concat(points(200, 0.7)).forEach(function (p) {
			var q = [p[0] + whole.Seed, p[1] + whole.Seed, p[2] + whole.Seed];
			var warp = [0, 1, 2].map(function (axis) {
				return octaves(q[0] * 0.4 + axis * 5.2, q[1] * 0.4 + axis * 1.3, q[2] * 0.4 + axis * 2.8, 2, 'fbm');
			});

			expect(noise.Simplex(p[0], p[1], p[2])).toBe(simplexBefore(p[0], p[1], p[2]));
			expect(ridged.At(p[0], p[1], p[2])).toBe(octaves(q[0] + (warp[0] * 2 - 1) * 0.5, q[1] + (warp[1] * 2 - 1) * 0.5, q[2] + (warp[2] * 2 - 1) * 0.5, 7, 'ridged'));

			made.push(noise.Simplex(p[0], p[1], p[2]));
		});

		/* Not of one number: the noise varies. */
		expect(Math.max.apply(Math, made) - Math.min.apply(Math, made)).toBeGreaterThan(0.5);
	});

	/*
	 * Regression: each corner of simplex noise, its hash and its gradient were functions of their own, and js boxed each of
	 * their numbers as they were called and came back (16 bytes each): 8 to 20 kilobytes of a point of a planet, gigabytes a
	 * minute in its workers. One function now: a call makes at most the number it gives back.
	 */
	it('makes no numbers of its corners at a point of simplex noise', async function () {
		var session = cdp();
		var simplex = noise.Code().n_simplex;
		var count = 40000;
		var sum = 0;
		var total = 0;
		var profile;
		var i;

		/* What the functions of the noise made (not the numbers this loop gives them). */
		function walk (node) {
			if (/^f_n_/.test(node.callFrame.functionName))
				total += node.selfSize;

			(node.children || []).forEach(walk);
		}

		for (i = 0; i < count; i++)
			sum += simplex(i * 0.173, i * 0.071, i * 0.029);

		await session.send('HeapProfiler.collectGarbage');
		await session.send('HeapProfiler.startSampling', {samplingInterval: 128, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true});

		for (i = 0; i < count; i++)
			sum += simplex(i * 0.173, i * 0.071, i * 0.029);

		profile = (await session.send('HeapProfiler.stopSampling')).profile;

		walk(profile.head);

		expect(sum).toBeGreaterThan(0);
		expect(total / count).toBeLessThan(24);
	});

	/*
	 * Regression: a value of a spec called n_octaves, and that n_base and n_simplex, each octave of each point; js boxed the
	 * numbers given and given back (a point of a planet some 2 to 5 kilobytes of them, its workers gigabytes a minute of a
	 * landing). Its octaves and simplex in n_read now: a value makes at most the number it gives back, warped as well.
	 */
	it('makes no numbers of its octaves at a value of a spec, warped or not', async function () {
		var session = cdp();
		/* Its own copy of the Kernel, as a worker makes of the js it carries: of no other spec read before it in these tests. */
		var read = new Function(noise.Code() && noise.Compiled)().n_read;
		var count = 20000;
		var sum = 0;
		var total = 0;
		var profile;
		var i;
		var n = noise.Numbers(noise.Whole({Type: 'simplex', Fractal: 'ridged', Octaves: 6, Seed: 'heap', Warp: {Amount: 0.6, Scale: 0.5, Octaves: 2}}));

		function value (x, y, z) {
			return read(n[0], n[1], n[2], n[3], n[4], n[5], n[6], n[7], n[8], n[9], n[10], n[11], n[12], n[13], n[14], n[15], n[16], n[17], n[18], n[19], n[20], n[21], n[22], n[23], n[24], n[25], n[26], n[27], n[28], n[29], n[30], x, y, z);
		}

		/* What the functions of the noise made (not the numbers this loop gives them). */
		function walk (node) {
			if (/^f_n_/.test(node.callFrame.functionName))
				total += node.selfSize;

			(node.children || []).forEach(walk);
		}

		for (i = 0; i < count; i++)
			sum += value(i * 0.173, i * 0.071, i * 0.029);

		await session.send('HeapProfiler.collectGarbage');
		await session.send('HeapProfiler.startSampling', {samplingInterval: 128, includeObjectsCollectedByMajorGC: true, includeObjectsCollectedByMinorGC: true});

		for (i = 0; i < count; i++)
			sum += value(i * 0.173, i * 0.071, i * 0.029);

		profile = (await session.send('HeapProfiler.stopSampling')).profile;

		walk(profile.head);

		expect(sum).toBeGreaterThan(0);
		expect(total / count).toBeLessThan(48);
	});

	/*
	 * The very numbers of each type, fractal, warp, tile, cell and what follows, as they were before the octaves of a value
	 * were in n_read: a hash of the bits of 200 values of each.
	 */
	it('reads the very numbers it read before its octaves were in n_read', function () {
		var specs = [];
		var view = new DataView(new ArrayBuffer(8));

		['value', 'perlin', 'simplex', 'worley', 'white', 'gradient'].forEach(function (type) {
			['none', 'fbm', 'ridged', 'billow'].forEach(function (fractal) {
				specs.push({Type: type, Fractal: fractal, Octaves: 5, Seed: 'g-' + type});
			});
			specs.push({Type: type, Fractal: 'fbm', Octaves: 4, Seed: 'w-' + type, Warp: {Amount: 0.7, Scale: 0.5, Octaves: 2}});
			specs.push({Type: type, Fractal: 'ridged', Octaves: 3, Seed: 't-' + type, Tile: [8, 8, 8], Lacunarity: 2, Gain: 0.45});
		});

		['f1', 'f2', 'edge', 'cell'].forEach(function (returned) {
			['euclid', 'manhattan', 'chebyshev'].forEach(function (distance) {
				specs.push({Type: 'worley', Fractal: 'fbm', Octaves: 2, Seed: 'c', Cell: {Return: returned, Distance: distance, Jitter: 0.8}});
			});
		});

		specs.push({Type: 'simplex', Fractal: 'fbm', Octaves: 6, Seed: 'p', Terrace: {Steps: 5, Sharp: 0.3}, Power: 1.7, Invert: true, Range: [-2, 3]});
		specs.push({Type: 'simplex', Fractal: 'billow', Octaves: 7, Seed: 'q', Scale: 37, Offset: [3, -2, 1], Shift: [0.3, 0.1, -0.2], Warp: {Amount: 1.3, Scale: 2, Octaves: 3}});

		expect(specs.map(function (spec) {
			var made = noise.Make(spec);
			var hash = 2166136261;
			var i;
			var k;

			for (i = 0; i < 200; i++) {
				view.setFloat64(0, made.At(Math.sin(i * 12.9898) * 140, Math.cos(i * 4.1414) * 70, Math.sin(i * 78.233 + 1) * 140));

				for (k = 0; k < 8; k++)
					hash = Math.imul(hash ^ view.getUint8(k), 16777619) >>> 0;
			}

			return hash.toString(16);
		})).toEqual(['9294e07c', '1dbfe2ea', '4aba3950', '5624a08d', '7ba25535', 'a4623b36', '515ba675', '75a04726', 'da42b60d', '165f95a8', '8b32eba', '718163e2', '5389c740', '36ba095a', 'da2a2c04', 'f575f241', '3a0ce260', 'a7ee56c7', '936f7e79', '2ca1719e', 'e02f621a', '9a0a06dd', '432a4836', '28338574', '48295e56', '5b1b0bb2', '2e81609e', '5e38df30', '48938787', '38eb95cb', '1ee6941e', 'c9f75d98', '1bad55b4', 'e5739631', '537a2652', '7329ac68', 'c08c5f10', 'bf488d4c', 'dbf70fae', '56704745', '40162716', 'bbad92b2', '3f7bf8bf', '573dffab', 'f3a1e825', 'd1f67892', '3877311a', '67dc93b9', '775ce588', '7434fd16']);
	});

	it('gives each type within 0 and 1, of its seed, smooth where it should be', function () {
		noise.Types().forEach(function (type) {
			var one = noise.Make({Type: type, Seed: 'a', Scale: 8});
			var other = noise.Make({Type: type, Seed: 'b', Scale: 8});
			var values = points(300, 200).map(function (p) {
				return one.At(p[0], p[1], p[2]);
			});
			var mean = values.reduce(function (sum, value) {
				return sum + value;
			}, 0) / values.length;

			expect(values.every(function (value) {
				return value >= 0 && value <= 1;
			})).toBe(true);
			expect(Math.abs(mean - (type === 'worley' ? 0.4 : 0.5))).toBeLessThan(type === 'worley' ? 0.25 : 0.1);
			expect(one.At(10, 2, 30)).toBe(noise.Make({Type: type, Seed: 'a', Scale: 8}).At(10, 2, 30));
			expect(points(20, 200).some(function (p) {
				return one.At(p[0], p[1], p[2]) !== other.At(p[0], p[1], p[2]);
			})).toBe(true);

			/* All but white noise go smoothly: a step of a hundredth of a feature changes little. */
			if (type !== 'white' && !(type === 'worley'))
				expect(Math.abs(one.At(10.01, 2, 30) - one.At(10, 2, 30))).toBeLessThan(0.02);
		});
	});

	it('tiles: what repeats after Tile features along each axis, octaves and all', function () {
		['value', 'perlin', 'worley', 'white'].forEach(function (type) {
			var tiled = noise.Make({Type: type, Seed: 's', Scale: 10, Tile: [4, 4, 4], Fractal: 'fbm', Octaves: 3});

			points(30, 100).forEach(function (p) {
				expect(tiled.At(p[0] + 40, p[1], p[2] - 40)).toBeCloseTo(tiled.At(p[0], p[1], p[2]), 9);
			});
		});
	});

	it('reads the cells of worley noise: the nearest point, the next, the edge between them, a number for each cell', function () {
		var spec = {Type: 'worley', Seed: 'c'};
		var first = noise.Make(Object.assign({Cell: {Return: 'f1'}}, spec));
		var second = noise.Make(Object.assign({Cell: {Return: 'f2'}}, spec));
		var edge = noise.Make(Object.assign({Cell: {Return: 'edge'}}, spec));
		var cell = noise.Make(Object.assign({Cell: {Return: 'cell', Jitter: 0}}, spec));

		points(40, 20).forEach(function (p) {
			var f1 = first.At(p[0], p[1], p[2]);
			var f2 = second.At(p[0], p[1], p[2]);

			expect(f2).toBeGreaterThanOrEqual(f1);

			if (f2 < 1)
				expect(edge.At(p[0], p[1], p[2])).toBeCloseTo(f2 - f1, 9);
		});

		/* With no jitter the points are the middles of the cells: all of a cell is one number. */
		expect(cell.At(3.1, 4.2, 5.3)).toBe(cell.At(3.4, 4.3, 5.2));
		expect(cell.At(3.1, 4.2, 5.3)).not.toBe(cell.At(6.4, 4.3, 5.2));
	});

	it('does what follows: terraces, a power, the other way round, a range; blends of noises, a grid, a gradient and a curl', function () {
		var plain = noise.Make({Type: 'perlin', Seed: 'p', Scale: 5});
		var shaped = noise.Make({Type: 'perlin', Seed: 'p', Scale: 5, Terrace: {Steps: 4, Sharp: 1}, Invert: true, Range: [-10, 10]});
		var blend = noise.Make({Combine: 'mask', Of: [{Type: 'value', Seed: 1}, {Type: 'simplex', Seed: 2}], Mask: {Type: 'perlin', Seed: 3}});
		var most = noise.Make({Combine: 'max', Of: [{Type: 'value', Seed: 1}, {Type: 'simplex', Seed: 2}]});
		var grid = plain.Grid({Width: 8, Height: 4, X: 2, Y: 3, Step: 0.5});
		var curl = plain.Curl(1, 2, 3);
		var e = 0.01;
		var divergence = (plain.Curl(1 + e, 2, 3)[0] - plain.Curl(1 - e, 2, 3)[0] + plain.Curl(1, 2 + e, 3)[1] - plain.Curl(1, 2 - e, 3)[1] + plain.Curl(1, 2, 3 + e)[2] - plain.Curl(1, 2, 3 - e)[2]) / (2 * e);

		points(30, 50).forEach(function (p) {
			var value = shaped.At(p[0], p[1], p[2]);
			var stepped = (1 - (value + 10) / 20) * 4;

			expect(value).toBeGreaterThanOrEqual(-10);
			expect(value).toBeLessThanOrEqual(10);
			expect(Math.abs(stepped - Math.round(stepped))).toBeLessThan(0.05);
			expect(most.At(p[0], p[1], p[2])).toBe(Math.max(noise.Make({Type: 'value', Seed: 1}).At(p[0], p[1], p[2]), noise.Make({Type: 'simplex', Seed: 2}).At(p[0], p[1], p[2])));
			expect(blend.At(p[0], p[1], p[2])).toBeGreaterThanOrEqual(0);
		});

		expect(grid.length).toBe(32);
		expect(grid[2 * 8 + 5]).toBeCloseTo(plain.At(2 + 5 * 0.5, 0, 3 + 2 * 0.5), 6);
		expect(curl.length).toBe(3);
		expect(Math.abs(divergence)).toBeLessThan(0.05);
	});

	/*
	 * The same numbers in a shader: GLSL of a spec drawn to a float target, against At. Regression: under the load of the
	 * whole suite (its shader compiled while other files bake planets) longer than the 15 s a test has: 90 s.
	 */
	it('writes a spec as a function of a shader that gives the same numbers as the page', function () {
		var renderer = Elemenx.Service('Renderer').Create(document.createElement('canvas'), {Antialias: false});
		var gl = renderer.GL;
		var floats = gl.getExtension('EXT_color_buffer_float');
		var specs = [
			{Type: 'value', Seed: 'ground', Fractal: 'fbm', Octaves: 6, Scale: 30},
			{Type: 'perlin', Seed: 'q', Fractal: 'ridged', Octaves: 4, Scale: 20, Warp: {Amount: 0.8, Scale: 0.5}},
			{Type: 'simplex', Seed: 3, Fractal: 'billow', Octaves: 3, Scale: 12},
			{Type: 'worley', Seed: 'w', Scale: 9, Tile: [6, 6, 6], Cell: {Return: 'edge', Distance: 'manhattan'}},
			{Type: 'white', Seed: 'x', Scale: 3},
			{Combine: 'mask', Of: [{Type: 'value', Seed: 1, Scale: 8}, {Type: 'simplex', Seed: 2, Scale: 8}], Mask: {Type: 'perlin', Seed: 3, Scale: 16}, Terrace: {Steps: 5, Sharp: 0.3}, Range: [0, 2]}
		];
		var list = points(64, 100);

		expect(floats).toBeTruthy();

		specs.forEach(function (spec) {
			var program = renderer.Program([
				'#version 300 es',
				'in vec3 aPosition;',
				'void main() { gl_Position = vec4(aPosition.xy, 0.0, 1.0); }'
			].join('\n'), [
				'#version 300 es',
				'precision highp float;',
				'precision highp int;',
				'uniform vec3 uPoints[64];',
				'out vec4 outColor;',
				noise.GLSLChunk(),
				noise.GLSL(spec, 'readNoise'),
				'void main() { int i = int(gl_FragCoord.x); outColor = vec4(readNoise(uPoints[i]), 0.0, 0.0, 1.0); }'
			].join('\n'));
			var target = renderer.Target(64, 1, {Float: true});
			var quad = renderer.Mesh({Positions: [-1, -1, 0, 3, -1, 0, -1, 3, 0], Indices: [0, 1, 2]});
			var pixels = new Float32Array(64 * 4);
			var sampler = noise.Make(spec);
			var off = 0;

			target.Begin();

			renderer.Draw(quad, program, {uPoints: [].concat.apply([], list)}, {Depth: false, Cull: 'none'});

			gl.readPixels(0, 0, 64, 1, gl.RGBA, gl.FLOAT, pixels);

			target.End();

			list.forEach(function (p, index) {
				if (Math.abs(pixels[index * 4] - sampler.At(p[0], p[1], p[2])) > (spec.Type === 'worley' || spec.Type === 'white' ? 0.01 : 0.002))
					off++;
			});

			/* A float of the card and a number of the page part only at the edge of a cell, now and then. */
			expect(off).toBeLessThanOrEqual(spec.Type === 'worley' || spec.Type === 'white' ? 3 : 0);
		});
	}, 90000);

	/*
	 * Regression: the noise of the shaders was written again by hand in five places, a hash of a sine in 37; all of the
	 * Kernel in every shader made them three times as slow to make. A shader takes what it asks for of its GLSL, once however
	 * many times it comes, its faster functions (GLSLFaster) the very numbers of the Kernel.
	 */
	it('gives a shader what it asks of its GLSL and what that calls, once in it, its faster functions the numbers of the Kernel', function () {
		var renderer = Elemenx.Service('Renderer').Create(document.createElement('canvas'), {Antialias: false});
		var gl = renderer.GL;
		var white = noise.GLSLChunk(['enx_white2']);
		var value = noise.GLSLChunk(['enx_value3']);
		var list = points(64, 40);
		var code = noise.Code();
		var plain = noise.GLSLPieces().Pieces;
		var kernel = noise.GLSLKernel();

		expect(gl.getExtension('EXT_color_buffer_float')).toBeTruthy();
		expect(white).toContain('enx_white2');
		expect(white).not.toContain('f_n_read');
		expect(white).not.toContain('f_n_hash');
		expect(value).toContain('float f_n_at(');
		expect(value).toContain('uvec3 enx_pcg3(');
		expect(value).not.toContain('f_n_worley');

		/* Each of these, and one of them with all of the others: what is told twice is made once. */
		function read (lines, call) {
			var program = renderer.Program([
				'#version 300 es',
				'in vec3 aPosition;',
				'void main() { gl_Position = vec4(aPosition.xy, 0.0, 1.0); }'
			].join('\n'), [
				'#version 300 es',
				'precision highp float;',
				'uniform vec3 uPoints[64];',
				'out vec4 outColor;'
			].concat(lines, ['void main() { vec3 p = uPoints[int(gl_FragCoord.x)]; outColor = vec4(' + call + ', 0.0, 0.0, 1.0); }']).join('\n'));
			var target = renderer.Target(64, 1, {Float: true});
			var quad = renderer.Mesh({Positions: [-1, -1, 0, 3, -1, 0, -1, 3, 0], Indices: [0, 1, 2]});
			var pixels = new Float32Array(64 * 4);

			target.Begin();

			renderer.Draw(quad, program, {uPoints: [].concat.apply([], list)}, {Depth: false, Cull: 'none'});

			gl.readPixels(0, 0, 64, 1, gl.RGBA, gl.FLOAT, pixels);

			target.End();

			return list.map(function (p, index) {
				return pixels[index * 4];
			});
		}

		var hashed = read([white, value, Elemenx.Service('Renderer').Chunks.Noise, noise.GLSLChunk(['f_n_value0'])], 'f_n_hash(int(floor(p.x)), int(floor(p.y)), int(floor(p.z)))');
		var valued = read([noise.GLSLChunk(['f_n_value0'])], 'f_n_value0(p.x, p.y, p.z)');
		/* n_fvalue2 of the Kernel as it is (its n_fat), beside the one of four corners at once: the sine of the same card. */
		var slow = read([noise.GLSLChunk(['f_n_fat', 'f_n_fade']), plain.f_n_fvalue2.Text.indexOf('vec4') === -1 ? '' : kernel.slice(kernel.indexOf('float f_n_fvalue2(float f_x, float f_y, float f_k, bool f_tiled, float f_px, float f_py) {')).split('\n}\n')[0].replace('f_n_fvalue2(', 'slow_fvalue2(') + '\n}'], 'slow_fvalue2(p.x, p.z, 3.0, true, 16.0, 16.0)');
		var fast = read([noise.GLSLChunk(['f_n_fvalue2'])], 'f_n_fvalue2(p.x, p.z, 3.0, true, 16.0, 16.0)');
		/* Of gradients: its faster function the numbers of its Kernel (and of the slopeNoise of a galaxy it took the place of), its Kernel as it is too. */
		var sloped = read([noise.GLSLChunk(['enx_gradient3'])], 'enx_gradient3(p * 0.37)');
		var slopedSlow = read([noise.GLSLChunk(['f_n_slope', 'f_n_fade']), kernel.slice(kernel.indexOf('float f_n_slopes(float f_x, float f_y, float f_z) {')).split('\n}\n')[0].replace('f_n_slopes(', 'slow_slopes(') + '\n}'], 'slow_slopes(p.x * 0.37, p.y * 0.37, p.z * 0.37)');
		/*
		 * The value noise of a sine (only drawn) beside its Kernel as it is (its n_fcorner each corner), and far out on a planet
		 * (a million cells): wrapped, its sine still tells one corner from the next. Regression: n_value0 at each of some forty
		 * noises of the Ground of a globe, 7 s for the card to make it.
		 */
		var drawn = read([noise.GLSLChunk(['f_n_fvalue3'])], 'f_n_fvalue3(p.x * 9.0, p.y * 9.0, p.z * 9.0)');
		var drawnSlow = read([noise.GLSLChunk(['f_n_fcorner', 'f_n_fade']), kernel.slice(kernel.indexOf('float f_n_fvalue3(float f_x, float f_y, float f_z) {')).split('\n}\n')[0].replace('f_n_fvalue3(', 'slow_fvalue3(') + '\n}'], 'slow_fvalue3(p.x * 9.0, p.y * 9.0, p.z * 9.0)');
		var far = read([noise.GLSLChunk(['enx_fvalue3'])], 'enx_fvalue3(p * 9.0 + vec3(1.0e6, 2.0e6, -1.5e6))');
		var alike = 0;
		var near = 0;

		expect(plain.f_n_value0.Text).toContain('enx_hash4');
		expect(plain.f_n_fvalue3.Text).toContain('vec4');

		list.forEach(function (p, index) {
			if (Math.abs(drawn[index] - drawnSlow[index]) < 1e-3)
				alike++;

			expect(drawn[index]).toBeGreaterThanOrEqual(0);
			expect(drawn[index]).toBeLessThanOrEqual(1);
		});

		expect(alike).toBeGreaterThan(32);
		expect(far.filter(function (one, index) {
			return far.indexOf(one) === index;
		}).length).toBeGreaterThan(48);
		expect(plain.f_n_slopes.Text).toContain('enx_slope3');

		list.forEach(function (p, index) {
			expect(Math.abs(sloped[index] - code.n_slopes(p[0] * 0.37, p[1] * 0.37, p[2] * 0.37))).toBeLessThan(1e-3);
			expect(Math.abs(slopedSlow[index] - sloped[index])).toBeLessThan(1e-3);
		});

		list.forEach(function (p, index) {
			/* Read through a target of half floats: within 1e-3 (another hash would be a third off as a rule). */
			expect(Math.abs(hashed[index] - code.n_hash(Math.floor(p[0]), Math.floor(p[1]), Math.floor(p[2])))).toBeLessThan(1e-3);
			expect(Math.abs(valued[index] - code.n_value(p[0], p[1], p[2], false, 0, 0, 0))).toBeLessThan(1e-3);

			if (Math.abs(fast[index] - slow[index]) < 1e-3)
				near++;
		});

		/*
		 * A sine of a card magnifies the last bit of its argument 40 000 times (a multiply and an add made one, or not): most
		 * of them the very number, not each (two other functions would meet within 1e-3 at none).
		 */
		expect(near).toBeGreaterThan(32);
	}, 90000);
});

describe('Contract: Noise made of its Kernel, one source for js and wasm', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:Noise', 'service:Math']);

		noise = Elemenx.Service('Noise');
	});

	/*
	 * Its numbers are of the kernel language (Kernel), made js in the page and carried to a worker as text (Compiled), made
	 * wasm too (Wasm): each type, fractal, warp, tile and what is done after gives the very same numbers in both.
	 */
	it('gives the very numbers of its js in wasm, a batch of points of a spec given once', function () {
		var made = Elemenx.Compilers.Instance(noise.Wasm());
		var specs = [];

		expect(typeof noise.Compiled).toBe('string');
		expect(noise.IR().Functions.map(function (fn) {
			return fn.Name;
		})).toContain('n_read');
		expect(noise.Carried).toEqual(['Compiled']);

		['value', 'perlin', 'simplex', 'worley', 'white', 'gradient'].forEach(function (type) {
			['none', 'fbm', 'ridged', 'billow'].forEach(function (fractal) {
				specs.push({Type: type, Fractal: fractal, Octaves: 4, Seed: 'k' + type});
				specs.push({Type: type, Fractal: fractal, Octaves: 3, Seed: 3, Scale: 2.5, Offset: [1, 2, 3], Warp: {Amount: 0.5, Octaves: 2}, Tile: type === 'simplex' || type === 'gradient' ? undefined : [4, 0, 6], Cell: {Distance: ['euclid', 'manhattan', 'chebyshev'][fractal.length % 3], Return: ['f1', 'f2', 'edge', 'cell'][fractal.length % 4], Jitter: 0.6}, Terrace: {Steps: 4, Sharp: 0.3}, Power: 1.3, Range: [-1, 2]});
			});
		});

		specs.forEach(function (spec) {
			var sampler = noise.Make(spec);
			var list = points(64, 30);
			var input = [];
			var output;

			list.forEach(function (point) {
				input.push(point[0], point[1], point[2]);
			});

			output = made.Batch('n_read', input, list.length, noise.Numbers(noise.Whole(spec)).map(Number));

			list.forEach(function (point, index) {
				expect(Object.is(output[index], sampler.At(point[0], point[1], point[2]))).toBe(true);
			});
		});
	});
});
