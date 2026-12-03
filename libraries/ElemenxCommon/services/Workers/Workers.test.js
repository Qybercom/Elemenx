import { beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx, unique } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';
import source from './Workers.js?raw';

var workers;

/* A Service of two methods, one of which calls the other and reads what the pool shares. */
function service () {
	var name = unique('Shared');

	Elemenx.Service(name, {
		Plus: function (a, b) {
			return a + b;
		},
		Twice: function (a) {
			return this.Plus(a, a);
		},
		Read: function (key) {
			var data = this.$Shared(key);

			return data ? data.Value : null;
		},
		Source: function (names) {
			return this.$Service('Workers').Source(this, names);
		}
	});

	return name;
}

function run (pool, name, method, args) {
	return new Promise(function (done, failed) {
		pool.Run(name, method, args, function (error, value) {
			if (error) failed(error);
			else done(value);
		});
	});
}

describe('Contract: Workers, the work of the Services off the main thread', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:Workers']);

		workers = Elemenx.Service('Workers');
	});

	it('shares data with every worker once: the runs that follow read it, and the next share takes its place', async function () {
		var name = service();
		var pool = workers.Pool(name, {[name]: ['Plus', 'Twice', 'Read']}, 2);
		var read = [];
		var i;

		expect(pool.Inline()).toBe(false);

		pool.Share('ground', {Value: 7});

		for (i = 0; i < 4; i++)
			read.push(await run(pool, name, 'Read', ['ground']));

		pool.Share('ground', {Value: 8});

		read.push(await run(pool, name, 'Read', ['ground']));
		read.push(await run(pool, name, 'Read', ['other']));

		expect(read).toEqual([7, 7, 7, 7, 8, null]);

		/* Regression: every pool kept in the page all it ever shared (the grounds of every scene), till the page broke; one of all its workers made keeps none. */
		expect(pool.Kept()).toBe(0);

		pool.Destroy();
	});

	/*
	 * What a job made comes back whole, its typed lists moved (each buffer once), deep in lists and records alike; a long list
	 * of numbers walked by its places. Regression: the keys of each list taken as texts, hundreds of megabytes in a worker.
	 */
	it('gives back what a job made with its typed lists moved, a long list of numbers walked by its places', async function () {
		var name = unique('Moved');
		var pool;
		var made;

		Elemenx.Service(name, {
			Make: function (count) {
				var shared = new Float32Array([1, 2, 3, 4]);
				var numbers = [];
				var i;

				for (i = 0; i < count; i++)
					numbers.push(i * 0.5);

				return {Numbers: numbers, Parts: [{Positions: new Float32Array([5, 6]), Indices: new Uint32Array([7])}, {Half: shared.subarray(2), Whole: shared}], Deep: {More: [[new Float64Array([8])]]}, Text: 'done'};
			},
			Source: function (names) {
				return this.$Service('Workers').Source(this, names);
			}
		});

		pool = workers.Pool(name, {[name]: ['Make']}, 1);

		expect(pool.Inline()).toBe(false);

		made = await run(pool, name, 'Make', [200000]);

		expect(made.Numbers.length).toBe(200000);
		expect(made.Numbers[199999]).toBe(99999.5);
		expect(Array.from(made.Parts[0].Positions)).toEqual([5, 6]);
		expect(Array.from(made.Parts[0].Indices)).toEqual([7]);
		expect(Array.from(made.Parts[1].Whole)).toEqual([1, 2, 3, 4]);
		expect(Array.from(made.Parts[1].Half)).toEqual([3, 4]);
		expect(made.Parts[1].Half.buffer).toBe(made.Parts[1].Whole.buffer);
		expect(Array.from(made.Deep.More[0][0])).toEqual([8]);
		expect(made.Text).toBe('done');
		expect(source).not.toMatch(/Object\.keys\(value\)\.forEach\(function \(key\) \{ moved/);

		pool.Destroy();
	});

	/* A worker of Share made later gets what was shared before it; once all are made the pool keeps nothing of it. */
	it('sends a worker of Share made later what was shared before it, and keeps none of it once all are made', async function () {
		var name = service();
		var was = workers.Most;
		var pool;
		var read;

		try {
			workers.Most = 1;
			pool = workers.Pool(name, {[name]: ['Plus', 'Twice', 'Read']}, 2, {Share: 2});

			pool.Share('ground', {Value: 9});

			expect(pool.Kept()).toBe(1);

			/* Many at once: the second worker made, and told what is shared. */
			read = await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(function () {
				return run(pool, name, 'Read', ['ground']);
			}));
			read = read.concat(await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(function () {
				return run(pool, name, 'Read', ['ground']);
			})));

			expect(read.every(function (value) {
				return value === 9;
			})).toBe(true);
			expect(pool.Kept()).toBe(0);
		}
		finally {
			workers.Most = was;

			if (pool)
				pool.Destroy();
		}
	});

	/* Most: a pool of a size of 3 has as many workers as Most lets it, for the pools made after it is set. */
	it('makes a pool of no more workers than Most, whatever its size', async function () {
		var name = unique('Who');
		var was = workers.Most;

		Elemenx.Service(name, {
			Who: function () {
				this.Mark = this.Mark || String(Math.random());

				return this.Mark;
			},
			Source: function (names) {
				return this.$Service('Workers').Source(this, names);
			}
		});

		async function count (pool) {
			var marks = await Promise.all([0, 1, 2, 3, 4, 5].map(function () {
				return run(pool, name, 'Who', []);
			}));

			pool.Destroy();

			return marks.filter(function (one, index) {
				return marks.indexOf(one) === index;
			}).length;
		}

		/* 4 unless told (the tests of the library tell fewer: tests/library.js). */
		expect(source).toMatch(/\n\tMost: 4,\n/);

		try {
			workers.Most = 4;

			expect(await count(workers.Pool(unique('Many'), {[name]: ['Who']}, 3))).toBe(3);

			workers.Most = 1;

			expect(await count(workers.Pool(unique('One'), {[name]: ['Who']}, 3))).toBe(1);

			/*
			 * Contract: Share lets a pool have so many times Most, never more than its size: its first jobs go to as many as
			 * without it (their first job is the dear one), the rest join while more wait in the page than it has workers.
			 */
			var shared = workers.Pool(unique('Shared'), {[name]: ['Who']}, 3, {Share: 2});
			var first = [await run(shared, name, 'Who', []), await run(shared, name, 'Who', [])];

			expect(shared.Workers()).toBe(1);

			var all = first.concat(await Promise.all([0, 1, 2, 3, 4, 5, 6, 7].map(function () {
				return run(shared, name, 'Who', []);
			})));

			shared.Destroy();

			expect(first.filter(function (one, index) {
				return first.indexOf(one) === index;
			}).length).toBe(1);
			expect(all.filter(function (one, index) {
				return all.indexOf(one) === index;
			}).length).toBe(2);
			expect(await count(workers.Pool(unique('Capped'), {[name]: ['Who']}, 3, {Share: 8}))).toBeLessThanOrEqual(3);
		}
		finally {
			workers.Most = was;
		}
	});

	/*
	 * Contract: Total, the most workers of all the pools of a page; pools of the same workers, a Service one in a worker for
	 * all of them. Regression: each pool of its own workers, a page of a planet had 16, each with a planet of its own, and
	 * its tab took 3 GB.
	 */
	it('keeps all the pools of a page within Total workers, and a Service one in a worker for all the pools it carries', async function () {
		var name = unique('Kept');
		var was = workers.Most;
		var wasTotal = workers.Total;
		var made = [];

		Elemenx.Service(name, {
			Keep: function (value) {
				this.Value = value;

				return value;
			},
			Made: function () {
				return this.Value === undefined ? null : this.Value;
			},
			Source: function (names) {
				return this.$Service('Workers').Source(this, names);
			}
		});

		/* 4 unless told. */
		expect(source).toMatch(/\n\tTotal: 4,\n/);

		try {
			workers.Most = 4;
			workers.Total = 3;

			made = [workers.Pool(unique('First'), {[name]: ['Keep']}, 2), workers.Pool(unique('Second'), {[name]: ['Made']}, 2), workers.Pool(unique('Wide'), {[name]: ['Made']}, 4)];

			/* The two of a size of the same two workers; the wide one has them and one more, no fourth. */
			expect(made.map(function (pool) {
				return pool.Workers();
			})).toEqual([2, 2, 3]);
			expect(workers.Threads().List.length).toBe(3);

			/* What a run of the first pool made, a run of the second reads in the same worker: one Service there, not one a pool. */
			await Promise.all([run(made[0], name, 'Keep', [5]), run(made[0], name, 'Keep', [5])]);

			expect(await Promise.all([run(made[1], name, 'Made', []), run(made[1], name, 'Made', [])])).toEqual([5, 5]);

			/* Gone, a pool lets go of the workers no other has. */
			made[2].Destroy();

			expect(workers.Threads().List.length).toBe(2);

			made[0].Destroy();
			made[1].Destroy();

			expect(workers.Threads().List.length).toBe(0);
		}
		finally {
			workers.Most = was;
			workers.Total = wasTotal;

			made.forEach(function (pool) {
				pool.Destroy();
			});
		}
	});

	/*
	 * Regression: a pool whose source a worker could not load (a member of no source: a function of the browser) failed the
	 * worker, and every pool that worker was shared by ran in the page from then on (the ground of the scenes of the tests
	 * after it). That pool alone runs in the page; the others of the worker go on in it.
	 */
	it('runs in the page only the pool whose source a worker cannot load, the others of its workers going on', async function () {
		var name = service();
		var broken = unique('Broken');
		var was = workers.Most;
		var wasTotal = workers.Total;
		var good = null;
		var bad = null;

		Elemenx.Service(broken, {
			Bound: Math.max,
			Plain: function (a) {
				return a + 1;
			},
			Source: function (names) {
				return this.$Service('Workers').Source(this, names);
			}
		});

		try {
			workers.Most = 2;
			workers.Total = 2;

			good = workers.Pool(unique('Good'), {[name]: ['Plus', 'Twice', 'Read']}, 2);

			expect(await run(good, name, 'Twice', [3])).toBe(6);

			/* Of the same workers: its source fails in them, its run comes from the page all the same. */
			bad = workers.Pool(unique('Bad'), {[broken]: ['Bound', 'Plain']}, 2);

			expect(await run(bad, broken, 'Plain', [1])).toBe(2);
			expect(bad.Inline()).toBe(true);

			expect(await run(good, name, 'Twice', [4])).toBe(8);
			expect(good.Inline()).toBe(false);
			expect(good.Workers()).toBe(2);
		}
		finally {
			workers.Most = was;
			workers.Total = wasTotal;

			if (bad)
				bad.Destroy();

			if (good)
				good.Destroy();
		}
	});

	/*
	 * Contract: the Queue. A worker is given Ahead jobs at most, the others wait in the page: an Urgent one first, then those
	 * of the pool served the longest ago, of a pool the lowest Order; a Stale one is let go unsent, its callback never called.
	 * Regression: each job sent to a worker at once, the squares of the ground under a ship landing waited behind some 230
	 * of the globe asked high in the flight, most of them no longer wanted.
	 */
	it('gives a worker two jobs at most, the others waiting in the page: urgent, by turns of the pools, by Order; stale ones dropped', async function () {
		var name = unique('Queued');
		var was = workers.Most;
		var done = [];
		var first = null;
		var second = null;
		var stale = false;

		Elemenx.Service(name, {
			Hold: function (ms, tag) {
				var end = Date.now() + ms;
				var turns = 0;

				while (Date.now() < end)
					turns++;

				return turns >= 0 ? tag : null;
			},
			Source: function (names) {
				return this.$Service('Workers').Source(this, names);
			}
		});

		function hold (pool, ms, tag, options) {
			return new Promise(function (resolve) {
				pool.Run(name, 'Hold', [ms, tag], function (error, value) {
					done.push(error ? error.message : value);

					resolve();
				}, options);
			});
		}

		expect(source).toMatch(/\n\tAhead: 2,\n/);

		try {
			workers.Most = 1;

			var names = [unique('First'), unique('Second')];

			first = workers.Pool(names[0], {[name]: ['Hold']}, 1);
			second = workers.Pool(names[1], {[name]: ['Hold']}, 1);

			/* Of one worker, both. */
			expect(workers.Threads().List.filter(function (thread) {
				return thread.Pools[names[0]] && thread.Pools[names[1]];
			}).length).toBe(1);

			var all = [hold(first, 400, 'a'), hold(first, 0, 'b'), hold(first, 0, 'far', {Order: 5}), hold(first, 0, 'near', {Order: 1}), hold(first, 0, 'gone', {Stale: function () {
				return stale;
			}}), hold(second, 0, 'other'), hold(first, 0, 'urgent', {Urgent: true})];

			/* Two sent, five waiting in the page. */
			expect(first.Waiting()).toBe(6);
			expect(workers.Threads().Queue.length).toBe(5);

			stale = true;

			await Promise.all(all.filter(function (one, index) {
				return index !== 4;
			}));

			expect(done).toEqual(['a', 'b', 'urgent', 'other', 'near', 'far']);
			expect(first.Waiting()).toBe(0);
			expect(second.Waiting()).toBe(0);
			expect(workers.Threads().Queue.length).toBe(0);
		}
		finally {
			workers.Most = was;

			if (first)
				first.Destroy();

			if (second)
				second.Destroy();
		}
	});

	/* With no worker a run goes in the page, a method of the Service as it is, calling the others of it. */
	it('runs a method in the page with its Service as this when there is no worker', async function () {
		var name = service();
		var real = window.Worker;
		var pool;
		var value = null;

		window.Worker = undefined;

		try {
			pool = workers.Pool(unique('Here'), {[name]: ['Plus', 'Twice']});

			pool.Run(name, 'Twice', [21], function (error, result) {
				value = error ? error.message : result;
			});
		}
		finally {
			window.Worker = real;
		}

		expect(pool.Inline()).toBe(true);
		expect(value).toBe(42);

		pool.Destroy();
	});

	/* Regression: the lists of members were written by hand in each pool and drifted apart (a method missing in one). */
	it('carries a Service told whole: every method of it and the data of its list Carried, not the caches it fills', async function () {
		var name = unique('Whole');
		var pool;

		Elemenx.Service(name, {
			Table: {a: 2},
			Cache: {},
			Carried: ['Table', 'Missing'],
			Scaled: function (key) {
				return this.Table[key] * this.Doubled(1) + (this.Cache === undefined ? 0 : 100);
			},
			Doubled: function (a) {
				return a * 2;
			},
			Source: function (names) {
				return this.$Service('Workers').Source(this, names);
			}
		});

		expect(workers.Members({Table: 1, Carried: ['Table'], Run: function () {}, $Hidden: function () {}})).toEqual(['Run', 'Table']);

		pool = workers.Pool(name, {[name]: true}, 1);

		expect(pool.Inline()).toBe(false);
		expect(await run(pool, name, 'Scaled', ['a'])).toBe(4);

		pool.Destroy();
	});
});
