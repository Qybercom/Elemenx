# The ground of a planet

A planet is one ground from orbit down to the grass. The ship comes down through the globe, the surface seen from the air and the location it lands in without a cut, and a walker goes on past the edge of a location into the next. Locations stay only as units of editing: the places an author changes, keeps and gives a model to.

## What is drawn where

| Height of the eye | What is drawn | Made of |
| --- | --- | --- |
| Orbit to ~100 km | The globe: a cube of squares, finer where the eye is | `ScenePlanet`, the pictures of `ScenePictures` |
| ~100 km to ~0.6 km | The surface: the same squares down to ~76 m, with the woods as a texture (`SceneCanopy`) | Workers of `SceneTerrainGenerator` |
| Below ~0.6 km | The location the ship is over: its own ground, the cells round it (the ring) and the far ground past them | `Scene` ground, `engine.Ring` |

The location the eye is in and the eight to ten cells round it are drawn as one ground: the same heights on both sides of a border (they all come of the planet), the same sketch (towns, rivers, roads and caves belong to the cell of their point, `SceneLocations.Owned`), each cell clipped to its own side.

## One frame

The scene has no world origin to lose precision far from: every position is in metres of the place it is near. When the hero crosses into another location, `engine.Rebase(at, to, turn)` moves everything that stands (objects, roads, digs, the view, flights, vehicles, physics) into the frame of the new one at once. The cell of the ring that was beside becomes the ground as it is, its squares kept: nothing is made again.

## Coming down

- From 12 km over the place a ship plans to land, `SceneLanding` asks for what the location will need every second (`engine.PrefetchGround`): the squares of its ground under the eye, its roads, the models laid into it, the shapes of what grows there (`engine.ScatterAhead`, `PlantsAhead`).
- By the time it is under ~0.6 km all of that is there, and the scene goes from the surface to the location with no veil.
- A veil comes only where the author set a passage (a door into a cave, a jump), or where a model of the location itself has not come yet: a ship is never set down into ground that is not there.

## Walking anywhere

A location of a planet has no edge for what moves in it (`field.Bound` is infinite): a walker, a car, a crate or a missile goes on past its outline onto the ground of the ring, and the view follows it. Paths are found on the ground of the scene and of the cells beside.

## Locations of a model

A location of a planet may be a model of a game map, laid into the ground at its natural size (`Kind: 'model'` in the `Locations` of the planet).

| Field | What it is |
| --- | --- |
| `Model` | The file of the model |
| `Size` | Its scale (1: as it is) |
| `Turn` | Its turn, degrees |
| `Outline` | `[[x, z, top], ...]` round its middle: where the model meets the ground, and how high its edge is there |
| `Extent` | `[width, depth]` when there is no outline (a square) |
| `Ground` | `{Side, Radius, Heights}`: the ground under the model, a grid round its middle. Under its floors, and where it has none (a hole, a hill with no top), at the height of what is round it |
| `GroundEdits` | Changes of that ground by hand: `[{Mode, Points, Radius, Amount}]`, `Mode` one of `raise`, `lower`, `smooth`, `hide`, `show` |
| `Plants` | `{Side, Radius, Cover}`: how green and flat the top of the model is, a byte a cell (base64), baked from the colours of its textures |
| `Fill` | What grows on it: `{Grass, Bushes, Trees}`, each over the defaults of `SceneScatter` |
| `Band` | How far round the model the ground eases to its edge (120 m) |

How it is drawn:

- The ground round the model meets its edge all round, higher or lower as the planet is there, smoothly over `Band`.
- Where the model is over the ground under it (a floor, a wall), that ground is not drawn, in the shadows too (`Field.Inserted.Cut`): it shows neither through its walls nor as cones out of its floors. `hide` and `show` of `GroundEdits` change that by hand.
- The ground of the scene is the floors of the model there: the hero walks on them, things stand on them, paths are found on them.
- Nothing wild grows under the model (the forest and the rocks of the land round it). What grows on it is of its `Plants`: grass where it is green, bushes by the edges of the green, rare trees where it is green all round, all on the top of the model. Areas drawn over it by hand in the sketch (meadow, bushes, forest) grow on it too; a clearing keeps its own place bare.
- The model of a location beside is drawn in its cell of the ring, as what stands still.

`Plants` is baked once from the model, off the page: render it from above with its textures (one pixel half a metre), keep where the colour is green (its green over its red above 0.78–0.9, its blue under its green) and the top faces up, average it into cells of 1.5 m.

## Editing

- **SceneEditor** (and through it **WorldEditor**): the sketch tool has the brushes *Under the model* (`ground-hide`, `ground-show`, `ground-raise`, `ground-lower`, `ground-smooth`, of a width and an amount), each one more of `GroundEdits`; the tool *Fill of the area* opens a row of `SceneFill` that sets `Fill`. Both are undone as any change. WorldEditor keeps them with the location of its planet.
- **A scene**: `Scene.Fills()` gives the areas of its ground whose fill can be set, `Scene.Refill(id, fill)` sets one; what grows there is sown again at once and the ground stays as it is (no height changed). In a location of a planet the fill is told to the planet, so it is the same when the location is entered again.
- **The Game demo**: the tab *Fill* of its Ribbon is there while the hero is in a location of a model.

## Measured

Blood Gulch of Terra in the Game demo, landed by day from orbit (headless Chrome, ANGLE D3D11, GTX 1060 6 GB, 2026-12-06):

| | |
| --- | --- |
| From orbit to the start of the approach | 30–186 s (as far round the planet as the ship is) |
| From the start of the approach to the location | 49–50 s |
| From the location to touchdown | 34–37 s |
| Veil | none |
| A frame on the ground (its work on the page, 20 s after touchdown) | 95% within 25 ms, the longest 52 ms, 7 over 33 ms |
| Highest memory of the tab | 4.1–4.4 GB, of it ~1.5 GB the GPU process |
| Page heap at most | 824 MB (~670 MB of it kept) |

The tab is still over the target of 3 GB: the GPU process (the shadow maps, the texture arrays of the materials and of the woods, the pictures of what grows, the driver) and what the page keeps add up to it with no garbage at all.
