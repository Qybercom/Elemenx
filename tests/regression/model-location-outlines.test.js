import { beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx } from '../setup.js';
import { Use } from '../library.js';

/*
 * The locations of models on Terra of the Advanced example (Blood Gulch, Infinity): the ground meets the model at its
 * Outline [x, z, top], the height between two points of it straight. Regression: the outline of Blood Gulch had 56 points
 * (Douglas-Peucker by the line alone), each its top the highest within 4 m: its rim between them rose up to 16 m over that
 * straight, and where the floor of the model came to its edge by a rock the ground stood a step of up to 12 m over it
 * (bare walls and pits by the caves). Its points are now kept by the top too, the top that of the model at the point. Then
 * a gap of a wall narrower than 25 m (the top 30 m lower there) drew the ground round down into a pit: such dips are closed.
 */
describe('Regression: the outlines of the model locations of Terra follow the rims of their models', function () {
	var terra;

	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneModels']);

		terra = await (await fetch('/examples/Advanced/data/systems/terra.json')).text();
	});

	function locations () {
		var found = [];

		JSON.parse(terra, function (key, value) {
			if (value && value.Kind === 'model' && value.Outline)
				found.push(value);

			return value;
		});

		return found;
	}

	function tops (told) {
		return new Promise(function (resolve, reject) {
			var models = Elemenx.Service('SceneModels');
			var maths = Elemenx.Service('Math');
			var meshes = Elemenx.Service('Meshes');
			var name = '/examples/Advanced' + told.Model;
			if (!models.Has(name))
				models.Define(name, {URL: name, Fit: false, Merge: true});

			models.Load(name, function (error) {
				if (error) {
					reject(error);

					return;
				}

				var size = told.Size;
				var parts = models.Make(name).Pieces.map(function (piece) {
					return meshes.Transform(piece.Placed || piece.Geometry, maths.Multiply(maths.Scaling(size, size, size), piece.Rest));
				});
				var low = [Infinity, Infinity, Infinity];
				var high = [-Infinity, -Infinity, -Infinity];

				parts.forEach(function (part) {
					for (var i = 0; i < part.Positions.length; i += 3) {
						for (var axis = 0; axis < 3; axis++) {
							low[axis] = Math.min(low[axis], part.Positions[i + axis]);
							high[axis] = Math.max(high[axis], part.Positions[i + axis]);
						}
					}
				});

				/* The highest of the model on a grid of 2 m, round the middle of its box (as the outline is). */
				var cell = 2;
				var middle = [(low[0] + high[0]) / 2, (low[2] + high[2]) / 2];
				var width = Math.ceil((high[0] - low[0]) / cell) + 3;
				var depth = Math.ceil((high[2] - low[2]) / cell) + 3;
				var top = new Float32Array(width * depth).fill(-Infinity);

				parts.forEach(function (part) {
					var points = part.Positions;
					var indices = part.Indices && part.Indices.length ? part.Indices : null;
					var count = indices ? indices.length / 3 : points.length / 9;

					for (var t = 0; t < count; t++) {
						var corners = [0, 1, 2].map(function (k) {
							var at = indices ? indices[t * 3 + k] : t * 3 + k;

							return [points[at * 3], points[at * 3 + 1], points[at * 3 + 2]];
						});
						var a = corners[0];
						var b = corners[1];
						var c = corners[2];
						var long = Math.max(Math.hypot(a[0] - b[0], a[2] - b[2]), Math.hypot(a[0] - c[0], a[2] - c[2]), Math.hypot(b[0] - c[0], b[2] - c[2]));
						var steps = Math.max(1, Math.ceil(long / (cell * 0.5)));

						for (var u = 0; u <= steps; u++) {
							for (var v = 0; v <= steps - u; v++) {
								var w = steps - u - v;
								var i = Math.floor(((a[0] * u + b[0] * v + c[0] * w) / steps - low[0]) / cell) + 1;
								var j = Math.floor(((a[2] * u + b[2] * v + c[2] * w) / steps - low[2]) / cell) + 1;
								var y = (a[1] * u + b[1] * v + c[1] * w) / steps - low[1];
								if (y > top[j * width + i])
									top[j * width + i] = y;
							}
						}
					}
				});

				/* The highest of the model in the cell of a point (-Infinity: none of it there). */
				resolve(function (x, z) {
					var i = Math.floor((x + middle[0] - low[0]) / cell) + 1;
					var j = Math.floor((z + middle[1] - low[2]) / cell) + 1;

					return i >= 0 && j >= 0 && i < width && j < depth ? top[j * width + i] : -Infinity;
				});
			});
		});
	}

	it('has the model at most 5 m over the straight between two points of an outline, and no narrow dip in it', async function () {
		var told = locations();

		expect(told.map(function (location) {
			return location.Model;
		})).toEqual(['/data/models/halo_1multiplayerxboxblood_gulch.glb', '/data/models/halo_1multiplayerpcdefaultinfinity.glb']);

		for (var k = 0; k < told.length; k++) {
			var outline = told[k].Outline;
			var topAt = await tops(told[k]);
			var worst = 0;

			for (var p = 0; p < outline.length; p++) {
				var a = outline[p];
				var b = outline[(p + 1) % outline.length];
				var steps = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));

				/* Off its ends by 3 m: by a point the grid of 2 m sees the step of a cliff there (0 to 43 m in 3 m), no straight. */
				for (var s = 3; s <= steps - 3; s++) {
					var t = s / steps;

					worst = Math.max(worst, topAt(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t) - (a[2] + (b[2] - a[2]) * t));
				}
			}

			expect(worst, told[k].Model).toBeLessThanOrEqual(5);

			/* No narrow dip: by each point, on both sides within 12 m, no top 15 m over it. */
			for (var q = 0; q < outline.length; q++) {
				var sides = [-1, 1].map(function (way) {
					var highest = -Infinity;
					var walked = 0;
					var at = q;

					while (walked < 12) {
						var next = (at + way + outline.length) % outline.length;

						walked += Math.hypot(outline[next][0] - outline[at][0], outline[next][1] - outline[at][1]);
						at = next;

						if (walked <= 12)
							highest = Math.max(highest, outline[at][2]);
					}

					return highest;
				});

				expect(Math.min(sides[0], sides[1]) - outline[q][2], told[k].Model + ' at ' + q).toBeLessThanOrEqual(15);
			}
		}
	});

	/*
	 * Out of the outline its Ground grid eases between the outline and its own border (the levels of the outline there).
	 * Regression: each cell out of it had the level of the outline where nearest: by a low pass of the wall of Blood Gulch
	 * (14 m, its walls 36 m round) the ground fell in a step of 32 m between two cells, a pit with walls behind the pass.
	 */
	it('has no step in the Ground grid round a model out of its outline', function () {
		locations().forEach(function (told) {
			var grid = told.Ground;
			var side = grid.Side;
			var cell = 2 * grid.Radius / (side - 1);
			var points = told.Outline;
			var worst = 0;

			function inside (x, z) {
				var within = false;

				for (var i = 0, j = points.length - 1; i < points.length; j = i++) {
					if ((points[i][1] > z) !== (points[j][1] > z) && x < (points[j][0] - points[i][0]) * (z - points[i][1]) / (points[j][1] - points[i][1]) + points[i][0])
						within = !within;
				}

				return within;
			}

			/* Out by two cells or more (by its edge the model itself has steps), off the border of the grid. */
			function away (i, j) {
				if (Math.min(i, j) < 3 || Math.max(i, j) > side - 4) return false;

				for (var dj = -2; dj <= 2; dj++) {
					for (var di = -2; di <= 2; di++) {
						if (inside((i + di) * cell - grid.Radius, (j + dj) * cell - grid.Radius)) return false;
					}
				}

				return true;
			}

			var far = [];

			for (var q = 0; q < side * side; q++)
				far.push(away(q % side, Math.floor(q / side)));

			for (var j = 0; j < side; j++) {
				for (var i = 0; i < side - 1; i++) {
					if (far[j * side + i] && far[j * side + i + 1])
						worst = Math.max(worst, Math.abs(grid.Heights[j * side + i] - grid.Heights[j * side + i + 1]));

					if (far[i * side + j] && far[(i + 1) * side + j])
						worst = Math.max(worst, Math.abs(grid.Heights[i * side + j] - grid.Heights[(i + 1) * side + j]));
				}
			}

			expect(worst, told.Model).toBeLessThanOrEqual(6);
		});
	});

	/*
	 * Under the model (off its edge by 4 cells) its Ground grid has no lump of one cell: the ground stays under the floors
	 * round. Regression: a cell of a wall alone, a post or a rock (no floor in it) had the ground at its top, a cone of the
	 * rock of the planet out of the floor (48 in Blood Gulch, 28 in Infinity), stripes of it through the walls.
	 */
	it('has no cone of the ground under a model in its Ground grid', function () {
		locations().forEach(function (told) {
			var grid = told.Ground;
			var side = grid.Side;
			var cell = 2 * grid.Radius / (side - 1);
			var points = told.Outline;
			var cones = [];

			function inside (i, j) {
				var x = i * cell - grid.Radius;
				var z = j * cell - grid.Radius;
				var within = false;

				for (var a = 0, b = points.length - 1; a < points.length; b = a++) {
					if ((points[a][1] > z) !== (points[b][1] > z) && x < (points[b][0] - points[a][0]) * (z - points[a][1]) / (points[b][1] - points[a][1]) + points[a][0])
						within = !within;
				}

				return within;
			}

			function deep (i, j) {
				for (var dj = -4; dj <= 4; dj++) {
					for (var di = -4; di <= 4; di++) {
						if (!inside(i + di, j + dj)) return false;
					}
				}

				return true;
			}

			for (var j = 4; j < side - 4; j++) {
				for (var i = 4; i < side - 4; i++) {
					var over = 0;

					for (var dj = -1; dj <= 1; dj++) {
						for (var di = -1; di <= 1; di++) {
							if (grid.Heights[j * side + i] - grid.Heights[(j + dj) * side + i + di] > 3)
								over++;
						}
					}

					if (over >= 6 && deep(i, j))
						cones.push([Math.round(i * cell - grid.Radius), Math.round(j * cell - grid.Radius)]);
				}
			}

			expect(cones, told.Model).toEqual([]);
		});
	});
});
