/*
 * Work of the Services of the library off the main thread: workers made of the very source of their methods, with no
 * file of their own to load, so that a long work holds no frame up.
 * - Pool(name, services, size) returns the workers of a name, made once: services {Service: [members] or true} names
 *   what of each Service they carry, true for all of it (Members); a Service gives the source of its members by its
 *   method Source(names); size how many
 *   (by the cores of the device, 1 to Most). Its methods: Run(service, method, args, callback(error, result)) (the
 *   method of the Service in a worker, on the data of args; the lists of numbers of the result come back as they
 *   are, Float32Array or Uint32Array, moved, not copied), Share(key, data) (data each worker keeps under a key, sent to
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
			+ 'function moved (value, list) {\n'
			+ '	if (value && value.buffer instanceof ArrayBuffer) { if (list.indexOf(value.buffer) === -1) list.push(value.buffer); return list; }\n'
			+ '	if (value && typeof value === \'object\') Object.keys(value).forEach(function (key) { moved(value[key], list); });\n'
			+ '	return list;\n'
			+ '}\n'
			+ 'onmessage = function (event) {\n'
			+ '	var job = event.data;\n'
			+ '	var result;\n'
			+ '	if (job.Load !== undefined) { importScripts(job.Load); return; }\n'
			+ '	if (job.Share !== undefined) { shared[job.Share] = job.Data; return; }\n'
			+ '	try { result = services[job.Service][job.Method].apply(services[job.Service], job.Args); }\n'
			+ '	catch (error) { postMessage({ID: job.ID, Error: String(error && error.message || error)}); return; }\n'
			+ '	postMessage({ID: job.ID, Result: result}, moved(result, []));\n'
			+ '};\n';

		threads = this.ThreadsMade = {List: [], Jobs: {}, Next: 0, Url: null};
		threads.Url = URL.createObjectURL(new Blob([boot], {type: 'application/javascript'}));

		/* A job done: told to whoever asked, the pool of it maybe given a worker more. */
		threads.Answer = function (event) {
			var data = event.data;
			var job = threads.Jobs[data.ID];
			if (!job) return;

			delete threads.Jobs[data.ID];

			job.Thread.Waiting--;

			job.Pool.Done(job);

			if (data.Error !== undefined) job.Callback(new Error(data.Error));
			else job.Callback(null, data.Result);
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

			thread.Worker.postMessage({Load: url});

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

		pool = {
			Run: function (service, method, args, callback) {
				var job = {ID: 0, Service: service, Method: method, Args: args || [], Callback: callback || function () {}, Pool: pool};
				var thread;

				if (inline) {
					here(job);

					return;
				}

				thread = mine.slice(0, active).reduce(function (best, each) {
					return each.Waiting < best.Waiting ? each : best;
				});

				job.ID = ++threads.Next;
				job.Thread = thread;
				threads.Jobs[job.ID] = job;
				thread.Waiting++;
				waiting++;

				thread.Worker.postMessage({ID: job.ID, Service: service, Method: method, Args: job.Args});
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

			/* A job of it done (Threads): one worker more while all it gives work to have two waiting. */
			Done: function () {
				waiting--;

				if (active < count && !inline && mine.slice(0, active).every(function (each) {
					return each.Waiting >= 2;
				})) {
					if (mine.length > active || take())
						active++;
				}
			},

			/* Its workers failed: its runs not done and those to come go in the page. */
			Fail: function () {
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
