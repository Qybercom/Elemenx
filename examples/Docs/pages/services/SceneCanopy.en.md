<!-- generated -->
# SceneCanopy

SceneCanopy: a ground seen from above, as a picture: its lands' layers (SceneBiomes.Layers: grass, undergrowth, crowns) over its ground, drawn by the card into a texture of a region (metres of a ground, x and z), each texel as large as it is given (the finer, the more of each crown is seen; the coarser, their mean). Where each part of a land grows is the graph of its rule (SceneSower: the library graph of scatter, or its own Graph) made GLSL, its chance of a thing (Random) taken as the part of the things there: the patches of a wood where the very same rule sows its trees.

- Parts(names): the parts of the lands named (their index the land's in a map of lands), each with the graph of where it grows (Presence): {Key, Lands: [{Name, Ground, Layers}], Parts: [{Land, Layer, Rule, Shape, Fill, Height, Radius, Color, Graph}]}, made once for the same names.
- Presence(rule): the graph of where a rule grows and how thick (results Grow, 1 or 0, and Keep, the part of its things that come there of its chance: 1 - Clumps of its clumps in the library graph), of its graph with its Random taken out; a graph that reads Random otherwise, at a chance of a half; null of a rule of no graph to sow by (Under, Fixed).
- Grows(names, land, x, z, place): the parts of each layer there in the page ({Grass, Under, Crowns}, 0 to 1, as the card works them out: of the same graphs), place {Height, Slope, Free (0 to 1: what roads and houses leave), Water}.
- Draw(renderer, target, request): draws a region into a target (RGBA of 8 bits): rgb its color (the root of it: squared when read), a the height of what stands over its ground (64 m 1). request {Lands (names), Origin ([x, z], metres: its corner of the least x and z, the bottom row of the target), Size (metres a side), Place (a texture: height, slope, free, water a texel; null: flat, free, dry), Land (a texture of the index of the land a texel, its red of 0 to 255, or the index of one land), Ground (a texture of the color of the ground under it, or null: the Ground of its land), Out (0 its color; 1 the part of each layer, r grass, g undergrowth, b crowns; 2 how much its crowns hide, its pattern: in r; 3 what stands over its ground alone, to lay over another: rgb its color times how much it hides (the root of it), a that), Packed (a texture of PlanetInputs in the place of Place and Land), Free (a texture of where it grows: its red, Free), Texel (metres a texel, for Size), Rect ([x, y, width, height] texels of the target: that part of it alone, Origin its corner)}.
- Clipmap(renderer, options): rings of such pictures round a point, drawn again only where it moves (see it below); Levels (7) of the clipmaps of a scene, ReadGLSL(levels, out) the GLSL of reading one, OverGLSL(levels) of laying what grows over the ground of a planet (canopyOver) or of a location (canopyLaid).
- PlanetInputs(renderer, planet, frame): what a planet is under a flat place of it, worked out by the card, for a Clipmap.
- SiteWays(site, reach): the same round a site of a flat ground, as a sowing keeps it free (Wild of SceneSower).
- PlanetWays(planet, frame, reach) and Free(renderer, rect, size, shapes): where nothing grows (rivers, highways, settlements, roads), drawn into a mask of a part of a clipmap (Free of Draw: its red where it grows).

The same graphs and numbers as the page, in floats of 32 bits.

## Methods

- `Presence(rule)`
- `Parts(names)`
- `Grows(names, land, x, z, place)`
- `Draw(renderer, target, request)`
- `Clipmap(renderer, options)`
- `ReadGLSL(levels, out)`
- `OverGLSL(levels)`
- `PlanetInputs(renderer, planet, frame)`
- `PlanetWays(planet, frame, reach)`
- `SiteWays(site, reach)`
- `Free(renderer, rect, size, shapes)`

## Tests

- [tells where a rule grows and how thick of its own graph, its chance taken out](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L59) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [works out the part of each layer on the card as the page does](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L90) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [makes the source of the program of its lands once, not for each drawing](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L117) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [draws a wood as its crowns and a steppe as its grass, a coarse texel the mean of the fine ones](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L144) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [draws no picture while the card makes the program of its lands, waiting for nothing](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L218) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [keeps levels of pictures round a point, drawn again only in the strips a move brings, read by a shader](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L249) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [reads its levels aslant and shades crowns where its levels are coarser than a crown](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L348) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [keeps the roads and the settlements of a part free of what grows](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L434) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [works out what a planet is under a place on the card: its heights, its sea and its lands](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L481) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
