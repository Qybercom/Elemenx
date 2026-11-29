import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx, resetDOM, unique, waitFor } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';

var owned = [];

/* The bytes of a PNG of one color, made by the page. */
async function png (color, side) {
	var canvas = document.createElement('canvas');
	var context = canvas.getContext('2d');
	var size = side || 64;
	var blob;

	canvas.width = canvas.height = size;
	context.fillStyle = color;

	context.fillRect(0, 0, size, size);

	blob = await new Promise(function (done) {
		canvas.toBlob(done, 'image/png');
	});

	return new Uint8Array(await blob.arrayBuffer());
}

function unpack (gltf, image, size) {
	return new Promise(function (done) {
		gltf.Unpack(image, function (error, picture) {
			done({Error: error, Picture: picture});
		}, size);
	});
}

describe('Contract: Gltf, the pictures of a model unpacked and let go', function () {
	beforeAll(async function () {
		await loadElemenx();

		resetDOM();

		Use(['Scene', 'service:Gltf', 'service:SceneModels', 'service:SceneRoads', 'service:SceneRoadGenerator']);
	});

	afterAll(function () {
		while (owned.length)
			owned.pop().$Destroy();
	});

	it('unpacks a picture of its bytes once for the calls that wait for it, lets go of it, and keeps it in a few pixels', async function () {
		var gltf = Elemenx.Service('Gltf');
		var image = {Data: await png('#ff0000'), Type: 'image/png'};
		var both = await Promise.all([unpack(gltf, image), unpack(gltf, image)]);
		var tiny = gltf.Tiny(image.Picture);

		expect(both[0].Error).toBe(null);
		expect(both[0].Picture.width).toBe(64);
		expect(both[1].Picture).toBe(both[0].Picture);
		expect(image.Picture).toBe(both[0].Picture);
		expect(tiny.Size).toBe(32);
		expect(Array.from(tiny.Data.slice(0, 4))).toEqual([255, 0, 0, 255]);

		expect(gltf.Let(image)).toBe(true);
		expect(image.Picture).toBe(null);
		expect(both[0].Picture.width).toBe(0);
		expect(gltf.Let(image)).toBe(false);

		/* Again of its bytes; one of none cannot be, nor let go of. */
		expect((await unpack(gltf, image)).Picture.width).toBe(64);
		expect((await unpack(gltf, {})).Error.message).toBe('Elemenx Gltf: a picture with no bytes cannot be unpacked');
		expect(gltf.Let({Picture: image.Picture})).toBe(false);
	});

	it('unpacks a picture smaller, its own, once its size is known', async function () {
		var gltf = Elemenx.Service('Gltf');
		var image = {Data: await png('#0000ff'), Type: 'image/png'};
		var whole = (await unpack(gltf, image, 16)).Picture;
		var small;

		/* Of a size not known yet: whole, which tells it. */
		expect(whole.width).toBe(64);
		expect(image.Width).toBe(64);
		expect(image.Height).toBe(64);

		small = (await unpack(gltf, image, 16)).Picture;

		expect(small.width).toBe(16);
		expect(small.height).toBe(16);
		expect(image.Picture).toBe(whole);
		expect((await unpack(gltf, image, 128)).Picture).toBe(whole);

		small.close();

		gltf.Let(image);
	});

	/*
	 * Regression: a scene kept every picture of every model unpacked beside its texture on the card and its bytes: 96
	 * pictures of 1024 square, 350 MB of a page of Orbit; and each texture whole on the card, 500 MB more, of ships seen as a
	 * few pixels. It lets go of one once its texture is made, and makes the texture as large as the model is seen.
	 */
	it('makes the texture of a model as large as it is seen, and lets go of its picture', async function () {
		var models = Elemenx.Service('SceneModels');
		var roads = Elemenx.Service('SceneRoads');
		var asset = roads.Asset([roads.Road(Elemenx.Service('SceneRoadGenerator').Track('pictured', {Length: 400, Corners: 6}).Spec)]);
		var name = unique('pictured');
		var image = {Data: await png('#00ff00', 1024), Type: 'image/png'};
		var ready = null;
		var component = Elemenx.Component(unique('PicturedHost'), {$Template: '<div style="width: 320px; height: 240px"><Scene Paused="true" Quality="low" Labels="false" (ready)="Ready"><SceneObject ID="star" Kind="star" Mass="1"><SceneObject ID="world" Kind="planet" Radius="6371" Mass="1" Distance="1" /></SceneObject></Scene></div>', Ready: function (space) {
			ready = space;
		}})();
		var widths = [];
		var now = performance.now() + 100;
		var texture;

		owned.push(component);

		asset.Images = [image];

		asset.Materials.forEach(function (material) {
			material.ColorMap = {Image: 0};
		});

		models.Define(name, {URL: name, Asset: asset, Fit: false});

		await new Promise(function (done) {
			models.Load(name, done);
		});

		document.getElementById('mount').appendChild(component.$Element());

		await waitFor(function () {
			return ready;
		}, 4000);

		ready.Scene().Loop.Stop();

		texture = ready.Engine().Renderer.Texture;

		/* The textures of pictures of bytes: each picture put into it told. */
		ready.Engine().Renderer.Texture = function (source, options) {
			var made = texture.apply(this, arguments);
			var update = made.Update;

			if (options && options.Srgb && options.Repeat)
				made.Update = function (picture) {
					widths.push(picture.width);

					return update.apply(this, arguments);
				};

			return made;
		};

		ready.Add('ship', {ID: 'body', Name: '', Model: name, Size: 0.02, Parent: 'world', Vehicle: {Kind: 'ship', Around: 'world', From: [0, 0, 3]}});

		function frame () {
			ready.Scene().Rest = 0;

			ready.Engine().Frame(now += 600);
		}

		/* Of a size not known (an asset of code): whole once, then as large as it is seen on 240 pixels, a power of two. */
		await waitFor(function () {
			frame();

			return widths.length >= 2;
		}, 30000);

		expect(widths[0]).toBe(1024);
		expect(widths[1]).toBeGreaterThanOrEqual(64);
		expect(widths[1]).toBeLessThanOrEqual(512);
		expect(Math.log2(widths[1]) % 1).toBe(0);

		/* Let go of a while after, its bytes kept. */
		expect(await waitFor(function () {
			return image.Picture === null;
		}, 30000)).toBe(true);
		expect(image.Data.length).toBeGreaterThan(0);

		/* Seen larger (a narrow view): as large as its picture. */
		ready.Scene().Camera.Fov = 1;

		expect(await waitFor(function () {
			frame();

			return widths[widths.length - 1] === 1024 && widths.length >= 3;
		}, 30000)).toBe(true);
	}, 120000);
});
