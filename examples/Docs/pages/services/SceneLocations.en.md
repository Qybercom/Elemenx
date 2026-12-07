<!-- generated -->
# SceneLocations

SceneLocations: the locations of a planet of ScenePlanet, each a cell of its surface (ScenePlanet.CellAt) that a scene shows in detail, its neighbours beside it. They are told in the planet (the options of ScenePlanet.Make): LocationSize (km, the side of a cell, 4), Grid (cube: squares of the faces of a cube, the usual; hex: hexagons of an icosahedron, 12 of them pentagons) and Locations {ID: location}, a location {ID (of its cell), Kind (generated: of the World of the planet there; model: a file, Model its address), World (a World of its own, SceneWorld, when it was edited; else the one of the planet there), Passages ([{Side (0 to 3: +X, +Z, -X, -Z of the location, as CellNeighbours; of a hex cell 0 to 5 round it), At (0 to 1 along it), Kind (road, path, river, tunnel, gate), Width (metres), Mode (seamless: the neighbour is walked into; passage: it is gone to through it), To (the ID of the neighbour)}]), Beyond (what is past a side with no location told beside it, or with passages to it: cliff, wall, void, sea or far, the far ground of the planet; far by default)}. A cell with no location told is one of the planet as it is, generated.

- Location(planet, id): a location resolved: {ID, Cell, Place (CellPlace: Latitude, Longitude, Turn, Size, Points, Sides), Kind, Model, World (its own, or SceneWorld.Library of the planet there: a square ground round its outline (Extent), its step Border what is past the outline, its passages roads, rivers and gates out of it), Passages, Beyond, Sides ([{Side, To (the ID of the cell beside), Told (whether a location is told there), Passages}])}. Where its ground rises steep and high its sketch has caves (Caverns: up to two, a way into the rock and a hall) and its World sows what grows in them (dripstones, cave-floor, cave-crystals); a planet of Caves false has none. Its sketch is its own and what the cells round it have (Around): on both sides of an outline the ground is one.
- Owned(planet, id): what a cell has of its own, the same whichever location looks at it: {Place, Layers (its settlements, its highways cut at its outline, its caves), Ways (the roads of them over its ground alone)}.
- Around(planet, id): the sketch of a location with what the cells round it have, turned into its frame: {Sketch, Ways}.
- Bordered(planet, cell, place): the outline of a location as the step Border of SceneWorld takes it.
- Stamp(planet): what makes the ground of its locations what it is, as a text (Owned keeps by it).
- At(planet, latitude, longitude): the ID of the location of a point.
- Open(planet, id): the sides where a location may be added beside it (no location told there): [{Side, To}].
- Tell(planet, id, changes): the planet with a location told or changed (a copy); Forget(planet, id) with it gone.
- Passage(planet, id, passage): the planet with a passage added on a side of a location, and the same on the neighbour's side facing it (its At the other way along it), so both lead to each other.
- Insert(told, base): the layer of the sketch of a location of a model (Kind model: Model, Size, Turn, Outline [x, z, top] or Extent, Band): its model laid as it is into the ground of the planet, its lowest point at base (an item insert: the Scene lays it there, its floors the ground there; the cells of a ring draw it too), the ground under it level under it or, of a Ground grid ({Side, Radius, Heights} over its lowest point, in its own axes), by that grid (the ground in the place of a hole of a floor or a hill of no top), the ground round it meeting its edge all round, smoothly. InsertBase(planet, id, world, told): that base, of the ground there. InsertGrid(given, turn, at): a Ground grid turned and over at. The World of a location of a model has it.
- Bake(planet, id, side, given): the planet with the ground of a location baked into it (Baked of ScenePlanet.Make): its heights, edits and all, so the globe and the surface show it as it is; Forget lets it go too.

The same functions run in workers and in Node: they read no page.

## Methods

- `Owned(planet, id)`
- `Stamp(planet)`
- `Around(planet, id)`
- `Bordered(planet, cell, place)`
- `At(planet, latitude, longitude)`
- `Location(planet, id)`
- `Insert(told, base)`
- `InsertGrid(given, turn, at)`
- `InsertBase(planet, id, world, told)`
- `Open(planet, id)`
- `Tell(planet, id, changes)`
- `Forget(planet, id)`
- `Bake(planet, id, side, given)`
- `Passage(planet, id, passage)`

## Tests

- [finds the location of a point, its place, its sides and its World: the ground of the planet there](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L18) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [lays the model of a location of a model into the ground of the planet, the ground round it meeting its edge](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L46) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [tells locations, the sides still open beside them, and passages that lead both ways](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L138) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [lays its locations out in hexagons too: six sides, passages on them both ways](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L166) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [makes what is past its outline: a cliff falls, a passage keeps its way open with a road to the middle, a wall stands with a gate, a side with a location beside and no passage stays open](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L186) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [bakes an edited location into the planet: its globe and its surface show the edit, the location beside and its own ground are as they were](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L251) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [has the settlements of its planet as settlements of its sketch, round their points and within it](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L287) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [digs caves into the mountains of a location, a hall at the end of each, and sows what grows in them; none on gentle land](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L316) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [stretches a settlement along a road through it, and tells the slope of its ground and the way along its level](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L351) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [lays a river of its planet in its bed though the planet tells it far over the ground, the same level in the location beside](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L392) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [has the highways of its planet as roads of its sketch, meeting those of the location beside at their border](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L448) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [makes one ground on both sides of an outline: the same heights, lands, looks, settlements and roads at each point of the planet](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L500) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`

+21 more in the same files
