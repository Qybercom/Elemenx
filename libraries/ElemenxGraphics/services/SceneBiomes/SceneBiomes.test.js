import { beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';

var biomes;

describe('Contract: SceneBiomes, the lands of a game', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneBiomes', 'service:SceneFlora', 'service:SceneModels', 'service:SceneTerrainGenerator', 'service:Meshes', 'service:Noise', 'service:Math', 'service:Random', 'service:Workers']);

		biomes = Elemenx.Service('SceneBiomes');
	});

	/*
	 * A land seen from above is its ground under layers: its grass, its undergrowth and the crowns of its trees, each of its
	 * shapes in the layer of its height (or of its rule's Layer), as thick as its rules sow them, of the leaves of its species.
	 */
	it('gives a land as layers over its ground: grass, undergrowth and crowns, by the heights of what grows on it', function () {
		var rainforest = biomes.Layers('rainforest');
		var oak = Elemenx.Service('SceneFlora').Far('oak');
		var desert = biomes.Layers('desert');
		var crowns = rainforest.Crowns;
		var oaks = crowns.Parts.filter(function (part) {
			return part.Shape === 'oak';
		})[0];

		expect(rainforest.Ground).toEqual([0.1, 0.26, 0.09]);

		/* Its oaks of a Size of 1.2 to 2.2: some 30 m high, crowns of 14 m, all but hiding where they grow. */
		expect(oaks.Seed).toBe('land-rainforest-0');
		expect(oaks.Share).toBeCloseTo(2 / 3, 6);
		expect(oaks.Cover).toBe(0.9);
		expect(oaks.Height).toBeCloseTo(oak.Height * 1.7, 6);
		expect(oaks.Radius).toBeCloseTo(oak.Width * oak.Height * 1.7, 6);
		expect(oaks.Fill).toBeGreaterThan(0.99);
		expect(oaks.Color).toEqual(oak.Color.slice(0, 3));
		expect(crowns.Parts.map(function (part) {
			return part.Shape;
		}).sort()).toEqual(['oak', 'palm', 'palm']);
		expect(crowns.Cover).toBeGreaterThan(0.85);
		expect(crowns.Height).toBeGreaterThan(8);
		expect(crowns.Color[1]).toBeGreaterThan(crowns.Color[0]);

		/* Its palms of either rule among the crowns (some 12 m high), its bushes under them; its mushrooms and its blades the grass, those of no color. */
		expect(rainforest.Under.Parts.map(function (part) {
			return part.Shape;
		})).toContain('bush');
		expect(rainforest.Under.Height).toBeGreaterThan(1);
		expect(rainforest.Under.Height).toBeLessThan(8);
		expect(rainforest.Grass.Parts.map(function (part) {
			return part.Shape;
		}).sort()).toEqual(['grass', 'mushroom']);
		expect(rainforest.Grass.Parts.filter(function (part) {
			return part.Shape === 'mushroom';
		})[0].Color).toBe(null);
		expect(rainforest.Grass.Color).toEqual([0x2f / 255, 0x6a / 255, 0x24 / 255]);

		/* A desert: few things, thin layers, no rock among them. */
		expect(desert.Crowns.Cover).toBeLessThan(crowns.Cover);
		[desert.Grass, desert.Under, desert.Crowns].forEach(function (layer) {
			layer.Parts.forEach(function (part) {
				expect(['rock', 'boulder']).not.toContain(part.Shape);
			});
		});

		/* A rule's Layer puts all of it there; a land of its own, by its name given. */
		var own = biomes.Layers({Ground: {Low: '#336633'}, Scatter: [{Shapes: ['oak'], Density: 1, Layer: 'under'}, {Shapes: ['oak'], Density: 1, Under: 'floor'}]}, 'grove');

		expect(own.Ground).toEqual([0.2, 0.4, 0.2]);
		expect(own.Crowns.Parts).toEqual([]);
		expect(own.Crowns.Cover).toBe(0);
		expect(own.Under.Parts.length).toBe(1);
		expect(own.Under.Parts[0].Seed).toBe('land-grove-0');
		expect(biomes.Layers('no-such-land')).toBe(null);
	});
});
