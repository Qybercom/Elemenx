import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

/*
 * Regression: landing-phases, travel-phases and tunnel-light draw a Scene (a planet, its workers, its programs), but ran
 * with the contracts, four files at a time: their tabs took 2-3 GB each at once, the memory of the machine ran out and
 * the graphics process of Chrome died (every Chrome of the machine with it). A file of tests/regression that draws a Scene
 * runs with the scenes or the graphics of vitest.config.mjs.
 */

var root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');

function listed (config, name) {
	var found = new RegExp('var ' + name + ' = \\[([^\\]]*)\\];').exec(config);

	return found ? found[1].split(',').map(function (one) {
		return one.trim().replace(/^'|'$/g, '');
	}) : [];
}

describe('Regression: the test files that draw a Scene run apart from the contracts', function () {
	it('lists every file of tests/regression with a Scene in a template among the scenes or the graphics', function () {
		var config = fs.readFileSync(path.join(root, 'vitest.config.mjs'), 'utf8');
		var apart = listed(config, 'scenes').concat(listed(config, 'graphics'));
		var outside = listed(config, 'outside');
		var missing = fs.readdirSync(path.join(root, 'tests/regression')).filter(function (name) {
			var file = 'tests/regression/' + name;

			return /\.test\.js$/.test(name) && outside.indexOf(file) === -1 && apart.indexOf(file) === -1 && /<Scene[\s>]/.test(fs.readFileSync(path.join(root, file), 'utf8'));
		});

		expect(apart.length).toBeGreaterThan(10);
		expect(missing).toEqual([]);
	});
});
