<!-- generated -->
# ScenePictures

ScenePictures: the ground of a planet worked out by the card, as ScenePlanet works it out (its graphs made GLSL: the plate, the land, the relief, the valley of a river): for a page only, in a scene; a planet of what a shader does not do (Shader of its ScenePlanet: Supported) is left to ScenePlanet. The numbers are of 32 bits: the same as its own to a few centimetres of height, not to the bit.

- Source(planet): the GLSL of a planet (ScenePlanet planet: Shader()), made once for it: {Text (its relief: planetRaise(p, river, edit, near, centre) gives Raised {Height, Land, Tectonic}; near: a point a few hundred metres from centre, its plate and land of it), Climate (planetClimate(p, height, land): Celsius, Moisture, its wind; planetBiomes: its lands as BiomeOf picks them)}; null when it cannot be.
- Ready(renderer, planet): whether the card draws its pictures now: its programs made behind what is drawn (begun at the first ask; tens of seconds the first time, at once of the cache of the browser after).
- Picture(renderer, field, square, callback, keep, sides): the picture of a square, as PatchPicture makes it (see it below); sides: what a worker found of the page for it (ScenePlanet.PatchSides).
- Heights(renderer, field, square, callback): the heights of a square of a face ([face, u, v, extent, n], margin texels more round it: square[5]) on a grid of (n + 2 margin) a side, worked out by the card and read back: callback(error, {Side, Margin, Height (Float32Array, metres), Slope, Land}).

## Methods

- `Source(planet)`
- `Heights(renderer, field, square, callback)`
- `Ready(renderer, planet)`
- `Picture(renderer, field, square, callback, keep, given)`

## Tests

- [asks a planet what its shader is once, one a shader does not do too](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/ground-pictures.test.js#L56) — `tests/regression/ground-pictures.test.js`
