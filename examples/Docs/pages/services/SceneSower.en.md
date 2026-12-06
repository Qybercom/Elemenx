<!-- generated -->
# SceneSower

SceneSower: what the Scatter of a Scene sows in a square of a ground, worked out off the main thread (Work(): the workers of Workers.Pool) or in the page, the same things for the same seed either way.

- Sow(job) sows squares of a ground by its rules: job {Squares ([{X, Z}]), Context (what they share: itself, or the name a worker keeps it under by Share of Workers)}; a job without a Context is its context too. A context is {Key (of the ground and the rules: a worker makes the field once for it), Options (of the field of the ground, SceneTerrainGenerator.Flat), Roads (painted on it), Kept (the cells of 4 by 4 where a house of a village stands: ['x:z']), Rules (of Scatter, of a biome, of a sketch: Shapes, Density, Size, MinHeight, MaxHeight, MaxSlope, Cover, Patch, Clumps, Seed, Passability, Blocks, Reach, Grid, Area, Line, Rows, Spacing, Gap, Way, Fit, Gates ([{X, Z, Radius}]: a line is open there), Fixed ([{X, Z, Turn, Model, Variant, Size (metres) or Scale (of its own size)}]), Biome (the land of a ground of lands by their climate it grows in), Under (floor or ceiling: on the floor or the roof of a cave under the ground of a volume, Under(field, place, ceiling), none under the sky), Source (of a graph, below), Parameters (of its graph)), Free ({Areas, Lines}: where the sketch keeps the ground free; Wild {Areas, Lines}: where what grows wild does not, a rule of a land: Biome), Models ({name: {Size, Keys (the Key of SceneModels.Make of each of 16 variants)}}), Size (of a square, 48), Surface (the top of a model laid into the ground, Surfaced: what grows there stands on it), and in the page Field (the field itself, not made again)}. It gives {Squares: [{X, Z, Lists ({key: {Places, Extra (Float32Array, four numbers a thing), Count, Reach}}), Center}], Blocked (the cells of 2 by 2 what was sown stops the way through), Things}.
- A rule of a graph: Graph, a generator of Blueprints that tells where a thing grows and how, in place of MinHeight, MaxHeight, MaxSlope, Cover and Clumps. Inputs X, Z, Height, Slope, Moisture, Temperature (of the climate of the ground), Random and Other (numbers of 0 to 1 of the place); results Grow (true, or a number over 0.5), Size (in sizes of its model), Turn (radians), Shape (the index of one of its Shapes), each left to the rule when it is not there. Compile(rules), in the page, makes each graph JavaScript (Source) for a worker; LibraryScatter(rule) the graph of a rule as it is sown with none, the very same things: what an editor starts from; LibraryValues(rule) the numbers it is filled with (the source of a rule of none kept by them: made once for the same numbers).
- Work(): the pool of its workers, made once.

The same functions run in Node: they read no page.

## Methods

- `Work()`
- `Compile(rules)`
- `LibraryScatter(rule)`
- `LibraryValues(rule)`
- `Under(field, place, ceiling)`
- `Sow(job)`

## Tests

- [keeps the grounds of the last keys asked, a job of a key asked before taking its ground as it was](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js#L61) — `libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js`
- [sows on the top of a model laid into the ground where it covers it, on the ground past it; a Fixed thing by its Scale](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js#L77) — `libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js`
- [sows by the rules: the things of each model in their squares, none where the sketch keeps the ground free, the way stopped where they stand](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js#L119) — `libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js`
- [keeps what grows wild off the ground Wild keeps free, what a sketch places there all the same](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js#L161) — `libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js`
- [keeps the lands of the places it sowed no more than twenty thousand, the same land of a place kept or not](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js#L177) — `libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js`
- [sows a rule Under on the floor and the roof of a tunnel under a hill, none on the hill over it nor under the sky](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js#L202) — `libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js`
- [sets a tree a little into the ground where it slopes, as far as its roots reach; level ground and a line as they were](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js#L244) — `libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js`
- [sows the same things in a worker as in the page, the field made there of its options, the context shared once](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js#L270) — `libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js`
- [sows the rules of a land by its climate only in that land, mingled where lands meet, the same in a worker](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js#L291) — `libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js`
- [sows a rule of a graph: its library graph the very same things as the rule, a graph of its own its sizes, turns and shapes, in a worker too](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js#L345) — `libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js`
- [sows a rule of no graph by its library graph only: Compile gives it its code, Chance has no tests of its own](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js#L414) — `libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js`
- [keeps the whole of a large thing off a road, not only its place](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js#L482) — `libraries/ElemenxGraphics/services/SceneSower/SceneSower.test.js`

+6 more in the same files
