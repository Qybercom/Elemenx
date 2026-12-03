import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadElemenx, resetDOM, unique, waitFor } from '../setup.js';
import { Use } from '../library.js';

var owned = [];

async function mount () {
	var ready = null;
	var component = Elemenx.Component(unique('ClusterHost'), {$Template: '<div style="width: 320px; height: 240px"><Scene Quality="low" Labels="false" (ready)="Ready">' +
		'<SceneObject ID="land" Kind="ground" Size="3000" Height="2" Water="0" Seed="clusters" />' +
		'<SceneObject ID="day" Kind="sun" Time="12" Latitude="45" />' +
	'</Scene></div>', Ready: function (space) {
		ready = space;
	}})();

	owned.push(component);

	document.getElementById('mount').appendChild(component.$Element());

	await waitFor(function () {
		return ready;
	}, 4000);

	ready.Scene().Loop.Stop();

	return ready;
}

describe('Contract: a large model that stands alone drawn by its clusters (SceneClusters, as Nanite)', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['Scene', 'SceneObject']);
	});

	beforeEach(function () {
		resetDOM();
	});

	afterEach(function () {
		while (owned.length) owned.pop().$Destroy();
	});

	/*
	 * A tower of thousands of faces, alone: near it is drawn at its finest, far at a coarser level of its clusters, fewer
	 * triangles; Clusters false, as it is.
	 */
	it('draws a tower near at its finest and far coarser, by its clusters', async function () {
		var scene = await mount();
		var engine = scene.Engine();
		var inner = scene.Scene();
		var now = performance.now() + 100;
		var made = Elemenx.Service('SceneBuildingGenerator').Define('cluster-tower', {Class: 'skyscraper', Seed: 'clusters'});

		function frames (count) {
			for (var i = 0; i < count; i++) {
				inner.Rest = 0;

				engine.Frame(now += 33);
			}
		}

		/* The lists of the tower drawn by their clusters, and the triangles of their meshes now. */
		function tower () {
			var lists = inner.StillLists || {};
			var names = Object.keys(lists).filter(function (name) {
				return lists[name].Clustered;
			});

			return {Lists: names.length, Level: Math.max.apply(null, [0].concat(names.map(function (name) {
				return lists[name].Clustered.Level;
			}))), Clusters: names.reduce(function (sum, name) {
				return sum + lists[name].Clustered.Clusters;
			}, 0)};
		}

		frames(3);

		scene.Add('thing', {ID: 'tower', Model: 'cluster-tower', X: 0, Y: 0, Size: made.Height});
		scene.SetViewpoint({Target: [0, made.Height / 2, 0], Yaw: 0.6, Pitch: 0.2, Distance: made.Height * 1.2});

		await waitFor(function () {
			frames(2);

			return tower().Lists > 0;
		}, 60000);

		frames(3);

		var near = tower();

		scene.SetViewpoint({Target: [0, made.Height / 2, 0], Yaw: 0.6, Pitch: 0.2, Distance: 1400});

		frames(6);

		var far = tower();

		expect(near.Lists).toBeGreaterThan(0);
		expect(far.Level).toBeGreaterThan(near.Level);
		expect(far.Clusters).toBeLessThan(near.Clusters);
	}, 120000);

	/*
	 * Regression: the lists of what stands still are made again as each road of a landing is made; each time the mesh of
	 * the clusters of every large model was made again, and what stood still no more (a road of another key) was kept on
	 * the card as long as the scene: the process of the card a gigabyte more. Made again, its mesh is kept; gone, let go.
	 */
	it('keeps the mesh of its clusters as what stands still is gathered again, and lets go of it when it is gone', async function () {
		var scene = await mount();
		var engine = scene.Engine();
		var inner = scene.Scene();
		var now = performance.now() + 100;
		var made = Elemenx.Service('SceneBuildingGenerator').Define('cluster-kept', {Class: 'skyscraper', Seed: 'kept'});
		var gl = document.querySelector('#mount canvas').getContext('webgl2');
		var deleted = 0;
		var drop = gl.deleteBuffer;
		var i;

		function frames (count) {
			for (var n = 0; n < count; n++) {
				inner.Rest = 0;

				engine.Frame(now += 33);
			}
		}

		function clustered () {
			var lists = inner.StillLists || {};

			return Object.keys(lists).filter(function (name) {
				return lists[name].Clustered;
			}).length;
		}

		frames(3);

		scene.Add('thing', {ID: 'kept', Model: 'cluster-kept', X: 0, Y: 0, Size: made.Height});
		scene.SetViewpoint({Target: [0, made.Height / 2, 0], Yaw: 0.6, Pitch: 0.2, Distance: made.Height * 1.2});

		await waitFor(function () {
			frames(2);

			return clustered() > 0;
		}, 60000);

		frames(3);

		/* The buffers let go, but for the triangles its clusters choose again (Triangles: its indices alone). */
		gl.deleteBuffer = function (buffer) {
			if (new Error().stack.indexOf('Triangles') === -1)
				deleted++;

			return drop.call(gl, buffer);
		};

		try {
			for (i = 0; i < 5; i++) {
				inner.StillLists = null;

				frames(2);
			}

			expect(clustered()).toBeGreaterThan(0);
			expect(deleted).toBe(0);

			scene.Remove('kept');

			frames(3);

			expect(clustered()).toBe(0);
			expect(deleted).toBeGreaterThan(0);
		}
		finally {
			gl.deleteBuffer = drop;
		}
	}, 120000);

	/*
	 * Regression: each road of a landing made by a worker made what stands still again as it came, hundreds of times. Asked
	 * within StillEvery frames, it is made again once, and made again it is.
	 */
	it('makes what stands still again once for all asked within a few frames', async function () {
		var scene = await mount();
		var engine = scene.Engine();
		var inner = scene.Scene();
		var now = performance.now() + 100;
		var made = [];
		var i;

		function frame () {
			inner.Rest = 0;

			engine.Frame(now += 33);

			if (made[made.length - 1] !== inner.StillLists)
				made.push(inner.StillLists);
		}

		for (i = 0; i < engine.StillEvery + 2; i++)
			frame();

		made = [inner.StillLists];

		for (i = 0; i < engine.StillEvery * 3; i++) {
			engine.StillLater();

			frame();
		}

		/* Asked each frame: made again once in StillEvery frames at most. */
		expect(made.length - 1).toBeGreaterThan(0);
		expect(made.length - 1).toBeLessThanOrEqual(4);

		made = [inner.StillLists];

		engine.StillLater();

		for (i = 0; i <= engine.StillEvery; i++)
			frame();

		expect(made.length - 1).toBe(1);
	}, 120000);
});
