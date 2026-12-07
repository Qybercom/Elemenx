import { describe, expect, it } from 'vitest';
import fs from 'fs';
import path from 'path';
import vm from 'vm';
import zlib from 'zlib';

var root = path.join(import.meta.dirname, '..', '..', '..');

/* The Blend Service with the ones it asks for (Math, Gltf, ModelFormats), as the Library defines them. */
function create () {
	var definitions = {};
	var context = {
		Elemenx: {
			Service: function (name, value) {
				definitions[name] = value;
			}
		},
		TextDecoder: TextDecoder,
		TextEncoder: TextEncoder
	};

	vm.createContext(context);

	['ElemenxCommon/services/Math/Math.js', 'ElemenxGraphics/services/Gltf/Gltf.js', 'ElemenxGraphics/services/Blend/Blend.js', 'ElemenxGraphics/services/ModelFormats/ModelFormats.js'].forEach(function (file) {
		vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), context);
	});

	Object.keys(definitions).forEach(function (name) {
		definitions[name].$Service = function (other) {
			return definitions[other];
		};
	});

	return definitions;
}

/*
 * The structs of the file written here: the names of Blender 4.2 (Mesh with its layers of attributes, Object with its
 * parent and its inverse) or of Blender 2.x (MVert, MPoly, MLoop), only the fields read.
 */
var modern = {
	ID: [['void', '*next'], ['void', '*prev'], ['char', 'name[66]'], ['char', '_pad[6]']],
	ListBase: [['void', '*first'], ['void', '*last']],
	CustomDataLayer: [['int', 'type'], ['char', 'name[68]'], ['void', '*data']],
	CustomData: [['CustomDataLayer', '*layers'], ['int', 'totlayer'], ['int', 'maxlayer']],
	Mesh: [['ID', 'id'], ['Material', '**mat'], ['short', 'totcol'], ['int', 'totvert'], ['int', 'totpoly'], ['int', 'totloop'], ['int', '*poly_offset_indices'], ['CustomData', 'vdata'], ['CustomData', 'pdata'], ['CustomData', 'ldata'], ['ListBase', 'vertex_group_names']],
	Object: [['ID', 'id'], ['short', 'type'], ['short', 'rotmode'], ['Object', '*parent'], ['void', '*data'], ['float', 'loc[3]'], ['float', 'rot[3]'], ['float', 'size[3]'], ['float', 'quat[4]'], ['float', 'parentinv[4][4]']],
	bDeformGroup: [['bDeformGroup', '*next'], ['bDeformGroup', '*prev'], ['char', 'name[64]']],
	MDeformVert: [['MDeformWeight', '*dw'], ['int', 'totweight'], ['int', 'flag']],
	MDeformWeight: [['int', 'def_nr'], ['float', 'weight']],
	Material: [['ID', 'id'], ['float', 'r'], ['float', 'g'], ['float', 'b'], ['float', 'a'], ['float', 'metallic'], ['float', 'roughness']]
};

var legacy = {
	ID: modern.ID,
	ListBase: modern.ListBase,
	CustomDataLayer: modern.CustomDataLayer,
	CustomData: modern.CustomData,
	MVert: [['float', 'co[3]'], ['short', 'no[3]'], ['char', 'flag'], ['char', 'bweight']],
	MPoly: [['int', 'loopstart'], ['int', 'totloop'], ['short', 'mat_nr'], ['char', 'flag'], ['char', '_pad']],
	MLoop: [['int', 'v'], ['int', 'e']],
	Mesh: [['ID', 'id'], ['Material', '**mat'], ['int', 'totvert'], ['int', 'totpoly'], ['int', 'totloop'], ['MVert', '*mvert'], ['MPoly', '*mpoly'], ['MLoop', '*mloop'], ['CustomData', 'vdata'], ['CustomData', 'pdata'], ['CustomData', 'ldata']],
	Object: modern.Object,
	Material: modern.Material
};

/*
 * A .blend written here, apart from the library, after the format: a header of 12 bytes (pointers of 8, little end,
 * version 402), blocks {Code, Struct, Count, Address, Value | Bytes}, a DNA of the structs given, ENDB.
 */
function writeBlend (structs, blocks) {
	var basic = {char: 1, uchar: 1, short: 2, int: 4, float: 4, void: 0};
	var types = Object.keys(basic).concat(Object.keys(structs).filter(function (type) {
		return !(type in basic);
	}));
	var names = [];
	var lengths = {};
	var parts = [];

	['Material', 'MVert', 'MPoly', 'MLoop', 'MDeformWeight'].forEach(function (type) {
		if (types.indexOf(type) < 0)
			types.push(type);
	});

	function dims (name) {
		return (name.match(/\[(\d+)\]/g) || []).reduce(function (all, one) {
			return all * Number(one.slice(1, -1));
		}, 1);
	}

	function pointer (name) {
		return name.charAt(0) === '*';
	}

	function length (type) {
		if (type in basic)
			return basic[type];

		if (lengths[type] === undefined) {
			lengths[type] = (structs[type] || []).reduce(function (all, field) {
				return all + (pointer(field[1]) ? 8 : length(field[0])) * dims(field[1]);
			}, 0);
		}

		return lengths[type];
	}

	function bytesOf (type, value) {
		var out = new Uint8Array(length(type));
		var view = new DataView(out.buffer);
		var at = 0;

		structs[type].forEach(function (field) {
			var name = field[1].replace(/^\*+|\[.*$/g, '');
			var given = value ? value[name] : undefined;
			var count = dims(field[1]);
			var size;
			var k;

			if (pointer(field[1])) {
				view.setBigUint64(at, BigInt(given || 0), true);

				at += 8;

				return;
			}

			size = length(field[0]);

			if (field[0] === 'char' && count > 1) {
				out.set(new TextEncoder().encode(given || ''), at);
			}
			else if (field[0] in basic) {
				var list = count > 1 ? given || [] : [given || 0];

				for (k = 0; k < count; k++) {
					if (field[0] === 'float') view.setFloat32(at + k * 4, list[k] || 0, true);
					else if (field[0] === 'int') view.setInt32(at + k * 4, list[k] || 0, true);
					else if (field[0] === 'short') view.setInt16(at + k * 2, list[k] || 0, true);
					else out[at + k] = list[k] || 0;
				}
			}
			else {
				out.set(bytesOf(field[0], given), at);
			}

			at += size * count;
		});

		return out;
	}

	function text (list) {
		var bytes = new TextEncoder().encode(list.join('\0') + '\0');
		var padded = new Uint8Array(bytes.length + 3 & ~3);

		padded.set(bytes);

		return padded;
	}

	function int (value) {
		var out = new Uint8Array(4);

		new DataView(out.buffer).setInt32(0, value, true);

		return out;
	}

	function join (list) {
		var total = list.reduce(function (all, one) {
			return all + one.length;
		}, 0);
		var out = new Uint8Array(total);
		var at = 0;

		list.forEach(function (one) {
			out.set(one, at);

			at += one.length;
		});

		return out;
	}

	Object.keys(structs).forEach(function (type) {
		structs[type].forEach(function (field) {
			if (names.indexOf(field[1]) < 0)
				names.push(field[1]);
		});
	});

	var tlen = new Uint8Array(types.length * 2 + 3 & ~3);
	var strc = [];

	types.forEach(function (type, i) {
		new DataView(tlen.buffer).setInt16(i * 2, length(type), true);
	});

	Object.keys(structs).forEach(function (type) {
		var one = new Uint8Array(4 + structs[type].length * 4);
		var view = new DataView(one.buffer);

		view.setInt16(0, types.indexOf(type), true);
		view.setInt16(2, structs[type].length, true);

		structs[type].forEach(function (field, i) {
			view.setInt16(4 + i * 4, types.indexOf(field[0]), true);
			view.setInt16(6 + i * 4, names.indexOf(field[1]), true);
		});

		strc.push(one);
	});

	var dna = join([new TextEncoder().encode('SDNANAME'), int(names.length), text(names), new TextEncoder().encode('TYPE'), int(types.length), text(types), new TextEncoder().encode('TLEN'), tlen, new TextEncoder().encode('STRC'), int(strc.length)].concat(strc));

	function block (code, index, count, address, data) {
		var head = new Uint8Array(24);
		var view = new DataView(head.buffer);

		head.set(new TextEncoder().encode(code));

		view.setInt32(4, data.length, true);
		view.setBigUint64(8, BigInt(address), true);
		view.setInt32(16, index, true);
		view.setInt32(20, count, true);

		return join([head, data]);
	}

	var order = Object.keys(structs);

	parts.push(new TextEncoder().encode('BLENDER-v402'));

	blocks.forEach(function (one) {
		var data = one.Bytes || join([].concat(one.Value).map(function (value) {
			return bytesOf(one.Struct, value);
		}));

		parts.push(block(one.Code, one.Struct ? order.indexOf(one.Struct) : 0, one.Count || [].concat(one.Value || [0]).length, one.Address, data));
	});

	parts.push(block('DNA1', 0, 1, 0, dna));
	parts.push(block('ENDB', 0, 0, 0, new Uint8Array(0)));

	return join(parts);
}

function floats (list) {
	return new Uint8Array(new Float32Array(list).buffer);
}

function ints (list) {
	return new Uint8Array(new Int32Array(list).buffer);
}

/*
 * A file of two objects: Base (a mesh of a quad and a triangle, two slots of material, a map of UV, two vertex groups),
 * moved 1 up (Z) and turned 90 degrees round Z; Child (the same mesh), parented to Base with its inverse, 2 along X.
 */
function sample () {
	var id = function (name) {
		return {name: name};
	};
	var identity = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

	return writeBlend(modern, [
		{Code: 'OB', Struct: 'Object', Address: 0x1000, Value: {id: id('OBBase'), type: 1, rotmode: 1, data: 0x2000, loc: [0, 0, 1], rot: [0, 0, Math.PI / 2], size: [1, 1, 1], quat: [1, 0, 0, 0], parentinv: identity}},
		{Code: 'OB', Struct: 'Object', Address: 0x1100, Value: {id: id('OBChild'), type: 1, rotmode: 1, parent: 0x1000, data: 0x2000, loc: [2, 0, 0], rot: [0, 0, 0], size: [1, 1, 1], quat: [1, 0, 0, 0], parentinv: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, -1, 1]}},
		{Code: 'ME', Struct: 'Mesh', Address: 0x2000, Value: {id: id('MEPlate'), mat: 0x2100, totcol: 2, totvert: 5, totpoly: 2, totloop: 7, poly_offset_indices: 0x2200, vdata: {layers: 0x2300, totlayer: 2}, pdata: {layers: 0x2400, totlayer: 1}, ldata: {layers: 0x2500, totlayer: 2}, vertex_group_names: {first: 0x2600, last: 0x2700}}},
		{Code: 'DATA', Address: 0x2100, Bytes: new Uint8Array(new BigUint64Array([0x3000n, 0x3100n]).buffer)},
		{Code: 'DATA', Address: 0x2200, Bytes: ints([0, 4, 7])},
		{Code: 'DATA', Struct: 'CustomDataLayer', Address: 0x2300, Value: [{type: 48, name: 'position', data: 0x2800}, {type: 2, name: '', data: 0x2900}]},
		{Code: 'DATA', Struct: 'CustomDataLayer', Address: 0x2400, Value: [{type: 41, name: 'material_index', data: 0x2a00}]},
		{Code: 'DATA', Struct: 'CustomDataLayer', Address: 0x2500, Value: [{type: 41, name: '.corner_vert', data: 0x2b00}, {type: 49, name: 'UVMap', data: 0x2c00}]},
		{Code: 'DATA', Struct: 'bDeformGroup', Address: 0x2600, Value: {next: 0x2700, name: 'Left'}},
		{Code: 'DATA', Struct: 'bDeformGroup', Address: 0x2700, Value: {prev: 0x2600, name: 'Right'}},
		{Code: 'DATA', Address: 0x2800, Bytes: floats([0, 0, 0, 1, 0, 0, 1, 1, 0, 0, 1, 0, 2, 0, 0])},
		{Code: 'DATA', Struct: 'MDeformVert', Address: 0x2900, Value: [{dw: 0x2d00, totweight: 1}, {dw: 0x2d08, totweight: 2}, {}, {}, {dw: 0x2d18, totweight: 1}]},
		{Code: 'DATA', Address: 0x2a00, Bytes: ints([0, 1])},
		{Code: 'DATA', Address: 0x2b00, Bytes: ints([0, 1, 2, 3, 1, 4, 2])},
		{Code: 'DATA', Address: 0x2c00, Bytes: floats([0, 0, 1, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1])},
		{Code: 'DATA', Struct: 'MDeformWeight', Address: 0x2d00, Value: [{def_nr: 0, weight: 1}, {def_nr: 0, weight: 0.25}, {def_nr: 1, weight: 0.75}, {def_nr: 1, weight: 0.5}]},
		{Code: 'MA', Struct: 'Material', Address: 0x3000, Value: {id: id('MASkin'), r: 0.8, g: 0.6, b: 0.5, a: 1, metallic: 0, roughness: 0.6}},
		{Code: 'MA', Struct: 'Material', Address: 0x3100, Value: {id: id('MAMetal'), r: 0.2, g: 0.2, b: 0.25, a: 1, metallic: 1, roughness: 0.2}}
	]);
}

/* The place of a point of a node of an asset in its world: the matrices of its parents first. */
function worldOf (blend, asset, index, point) {
	var math = blend.$Service('Math');
	var gltf = blend.$Service('Gltf');
	var matrix = math.Identity();
	var at = index;

	while (at >= 0) {
		var node = asset.Nodes[at];
		var x = node.Rotation[0];
		var y = node.Rotation[1];
		var z = node.Rotation[2];
		var w = node.Rotation[3];
		var turn = [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1];

		matrix = math.Multiply(math.Compose(node.Translation, turn, node.Scale), matrix);
		at = node.Parent;
	}

	expect(gltf).toBeTruthy();

	return math.Apply(matrix, point);
}

describe('Contract: Blend, the files of Blender read', function () {
	it('unpacks zstd as zlib packs it: every level, with and without a checksum, many frames and a skipped one', function () {
		var blend = create().Blend;
		var seed = 11;
		var random = function () {
			seed = seed * 1103515245 + 12345 >>> 0;

			return seed / 4294967296;
		};
		var frames = [];
		var whole = [];
		var n;

		for (n = 0; n < 40; n++) {
			var size = Math.floor(Math.pow(random(), 2) * 200000);
			var data = Buffer.alloc(size);
			var i;

			for (i = 0; i < size; i++)
				data[i] = n % 4 === 0 ? random() * 256 : n % 4 === 1 ? 'abcdefgh'.charCodeAt(random() * 8) : n % 4 === 2 ? i % 97 < 50 ? i & 255 : random() * 4 : Math.floor(Math.sin(i / 50) * 20 + random() * 6) & 255;

			var packed = zlib.zstdCompressSync(data, {params: {[zlib.constants.ZSTD_c_compressionLevel]: [1, 3, 9, 19, -5][n % 5], [zlib.constants.ZSTD_c_checksumFlag]: n % 2}});

			expect(Buffer.compare(Buffer.from(blend.Unpack(new Uint8Array(packed))), data)).toBe(0);

			if (n < 6) {
				frames.push(packed);
				whole.push(data);
			}
		}

		/* A skipped frame (5x 2a 4d 18, its length, its bytes) between the others, as Blender writes its table of seeking. */
		frames.splice(2, 0, Buffer.from([0x5e, 0x2a, 0x4d, 0x18, 3, 0, 0, 0, 1, 2, 3]));

		expect(Buffer.compare(Buffer.from(blend.Unpack(new Uint8Array(Buffer.concat(frames)))), Buffer.concat(whole))).toBe(0);
		expect(function () {
			blend.Unpack(new Uint8Array(zlib.zstdCompressSync(Buffer.alloc(5000, 7))), 1000);
		}).toThrow('Elemenx Blend: packed data of more than 1000 bytes');
	});

	it('reads the tree of a file: its blocks to ENDB, its DNA, structs of its blocks and of their addresses', function () {
		var blend = create().Blend;
		var tree = blend.Tree(sample());
		var mesh = blend.Meshes(tree)[0];

		expect(tree.Version).toBe('402');
		expect(tree.Pointer).toBe(8);
		expect(tree.Little).toBe(true);
		expect(tree.Blocks[tree.Blocks.length - 1].Code).toBe('ENDB');
		expect(tree.Dna.Types).toContain('Mesh');
		expect(blend.Objects(tree).map(function (object) {
			return object.$Name;
		})).toEqual(['Base', 'Child']);
		expect(mesh.$Name).toBe('Plate');
		expect(mesh.totvert).toBe(5);
		expect(mesh.vdata.totlayer).toBe(2);
		expect(blend.Find(tree, 0x2c08).Address).toBe(0x2c00);
		expect(blend.Find(tree, 0x9999)).toBe(null);
		expect(blend.Struct(tree, 0x2700).name).toBe('Right');
		expect(blend.Objects(tree)[1].parentinv[14]).toBe(-1);
	});

	it('reads its objects as an asset of Gltf: Y up, parents with their inverse, triangles, UV, groups and materials', function () {
		var services = create();
		var blend = services.Blend;
		var asset = blend.Read(sample());
		var base = asset.Nodes[1];
		var child = asset.Nodes[2];
		var parts = asset.Meshes[base.Mesh];
		var close = function (a, b) {
			a.forEach(function (value, i) {
				expect(value).toBeCloseTo(b[i], 5);
			});
		};

		expect(asset.Nodes[0].Name).toBe('Blender');
		expect([base.Name, child.Name, child.Parent]).toEqual(['Base', 'Child', 1]);

		/* Base: 1 up in Blender (Z) is 1 up here (Y); its X turned to Y of Blender, -Z here. */
		close(worldOf(blend, asset, 1, [0, 0, 0]), [0, 1, 0]);
		close(worldOf(blend, asset, 1, [1, 0, 0]), [0, 1, -1]);

		/* Child: Base, then the inverse (1 down), then its own 2 along X: its origin at Z 0 of Blender, 2 along Y of Base. */
		close(worldOf(blend, asset, 2, [0, 0, 0]), [0, 0, -2]);

		expect(parts.length).toBe(2);
		expect(asset.Materials.map(function (material) {
			return material.Name;
		})).toEqual(['Skin', 'Metal']);
		expect(asset.Materials[1].Metallic).toBe(1);

		close(asset.Materials[0].BaseColor, [0.8, 0.6, 0.5, 1]);

		/* The quad in two triangles, the triangle in one; each corner its own vertex with its UV (V turned down). */
		expect(parts[0].Geometry.Indices.length).toBe(6);
		expect(parts[1].Geometry.Indices.length).toBe(3);

		close(Array.from(parts[0].Geometry.UVs.slice(0, 4)), [0, 1, 1, 1]);
		close(Array.from(parts[0].Geometry.Normals.slice(0, 3)), [0, 0, 1]);

		expect(base.Groups.map(function (group) {
			return group.Name;
		})).toEqual(['Left', 'Right']);
		expect(base.Groups[0].Weights).toEqual({0: 1, 1: 0.25});
		expect(base.Groups[1].Weights).toEqual({1: 0.75, 4: 0.5});

		/* Only the objects asked for. */
		expect(blend.Read(sample(), {Objects: ['Child']}).Nodes.map(function (node) {
			return node.Name;
		})).toEqual(['Blender', 'Child']);
	});

	it('reads a file packed by zstd, and one of Blender 2 (MVert, MPoly, MLoop) the same', function () {
		var services = create();
		var blend = services.Blend;
		var packed = new Uint8Array(zlib.zstdCompressSync(Buffer.from(sample())));
		var old = writeBlend(legacy, [
			{Code: 'OB', Struct: 'Object', Address: 0x1000, Value: {id: {name: 'OBOld'}, type: 1, rotmode: 1, data: 0x2000, size: [1, 1, 1], parentinv: [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]}},
			{Code: 'ME', Struct: 'Mesh', Address: 0x2000, Value: {id: {name: 'MEOld'}, totvert: 3, totpoly: 1, totloop: 3, mvert: 0x2100, mpoly: 0x2200, mloop: 0x2300}},
			{Code: 'DATA', Struct: 'MVert', Address: 0x2100, Value: [{co: [0, 0, 0]}, {co: [1, 0, 0]}, {co: [0, 1, 0]}]},
			{Code: 'DATA', Struct: 'MPoly', Address: 0x2200, Value: [{loopstart: 0, totloop: 3}]},
			{Code: 'DATA', Struct: 'MLoop', Address: 0x2300, Value: [{v: 0}, {v: 1}, {v: 2}]}
		]);
		var made;

		expect(blend.Packed(packed)).toBe(true);
		expect(blend.Read(packed).Nodes.length).toBe(3);

		made = blend.Mesh(blend.Tree(old), blend.Meshes(blend.Tree(old))[0]);

		expect(made.Faces).toEqual([[0, 1, 2]]);
		expect(Array.from(made.Positions)).toEqual([0, 0, 0, 1, 0, 0, 0, 1, 0]);
		expect(blend.Read(old).Meshes[0][0].Geometry.Indices.length).toBe(3);
	});

	it('is one of the formats of ModelFormats, read only', function () {
		var services = create();
		var formats = services.ModelFormats;

		expect(formats.Detect(sample())).toBe('blend');
		expect(formats.Detect(new Uint8Array(zlib.zstdCompressSync(Buffer.from(sample()))), 'man.blend')).toBe('blend');
		expect(formats.Read(sample()).Nodes[1].Name).toBe('Base');
		expect(formats.Formats()).toEqual(['glb', 'gltf', 'fbx', 'obj']);
	});

	it('tells what is wrong with a file', function () {
		var blend = create().Blend;
		var cut = sample().subarray(0, 200);

		expect(function () {
			blend.Tree(new TextEncoder().encode('not a blend file at all'));
		}).toThrow('Elemenx Blend: not a file of Blender');
		expect(function () {
			blend.Tree(cut);
		}).toThrow('Elemenx Blend: a block past the end of the file');
	});
});
