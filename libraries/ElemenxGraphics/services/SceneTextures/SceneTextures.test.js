import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadElemenx, resetDOM, unique, waitFor } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';

var owned = [];

/* The pixels of a column of a texture baked (its target read back), as one row of RGBA bytes. */
function column (renderer, made, x) {
	var gl = renderer.GL;
	var data = new Uint8Array(made.Size * 4);

	made.Target.Begin();

	gl.readBuffer(gl.COLOR_ATTACHMENT0);
	gl.readPixels(x, 0, 1, made.Size, gl.RGBA, gl.UNSIGNED_BYTE, data);

	made.Target.End();

	return data;
}

function apart (a, b) {
	var sum = 0;
	var i;

	for (i = 0; i < a.length; i += 4)
		sum += Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]);

	return sum / (a.length / 4);
}

describe('Contract: SceneTextures, textures of materials baked once into tiles with no seam', function () {
	var textures;

	beforeAll(async function () {
		await loadElemenx();

		Use(['service:Renderer', 'service:SceneTextures', 'service:SceneMaterials', 'TextureLab', 'Scene', 'SceneObject']);

		textures = Elemenx.Service('SceneTextures');
	});

	beforeEach(function () {
		resetDOM();
	});

	afterEach(function () {
		while (owned.length) owned.pop().$Destroy();
	});

	it('bakes a recipe into a tile that repeats with no seam, with mipmaps, once for the same params', function () {
		var canvas = document.createElement('canvas');
		var renderer = Elemenx.Service('Renderer').Create(canvas, {Antialias: false});
		var gl = renderer.GL;
		var made;
		var again;
		var edge;
		var inside;

		expect(textures.Names('ground')).toEqual(expect.arrayContaining(['lawn', 'grassy-soil']));
		expect(textures.Names('road')).toEqual(expect.arrayContaining(['asphalt', 'paving', 'dirt']));
		expect(textures.Get('paving').Rows).toBe(true);
		expect(function () {
			textures.Define('broken', {});
		}).toThrow('Elemenx SceneTextures: a texture needs a name and its Code');

		['lawn', 'grassy-soil', 'asphalt', 'paving', 'dirt', 'cliff'].forEach(function (name) {
			made = textures.Bake(renderer, name, {Size: 256});

			expect(gl.getError()).toBe(gl.NO_ERROR);
			expect(made.Size).toBe(256);
			expect(made.Metres).toBe(textures.Get(name).Metres);

			gl.bindTexture(gl.TEXTURE_2D, made.Color.Handle);

			expect(gl.getTexParameter(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S)).toBe(gl.REPEAT);
			expect(gl.getTexParameter(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER)).toBe(gl.LINEAR_MIPMAP_LINEAR);

			/* No seam: the last column goes on into the first as one column into the next inside it. */
			edge = apart(column(renderer, made, made.Size - 1), column(renderer, made, 0));
			inside = (apart(column(renderer, made, 80), column(renderer, made, 81)) + apart(column(renderer, made, 170), column(renderer, made, 171))) / 2;

			expect(edge).toBeLessThan(inside * 1.6 + 2);
		});

		made = textures.Bake(renderer, 'lawn', {Dry: 0.2, Size: 128});
		again = textures.Bake(renderer, 'lawn', {Dry: 0.2, Size: 128});

		expect(again).toBe(made);
		expect(textures.Bake(renderer, 'lawn', {Dry: 0.3, Size: 128})).not.toBe(made);
		expect(textures.Bake(renderer, 'nothing')).toBe(null);
		expect(textures.Source('lawn')).toContain('uniform float p_Dry;');
		expect(textures.Chunk()).toContain('void tex_sample(');

		renderer.Destroy();
	}, 60000);

	/*
	 * Regression: a recipe was baked by one pass of two colors out (its color, its height); ANGLE on D3D11 made its shader
	 * again at its first draw, in the thread of the card that draws all: 0.25 to 0.5 s with no frame a recipe, some 1.7 s
	 * as a ship came down in Orbit. One color out, a pass each; its normals of its height as before.
	 */
	it('bakes a recipe by a program of one color out, its normals of its height', function () {
		var renderer = Elemenx.Service('Renderer').Create(document.createElement('canvas'), {Antialias: false});
		var gl = renderer.GL;
		var made = textures.Bake(renderer, 'cliff', {Size: 64});
		var data = new Uint8Array(64 * 64 * 4);
		var flat = 0;
		var i;

		expect(renderer.Program(Elemenx.Service('Renderer').Shaders.Quad, textures.Source('cliff')).Outputs).toBe(1);
		expect(made.Targets.length).toBe(2);

		made.Targets[1].Begin();

		gl.readPixels(0, 0, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, data);

		made.Targets[1].End();

		/* A cliff is not flat: its normals lean (red and green off the middle), of its height. */
		for (i = 0; i < data.length; i += 4) {
			if (Math.abs(data[i] - 128) < 3 && Math.abs(data[i + 1] - 128) < 3)
				flat++;
		}

		expect(gl.getError()).toBe(gl.NO_ERROR);
		expect(flat / (64 * 64)).toBeLessThan(0.5);

		renderer.Destroy();
	}, 60000);

	/*
	 * Regression: only the last array of tiles was kept and the one before was dropped with its textures still on the card;
	 * two grounds asking in turn (a planet near and a location under a hovering ship) made two arrays a frame, till the
	 * card ran out of memory and lost the context.
	 */
	/* Regression: a tile was drawn at once with a program the card had not made, and the page waited for it 8 to 12 s. */
	it('bakes no tile nor array till its programs are made, then bakes them', async function () {
		var renderer = Elemenx.Service('Renderer').Create(document.createElement('canvas'), {Antialias: false, Patient: true, Patience: 0});
		var made = false;
		var real = renderer.Ready;
		var targets = 0;
		var target = renderer.Target;
		var tile;

		renderer.Ready = function (program) {
			return made && real.call(renderer, program);
		};

		renderer.Target = function () {
			targets++;

			return target.apply(renderer, arguments);
		};

		try {
			expect(textures.Bake(renderer, 'lawn', {Size: 64})).toBe(null);
			expect(textures.Array(renderer, ['lawn', 'grassy-soil'], {lawn: {Size: 64}, 'grassy-soil': {Size: 64}})).toBe(null);
			expect(targets).toBe(0);

			made = true;

			/* Made by the card in the background, or waited for one at a time (Renderer.Ready). */
			await waitFor(function () {
				tile = textures.Bake(renderer, 'lawn', {Size: 64});

				return tile;
			}, 10000);

			expect(tile && tile.Color).toBeTruthy();
			/* Its color, its height (let go once its normals are made) and its normals. */
			expect(targets).toBe(3);
		}
		finally {
			renderer.Destroy();
		}
	});

	it('keeps the arrays of grounds asked in turn, and gives back the textures of one it lets go', function () {
		var canvas = document.createElement('canvas');
		var renderer = Elemenx.Service('Renderer').Create(canvas, {Antialias: false});
		var gl = renderer.GL;
		var deleted = [];
		var remove = gl.deleteTexture;
		var first;
		var second;
		var sets = [['lawn'], ['asphalt'], ['dirt'], ['paving'], ['cliff'], ['grassy-soil'], ['lawn', 'dirt']];

		gl.deleteTexture = function (handle) {
			deleted.push(handle);

			return remove.apply(this, arguments);
		};

		try {
			first = textures.Array(renderer, ['lawn'], {lawn: {Size: 64}});
			second = textures.Array(renderer, ['asphalt'], {asphalt: {Size: 64}});

			/* Asked again in turn: the very same arrays, nothing made again. */
			expect(textures.Array(renderer, ['lawn'], {lawn: {Size: 64}})).toBe(first);
			expect(textures.Array(renderer, ['asphalt'], {asphalt: {Size: 64}})).toBe(second);
			expect(deleted).not.toContain(first.Color.Handle);
			expect(deleted).not.toContain(second.Color.Handle);

			/* More sets than are kept: the oldest goes, its two textures given back. */
			sets.slice(2).forEach(function (names) {
				var params = {};

				names.forEach(function (name) {
					params[name] = {Size: 64};
				});

				textures.Array(renderer, names, params);
			});

			expect(deleted).toEqual(expect.arrayContaining([first.Color.Handle, first.Surface.Handle]));
			expect(deleted).not.toContain(second.Color.Handle);
			expect(gl.getError()).toBe(gl.NO_ERROR);
		}
		finally {
			gl.deleteTexture = remove;

			renderer.Destroy();
		}
	}, 60000);

	/*
	 * Regression: each tile of a ground was on the card twice (its targets and the array) and 1024 across seen from hundreds
	 * of metres: 170 MB of the card of a page of Orbit over a location. A tile of a size of its own is let go of once in its
	 * array, the array of the same materials at another size takes the place of the one before; a tile of the size of its
	 * recipe (the one models draw) stays.
	 */
	it('lets go of the tiles of a size of their own once in their array, and of the array of the same materials at another size', function () {
		var canvas = document.createElement('canvas');
		var renderer = Elemenx.Service('Renderer').Create(canvas, {Antialias: false});
		var gl = renderer.GL;
		var deleted = [];
		var remove = gl.deleteTexture;
		var whole = textures.Get('dirt').Size;
		var model;
		var small;
		var larger;

		gl.deleteTexture = function (handle) {
			deleted.push(handle);

			return remove.apply(this, arguments);
		};

		try {
			expect(textures.Keyed('dirt', {Size: 64}).Slot).toBe('dirt@64');
			expect(textures.Keyed('dirt', {}).Slot).toBe('dirt');
			expect(textures.Keyed('dirt', {}).Size).toBe(whole);
			expect(textures.Keyed('nothing', {})).toBe(null);

			/* The tile a model draws, of the size of its recipe. */
			model = textures.Bake(renderer, 'dirt');
			small = textures.Array(renderer, ['dirt', 'lawn'], {dirt: {Size: 64}, lawn: {Size: 64}});

			gl.bindTexture(gl.TEXTURE_2D_ARRAY, small.Color.Handle);

			expect(gl.getTexParameter(gl.TEXTURE_2D_ARRAY, gl.TEXTURE_IMMUTABLE_LEVELS)).toBe(7);

			/* Its tiles of 64 let go of; the one of the model kept, the same tile asked again. */
			expect(textures.Baked.get(renderer)['dirt@64']).toBe(undefined);
			expect(textures.Baked.get(renderer)['lawn@64']).toBe(undefined);
			expect(textures.Bake(renderer, 'dirt')).toBe(model);
			expect(deleted).not.toContain(model.Color.Handle);

			/* One of the size of its recipe no model asked for: let go of too, once in its array. */
			textures.Array(renderer, ['paving'], {});

			expect(textures.Baked.get(renderer).paving).toBe(undefined);

			/* Asked again: the same array, nothing baked. */
			expect(textures.Array(renderer, ['dirt', 'lawn'], {dirt: {Size: 64}, lawn: {Size: 64}})).toBe(small);

			/* Seen nearer: an array of 256 in its place, the one of 64 given back. */
			larger = textures.Array(renderer, ['dirt', 'lawn'], {dirt: {Size: 256}, lawn: {Size: 256}});

			expect(larger).not.toBe(small);
			expect(deleted).toEqual(expect.arrayContaining([small.Color.Handle, small.Surface.Handle]));
			expect(textures.Array(renderer, ['dirt', 'lawn'], {dirt: {Size: 256}, lawn: {Size: 256}})).toBe(larger);

			/* Let drops one tile, Forget all the sizes of a name. */
			textures.Bake(renderer, 'dirt', {Size: 128});
			textures.Forget(renderer, 'dirt');

			expect(textures.Baked.get(renderer).dirt).toBe(undefined);
			expect(textures.Baked.get(renderer)['dirt@128']).toBe(undefined);
			expect(deleted).toContain(model.Color.Handle);

			textures.Bake(renderer, 'lawn', {Size: 128});
			textures.Let(renderer, 'lawn@128');

			expect(textures.Baked.get(renderer)['lawn@128']).toBe(undefined);
			expect(gl.getError()).toBe(gl.NO_ERROR);
		}
		finally {
			gl.deleteTexture = remove;

			renderer.Destroy();
		}
	}, 60000);

	/*
	 * Regression: from a few kilometres the ground of a planet was grains of salt: where a pixel covers many tiles, each
	 * pixel read the tile its own way (a hexagon turned its own way) and patches of a few metres changed from pixel to pixel.
	 * Now the tile as it is there, and what is finer than a pixel its mean: the same color from pixel to pixel; the noises
	 * of the materials (enx_mnf, enx_mff) their mean, 0.5, where they are finer than two pixels.
	 */
	it('reads a tile the same from pixel to pixel where a pixel covers many tiles, and noises finer than a pixel as their mean', function () {
		var canvas = document.createElement('canvas');
		var renderer = Elemenx.Service('Renderer').Create(canvas, {Antialias: false});
		var gl = renderer.GL;
		var head = '#version 300 es\nprecision highp float;\n';
		var quad = renderer.Mesh({Positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], Indices: [0, 1, 2, 0, 2, 3]});
		var made = textures.Bake(renderer, 'lawn', {Size: 256});
		var data = new Uint8Array(64 * 64 * 4);
		var program;
		var step = 0;
		var worst = 0;
		var i;

		function far (metres) {
			program = renderer.Program(Elemenx.Service('Renderer').Shaders.Quad, head + textures.Chunk() + '\nuniform sampler2D uColor;\nuniform sampler2D uSurface;\nin vec2 vQuad;\nout vec4 outColor;\nvoid main() {\n\tvec3 a;\n\tfloat r;\n\tvec3 n;\n\tfloat h;\n\tfloat l;\n\ttex_sample(uColor, uSurface, vQuad * ' + metres.toFixed(1) + ', ' + made.Metres.toFixed(4) + ', 1.0, a, r, n, h, l);\n\toutColor = vec4(pow(a, vec3(1.0 / 2.2)), 1.0);\n}');

			renderer.Resize(64, 64, 1);
			renderer.Draw(quad, program, {uColor: made.Color, uSurface: made.Surface}, {Depth: false, Cull: 'none'});

			gl.readPixels(0, 0, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, data);

			step = 0;

			for (i = 4; i < data.length; i += 4)
				step += (i / 4) % 64 ? Math.abs(data[i] - data[i - 4]) + Math.abs(data[i + 1] - data[i - 3]) + Math.abs(data[i + 2] - data[i - 2]) : 0;

			return step / (63 * 64);
		}

		/* A pixel of 16 m (twenty tiles of lawn): the same from pixel to pixel; a pixel of 2 cm, the tile itself, other. */
		expect(far(500)).toBeLessThan(1.5);
		expect(far(0.6)).toBeGreaterThan(far(500) + 1);
		expect(gl.getError()).toBe(gl.NO_ERROR);

		program = renderer.Program(Elemenx.Service('Renderer').Shaders.Quad, head + Elemenx.Service('SceneMaterials').Helpers + '\nin vec2 vQuad;\nout vec4 outColor;\nvoid main() {\n\toutColor = vec4(enx_mff(vQuad * 50.0, 5, 10.0), enx_mnf(vQuad * 50.0, 10.0), abs(enx_mff(vQuad * 3.0, 4, 0.0) - enx_mf(vQuad * 3.0, 4)) * 10.0, 1.0);\n}');

		renderer.Draw(quad, program, {}, {Depth: false, Cull: 'none'});

		gl.readPixels(0, 0, 64, 64, gl.RGBA, gl.UNSIGNED_BYTE, data);

		for (i = 0; i < data.length; i += 4)
			worst = Math.max(worst, Math.abs(data[i] - 128), Math.abs(data[i + 1] - 128), data[i + 2]);

		expect(worst).toBeLessThanOrEqual(2);

		renderer.Destroy();
	}, 60000);

	it('shows a texture in TextureLab as a tile or a ground, a slider for each param, and tells change', async function () {
		var told = [];
		var component = Elemenx.Component(unique('LabHost'), {$Template: '<div style="width: 640px; height: 360px"><TextureLab #Lab Texture="grassy-soil" View="tile" (change)="Changed" /></div>', Changed: function (event) {
			told.push(event);
		}})();
		var lab;
		var slider;

		owned.push(component);

		document.getElementById('mount').appendChild(component.$Element());

		await waitFor(function () {
			lab = component.$Ref('Lab', true);

			return lab && lab.Own().Renderer;
		}, 8000);

		expect(lab.Sliders().map(function (one) {
			return one.Key;
		})).toEqual(['Cover', 'Weeds', 'Pebbles']);
		expect(lab.Picture()).toMatch(/^data:image\/png;base64,/);

		/* Its sliders are Sliders of ElemenxUI: the first of its params is Cover. */
		slider = Elemenx.Instance(lab.$Element().querySelector('.elemenx-texture-lab-panel .elemenx-slider'));

		slider.Set(0, 0.2, true);

		expect(told[told.length - 1]).toEqual({Texture: 'grassy-soil', Params: {Cover: 0.2, Weeds: 0.5, Pebbles: 0.4}});

		lab.View = 'ground';

		expect(lab.Picture()).toMatch(/^data:image\/png;base64,/);
		expect(lab.Own().Renderer.GL.getError()).toBe(0);
	});

	/*
	 * A ground draws its materials of a texture with their tiles baked: the layers of two textures, each material its own
	 * layer, seen from over it on what is level and from its side on a slope.
	 */
	it('draws the materials of a ground that name a texture with their tiles, a layer each, bound to its land', async function () {
		var materials = Elemenx.Service('SceneMaterials');
		var ready = null;
		var component = Elemenx.Component(unique('LandHost'), {$Template: '<div style="width: 320px; height: 200px"><Scene Paused="true" Quality="low" Labels="false" (ready)="Ready">' +
			'<SceneObject ID="land" Kind="ground" Size="100" Height="2" Water="0" Seed="lawn" />' +
		'</Scene></div>', Ready: function (space) {
			ready = space;
		}})();
		var bound = [];
		var draw;
		var renderer;
		var i;

		expect(materials.Get('lawn').Texture).toBe('lawn');
		expect(materials.Get('asphalt').Texture).toBe('asphalt');
		/* Earth and the face of a cliff are the last layers of any ground: what is fairly steep and what is steep have them. */
		expect(materials.Textured(['soil', 'lawn', 'asphalt', 'lawn'])).toEqual(['lawn', 'asphalt', 'dirt', 'cliff', 'cave-rock']);
		expect(materials.Land(['soil', 'lawn'])).toContain('landCliff(2.0, 3.0000, 1.0, 2.0000, place, color, height);');
		expect(materials.Land(['soil', 'lawn'])).toContain('landTexture(0.0, 0.8000, 1.0, place, c, h, lit);');
		/* Paving, laid in rows, is sampled as it is. */
		expect(materials.Land(['paving'])).toContain('landTexture(0.0, 1.0000, -1.0, place, c, h, lit);');
		/* The steepness of the triangle too, where it is steeper than its corners say (a wall of a cliff). */
		expect(materials.Land(['lawn'])).toContain('landSlope = landSteeper(place);');
		expect(materials.Land(['soil', 'rock'])).not.toContain('landTexture(0');
		/* Regression: brown scree over the snow by the rim of a model (a low pass): cliff and scree only where its corners have no snow. */
		expect(materials.Land(['soil', 'rock', 'snow'])).toContain('float snowed = clamp(o2, 0.0, 1.0);');
		expect(materials.Land(['soil', 'rock', 'snow']).indexOf('vec3 bare = color;')).toBeLessThan(materials.Land(['soil', 'rock', 'snow']).indexOf('\tlandCliff('));
		expect(materials.Land(['soil', 'rock', 'snow'])).toContain('color = mix(color, bare, snowed);');
		expect(materials.Land(['soil', 'lawn'])).not.toContain('snowed');
		expect(materials.LandTexture).toContain('place.zy');
		/* The wear of years, larger than a tile (cracks, patches), on the asphalt of a road only: by its place on the road. */
		expect(materials.Surface('asphalt', true)).toContain('roadWear(q, length(fwidth(q)), color, r, h);');
		expect(materials.Surface('asphalt')).not.toContain('roadWear(q');
		expect(materials.Surface('paving', true)).not.toContain('roadWear(q');

		owned.push(component);

		document.getElementById('mount').appendChild(component.$Element());

		await waitFor(function () {
			return ready;
		}, 4000);

		ready.Scene().Loop.Stop();

		renderer = ready.Engine().Renderer;
		draw = renderer.Draw;
		renderer.Draw = function (mesh, program, values) {
			if (values && values.uLandColor)
				bound.push(values.uLandColor);

			return draw.apply(this, arguments);
		};

		try {
			/* The program of the land made by the card in the background, none waited for on a shown canvas (some 30 s here). */
			await waitFor(function () {
				ready.Scene().Rest = 0;

				ready.Engine().Frame(performance.now() + 100 + bound.length);

				return bound.length > 0;
			}, 60000);

			for (i = 0; i < 2; i++)
				ready.Engine().Frame(performance.now() + 200 + i);
		}
		finally {
			renderer.Draw = draw;
		}

		expect(ready.Scene().Ground.Field.Materials).toContain('lawn');
		expect(bound[0].Handle).toBeTruthy();
		expect(renderer.GL.getError()).toBe(renderer.GL.NO_ERROR);
	}, 90000);
});
