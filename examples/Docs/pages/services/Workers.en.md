<!-- generated -->
# Workers

Work of the Services of the library off the main thread: workers made of the very source of their methods, with no file of their own to load, so that a long work holds no frame up.

- Pool(name, services, size) returns the workers of a name, made once: services {Service: [members] or true} names what of each Service they carry, true for all of it (Members); a Service gives the source of its members by its method Source(names); size how many (by the cores of the device, 1 to Most). Its methods: Run(service, method, args, callback(error, result), options) (the method of the Service in a worker, on the data of args; the lists of numbers of the result come back as they are, Float32Array or Uint32Array, moved, not copied; options of the Queue: Urgent, Order, Stale), Share(key, data) (data each worker keeps under a key, sent to each once: a method in a worker reads it by this.$Shared(key); the runs that follow see it), Waiting() (how many runs are not done), Kept() (how many of what it shares it keeps for a worker of Share made later; none once all are made), Inline() (true with no worker: the runs go at once in the page, as in Node; Share keeps nothing) and Destroy().
- Source(owner, names): the members of an object as the text of an object, its functions as they are written; what a Service gives by its method Source. A function of it may use only its arguments, this and what a worker has. names true: the Members of the object.
- Members(owner): what a worker carries of a Service told whole: every method of it (not the $ ones) and the data it names in its list Carried (its tables; not the caches it fills as it runs). Regression: the lists of the members were written by hand in each pool and drifted apart (a method of one pool was missing in the next).
- Most: the most workers a pool has (4), whatever its size: a page of many pools on a busy machine (the tests of the library, four pages at once) gives each fewer. It holds for the pools made after it is set. A pool made with options {Share} may have Share times as many (Pool(name, services, size, {Share: 2})): the one whose work a page waits on most.
- Total: the most workers of all the pools of a page together (4). The pools are of the same workers: a pool takes those there are first, a worker more only when it has all of them. In a worker a Service of a name is one for all the pools it carries (what one makes, a planet, is kept for the others). Regression: each pool of its own workers, a page of a planet had 16, each with a planet of its own, and its tab took 3 GB.
- Queue: the jobs of all the pools wait in the page, a worker given Ahead of them at most (2: one at work, one next). The next to go: an Urgent one (Run options), then one of the pool served the longest ago (by turns: a pool of many jobs holds no other up), of it the lowest Order (how far what it makes is), the oldest of those. One whose Stale() is true by then is let go unsent, its callback never called. A job sees what is shared when it goes, not when it was asked. Regression: each job sent to a worker at once, the squares of the ground under a ship landing waited behind some 230 squares of the globe of the flight before it, asked when the ship was high, most of them no longer wanted.

In a worker, this.$Service(name) of a member is what the worker carries of that Service.

## Methods

- `Source(owner, names)`
- `Members(owner)`
- `Pool(name, services, size, options)`

## Tests

- [Workers runs the methods of Services in workers made of their source, and in the page when it cannot](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L5990) — `tests/regression/library-scene.test.js`
- [shares data with every worker once: the runs that follow read it, and the next share takes its place](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L50) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [gives back what a job made with its typed lists moved, a long list of numbers walked by its places](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L80) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [sends a worker of Share made later what was shared before it, and keeps none of it once all are made](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L122) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [makes a pool of no more workers than Most, whatever its size](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L158) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [keeps all the pools of a page within Total workers, and a Service one in a worker for all the pools it carries](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L230) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [runs in the page only the pool whose source a worker cannot load, the others of its workers going on](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L295) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [gives a worker two jobs at most, the others waiting in the page: urgent, by turns of the pools, by Order; stale ones dropped](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L349) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [runs a method in the page with its Service as this when there is no worker](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L428) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
- [carries a Service told whole: every method of it and the data of its list Carried, not the caches it fills](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxCommon/services/Workers/Workers.test.js#L454) — `libraries/ElemenxCommon/services/Workers/Workers.test.js`
