import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadElemenx, resetDOM, tick, unique, waitFor } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';

var owned = [];

/* A SceneFill of a Fill given, what it tells kept. */
async function mount (given) {
	var component = Elemenx.Component(unique('FillHost'), {$Template: '<div style="width: 900px"><SceneFill #Fill [Value]="Value" [Given]="Given" (change)="Changed" /></div>', Value: given.Value, Given: given.Given, Told: [], Changed: function (event) {
		this.Told.push(event);
	}})();
	var fill;

	owned.push(component);

	document.getElementById('mount').appendChild(component.$Element());

	await waitFor(function () {
		fill = component.$Ref('Fill', true);

		return fill;
	}, 6000);

	await tick();

	return {Host: component, Fill: fill};
}

describe('Contract: SceneFill, what grows in an area of a ground set by hand', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['SceneFill']);
	});

	beforeEach(function () {
		resetDOM();
	});

	afterEach(function () {
		while (owned.length) owned.pop().$Destroy();
	});

	it('shows the Fill as it grows and tells the whole Fill with a value let go of; Back, of a Fill of its own, tells null', async function () {
		var made = await mount({Value: {Grass: {Density: 1, Height: 0.45, Color: '#8f9d4c'}, Bushes: {Density: 1, Shapes: ['bush']}, Trees: {Density: 2}}, Given: false});
		var fill = made.Fill;
		var back;

		/* Its parts as they grow, the default of what is not there. */
		expect(fill.Part('Trees', 'Density', 1)).toBe(2);
		expect(fill.Part('Grass', 'Color', '#000000')).toBe('#8f9d4c');
		expect(Object.assign(fill, {Value: {}}).Part('Bushes', 'Density', 1)).toBe(1);

		fill.Value = made.Host.Value;

		fill.Set('Bushes', 'Density', '0.5');
		fill.Set('Grass', 'Color', '#112233');

		expect(made.Host.Told[0]).toEqual({Fill: {Grass: {Density: 1, Height: 0.45, Color: '#8f9d4c'}, Bushes: {Density: 0.5, Shapes: ['bush']}, Trees: {Density: 2}}});
		expect(made.Host.Told[1].Fill.Grass.Color).toBe('#112233');
		/* Its Value is not changed by it: the owner gives it again. */
		expect(made.Host.Value.Bushes.Density).toBe(1);

		/* Back: off with no Fill of its own, on with one. */
		back = made.Host.$Element().querySelector('.elemenx-scene-fill > .elemenx-button, .elemenx-scene-fill > button, .elemenx-scene-fill button:last-of-type');

		expect(made.Host.$Element().querySelectorAll('.elemenx-slider, [role="slider"]').length).toBeGreaterThanOrEqual(4);
		expect(back).toBeTruthy();

		made.Host.Given = true;

		await tick();

		fill.Back();

		expect(made.Host.Told[2]).toEqual({Fill: null});
	});
});
