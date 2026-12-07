import { beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';

describe('Contract: SceneCreatures, living things of any kind made of graphs', function () {
	var creatures;

	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneModels', 'service:SceneMannequin', 'service:SceneCreatures', 'service:Blueprints', 'service:ModelBlueprints']);

		creatures = Elemenx.Service('SceneCreatures');
	});

	/* A leg of two bones, straight down, ending in a hoof. */
	var leg = {ID: 'Leg', Kind: 'leg', Lengths: [0.4, 0.4], Radii: [0.06, 0.04, 0.03], Direction: [0.2, -1, 0], End: 'hoof'};

	it('lays a limb out as a pair, a ring or a row, its copies named and its parts with it', function () {
		var toe = {ID: 'Toe', Kind: 'toe', Parent: 'Leg', At: 1, Lengths: [0.05], Radii: [0.02, 0.01]};
		var pair = creatures.Group([leg, toe], 'pair', 1, 0.5);
		var rows = creatures.Group([leg], 'pair', 3, 0, 1);
		var ring = creatures.Group([leg], 'ring', 3, 0.2);
		var row = creatures.Group([leg], 'row', 4, 0, 0.9);

		expect(pair.map(function (chain) {
			return chain.ID + ':' + chain.Parent;
		})).toEqual(['LegLeft:', 'ToeLeft:LegLeft', 'LegRight:', 'ToeRight:LegRight']);
		expect(pair[2].Mirror).toBe(true);
		expect(rows.map(function (chain) {
			return chain.ID + '@' + chain.At;
		})).toEqual(['Leg1Left@0', 'Leg1Right@0', 'Leg2Left@0.5', 'Leg2Right@0.5', 'Leg3Left@1', 'Leg3Right@1']);
		expect(ring.map(function (chain) {
			return chain.Spin;
		})).toEqual([0, 120, 240]);
		expect(row.map(function (chain) {
			return chain.At;
		})).toEqual([0, 0.3, 0.6, 0.9]);
	});

	it('builds a skeleton of a plan: a pair mirrored, a ring round its parent, any number of legs', function () {
		var trunk = {ID: 'Trunk', Kind: 'trunk', Start: [0, 1, 0], Direction: [0, 0, 1], Lengths: [0.5, 0.5], Radii: [0.2, 0.25, 0.2]};
		var pairs = creatures.Group([Object.assign({}, leg, {Parent: 'Trunk', Place: [0.6, -0.5, 0]})], 'pair', 3, 0.1, 0.9);
		var skeleton = creatures.Skeleton({Chains: [trunk].concat(pairs)});
		var end = function (id) {
			return skeleton.Bones.filter(function (bone) {
				return bone.Name === id + 'End';
			})[0].At;
		};

		/* Six legs, each a mirror of the other of its pair, the first behind the last. */
		expect(skeleton.Chains.length).toBe(7);
		[1, 2, 3].forEach(function (k) {
			var left = end('Leg' + k + 'Left');
			var right = end('Leg' + k + 'Right');

			expect(left[0]).toBeGreaterThan(0);
			expect(right[0]).toBeCloseTo(-left[0], 6);
			expect(right[1]).toBeCloseTo(left[1], 6);
			expect(right[2]).toBeCloseTo(left[2], 6);
		});
		expect(end('Leg1Left')[2]).toBeLessThan(end('Leg3Left')[2]);
		expect(skeleton.Bones.every(function (bone, index) {
			return bone.Parent < index;
		})).toBe(true);

		/* Three legs round an upright trunk: their feet as far from it, a third of a turn apart. */
		var upright = {ID: 'Body', Kind: 'trunk', Start: [0, 1, 0], Direction: [0, 1, 0], Lengths: [0.5], Radii: [0.2, 0.2]};
		var tripod = creatures.Skeleton({Chains: [upright].concat(creatures.Group([Object.assign({}, leg, {Parent: 'Body', At: 0, Place: [1, 0, 0], Direction: [1, -1, 0]})], 'ring', 3))});
		var feet = [1, 2, 3].map(function (k) {
			return tripod.Bones.filter(function (bone) {
				return bone.Name === 'Leg' + k + 'End';
			})[0].At;
		});
		var reach = feet.map(function (foot) {
			return Math.hypot(foot[0], foot[2]);
		});

		expect(reach[1]).toBeCloseTo(reach[0], 6);
		expect(reach[2]).toBeCloseTo(reach[0], 6);
		expect(feet[0][0] * feet[1][0] + feet[0][2] * feet[1][2]).toBeCloseTo(reach[0] * reach[0] * Math.cos(Math.PI * 2 / 3), 6);
	});

	it('bends a limb down and sways a body to its side', function () {
		var out = {ID: 'Leg', Kind: 'leg', Start: [0, 1, 0], Direction: [1, 0, 0], Lengths: [0.5, 0.5], Radii: [0.05, 0.05, 0.05], Bends: [0, 90]};
		var snake = {ID: 'Body', Kind: 'trunk', Start: [0, 0.1, 0], Direction: [1, 0, 0], Lengths: [0.5, 0.5], Radii: [0.05, 0.05, 0.05], Sways: [0, 90]};
		var knee = creatures.Skeleton({Chains: [out]}).Bones[2].At;
		var tail = creatures.Skeleton({Chains: [snake]}).Bones[2].At;

		expect(knee[0]).toBeCloseTo(0.5, 6);
		expect(knee[1]).toBeCloseTo(0.5, 6);
		expect(tail[1]).toBeCloseTo(0.1, 6);
		expect(Math.abs(tail[2])).toBeCloseTo(0.5, 6);
	});

	it('runs the graphs of the library: a horse of six legs, a spider of eight, an octopus of a ring of eight', function () {
		var hexapod = creatures.Plan('ElemenxGraphics/creature/hexapod-horse');
		var spider = creatures.Plan('ElemenxGraphics/creature/spider');
		var octopus = creatures.Plan('ElemenxGraphics/creature/octopus');
		var legs = function (plan) {
			return plan.Chains.filter(function (chain) {
				return chain.Kind === 'leg' || chain.Kind === 'tentacle';
			}).length;
		};

		expect(legs(hexapod)).toBe(6);
		expect(legs(spider)).toBe(8);
		expect(legs(octopus)).toBe(8);
		expect(hexapod.Chains.map(function (chain) {
			return chain.ID;
		})).toEqual(expect.arrayContaining(['Trunk', 'Neck', 'Head', 'Tail', 'Leg3Right']));
		expect(creatures.Plan('ElemenxGraphics/creature/human').Chains[0].Humanoid.Height).toBe(1.78);
		expect(function () {
			creatures.Plan('ElemenxGraphics/creature/none');
		}).toThrow('Elemenx SceneCreatures: no graph of a creature ElemenxGraphics/creature/none');
	});

	it('makes a creature an asset: a closed skin on the ground, weighted to its bones, its eyes', function () {
		var asset = creatures.Asset(Object.assign(creatures.Plan('ElemenxGraphics/creature/tripod'), {Detail: 0.02}));
		var body = asset.Meshes[0][0].Geometry;
		var low = Infinity;
		var edges = {};
		var i;

		for (i = 1; i < body.Positions.length; i += 3)
			low = Math.min(low, body.Positions[i]);

		/* Closed: no edge of one triangle alone (a hole); where two sheets pass one cell of the grid, an edge has four. */
		for (i = 0; i < body.Indices.length; i += 3) {
			[[0, 1], [1, 2], [2, 0]].forEach(function (pair) {
				var a = body.Indices[i + pair[0]];
				var b = body.Indices[i + pair[1]];
				var key = a < b ? a + ':' + b : b + ':' + a;

				edges[key] = (edges[key] || 0) + 1;
			});
		}

		expect(low).toBeCloseTo(0, 6);
		expect(Object.keys(edges).every(function (key) {
			return edges[key] % 2 === 0;
		})).toBe(true);
		expect(body.Joints.length).toBe(body.Positions.length / 3 * 4);
		expect(Math.max.apply(null, Array.from(body.Joints))).toBeLessThan(asset.Skins[0].Joints.length);
		expect(asset.Nodes.map(function (node) {
			return node.Name;
		})).toEqual(expect.arrayContaining(['Body', 'Eyes', 'Trunk0', 'Leg1End', 'Leg3End', 'Head0']));
	});

	/* Regression: its blocks Chain and Join took the place of those of models of the same name: every graph of a model broke. */
	it('leaves the blocks of models theirs: a model of Join still made', function () {
		creatures.Plan('ElemenxGraphics/creature/spider');

		expect(Elemenx.Service('ModelBlueprints').Recipe('ElemenxGraphics/models/archer').Parts.length).toBeGreaterThan(3);
	});

	it('makes a person through the graph as SceneMannequin does', function () {
		var plan = creatures.Plan('ElemenxGraphics/creature/human');

		plan.Chains[0].Humanoid.Detail = 0.02;

		var through = creatures.Asset(plan);
		var direct = Elemenx.Service('SceneMannequin').Asset({Height: 1.78, Sex: 0, Build: 0.5, Muscle: 0.5, Detail: 0.02});

		expect(through.Nodes.length).toBe(direct.Nodes.length);
		expect(through.Meshes[0][0].Geometry.Positions.length).toBe(direct.Meshes[0][0].Geometry.Positions.length);
	});
});
