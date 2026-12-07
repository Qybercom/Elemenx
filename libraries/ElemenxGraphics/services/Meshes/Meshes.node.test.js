import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import vm from 'vm';

var source = fs.readFileSync(path.join(import.meta.dirname, 'Meshes.js'), 'utf8');

/* The Meshes Service, as the Library defines it. */
function create () {
	var definition;

	vm.runInNewContext(source, {
		Elemenx: {
			Service: function (name, value) {
				definition = value;
			}
		}
	});

	return Object.assign({}, definition);
}

describe('Regression: Meshes with large lists', function () {
	/* Merge passed all the positions of a part to push at once: a model of hundreds of thousands of them overflowed the stack. */
	it('merges the geometries of a model as large as a building of glass without running out of the stack', function () {
		var meshes = create();
		var big = meshes.Geometry();
		var made;
		var i;

		for (i = 0; i < 600000; i++) {
			big.Positions.push(i % 7);
			big.Normals.push(0);
		}

		for (i = 0; i < 400000; i++)
			big.UVs.push(0);

		made = meshes.Merge([{Geometry: big}, {Geometry: big}]);

		expect(made.Positions.length).toBe(1200000);
		expect(made.Positions[600006]).toBe(6);
	});
});

describe('Contract: Meshes.Smooth', function () {
	/* The spread of the distances of the corners from the middle, and their mean. */
	function spread (positions) {
		var list = [];
		var i;

		for (i = 0; i < positions.length; i += 3)
			list.push(Math.hypot(positions[i], positions[i + 1], positions[i + 2]));

		var mean = list.reduce(function (a, b) {
			return a + b;
		}, 0) / list.length;

		return {Mean: mean, Spread: Math.sqrt(list.reduce(function (a, b) {
			return a + (b - mean) * (b - mean);
		}, 0) / list.length)};
	}

	it('smooths a rough ball, keeps its size and makes its normals again, outward', function () {
		var meshes = create();
		var math = {};

		vm.runInNewContext(fs.readFileSync(path.join(import.meta.dirname, '..', '..', '..', 'ElemenxCommon', 'services', 'Math', 'Math.js'), 'utf8'), {
			Elemenx: {
				Service: function (name, value) {
					math = value;
				}
			}
		});

		meshes.$Service = function () {
			return math;
		};

		var ball = meshes.Icosphere({Radius: 1, Detail: 3});
		var seed = 3;
		var before;
		var after;
		var i;

		for (i = 0; i < ball.Positions.length; i++) {
			seed = seed * 1103515245 + 12345 >>> 0;
			ball.Positions[i] *= 1 + (seed / 4294967296 - 0.5) * 0.08;
		}

		before = spread(ball.Positions);

		expect(meshes.Smooth(ball, 6)).toBe(ball);

		after = spread(ball.Positions);

		expect(after.Spread).toBeLessThan(before.Spread / 2);
		expect(Math.abs(after.Mean - before.Mean)).toBeLessThan(0.02);

		for (i = 0; i < ball.Normals.length; i += 3) {
			expect(Math.hypot(ball.Normals[i], ball.Normals[i + 1], ball.Normals[i + 2])).toBeCloseTo(1, 5);
			expect(ball.Normals[i] * ball.Positions[i] + ball.Normals[i + 1] * ball.Positions[i + 1] + ball.Normals[i + 2] * ball.Positions[i + 2]).toBeGreaterThan(0.9);
		}
	});
});
