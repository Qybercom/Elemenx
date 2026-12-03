import { beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx, resetDOM, unique, waitFor } from '../setup.js';
import { Use } from '../library.js';

var terrain;
var pictures;
var renderer;
var field;

/* How far two pictures of bytes are: the mean of their differences, and the part of their bytes more than 8 apart. */
function apart (a, b) {
	var sum = 0;
	var big = 0;
	var j;

	for (j = 0; j < a.length; j++) {
		sum += Math.abs(a[j] - b[j]);

		if (Math.abs(a[j] - b[j]) > 8)
			big++;
	}

	return {Mean: sum / a.length, Big: big / a.length};
}

function asked (method) {
	var args = Array.prototype.slice.call(arguments, 1);

	return new Promise(function (done, failed) {
		pictures[method].apply(pictures, args.concat([function (error, made) {
			if (error) failed(error);
			else done(made);
		}]));
	});
}

/*
 * Regression: the picture of every square of the far ground of a planet (its colors, relief, woods, fields and houses,
 * snow, how much sky the hills hide, its lands) was worked out by the page alone, 0.35 to 0.5 s a square of 64 texels; a
 * landing waited minutes for its ground. The card works it out (ScenePictures: the graphs of the planet made GLSL), the
 * same as the page's to the precision of its floats: these squares as PatchPicture made them, the heights to a few metres.
 */
describe('Regression: the pictures of the ground of a planet worked out by the card, as the page works them out', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['Scene', 'SceneObject', 'service:ScenePlanet', 'service:ScenePictures', 'service:SceneTerrainGenerator', 'service:SceneBiomes', 'service:Blueprints', 'service:BlueprintShaders', 'service:Renderer', 'service:Noise']);

		terrain = Elemenx.Service('SceneTerrainGenerator');
		pictures = Elemenx.Service('ScenePictures');
		renderer = Elemenx.Service('Renderer').Create(document.createElement('canvas'), {});
		field = terrain.Sphere({Planet: {Seed: 'terra', Ocean: 0.55, Radius: 6371}});
	}, 120000);

	/* Regression: what the shader of a planet is asked of it (its graphs read and copied) at each ask, 700 MB of garbage on the ground. */
	it('asks a planet what its shader is once, one a shader does not do too', function () {
		var asked = 0;
		var planet = {Shader: function () {
			asked++;

			return {Supported: false};
		}};
		var pictures = Elemenx.Service('ScenePictures');

		expect(pictures.Source(planet)).toBe(null);
		expect(pictures.Source(planet)).toBe(null);
		expect(asked).toBe(1);
	});

	it('works the heights and the slopes of a square out as the page does, to a few metres', async function () {
		var square = [2, -0.4, 0.3, 0.1, 24, 2];
		var made = await asked('Heights', renderer, field, square);
		var step = square[3] / (square[4] - 1);
		var worst = 0;
		var slope = 0;
		var flips = 0;
		var i;
		var k;

		for (k = 0; k < made.Side; k++) {
			for (i = 0; i < made.Side; i++) {
				var p = terrain.Face(square[0], square[1] - square[3] / 2 + (i - square[5]) * step, square[2] - square[3] / 2 + (k - square[5]) * step);
				var cpu = field.Planet.Elevation(p);
				var gpu = made.Height[k * made.Side + i];

				worst = Math.max(worst, Math.abs(cpu - gpu));
				slope = Math.max(slope, Math.abs(field.Planet.Slope(p, 0.3) - made.Slope[k * made.Side + i]));

				if ((cpu > 0) !== (gpu > 0))
					flips++;
			}
		}

		expect(worst).toBeLessThan(5);
		expect(slope).toBeLessThan(0.01);
		expect(flips).toBe(0);
	}, 600000);

	it('works the picture of a square out as PatchPicture does: each layer, its lands', async function () {
		var squares = [[4, 0.1, 0, 0.05, 32], [1, 0.3, -0.2, 0.3, 32]];
		var square;
		var gpu;
		var cpu;
		var wrong;
		var j;

		for (square of squares) {
			gpu = await asked('Picture', renderer, field, square);
			cpu = field.Picture(square[0], square[1], square[2], square[3], square[4]);

			expect(gpu.Size).toBe(cpu.Size);

			['Color', 'Normal', 'Use', 'Snow', 'Closed'].forEach(function (key) {
				var made = apart(gpu[key], cpu[key]);

				expect(made.Mean).toBeLessThan(0.5);
				expect(made.Big).toBeLessThan(0.005);
			});

			wrong = 0;

			for (j = 0; j < cpu.Biomes.length; j++) {
				if ((cpu.Biomes[j] === 255 ? '' : cpu.Lands[cpu.Biomes[j]]) !== (gpu.Biomes[j] === 255 ? '' : gpu.Lands[gpu.Biomes[j]]))
					wrong++;
			}

			expect(wrong / cpu.Biomes.length).toBeLessThan(0.005);
		}
	}, 600000);

	/* Contract: a planet of what only the page does (strokes painted on it) is the page's: no shader of it, an error to a picture asked. */
	it('leaves a planet of what a shader does not do to the page, and tells when its programs are made', async function () {
		var painted = terrain.Sphere({Planet: {Seed: 'painted', Ocean: 0.5, Radius: 3000, Paint: [{Type: 'mountains', Points: [[10, 10], [20, 30]]}]}});

		expect(field.Planet.Shader().Supported).toBe(true);
		expect(painted.Planet.Shader().Supported).toBe(false);
		expect(pictures.Source(painted.Planet)).toBe(null);
		expect(pictures.Ready(renderer, painted.Planet)).toBe(false);

		await expect(asked('Picture', renderer, painted, [4, 0, 0, 0.05, 16])).rejects.toThrow(/no shader of the ground/);

		/* Its programs made behind (the tests above drew with them): ready. */
		expect(pictures.Ready(renderer, field.Planet)).toBe(true);
	});

	/*
	 * Regression: the program of the heights wrote two colors (the plate apart), the one of the picture four; ANGLE on D3D11
	 * makes a program behind what is drawn for its first color alone, so it made their shaders again at their first draw,
	 * in the thread of the card that draws all: no frame for 33 s as a ship came down in Orbit. One color out each.
	 */
	it('makes the programs of the heights and of the picture of one color out each', function () {
		expect(pictures.HeightsProgram(renderer, field.Planet).Outputs).toBe(1);
		expect(pictures.PictureProgram(renderer, field.Planet).Outputs).toBe(1);
	});

	/* Contract: a scene draws the pictures of a planet by the card (GroundPictures, true by default) of a body it warmed; false: by the workers alone. */
	it('draws its ground by the card (GroundPictures, true by default) once the programs of a body warmed are made', async function () {
		var ready = null;
		var component = Elemenx.Component(unique('PicturesHost'), {$Template: '<div style="width: 200px; height: 120px"><Scene Paused="true" Quality="low" Background="false" (ready)="Ready"><SceneObject ID="world" Kind="planet" Surface-Type="terran" [surface-planet]="Planet" Radius="6371" /></Scene></div>', Planet: {Seed: 'terra', Ocean: 0.55, Radius: 6371}, Ready: function (space) {
			ready = space;
		}})();
		var engine;
		var world;

		resetDOM();

		document.getElementById('mount').appendChild(component.$Element());

		await waitFor(function () {
			return ready;
		}, 6000);

		engine = ready.Engine();
		world = ready.Scene().Objects.world;

		expect(ready.GroundPictures).toBe(true);
		expect(engine.PicturesReady(world)).toBe(false);

		engine.WarmPictures(world);

		await waitFor(function () {
			return engine.PicturesReady(world);
		}, 300000);

		component.$Destroy();
	}, 600000);
});
