import { beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx } from '../setup.js';
import { Use } from '../library.js';

var blueprints;

function compile (job) {
	return new Promise(function (done, failed) {
		Elemenx.Compilers.Run(job, function (error, result) {
			if (error) failed(Object.assign(error, {Result: result}));
			else done(result);
		});
	});
}

/* A graph of blocks in a few lines: blocks {id: [type, properties]}, links [[from, out, to, in]]. */
function graph (name, parameters, blocks, links) {
	var made = blueprints.Create('generator', {name: name, parameters: parameters || []});

	Object.keys(blocks).forEach(function (id) {
		blueprints.Add(made, blocks[id][0], {id: id, properties: blocks[id][1] || {}});
	});

	links.forEach(function (link) {
		blueprints.Link(made, [link[0], link[1]], [link[2], link[3]]);
	});

	return made;
}

function define (name, made) {
	Elemenx.Resources('Blueprints', name, made);

	return made;
}

describe('Contract: graphs of blocks as functions, lists and loops, made into the IR of Elemenx.Compilers', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:Blueprints']);

		blueprints = Elemenx.Service('Blueprints');

		/* A function: Item and Sum in, their sum out. */
		define('test-ir/sum', graph('sum', [], {
			item: ['Input', {Name: 'Item'}], sum: ['Input', {Name: 'Sum'}], add: ['Add'], out: ['Result', {Key: 'Sum'}]
		}, [['item', 'Value', 'add', 'A'], ['sum', 'Value', 'add', 'B'], ['add', 'Out', 'out', 'Value']]));

		/* What it is called with first, so that the blocks that call it have its pins. */
		define('test-ir/branches', graph('branches', [], {depth: ['Input', {Name: 'Depth'}], out: ['Result', {Key: 'Value'}]}, []));

		/* A branch: itself and two branches of one less depth each, while its depth is over 0. */
		define('test-ir/branches', graph('branches', [], {
			depth: ['Input', {Name: 'Depth'}],
			zero: ['Number', {Value: 0}], one: ['Number', {Value: 1}], two: ['Number', {Value: 2}],
			more: ['Compare', {Operator: '>'}], count: ['Select'], less: ['Subtract'],
			children: ['Repeat', {Graph: 'test-ir/branches', Take: 'Value'}],
			total: ['Reduce', {Graph: 'test-ir/sum'}],
			self: ['Add'], out: ['Result', {Key: 'Value'}]
		}, [
			['depth', 'Value', 'more', 'A'], ['zero', 'Value', 'more', 'B'],
			['more', 'Out', 'count', 'Test'], ['two', 'Value', 'count', 'A'], ['zero', 'Value', 'count', 'B'],
			['depth', 'Value', 'less', 'A'], ['one', 'Value', 'less', 'B'],
			['count', 'Out', 'children', 'Count'], ['less', 'Out', 'children', 'Depth'],
			['children', 'List', 'total', 'List'], ['zero', 'Value', 'total', 'Initial'],
			['one', 'Value', 'self', 'A'], ['total', 'Sum', 'self', 'B'], ['self', 'Out', 'out', 'Value']
		]));
	});

	it('runs a graph that calls itself through a list of its own, as a function, by the IR in JavaScript as it runs', async function () {
		var main = graph('main', [{key: 'Depth', type: 'float', value: 3}, {key: 'Seed', type: 'text', value: 'house-7'}, {key: 'Class', type: 'text', value: 'tower'}], {
			depth: ['Parameter', {Key: 'Depth'}], seed: ['Parameter', {Key: 'Seed'}], kind: ['Parameter', {Key: 'Class'}],
			roof: ['Text', {Value: 'roof'}],
			tree: ['Call', {Graph: 'test-ir/branches'}],
			chance: ['Random'],
			table: ['Table', {Rows: {hut: 'thatch', tower: 'flat'}, Default: 'gable'}],
			count: ['Result', {Key: 'Count'}], luck: ['Result', {Key: 'Chance'}], shape: ['Result', {Key: 'Roof'}]
		}, [
			['depth', 'Value', 'tree', 'Depth'], ['tree', 'Value', 'count', 'Value'],
			['seed', 'Value', 'chance', 'Seed'], ['roof', 'Value', 'chance', 'Key'], ['chance', 'Value', 'luck', 'Value'],
			['kind', 'Value', 'table', 'Key'], ['table', 'Value', 'shape', 'Value']
		]);
		var run = blueprints.Compile(main).Run;
		var made = blueprints.IR(main, {Name: 'main'});
		var result;
		var functions;

		expect(made.Diagnostics).toEqual([]);
		expect(made.Module.Functions.map(function (fn) {
			return fn.Name;
		}).sort()).toEqual(['g_main', 'g_test-ir/branches', 'g_test-ir/sum']);

		/* The very same of the graph run and of its code. */
		expect(run({})).toEqual({Count: 15, Chance: blueprints.Hash2('house-7', 'roof'), Roof: 'flat'});
		expect(run({Depth: 5, Class: 'hut'})).toMatchObject({Count: 63, Roof: 'thatch'});

		result = await compile({From: 'blueprint', To: 'js', Value: main, Options: {Name: 'main'}});
		functions = Elemenx.Compilers.Load(result.Value);

		expect(Elemenx.Compilers.Path('blueprint', 'js')).toEqual(['blueprint-ir', 'ir-js']);
		expect(functions['g_main']({}, {})).toEqual(run({}));
		expect(functions['g_main']({Depth: 5, Class: 'hut', Seed: 'other'}, {})).toEqual(run({Depth: 5, Class: 'hut', Seed: 'other'}));
		expect(functions['g_main']({Class: 'castle'}, {}).Roof).toBe('gable');
	});

	it('maps a list and takes one result of each, the values of lists of numbers each by each', async function () {
		var double = define('test-ir/double', graph('double', [], {
			item: ['Input', {Name: 'Item'}], index: ['Input', {Name: 'Index'}], two: ['Number', {Value: 2}],
			times: ['Multiply'], plus: ['Add'], out: ['Result', {Key: 'Value'}], at: ['Result', {Key: 'At'}]
		}, [['item', 'Value', 'times', 'A'], ['two', 'Value', 'times', 'B'], ['times', 'Out', 'plus', 'A'], ['index', 'Value', 'plus', 'B'], ['plus', 'Out', 'out', 'Value'], ['index', 'Value', 'at', 'Value']]));
		var main = graph('lists', [], {
			a: ['Vector', {X: 1, Y: 2, Z: 3}], b: ['Number', {Value: 10}], list: ['List', {Count: 2}],
			map: ['Map', {Graph: 'test-ir/double', Take: 'Value'}], count: ['Count'], second: ['Item'], one: ['Number', {Value: 1}],
			out: ['Result', {Key: 'List'}], size: ['Result', {Key: 'Size'}], pick: ['Result', {Key: 'Second'}]
		}, [
			['a', 'Value', 'list', 'Item1'], ['b', 'Value', 'list', 'Item2'], ['list', 'List', 'map', 'List'],
			['map', 'List', 'out', 'Value'], ['map', 'List', 'count', 'List'], ['count', 'Count', 'size', 'Value'],
			['map', 'List', 'second', 'List'], ['one', 'Value', 'second', 'Index'], ['second', 'Value', 'pick', 'Value']
		]);
		var expected = {List: [[2, 4, 6], 21], Size: 2, Second: 21};
		var functions;

		expect(double.name).toBe('double');
		expect(blueprints.Compile(main).Run({})).toEqual(expected);

		functions = Elemenx.Compilers.Load((await compile({From: 'blueprint', To: 'js', Value: main, Options: {Name: 'lists'}})).Value);

		expect(functions['g_lists']({}, {})).toEqual(expected);
	});

	it('keeps a graph that calls itself with no end from going deeper than 256, in the run and in its code', async function () {
		var endless = define('test-ir/endless', graph('endless', [], {one: ['Number', {Value: 1}], out: ['Result', {Key: 'Value'}]}, []));
		var functions;

		endless = define('test-ir/endless', graph('endless', [], {
			one: ['Number', {Value: 1}], again: ['Repeat', {Graph: 'test-ir/endless'}], out: ['Result', {Key: 'Value'}]
		}, [['one', 'Value', 'again', 'Count'], ['again', 'List', 'out', 'Value']]));

		expect(function () {
			blueprints.Compile(endless).Run({});
		}).toThrow('Elemenx Blueprints: test-ir/endless goes deeper than 256');

		functions = Elemenx.Compilers.Load((await compile({From: 'blueprint', To: 'js', Value: endless, Options: {Name: 'test-ir/endless'}})).Value);

		expect(function () {
			functions['g_test-ir/endless']({}, {});
		}).toThrow('goes deeper than 256');
	});

	it('tells a block of no IR and a graph that is not there, and stops the chain on it', async function () {
		var made = blueprints.IR(graph('noisy', [], {noise: ['Noise'], call: ['Call', {Graph: 'test-ir/nowhere'}], out: ['Result', {Key: 'Value'}], gone: ['Result', {Key: 'Gone'}]}, [['noise', 'Value', 'out', 'Value']]));
		var failed = null;

		expect(made.Diagnostics.map(function (one) {
			return one.Text;
		})).toEqual(['Elemenx Blueprints: no IR for a block Noise']);

		try {
			await compile({From: 'blueprint', To: 'js', Value: graph('noisy', [], {noise: ['Noise'], out: ['Result', {Key: 'Value'}]}, [['noise', 'Value', 'out', 'Value']])});
		}
		catch (error) {
			failed = error;
		}

		expect(failed.message).toBe('Elemenx Blueprints: no IR for a block Noise');
	});

	/* A formula in place of a block of each sum: what a graph of a building is written with. */
	it('reads a formula: its names its inputs, the same of the graph run and of its code, vectors part by part', async function () {
		var main = graph('formula', [{key: 'Floors', type: 'float', value: 4}], {
			floors: ['Parameter', {Key: 'Floors'}], height: ['Number', {Value: 3}], at: ['Vector', {X: 1, Y: 2, Z: 3}],
			top: ['Formula', {Expression: '(Floors - 0.5) * FloorHeight + (Floors > 3 ? 10 : 0)'}],
			moved: ['Formula', {Expression: 'clamp(At * 2 - [1, 1, 1], 0, 4)[2] + count([1, 2]) + -max(1, 2) + round(2.6)'}],
			kind: ['Formula', {Expression: "Floors >= 10 && Floors < 20 ? 'tower' : Floors < 3 || Floors == 7 ? 'low' : 'mid'"}],
			a: ['Result', {Key: 'Top'}], b: ['Result', {Key: 'Moved'}], k: ['Result', {Key: 'Kind'}]
		}, [
			['floors', 'Value', 'top', 'Floors'], ['height', 'Value', 'top', 'FloorHeight'], ['top', 'Value', 'a', 'Value'],
			['at', 'Value', 'moved', 'At'], ['moved', 'Value', 'b', 'Value'], ['floors', 'Value', 'kind', 'Floors'], ['kind', 'Value', 'k', 'Value']
		]);
		var run = blueprints.Compile(main).Run;
		var functions = Elemenx.Compilers.Load((await compile({From: 'blueprint', To: 'js', Value: main, Options: {Name: 'formula'}})).Value);

		expect(blueprints.NodeOf('Formula').Inputs({Expression: 'a + b * a'}).map(function (input) {
			return input.Key;
		})).toEqual(['a', 'b']);
		expect(run({})).toEqual({Top: 20.5, Moved: 7, Kind: 'mid'});
		expect(run({Floors: 12}).Kind).toBe('tower');
		[{}, {Floors: 12}, {Floors: 2}, {Floors: 7}].forEach(function (parameters) {
			expect(functions['g_formula'](parameters, {})).toEqual(run(parameters));
		});
		expect(function () {
			blueprints.Formula('1 + * 2');
		}).toThrow('Elemenx Blueprints: the formula 1 + * 2 has * out of place');
		expect(function () {
			blueprints.Formula('(1 + 2');
		}).toThrow('Elemenx Blueprints: the formula (1 + 2 expects ) at its end');
	});

	/* Regression: the run of a graph turned by the Math of the browser, its code by the own one: a building stood a last bit apart. */
	it('turns by the own Math in the run of a graph, in its Code and in its IR, to the bit', async function () {
		var own = Elemenx.Compilers.Math();
		var main = graph('turns', [], {
			x: ['Number', {Value: 0.7071}], sin: ['Sin', {}], pow: ['Pow', {}], two: ['Number', {Value: 1.37}],
			angle: ['Formula', {Expression: 'atan2(X, 0.3) * 57.29577951308232 + exp(X) + cos(X * 3.1) + pow(X, 2.5)'}],
			a: ['Result', {Key: 'Sin'}], b: ['Result', {Key: 'Pow'}], c: ['Result', {Key: 'Angle'}]
		}, [
			['x', 'Value', 'sin', 'X'], ['sin', 'Out', 'a', 'Value'], ['x', 'Value', 'pow', 'A'], ['two', 'Value', 'pow', 'B'], ['pow', 'Out', 'b', 'Value'],
			['x', 'Value', 'angle', 'X'], ['angle', 'Value', 'c', 'Value']
		]);
		var run = blueprints.Compile(main).Run({});
		var functions = Elemenx.Compilers.Load((await compile({From: 'blueprint', To: 'js', Value: main, Options: {Name: 'turns'}})).Value);
		var code = blueprints.Code(main);

		expect(run.Sin).toBe(own.sin(0.7071));
		expect(run.Pow).toBe(own.pow(0.7071, 1.37));
		expect(run.Angle).toBe(own.atan2(0.7071, 0.3) * 57.29577951308232 + own.exp(0.7071) + own.cos(0.7071 * 3.1) + own.pow(0.7071, 2.5));
		expect(functions.g_turns({}, {})).toEqual(run);
		expect(code ? code.Run({}, {}) : run).toEqual(run);
	});
});


describe('Contract: a generator of numbers as a typed function of the IR, for js and wasm (Numeric, NumericCode, Wasm)', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:Blueprints', 'service:Noise', 'service:SceneTerrainGenerator']);

		blueprints = Elemenx.Service('Blueprints');
	});

	/* The graph of relief of a ground: noise by its spec, sums, smoothsteps, three results. */
	it('makes the very results of its Code, its parameters fixed, in js and in wasm', function () {
		var relief = Elemenx.Service('SceneTerrainGenerator').LibraryRelief({Size: 2000, Height: 60, Seed: 'contract'});
		var code = blueprints.Code(relief);
		var made = blueprints.NumericCode(relief, {Ridges: 0.6});
		var wasm = Elemenx.Compilers.Instance(blueprints.Wasm(made.Numeric));
		var input = [];
		var output;
		var i;

		expect(made.Keys).toEqual(['Height', 'Moisture', 'Temperature']);
		expect(made.Numeric.Inputs).toEqual([{Name: 'X', Type: 'float'}, {Name: 'Z', Type: 'float'}]);
		expect(made.Numeric.Returns).toBe('vec3');
		/* Made once for the same graph and values. */
		expect(blueprints.NumericCode(relief, {Ridges: 0.6})).toBe(made);
		/* Of its own body read of the array (Regression: Main given forty numbers by apply made an object of each). */
		expect(made.Source).toContain('function f_g_main_array(A, L)');

		for (i = 0; i < 200; i++)
			input.push(i * 37.3 - 3000, i * -21.7 + 900);

		output = wasm.Batch('g_main', input, 200);

		for (i = 0; i < 200; i++) {
			var told = code.Run({Ridges: 0.6}, {X: input[i * 2], Z: input[i * 2 + 1]});

			expect(made.Run({}, {X: input[i * 2], Z: input[i * 2 + 1]})).toEqual(told);
			/* Its inputs of numbers read of a Float64Array in their order (MainArray): the very results, no object a number. */
			expect(made.Run.MainArray(new Float64Array([input[i * 2], input[i * 2 + 1], 0]), [])).toEqual(made.Run.Main(input[i * 2], input[i * 2 + 1]));
			expect([output[i * 3], output[i * 3 + 1], output[i * 3 + 2]]).toEqual([told.Height, told.Moisture, told.Temperature]);
		}

		/* A worker makes it of the text. */
		expect(new Function('B', 'M', 'N', made.Source)()({}, {X: 5, Z: 7})).toEqual(made.Run({}, {X: 5, Z: 7}));
	});

	it('takes vectors and choices, and says what of a graph is not of numbers', function () {
		var made = blueprints.NumericCode(graph('bent', [], {
			x: ['Input', {Name: 'X'}], v: ['Vector', {X: 1, Y: 2, Z: 3}], scaled: ['Multiply'], sin: ['Sin'], split: ['Split'], bigger: ['Compare', {Operator: '>'}], pick: ['Select'], out: ['Result', {Key: 'Value'}]
		}, [
			['v', 'Value', 'scaled', 'A'], ['x', 'Value', 'scaled', 'B'], ['scaled', 'Out', 'sin', 'X'], ['sin', 'Out', 'split', 'Vector'],
			['split', 'X', 'bigger', 'A'], ['split', 'Y', 'bigger', 'B'], ['bigger', 'Out', 'pick', 'Test'], ['split', 'X', 'pick', 'A'], ['split', 'Z', 'pick', 'B'], ['pick', 'Out', 'out', 'Value']
		]), {});
		var told = blueprints.Numeric(graph('named', [], {t: ['Text', {Value: 'a'}], out: ['Result', {Key: 'Value'}]}, [['t', 'Value', 'out', 'Value']]), {});
		var math = Elemenx.Compilers.Math();
		[0.3, 1.7, -2].forEach(function (x) {
			var s = [math.sin(x), math.sin(2 * x), math.sin(3 * x)];

			expect(made.Run({}, {X: x}).Value).toBe(s[0] > s[1] ? s[0] : s[2]);
		});

		expect(told.Diagnostics[0].Text).toBe('Elemenx Blueprints: a block Text is not of numbers');
	});
});

describe('Regression: a generator of numbers made once for its graph and the values of its parameters', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:Blueprints', 'service:Noise', 'service:SceneTerrainGenerator']);

		blueprints = Elemenx.Service('Blueprints');
	});

	/* Hash leaves the values of the parameters out: two grounds of one seed and other scales had the function of the first. */
	it('makes another function of the same blocks with other values of its parameters', function () {
		var terrain = Elemenx.Service('SceneTerrainGenerator');
		var near = blueprints.NumericCode(terrain.LibraryRelief({Size: 300, Height: 40, Water: 0, Scale: 60, Seed: 'test'}), {}, null, ['Height']);
		var far = blueprints.NumericCode(terrain.LibraryRelief({Size: 300, Height: 40, Water: 0, Scale: 260, Seed: 'test'}), {}, null, ['Height']);

		expect(far).not.toBe(near);
		expect(far.Run({}, {X: 37, Z: -12}).Height).not.toBe(near.Run({}, {X: 37, Z: -12}).Height);
		expect(near.Run({}, {X: 37, Z: -12}).Height).toBe(terrain.Flat({Size: 300, Height: 40, Water: 0, Scale: 60, Seed: 'test', Compute: 'js'}).Height(37, -12) / 40);
	});
});

describe('Contract: When of a generator of numbers, its Value made only when its Test holds', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:Blueprints', 'service:Noise']);

		blueprints = Elemenx.Service('Blueprints');
	});

	/* When: its Value alone computed inside an if (a noise finer than is asked skipped), nested; the same in js, wasm, its run and glsl. */
	it('computes what only the Value of When needs inside its if, a When in a When, the same everywhere', async function () {
		var noise = Elemenx.Service('Noise');
		var made = graph('when', [], {
			x: ['Input', {Name: 'X'}],
			fine: ['Input', {Name: 'Fine'}],
			at: ['Formula', {Expression: 'vec3(X * 0.37, 0.5, X * 0.11)'}],
			hills: ['NoiseSpec', {Type: 'simplex', Fractal: 'ridged', Octaves: 10, Warp: 0.5, WarpScale: 0.4, WarpOctaves: 3}],
			grain: ['NoiseSpec', {Type: 'simplex', Fractal: 'fbm', Octaves: 3}],
			test: ['Formula', {Expression: 'Fine < 20'}],
			small: ['Formula', {Expression: 'Fine < 1'}],
			inner: ['Formula', {Expression: 'H * 100 + G'}],
			deep: ['When', {}],
			value: ['Formula', {Expression: 'D + H * 10 + X'}],
			when: ['When', {}],
			out: ['Result', {Key: 'Height'}]
		}, [
			['x', 'Value', 'at', 'X'], ['at', 'Value', 'hills', 'Position'], ['at', 'Value', 'grain', 'Position'],
			['fine', 'Value', 'test', 'Fine'], ['fine', 'Value', 'small', 'Fine'],
			['hills', 'Value', 'inner', 'H'], ['grain', 'Value', 'inner', 'G'],
			['small', 'Value', 'deep', 'Test'], ['inner', 'Value', 'deep', 'Value'],
			['deep', 'Out', 'value', 'D'], ['hills', 'Value', 'value', 'H'], ['x', 'Value', 'value', 'X'],
			['test', 'Value', 'when', 'Test'], ['value', 'Value', 'when', 'Value'], ['x', 'Value', 'when', 'Else'],
			['when', 'Out', 'out', 'Value']
		]);
		var code = blueprints.NumericCode(made, {});
		var body = code.Numeric.Module.Functions[0].Body;
		var wasm = Elemenx.Compilers.Instance(blueprints.Wasm(code.Numeric));
		var run = blueprints.Compile(made).Run;
		var hills = noise.Make({Type: 'simplex', Fractal: 'ridged', Octaves: 10, Warp: {Amount: 0.5, Scale: 0.4, Octaves: 3}});
		var grain = noise.Make({Type: 'simplex', Fractal: 'fbm', Octaves: 3});
		var text;
		var i;

		/* No noise at the top of the function: both inside the ifs, the grain inside the inner one. */
		expect(JSON.stringify(body.filter(function (statement) {
			return statement.Op !== 'if';
		}))).not.toContain('n_read');
		expect(JSON.stringify(body.filter(function (statement) {
			return statement.Op === 'if';
		})[0].Then.filter(function (statement) {
			return statement.Op !== 'if';
		})).split('n_read').length).toBe(2);

		[[3, 40], [3, 10], [-7, 0.5], [12.5, 0.2]].forEach(function (pair) {
			var x = pair[0];
			var fine = pair[1];
			var h = hills.At(x * 0.37, 0.5, x * 0.11);
			var expected = fine < 20 ? (fine < 1 ? h * 100 + grain.At(x * 0.37, 0.5, x * 0.11) : 0) + h * 10 + x : x;

			expect(code.Run({}, {X: x, Fine: fine}).Height).toBe(expected);
			expect(wasm.Functions.g_main(x, fine)).toBe(expected);
			expect(run({}, {X: x, Fine: fine}).Height).toBe(expected);
		});

		for (i = 0; i < 3; i++)
			expect(new Function('B', 'M', 'N', code.Source)()({}, {X: i, Fine: 0.1}).Height).toBe(code.Run({}, {X: i, Fine: 0.1}).Height);

		text = (await compile({From: 'ir', To: 'glsl', Value: code.Numeric.Module})).Value;

		expect(text).toContain('if (');
	});

	/* Octaves of a noise given as an input: one function for every number of them, as a noise of that many. */
	it('takes the octaves of a noise as an input, the same as a noise of that many octaves, in js, wasm and its run', function () {
		var noise = Elemenx.Service('Noise');
		var made = graph('octaves', [], {
			x: ['Input', {Name: 'X'}],
			count: ['Input', {Name: 'Count'}],
			at: ['Formula', {Expression: 'vec3(X * 0.37, 0.5, X * 0.11)'}],
			shape: ['NoiseSpec', {Type: 'simplex', Fractal: 'fbm', Octaves: 4, Gain: 0.52}],
			out: ['Result', {Key: 'Value'}]
		}, [['x', 'Value', 'at', 'X'], ['at', 'Value', 'shape', 'Position'], ['count', 'Value', 'shape', 'Octaves'], ['shape', 'Value', 'out', 'Value']]);
		var code = blueprints.NumericCode(made, {});
		var wasm = Elemenx.Compilers.Instance(blueprints.Wasm(code.Numeric));
		var run = blueprints.Compile(made).Run;
		var text = blueprints.Code(made).Run;

		[3, 7, 10].forEach(function (count) {
			var expected = noise.Make({Type: 'simplex', Fractal: 'fbm', Octaves: count, Gain: 0.52}).At(2.5 * 0.37, 0.5, 2.5 * 0.11);

			expect(code.Run({}, {X: 2.5, Count: count}).Value).toBe(expected);
			expect(wasm.Functions.g_main(2.5, count)).toBe(expected);
			expect(run({}, {X: 2.5, Count: count}).Value).toBe(expected);
			expect(text({}, {X: 2.5, Count: count}).Value).toBe(expected);
		});

		expect(code.Run({}, {X: 2.5, Count: 0}).Value).toBe(noise.Make({Type: 'simplex', Fractal: 'fbm', Octaves: 4, Gain: 0.52}).At(2.5 * 0.37, 0.5, 2.5 * 0.11));
	});
});

describe('Contract: lists of numbers in a generator of numbers: Reduce of a known list unrolled, Item, Count, Nearest Other', function () {
	beforeAll(async function () {
		await loadElemenx();

		Use(['service:Blueprints', 'service:Noise', 'service:Geometry']);

		blueprints = Elemenx.Service('Blueprints');
	});

	/* A step of a walk against the wind: of its item (how far), its index and the sum so far, what X gives there. */
	it('runs a Reduce over a list of its parameters once for each item, the same of its Code, its js and its wasm', function () {
		define('ReduceStep', graph('ReduceStep', [], {
			item: ['Input', {Name: 'Item'}], index: ['Input', {Name: 'Index'}], sum: ['Input', {Name: 'Sum'}], x: ['Input', {Name: 'X'}],
			step: ['Formula', {Expression: 'Sum + (sin(X * Item) > 0 ? -0.05 : 0.06) + Index * 0.001'}],
			out: ['Result', {Key: 'Sum'}]
		}, [['item', 'Value', 'step', 'Item'], ['index', 'Value', 'step', 'Index'], ['sum', 'Value', 'step', 'Sum'], ['x', 'Value', 'step', 'X'], ['step', 'Value', 'out', 'Value']]));

		var made = graph('upwind', [{key: 'Steps', type: 'any', value: [1, 2, 3, 4, 5, 6]}], {
			x: ['Input', {Name: 'X'}], steps: ['Parameter', {Key: 'Steps', Type: 'floats'}], start: ['Number', {Value: 0.5}],
			walk: ['Reduce', {Graph: 'ReduceStep'}],
			count: ['Count'], last: ['Item'], two: ['Number', {Value: 5}],
			out: ['Result', {Key: 'Value'}], many: ['Result', {Key: 'Count'}], end: ['Result', {Key: 'Last'}]
		}, [['steps', 'Value', 'walk', 'List'], ['start', 'Value', 'walk', 'Initial'], ['x', 'Value', 'walk', 'X'], ['walk', 'Sum', 'out', 'Value'],
			['steps', 'Value', 'count', 'List'], ['count', 'Count', 'many', 'Value'], ['steps', 'Value', 'last', 'List'], ['two', 'Value', 'last', 'Index'], ['last', 'Value', 'end', 'Value']]);
		var code = blueprints.Compile(made);
		var numeric = blueprints.NumericCode(made, {});
		var wasm = Elemenx.Compilers.Instance(blueprints.Wasm(numeric.Numeric));
		var other = blueprints.NumericCode(made, {Steps: [2, 4]});

		expect(numeric.Keys).toEqual(['Value', 'Count', 'Last']);

		[0.3, 1.7, -2.2].forEach(function (x) {
			var sum = 0.5;

			[1, 2, 3, 4, 5, 6].forEach(function (item, index) {
				sum = sum + (Math.sin(x * item) > 0 ? -0.05 : 0.06) + index * 0.001;
			});

			expect(code.Run({}, {X: x})).toEqual({Value: sum, Count: 6, Last: 6});
			expect(numeric.Run({}, {X: x}).Value).toBeCloseTo(sum, 12);
			expect(numeric.Run({}, {X: x}).Count).toBe(6);
			expect(numeric.Run({}, {X: x}).Last).toBe(6);
			expect(Array.from(wasm.Functions.g_main(x))).toEqual([numeric.Run({}, {X: x}).Value, 6, 6]);
			expect(other.Run({}, {X: x}).Count).toBe(2);
		});
	});

	it('finds the nearest of points and the next one, and its index (Other)', function () {
		var points = [1, 0, 0, 0, 1, 0, 0, 0, 1, -1, 0, 0];
		var made = graph('plates', [{key: 'Points', type: 'any', value: points}], {
			x: ['Input', {Name: 'X'}], y: ['Input', {Name: 'Y'}], z: ['Input', {Name: 'Z'}], points: ['Parameter', {Key: 'Points', Type: 'floats'}], near: ['Nearest'],
			index: ['Result', {Key: 'Index'}], other: ['Result', {Key: 'Other'}]
		}, [['points', 'Value', 'near', 'Points'], ['x', 'Value', 'near', 'X'], ['y', 'Value', 'near', 'Y'], ['z', 'Value', 'near', 'Z'], ['near', 'Index', 'index', 'Value'], ['near', 'Other', 'other', 'Value']]);
		var numeric = blueprints.NumericCode(made, {});

		expect(Elemenx.Service('Geometry').Nearest(points, 0.2, 0.1, 0.9)).toEqual(expect.objectContaining({Index: 2, Other: 0}));
		expect(numeric.Run({}, {X: 0.2, Y: 0.1, Z: 0.9})).toEqual({Index: 2, Other: 0});
		expect(numeric.Run({}, {X: 0.1, Y: 0.9, Z: -0.2})).toEqual({Index: 1, Other: 0});
		expect(blueprints.Compile(made).Run({}, {X: -0.9, Y: 0.3, Z: 0})).toEqual({Index: 3, Other: 1});
		/* A list of its own wasm holds not: told, its js runs it. */
		expect(blueprints.Wasm(numeric.Numeric)).toBe(null);
	});
});
