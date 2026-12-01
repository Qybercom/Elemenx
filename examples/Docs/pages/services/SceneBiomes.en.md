<!-- generated -->
# SceneBiomes

The lands of a game: what a ground looks like and what grows on it, and the places people made on it.

- Names(), Has(name), Get(name), Define(name, biome): a biome is {Ground: {Sand, Low, High, Rock, Snow, Deep, Road} ([r, g, b], 0 to 1, each by what it is the color of; the others stay the ones of the ground; Materials: {the same parts: the material of SceneMaterials each is made of}), Scatter: [rules of the trait Scatter], Grass: {rule of the trait Grass, or null}, Climate: where it is on a ground of lands by their climate (Biomes of SceneTerrainGenerator.Flat): {Height, Moisture, Temperature}, or a list of them, each a range [from, to] (null: no end; Height in parts of the top of the ground, the others 0 to 1)}. temperate, taiga, tundra, desert, savanna, swamp (their climates hold every one, none twice), alien (none: it is a land of its own); the lands of the worlds where nothing lives, none of grass or woods (scorched-, hydrocarbon-, dust-, frozen-, barren- plains and highlands, dunes and shores, ridges, maria: what Scene gives a ground of the kind of world of its air, Envelope Habitat); data of the resources (resources/biomes, ElemenxGraphics/biomes/<name>): an Application gives one of that name in its place.
- Layers(biome, name): a land as it looks from above, layers over its ground: {Ground, Grass, Under, Crowns}, each layer {Cover, Color, Height, Radius, Parts}; each shape of its Scatter (its grass too) in the layer of its height (under 1 m grass, under 8 m undergrowth, crowns over that; a rule's Layer: grass, under, crowns), as thick as its rule sows it, of the leaves of its species (SceneFlora). What a picture of it from far is made of.
- Check(list, field): whether lands by their climate cover a ground and its heights as they should: the gaps of their climates in each band of heights, lands the ground never reaches, lands it never has, the part of it of no land.
- Village(field, {X, Y, Houses, Radius, Seed, Shapes, Graph}) lays out a village on a ground (SceneTerrainGenerator.Flat), a graph of a layout (LayoutBlueprints; blueprints/layout/village, else Graph): {Objects (specs for Scene.Add), Roads ([[x, z]...], one way to each house and one out of it), Center}. It keeps to what is level and dry, and moves to the nearest such place when its own is not.

The same functions run in Node: they read no page.

## Methods

- `Names()`
- `Has(name)`
- `Get(name)`
- `Define(name, biome)`
- `Layers(biome, name)`
- `Check(list, field)`
- `Village(field, options)`

## Example

```example
<pre class="elemenx-code" style="white-space: pre-wrap;">{{Text}}</pre>
<script>
({
	Text: '',

	$OnCreate: function () {
		var biomes = this.$Service('SceneBiomes');
		var field = this.$Service('SceneTerrainGenerator').Flat({Size: 400, Height: 30, Water: 0.3, Seed: 'docs'});
		var village = biomes.Village(field, {X: 20, Y: 20, Houses: 6, Seed: 'docs'});

		this.Text = 'Lands: ' + biomes.Names().join(', ') + '\n\nA village: ' + village.Objects.map(function (house) {
			return house.Kind + ' at ' + house.X + ', ' + house.Y;
		}).join('; ') + '\nRoads: ' + village.Roads.length;
	}
})
</script>
```

## Tests

- [gives a land as layers over its ground: grass, undergrowth and crowns, by the heights of what grows on it](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneBiomes/SceneBiomes.test.js#L20) — `libraries/ElemenxGraphics/services/SceneBiomes/SceneBiomes.test.js`
- [reads the lands of their resources, in their order](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/blueprints.test.js#L1019) — `tests/regression/blueprints.test.js`
- [lays a village on a ground as the code did](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/layout-graphs.test.js#L81) — `tests/regression/layout-graphs.test.js`
- [makes the provider only as a name of it is wanted, in the Application that wants it](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-provides.test.js#L47) — `tests/regression/library-provides.test.js`
- [makes the providers for a list, and none for a name no one declares](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-provides.test.js#L62) — `tests/regression/library-provides.test.js`
- [draws the grounds of the cells round a location, one ground with its own, and going over the outline takes the one beside as it is](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene-landing.test.js#L765) — `tests/regression/library-scene-landing.test.js`
- [draws the far ground of a body of no air in depths of its own, lit and coloured as the location, no weather over it](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene-landing.test.js#L1062) — `tests/regression/library-scene-landing.test.js`
- [takes the air round an eye and the lands of a ground of the envelope of a body, the Earth as it was](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L1059) — `tests/regression/library-scene.test.js`
- [makes a whole land of one biome of its World, and a village with its roads that nothing grows on](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L13240) — `tests/regression/library-scene.test.js`
- [lays out the same village of the same seed, on what is level and dry, moved there if it must](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L14536) — `tests/regression/library-scene.test.js`
- [takes the lands of an application](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L14569) — `tests/regression/library-scene.test.js`
- [gives the very numbers it gave, in a range too, the same in each Service that had its own](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Random/Random.test.js#L27) — `libraries/ElemenxCommon/services/Random/Random.test.js`

+3 more in the same files
