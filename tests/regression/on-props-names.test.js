import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { loadElemenx, resetDOM, tick, unique } from '../setup.js';

var owned = [];

/*
 * Regression: a Component of a template of its own file ($TemplateURL: a Component of a Library, Blueprint) heard its
 * props in $OnProps as the tag spelled them: <Blueprint [active]="Active" /> told {active}, 'Active' in changed was false,
 * and what it did on a change never ran (the Blueprint of a demo never marked the state a landing went into). It hears them
 * as its definition spells them.
 */
describe('Regression: $OnProps tells the props under the names of the definition of its Component', function () {
	beforeEach(async function () {
		await loadElemenx();

		resetDOM();
	});

	afterEach(function () {
		while (owned.length) owned.pop().$Destroy();
	});

	[false, true].forEach(function (remote) {
		it('tells [active] and [label] as Active and Label, a name of no prop as it is' + (remote ? ', of a Component of a template of its own file' : ''), async function () {
			var heard = [];
			var child = unique('PropsChild');
			var host;

			function define () {
				Elemenx.Component(child, Object.assign(remote ? {$TemplateURL: 'data:text/html,' + encodeURIComponent('<span>{{Label}}</span>')} : {$Template: '<span>{{Label}}</span>'}, {
					Active: null,
					Label: '',
					$OnProps: function (changed) {
						heard = heard.concat(Object.keys(changed));
					}
				}));
			}

			define();

			var inner = unique('PropsMiddle');

			/* Its props of a Component between (DemoGraph of a demo: [active]="Active"), each of a template of its own file. */
			Elemenx.Component(inner, Object.assign(remote ? {$TemplateURL: 'data:text/html,' + encodeURIComponent('<div><' + child + ' *if="Text" [active]="On" [label]="Text" [extra]="More" /></div>')} : {$Template: '<div><' + child + ' *if="Text" [active]="On" [label]="Text" [extra]="More" /></div>'}, {On: null, Text: '', More: 0}));

			host = Elemenx.Component(unique('PropsHost'), {$Template: '<div><' + inner + ' [on]="On" [text]="Text" [more]="More" /></div>', On: ['a'], Text: 'one', More: 1})();

			owned.push(host);

			document.getElementById('mount').appendChild(host.$Element());

			await tick(60);

			heard = [];
			host.On = ['b'];
			host.Text = 'two';
			host.More = 2;

			await tick(20);

			expect(heard.filter(function (name, index) {
				return heard.indexOf(name) === index;
			}).sort()).toEqual(['Active', 'Label', 'extra']);
			expect(host.$Element().textContent).toBe('two');
		});
	});
});
