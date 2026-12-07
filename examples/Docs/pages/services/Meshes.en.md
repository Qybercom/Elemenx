<!-- generated -->
# Meshes

Meshes: the shapes of three dimensions made of triangles, the same in a page, a worker and Node (they read no page): what Renderer draws, what a model is built of.

- Geometry() is an empty one; a geometry is {Positions, Normals, UVs, Colors, Indices} (flat arrays: 3, 3, 2 and 3 numbers a vertex): Sphere({Radius, Segments, Rings}), Icosphere({Radius, Detail}), Ring({Inner, Outer, Segments}) (flat, round the axis Y), Box({Width, Height, Depth}), Cylinder({Radius, Top, Height, Segments, Caps}) (a cone when Top is 0), Torus({Radius, Tube, Segments, Sides}), Plane({Width, Depth, Segments}), Lathe({Points: [[radius, y]...], Segments}) (a line turned round the axis Y), Wedge({Width, Height, Depth}) (a roof of two slopes); Transform(geometry, matrix), Merge(parts) (each a geometry or {Geometry, Matrix, Color}), Displace(geometry, amount) (each vertex moved along its normal by amount(position, normal)), Normals(geometry) (made again from the faces), Facets(geometry) (each face flat, of vertices of its own), Simplify(geometry, cell) (the corners within a cell of a grid made one, for a simpler level), Smooth(geometry, passes) (Taubin: smooth, its size kept, its normals made again; 4 passes by default).

## Methods

- `Geometry()`
- `Sphere(options)`
- `Icosphere(options)`
- `Ring(options)`
- `Box(options)`
- `Cylinder(options)`
- `Torus(options)`
- `Plane(options)`
- `Lathe(options)`
- `Wedge(options)`
- `Transform(geometry, matrix)`
- `Merge(parts)`
- `Displace(geometry, amount)`
- `Facets(geometry)`
- `Simplify(geometry, cell)`
- `Normals(geometry)`
- `Smooth(geometry, passes)`

## Tests

- [merges the geometries of a model as large as a building of glass without running out of the stack](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Meshes/Meshes.node.test.js#L25) — `libraries/ElemenxGraphics/services/Meshes/Meshes.node.test.js`
- [smooths a rough ball, keeps its size and makes its normals again, outward](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Meshes/Meshes.node.test.js#L64) — `libraries/ElemenxGraphics/services/Meshes/Meshes.node.test.js`
- [puts planets on their orbits and makes shapes of three dimensions with the Services of the system Libraries](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/headless.test.js#L48) — `tests/regression/headless.test.js`
- [lays the rooms of a ship out by its class: a fighter a cockpit, a corvette a bridge to a cargo hold on a ramp, a capital ship a command post](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-aboard.test.js#L55) — `tests/regression/library-aboard.test.js`
- [joins the pieces of a skeleton that never moves, of one material, into one draw, in their places](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene-frames.test.js#L48) — `tests/regression/library-scene-frames.test.js`
- [casts the shadow of the still pieces of a model of a file, of all their materials, by one draw](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene-frames.test.js#L145) — `tests/regression/library-scene-frames.test.js`
- [draws what moves together of a model of a file as one for each material: all that stands still, each wheel, each opening](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene-frames.test.js#L372) — `tests/regression/library-scene-frames.test.js`
- [measures a model of a skin as its joints place it, a root of another scale too](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene-frames.test.js#L608) — `tests/regression/library-scene-frames.test.js`
- [turns a line into a body, makes a roof of two slopes, flat faces and a box of parallel light](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L186) — `tests/regression/library-scene.test.js`
- [draws the star bright, the day side of a body of its baked surface, not its night side, and the same far from the middle](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L487) — `tests/regression/library-scene.test.js`
- [keeps from the shaders what would blur, flicker or show as noise](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L2365) — `tests/regression/library-scene.test.js`
- [makes the noise of the clouds and the ground seen from above in workers: no cloud and no light of a field before they come](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L3569) — `tests/regression/library-scene.test.js`

+17 more in the same files
