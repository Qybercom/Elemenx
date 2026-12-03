/*
 * Work of the Services of the library off the main thread: workers made of the very source of their methods, with no
 * file of their own to load, so that a long work holds no frame up.
 * - Pool(name, services, size) returns the workers of a name, made once: services {Service: [members] or true} names
 *   what of each Service they carry, true for all of it (Members); a Service gives the source of its members by its
 *   method Source(names); size how many
 *   (by the cores of the device, 1 to Most). Its methods: Run(service, method, args, callback(error, result), options) (the
 *   method of the Service in a worker, on the data of args; the lists of numbers of the result come back as they
 *   are, Float32Array or Uint32Array, moved, not copied; options of the Queue: Urgent, Order, Stale), Share(key, data) (data each worker keeps under a key, sent to
 *   each once: a method in a worker reads it by this.$Shared(key); the runs that follow see it), Waiting() (how many runs
 *   are not done), Kept() (how many of what it shares it keeps for a worker of Share made later; none once all are made), Inline() (true with no worker: the runs go at once in the page, as in Node; Share keeps nothing) and
 *   Destroy().
 * - Source(owner, names): the members of an object as the text of an object, its functions as they are written; what a
 *   Service gives by its method Source. A function of it may use only its arguments, this and what a worker has. names
 *   true: the Members of the object.
 * - Members(owner): what a worker carries of a Service told whole: every method of it (not the $ ones) and the data it
 *   names in its list Carried (its tables; not the caches it fills as it runs). Regression: the lists of the members
 *   were written by hand in each pool and drifted apart (a method of one pool was missing in the next).
 * - Most: the most workers a pool has (4), whatever its size: a page of many pools on a busy machine (the tests of the
 *   library, four pages at once) gives each fewer. It holds for the pools made after it is set. A pool made with options
 *   {Share} may have Share times as many (Pool(name, services, size, {Share: 2})): the one whose work a page waits on most.
 * - Total: the most workers of all the pools of a page together (4). The pools are of the same workers: a pool takes those
 *   there are first, a worker more only when it has all of them. In a worker a Service of a name is one for all the pools
 *   it carries (what one makes, a planet, is kept for the others). Regression: each pool of its own workers, a page of a
 *   planet had 16, each with a planet of its own, and its tab took 3 GB.
 * - Queue: the jobs of all the pools wait in the page, a worker given Ahead of them at most (2: one at work, one next).
 *   The next to go: an Urgent one (Run options), then one of the pool served the longest ago (by turns: a pool of many
 *   jobs holds no other up), of it the lowest Order (how far what it makes is), the oldest of those. One whose Stale()
 *   is true by then is let go unsent, its callback never called. A job sees what is shared when it goes, not when it
 *   was asked. Regression: each job sent to a worker at once, the squares of the ground under a ship landing waited
 *   behind some 230 squares of the globe of the flight before it, asked when the ship was high, most of them no longer
 *   wanted.
 * In a worker, this.$Service(name) of a member is what the worker carries of that Service.
 */
Elemenx.Service('Workers', {
	$Meta: {
		Description: 'Work of the Services of the library off the main thread: workers made of the source of their methods.',
		Methods: ['Pool(name, services, size, options)', 'Source(owner, names)', 'Members(owner)']
	},

	/* The most workers a pool has, whatever its size (see the header). */
	Most: 4,

	/* The most workers of all the pools of a page (see the header). */
	Total: 4,

	/* The most jobs a worker is given at once, the others waiting in the page (see the header). */
	Ahead: 2,

	Source: function (owner, names) {
		function text (value) {
			if (typeof value === 'function') return value.toString();

			if (value && typeof value === 'object' && !Array.isArray(value)) {
				return '{' + Object.keys(value).map(function (key) {
					return JSON.stringify(key) + ': ' + text(value[key]);
				}).join(',\n') + '}';
			}

			return JSON.stringify(value === undefined ? null : value);
		}

		return '{' + (names === true ? this.Members(owner) : names).map(function (name) {
			return JSON.stringify(name) + ': ' + text(owner[name]);
		}).join(',\n') + '}';
	},

	Members: function (owner) {
		var carried = Array.isArray(owner.Carried) ? owner.Carried : [];

		return Object.keys(owner).filter(function (name) {
			return name.charAt(0) !== '$' && typeof owner[name] === 'function';
		}).concat(carried.filter(function (name) {
			return owner[name] !== undefined;
		}));
	},

	/*
	 * The workers of the page, shared by its pools: each knows nothing of a pool till it is given its source (Load); the
	 * Services of the sources it is given are one of a name (ElemenxLoad: a Service it has takes the members of the new
	 * source, keeps what it made).
	 */
	Threads: function () {
		var self = this;
		var threads = this.ThreadsMade;
		var boot;

		if (threads)
			return threads;

		boot = 'var services = {};\n'
			+ 'var shared = {};\n'
			+ 'self.ElemenxLoad = function (given) {\n'
			+ '	Object.keys(given).forEach(function (name) {\n'
			+ '		var one = given[name];\n'
			+ '		var have = services[name];\n'
			+ '		if (have) { Object.keys(one).forEach(function (key) { have[key] = one[key]; }); return; }\n'
			+ '		services[name] = one;\n'
			+ '		one.$Service = function (other) { return services[other]; };\n'
			+ '		one.$Shared = function (key) { return shared[key]; };\n'
			+ '	});\n'
			+ '};\n'
			/*
			 * The buffers of what a job made, given over with it: a list by its places, its numbers passed by at once. Regression:
			 * the keys of each list taken as texts (a text a number), hundreds of megabytes of them in the heap of a worker.
			 */
			+ 'function moved (value, list) {\n'
			+ '	var key;\n'
			+ '	var i;\n'
			+ '	if (!value || typeof value !== \'object\') return list;\n'
			+ '	if (value.buffer instanceof ArrayBuffer) { if (list.indexOf(value.buffer) === -1) list.push(value.buffer); return list; }\n'
			+ '	if (Array.isArray(value)) { for (i = 0; i < value.length; i++) if (value[i] && typeof value[i] === \'object\') moved(value[i], list); return list; }\n'
			+ '	for (key in value) if (Object.prototype.hasOwnProperty.call(value, key) && value[key] && typeof value[key] === \'object\') moved(value[key], list);\n'
			+ '	return list;\n'
			+ '}\n'
			+ 'onmessage = function (event) {\n'
			+ '	var job = event.data;\n'
			+ '	var result;\n'
			+ '	if (job.Load !== undefined) { try { importScripts(job.Load); } catch (error) { postMessage({Failed: job.Pool, Error: String(error && error.message || error)}); } return; }\n'
			+ '	if (job.Share !== undefined) { shared[job.Share] = job.Data; return; }\n'
			+ '	try { result = services[job.Service][job.Method].apply(services[job.Service], job.Args); }\n'
			+ '	catch (error) { postMessage({ID: job.ID, Error: String(error && error.message || error)}); return; }\n'
			+ '	postMessage({ID: job.ID, Result: result}, moved(result, []));\n'
			+ '};\n';

		threads = this.ThreadsMade = {List: [], Jobs: {}, Queue: [], Next: 0, Turn: 0, Url: null};
		threads.Url = URL.createObjectURL(new Blob([boot], {type: 'application/javascript'}));

		/* A job done: told to whoever asked, the pool of it maybe given a worker more. */
		threads.Answer = function (event) {
			var data = event.data;
			var job = threads.Jobs[data.ID];
			var failed = data.Failed !== undefined ? (self.Pools || {})[data.Failed] : null;

			/*
			 * The source of a pool that a worker could not load: that pool runs in the page, the others of the worker go on.
			 * Regression: the worker failed, and every pool it was shared by with it (the ground of a scene by a pool of broken
			 * source) ran in the page from then on.
			 */
			if (failed) {
				failed.Fail();

				return;
			}

			if (!job) return;

			delete threads.Jobs[data.ID];

			job.Thread.Waiting--;

			job.Pool.Done(job);

			threads.Pump();

			if (data.Error !== undefined) job.Callback(new Error(data.Error));
			else job.Callback(null, data.Result);
		};

		/*
		 * The jobs waiting in the page given to the workers free of them, Ahead to each at most (see the header): the urgent
		 * first, then those of the pool served the longest ago, the lowest Order of it, the oldest of those. One no longer
		 * wanted (Stale) is let go unsent.
		 */
		threads.Pump = function () {
			var most = Math.max(1, Number(self.Ahead) || 2);

			threads.List.forEach(function (thread) {
				var job;

				while (thread.Waiting < most) {
					job = threads.Pick(thread);

					if (!job) return;

					threads.Send(thread, job);
				}
			});
		};

		/* Whether a job goes to a worker before another (Pick). */
		function before (one, other) {
			if (one.Urgent !== other.Urgent) return one.Urgent;

			if (one.Pool !== other.Pool)
				return one.Pool.Served() < other.Pool.Served();

			if (one.Order !== other.Order)
				return one.Order < other.Order;

			return one.ID < other.ID;
		}

		threads.Pick = function (thread) {
			var queue = threads.Queue;
			var best = null;
			var i;

			for (i = 0; i < queue.length; i++) {
				var job = queue[i];

				if (job.Stale && job.Stale()) {
					queue.splice(i--, 1);

					job.Pool.Dropped(job);

					continue;
				}

				if (job.Serves(thread) && (!best || before(job, best)))
					best = job;
			}

			if (best)
				queue.splice(queue.indexOf(best), 1);

			return best;
		};

		threads.Send = function (thread, job) {
			job.Thread = thread;
			threads.Jobs[job.ID] = job;
			thread.Waiting++;

			job.Pool.Sent(job);

			thread.Worker.postMessage({ID: job.ID, Service: job.Service, Method: job.Method, Args: job.Args});
		};

		/* A worker that cannot run (a page that forbids them): the pools of it run in the page from then on. */
		threads.Fail = function (thread) {
			thread.Worker.terminate();

			threads.List.splice(threads.List.indexOf(thread), 1);

			Object.keys(thread.Pools).forEach(function (name) {
				var pool = (self.Pools || {})[name];
				if (pool)
					pool.Fail();
			});
		};

		threads.Spawn = function () {
			var thread = {Worker: new Worker(threads.Url), Waiting: 0, Pools: {}};

			thread.Worker.onmessage = threads.Answer;
			thread.Worker.onerror = function () {
				threads.Fail(thread);
			};

			threads.List.push(thread);

			return thread;
		};

		/* One no pool has any more: let go (a worker idle costs what it carries). */
		threads.Free = function (thread) {
			if (Object.keys(thread.Pools).length) return;

			thread.Worker.terminate();

			threads.List.splice(threads.List.indexOf(thread), 1);
		};

		return threads;
	},

	Pool: function (name, services, size, options) {
		var self = this;
		var pools = this.Pools = this.Pools || {};
		/* Share: a pool whose work the page waits on most may have so many times Most (the ground under a ship coming down). */
		var share = Math.max(1, Number(options && options.Share) || 1);
		var total = Math.max(1, Number(this.Total) || 4);
		var count = Math.max(1, Math.min(total, Math.max(1, Number(this.Most) || 4) * share, Number(size) || (typeof navigator !== 'undefined' && navigator.hardwareConcurrency || 2) - 1));
		/*
		 * Its workers given work at first: as many as without Share; one more each time a job is done while all of them have
		 * two waiting (a worker's first job makes what it keeps: a planet, its rivers, half a minute; eight cold at once came
		 * later than four). Regression: all of them at once, the squares of a globe came after 30 s, not in it.
		 */
		var active = Math.max(1, Math.min(count, Math.ceil(count / share)));
		/* The workers of the page it has, the first ones its runs go to. */
		var mine = [];
		var waiting = 0;
		/* Its jobs waiting in the page (the Queue of the workers), and when it was last given one to a worker (Pick). */
		var queued = 0;
		var served = 0;
		/* What it shares (Share), sent again to a worker it is given later; the source of what it carries. */
		var kept = {};
		var url = null;
		var threads = null;
		var inline = typeof Worker === 'undefined' || typeof Blob === 'undefined' || typeof URL === 'undefined' || !URL.createObjectURL;
		var pool;

		if (pools[name])
			return pools[name];

		/* What a worker runs of it: the members it carries, each Service knowing the others. */
		function source () {
			return 'ElemenxLoad({' + Object.keys(services).map(function (service) {
				return JSON.stringify(service) + ': ' + self.$Service(service).Source(services[service]);
			}).join(',\n') + '});\n';
		}

		/* A run in the page: what a pool does with no worker, or when its workers failed; the Service is this of its method. */
		function here (job) {
			var service = self.$Service(job.Service);
			var result;

			try {
				result = service[job.Method].apply(service, job.Args);
			}
			catch (error) {
				job.Callback(error);

				return;
			}

			job.Callback(null, result);
		}

		/* All it will have: nothing more to send a worker given it later. */
		function full () {
			return mine.length >= count || threads.List.length >= total && mine.length >= threads.List.length;
		}

		/*
		 * A worker more: the first of the page it has not yet, a new one only when it has them all; so the pools of a size
		 * are of the same workers (those of a planet: one planet in each of two). Regression: a new one each time, each pool
		 * of a planet made one of its own planet.
		 */
		function take () {
			var thread = threads.List.filter(function (one) {
				return !one.Pools[name];
			})[0];
			if (!thread && threads.List.length < total)
				thread = threads.Spawn();

			if (!thread)
				return false;

			thread.Pools[name] = true;

			thread.Worker.postMessage({Load: url, Pool: name});

			Object.keys(kept).forEach(function (key) {
				thread.Worker.postMessage({Share: key, Data: kept[key]});
			});

			mine.push(thread);

			if (full())
				kept = {};

			return true;
		}

		if (!inline) {
			try {
				threads = this.Threads();
				url = URL.createObjectURL(new Blob([source()], {type: 'application/javascript'}));

				while (mine.length < active && take()) {
					/* taken */
				}

				active = Math.max(1, mine.length);
			}
			catch (error) {
				inline = true;
			}
		}

		/* Whether a worker is one it gives work to (Pick). */
		function serves (thread) {
			var index = mine.indexOf(thread);

			return index >= 0 && index < active;
		}

		/* Its jobs waiting in the page, taken out of the Queue of the workers. */
		function unqueue () {
			var left = threads.Queue.filter(function (job) {
				return job.Pool === pool;
			});

			threads.Queue = threads.Queue.filter(function (job) {
				return job.Pool !== pool;
			});

			queued = 0;

			return left;
		}

		pool = {
			/*
			 * options: Urgent (before the jobs of every pool not urgent), Order (a number: the lower of its jobs go first, as
			 * how far what it makes is), Stale() (true once it is no longer wanted: let go before it is sent, its callback never
			 * called).
			 */
			Run: function (service, method, args, callback, options) {
				var job = {ID: 0, Service: service, Method: method, Args: args || [], Callback: callback || function () {}, Pool: pool, Serves: serves};

				if (inline) {
					here(job);

					return;
				}

				job.ID = ++threads.Next;
				job.Urgent = !!(options && options.Urgent);
				job.Order = options && isFinite(options.Order) ? Number(options.Order) : 0;
				job.Stale = options && typeof options.Stale === 'function' ? options.Stale : null;
				waiting++;
				queued++;

				threads.Queue.push(job);

				threads.Pump();
			},

			/* Data every worker keeps under a name, sent to each once: what the runs of a while share (the field of a ground). */
			Share: function (key, data) {
				if (inline) return;

				/*
				 * Kept for a worker given it later only while one may be. Regression: kept by every pool for ever, the shared
				 * grounds of every scene of a page piled up in it till the page broke.
				 */
				if (!full())
					kept[key] = data;

				mine.forEach(function (thread) {
					thread.Worker.postMessage({Share: key, Data: data});
				});
			},

			/*
			 * A job of it done (Threads): one worker more while more of its jobs wait in the page than it has workers (each of
			 * them busy, and as much again to come).
			 */
			Done: function () {
				waiting--;

				if (active < count && !inline && queued > active) {
					if (mine.length > active || take())
						active++;
				}
			},

			/* A job of it given to a worker (Threads). */
			Sent: function () {
				queued--;
				served = ++threads.Turn;
			},

			/* A job of it let go unsent: no longer wanted (Stale). */
			Dropped: function () {
				queued--;
				waiting--;
			},

			/* When it was last given a job to a worker: the pool served the longest ago goes first. */
			Served: function () {
				return served;
			},

			/* Its workers failed: its runs not done and those to come go in the page. */
			Fail: function () {
				var left = unqueue();

				inline = true;
				kept = {};

				Object.keys(threads.Jobs).forEach(function (id) {
					var job = threads.Jobs[id];
					if (job.Pool !== pool) return;

					delete threads.Jobs[id];

					job.Thread.Waiting--;
					waiting--;

					here(job);
				});

				mine.forEach(function (thread) {
					delete thread.Pools[name];

					if (threads.List.indexOf(thread) >= 0)
						threads.Free(thread);
				});

				mine = [];

				left.forEach(function (job) {
					waiting--;

					here(job);
				});

				threads.Pump();
			},

			Waiting: function () {
				return waiting;
			},

			/* How many of what it shares it keeps in the page for a worker given it later (none once it has all it will). */
			Kept: function () {
				return Object.keys(kept).length;
			},

			Inline: function () {
				return inline;
			},

			/* How many workers of the page it has. */
			Workers: function () {
				return mine.length;
			},

			Destroy: function () {
				if (threads) {
					unqueue();

					Object.keys(threads.Jobs).forEach(function (id) {
						var job = threads.Jobs[id];
						if (job.Pool !== pool) return;

						delete threads.Jobs[id];

						job.Thread.Waiting--;
					});

					mine.forEach(function (thread) {
						delete thread.Pools[name];

						threads.Free(thread);
					});

					threads.Pump();
				}

				mine = [];
				waiting = 0;
				kept = {};

				if (url)
					URL.revokeObjectURL(url);

				url = null;

				delete pools[name];
			}
		};

		pools[name] = pool;

		return pool;
	}
});
