import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { loadElemenx, resetDOM, unique } from '../setup.js';

describe('Regression: Services / Application context', function () {
	beforeAll(async function () { await loadElemenx(); });

	beforeEach(function () { resetDOM(); });

	it('keeps service instances application-scoped', function () {
		var service = unique('Store');
		var ca = unique('AppAComp');
		var cb = unique('AppBComp');
		var aa = unique('AppA');
		var ab = unique('AppB');

		Elemenx.Service(service, {Value: 0, Inc: function () {
			this.Value++;

			return this.Value;
		}});
		Elemenx.Component(ca, {$Template: '<div>A</div>'});
		Elemenx.Component(cb, {$Template: '<div>B</div>'});

		document.body.innerHTML = '<div id="a"></div><div id="b"></div>';

		var a = Elemenx.Application(aa, {$Component: ca, $Mount: '#a'});
		var b = Elemenx.Application(ab, {$Component: cb, $Mount: '#b'});
		var sa = a.$Service(service);
		var sb = b.$Service(service);

		expect(sa.Inc()).toBe(1);
		expect(sa.Inc()).toBe(2);
		expect(sb.Inc()).toBe(1);
		expect(sa.$Application()).toBe(a);
		expect(sb.$Application()).toBe(b);

		a.$Destroy();
		b.$Destroy();
	});

	/*
	 * Regression: each read of a method through the handle of a service bound it anew (a function a call), and each call to
	 * $Service and each read made a context of closures: hundreds of megabytes a minute of the ground of a planet. The same
	 * bound method now while the service and the method are the same; a new one when either changes.
	 */
	it('gives the same bound method of a service at each read, a new one when the method or the service changes', function () {
		var name = unique('Bound');
		var handle = Elemenx.Service(name, {Value: 1, Get: function () {
			return this.Value;
		}});
		var first = handle.Get;
		var replaced;

		expect(handle.Get).toBe(first);
		expect(Elemenx.Service(name)).toBe(handle);
		expect(first()).toBe(1);

		handle.Value = 5;

		expect(handle.Get()).toBe(5);

		handle.Get = function () {
			return this.Value * 2;
		};
		replaced = handle.Get;

		expect(replaced).not.toBe(first);
		expect(replaced()).toBe(10);
		expect(handle.Get).toBe(replaced);

		handle.$Destroy();

		expect(handle.Get).not.toBe(replaced);
		expect(handle.Get()).toBe(1);
	});
});