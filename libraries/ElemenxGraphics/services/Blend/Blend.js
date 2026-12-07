/*
 * Blend: the files of Blender (.blend), read. A file is the memory of Blender written out, the structs it holds told in
 * the file itself (its DNA), so it is read of any version of it that has them; packed by zstd (Blender 3 and after) or not.
 * - Read(data, options): a file as a model in the very form Gltf gives (its asset): a node for each object (its place,
 *   turn and size, its parent), a mesh for each mesh of an object (its polygons in triangles, its normals, its first map
 *   of UV, its vertex groups as Groups: [{Name, Weights: {vertex: weight}}]), a material for each slot (its name and its
 *   color); Z up turned Y up. Options Objects: the names of the objects to read (all by default).
 * - Tree(data): the file as it is: {Version, Pointer (bytes of an address), Little, Blocks: [{Code, Size, Address, Type,
 *   Count, Start}], Dna: {Names, Types, Lengths, Structs: [{Type, Fields: [{Type, Name, Size, Offset}]}]}}; Struct(tree,
 *   at, index) reads a struct of it as an object ({field: value}, its pointers addresses, its structs objects, its
 *   arrays lists), at a block or an address (of the struct of its block), or at a byte of the file with the index of a
 *   struct; Find(tree, address) the block an address is in; Meshes(tree), Objects(tree) the meshes and the objects of
 *   it (Struct of each, ID names without their code); Mesh(tree, mesh) the geometry of a mesh as the file has it.
 * - Unpack(bytes, most): the bytes of zstd unpacked (frames one after another, those skipped skipped; most: the bytes it
 *   may make, MaxBytes, 2 GB, by default; more is 'Elemenx Blend: packed data of more than <most> bytes').
 * - Load(url, callback) fetches and reads: (error, asset).
 * A file of no header of Blender is 'Elemenx Blend: not a file of Blender'; a block past the end of the file, 'Elemenx
 * Blend: a block past the end of the file'. The same functions run in Node: they read no page, but for Load.
 */
Elemenx.Service('Blend', {
	$Meta: {
		Description: 'The files of Blender (.blend), read: their objects, meshes (polygons, normals, UV, vertex groups) and materials as an asset, packed by zstd or not.',
		Methods: ['Read(data, options)', 'Tree(data)', 'Struct(tree, at, index)', 'Find(tree, address)', 'Meshes(tree)', 'Objects(tree)', 'Mesh(tree, mesh)', 'Unpack(bytes, most)', 'Load(url, callback)']
	},

	MaxBytes: 2147483648,

	/* Blender zstd: a frame begins 28 b5 2f fd; a skipped one 5x 2a 4d 18. */
	Packed: function (bytes) {
		return bytes.length > 4 && bytes[0] === 0x28 && bytes[1] === 0xb5 && bytes[2] === 0x2f && bytes[3] === 0xfd;
	},

	/* zstd (RFC 8878): its frames, their blocks raw, of one byte or packed (literals by Huffman, sequences by FSE). */
	Unpack: function (bytes, most) {
		var limit = most || this.MaxBytes;
		var out = new Uint8Array(Math.min(limit, Math.max(1024, bytes.length * 4)));
		var size = 0;
		var at = 0;

		function grow (need) {
			var next;

			if (size + need <= out.length) return;

			if (size + need > limit)
				throw new Error('Elemenx Blend: packed data of more than ' + limit + ' bytes');

			next = new Uint8Array(Math.min(limit, Math.max(size + need, out.length * 2)));

			next.set(out.subarray(0, size));

			out = next;
		}

		function u32 (p) {
			return (bytes[p] | bytes[p + 1] << 8 | bytes[p + 2] << 16 | bytes[p + 3] << 24) >>> 0;
		}

		/* Bits read backward (Huffman, FSE): from the highest set bit of the last byte down; past the start, zeros. */
		function Backward (start, end) {
			var last = bytes[end - 1];
			var high = 7;

			if (!last)
				throw new Error('Elemenx Blend: a stream of zstd with no end mark');

			while (!(last >> high & 1)) high--;

			this.Start = start;
			this.Pos = (end - 1 - start) * 8 + high;
		}

		/* The k bits (k < 25) from bit p up, of 4 bytes read at once (those past the stream masked off). */
		Backward.prototype.At = function (p, k) {
			var i = this.Start + (p >> 3);

			return ((bytes[i] | bytes[i + 1] << 8 | bytes[i + 2] << 16 | bytes[i + 3] << 24) >>> (p & 7)) & (1 << k) - 1;
		};

		Backward.prototype.Read = function (n) {
			var high;
			var p;

			if (!n)
				return 0;

			if (n > 24) {
				high = this.Read(n - 24);

				return high * 16777216 + this.Read(24);
			}

			this.Pos -= n;
			p = this.Pos;

			if (p >= 0)
				return this.At(p, n);

			if (p + n <= 0) return 0;

			return this.At(0, n + p) << -p;
		};

		Backward.prototype.Peek = function (n) {
			var value = this.Read(n);

			this.Pos += n;

			return value;
		};

		/* The counts of an FSE table (its description, bits forward): [counts (-1: less than one), accuracy, bytes read]. */
		function counts (p, most) {
			var bit = 0;
			var read = function (n) {
				var v = 0;
				var i;

				for (i = 0; i < n; i++) {
					if (bytes[p + (bit + i >> 3)] >> (bit + i & 7) & 1)
						v |= 1 << i;
				}

				return v;
			};
			var log = read(4) + 5;
			var remaining;
			var threshold;
			var nb;
			var list = [];
			var max;
			var v;
			var count;
			var repeat;

			bit = 4;
			remaining = (1 << log) + 1;
			threshold = 1 << log;
			nb = log + 1;

			while (remaining > 1 && list.length <= most) {
				max = 2 * threshold - 1 - remaining;
				v = read(nb - 1);

				if (v < max) {
					bit += nb - 1;
				}
				else {
					v = read(nb);

					if (v >= threshold)
						v -= max;

					bit += nb;
				}

				count = v - 1;
				remaining -= count < 0 ? -count : count;

				list.push(count);

				if (count === 0) {
					do {
						repeat = read(2);
						bit += 2;

						for (v = 0; v < repeat; v++)
							list.push(0);
					} while (repeat === 3);
				}

				while (remaining < threshold) {
					nb--;
					threshold >>= 1;
				}
			}

			return [list, log, (bit + 7) >> 3];
		}

		/* An FSE decoding table of counts: {Log, Symbol, Bits, Base}. */
		function table (list, log) {
			var size = 1 << log;
			var symbol = new Uint8Array(size);
			var bits = new Uint8Array(size);
			var base = new Uint16Array(size);
			var next = [];
			var high = size - 1;
			var step = (size >> 1) + (size >> 3) + 3;
			var pos = 0;
			var s;
			var i;

			for (s = 0; s < list.length; s++) {
				if (list[s] === -1) {
					symbol[high--] = s;
					next[s] = 1;
				}
				else {
					next[s] = list[s];
				}
			}

			for (s = 0; s < list.length; s++) {
				for (i = 0; i < list[s]; i++) {
					symbol[pos] = s;

					do {
						pos = pos + step & size - 1;
					} while (pos > high);
				}
			}

			for (i = 0; i < size; i++) {
				var x = next[symbol[i]]++;
				var b = log - Math.floor(Math.log(x) / Math.LN2 + 1e-9);

				bits[i] = b;
				base[i] = (x << b) - size;
			}

			return {Log: log, Symbol: symbol, Bits: bits, Base: base};
		}

		/* The tables of sequences given by the standard (their counts and accuracy). */
		var standard = {
			Literals: table([4, 3, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 1, 1, 1, 2, 2, 2, 2, 2, 2, 2, 2, 2, 3, 2, 1, 1, 1, 1, 1, -1, -1, -1, -1], 6),
			Matches: table([1, 4, 3, 2, 2, 2, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1, -1, -1], 6),
			Offsets: table([1, 1, 1, 1, 1, 1, 2, 2, 2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, -1, -1, -1, -1, -1], 5)
		};
		var literalBase = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 18, 20, 22, 24, 28, 32, 40, 48, 64, 128, 256, 512, 1024, 2048, 4096, 8192, 16384, 32768, 65536];
		var literalBits = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 2, 2, 3, 3, 4, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16];
		var matchBase = [];
		var matchBits = [];
		var i;

		for (i = 0; i < 32; i++) {
			matchBase.push(i + 3);
			matchBits.push(0);
		}

		[[35, 1], [37, 1], [39, 1], [41, 1], [43, 2], [47, 2], [51, 3], [59, 3], [67, 4], [83, 4], [99, 5], [131, 7], [259, 8], [515, 9], [1027, 10], [2051, 11], [4099, 12], [8195, 13], [16387, 14], [32771, 15], [65539, 16]].forEach(function (one) {
			matchBase.push(one[0]);
			matchBits.push(one[1]);
		});

		/* The Huffman table of a description at p: {Bits (the most), Symbol, Length, Read (bytes of its description)}. */
		function huffman (p) {
			var head = bytes[p];
			var weights = [];
			var read;
			var total = 0;
			var most;
			var size;
			var symbol;
			var length;
			var s;
			var k;

			if (head < 128) {
				var fse = counts(p + 1, 255);
				var t = table(fse[0], fse[1]);
				var stream = new Backward(p + 1 + fse[2], p + 1 + head);
				var one = stream.Read(t.Log);
				var two = stream.Read(t.Log);

				while (true) {
					weights.push(t.Symbol[one]);

					one = t.Base[one] + stream.Read(t.Bits[one]);

					if (stream.Pos < 0) {
						weights.push(t.Symbol[two]);

						break;
					}

					weights.push(t.Symbol[two]);

					two = t.Base[two] + stream.Read(t.Bits[two]);

					if (stream.Pos < 0) {
						weights.push(t.Symbol[one]);

						break;
					}
				}

				read = 1 + head;
			}
			else {
				var n = head - 127;

				for (s = 0; s < n; s++)
					weights.push(s & 1 ? bytes[p + 1 + (s >> 1)] & 15 : bytes[p + 1 + (s >> 1)] >> 4);

				read = 1 + (n + 1 >> 1);
			}

			weights.forEach(function (w) {
				if (w)
					total += 1 << w - 1;
			});

			most = Math.ceil(Math.log(total + 1) / Math.LN2 - 1e-9);

			/* The last weight is what makes the sum a power of two. */
			weights.push(Math.round(Math.log((1 << most) - total) / Math.LN2) + 1);

			size = 1 << most;
			symbol = new Uint8Array(size);
			length = new Uint8Array(size);
			k = 0;

			for (var w = 1; w <= most; w++) {
				for (s = 0; s < weights.length; s++) {
					if (weights[s] !== w) continue;

					for (var j = 0; j < 1 << w - 1; j++) {
						symbol[k] = s;
						length[k] = most + 1 - w;
						k++;
					}
				}
			}

			return {Bits: most, Symbol: symbol, Length: length, Read: read};
		}

		function decodeStream (tree, start, end, count, into, offset) {
			var stream = new Backward(start, end);
			var n;

			for (n = 0; n < count; n++) {
				var index = stream.Peek(tree.Bits);

				into[offset + n] = tree.Symbol[index];
				stream.Pos -= tree.Length[index];
			}
		}

		/* Frames one after another. */
		while (at < bytes.length) {
			var magic = u32(at);

			if ((magic & 0xfffffff0) >>> 0 === 0x184d2a50) {
				at += 8 + u32(at + 4);

				continue;
			}

			if (magic !== 0xfd2fb528)
				throw new Error('Elemenx Blend: not zstd at byte ' + at);

			at += 4;

			var descriptor = bytes[at++];
			var single = descriptor >> 5 & 1;
			var checksum = descriptor >> 2 & 1;
			var dictionary = [0, 1, 2, 4][descriptor & 3];
			var sizeBytes = [single ? 1 : 0, 2, 4, 8][descriptor >> 6];
			var tree = null;
			var tables = {Literals: null, Matches: null, Offsets: null};
			var repeat = [1, 4, 8];
			var last = 0;

			if (!single)
				at++;

			at += dictionary + sizeBytes;

			while (!last) {
				var head = bytes[at] | bytes[at + 1] << 8 | bytes[at + 2] << 16;
				var type = head >> 1 & 3;
				var length = head >> 3;

				last = head & 1;
				at += 3;

				if (type === 0) {
					grow(length);

					out.set(bytes.subarray(at, at + length), size);

					size += length;
					at += length;

					continue;
				}

				if (type === 1) {
					grow(length);

					out.fill(bytes[at], size, size + length);

					size += length;
					at += 1;

					continue;
				}

				if (type !== 2)
					throw new Error('Elemenx Blend: a reserved block of zstd');

				var end = at + length;
				var p = at;
				/* Literals. */
				var lit = bytes[p];
				var litType = lit & 3;
				var form = lit >> 2 & 3;
				var regenerated;
				var compressed = 0;
				var streams = 1;
				var literals;

				if (litType < 2) {
					if (form === 0 || form === 2) {
						regenerated = lit >> 3;
						p += 1;
					}
					else if (form === 1) {
						regenerated = (lit >> 4) + (bytes[p + 1] << 4);
						p += 2;
					}
					else {
						regenerated = (lit >> 4) + (bytes[p + 1] << 4) + (bytes[p + 2] << 12);
						p += 3;
					}

					if (litType === 0) {
						literals = bytes.subarray(p, p + regenerated);
						p += regenerated;
					}
					else {
						literals = new Uint8Array(regenerated).fill(bytes[p]);
						p += 1;
					}
				}
				else {
					var h = bytes[p] | bytes[p + 1] << 8 | bytes[p + 2] << 16 | bytes[p + 3] << 24 >>> 0;

					if (form < 2) {
						regenerated = h >>> 4 & 1023;
						compressed = h >>> 14 & 1023;
						streams = form === 0 ? 1 : 4;
						p += 3;
					}
					else if (form === 2) {
						regenerated = h >>> 4 & 16383;
						compressed = h >>> 18 & 16383;
						streams = 4;
						p += 4;
					}
					else {
						regenerated = h >>> 4 & 262143;
						compressed = (h >>> 22 & 1023) + (bytes[p + 4] << 10);
						streams = 4;
						p += 5;
					}

					var litEnd = p + compressed;

					if (litType === 2) {
						tree = huffman(p);
						p += tree.Read;
					}

					if (!tree)
						throw new Error('Elemenx Blend: literals of zstd with no table');

					literals = new Uint8Array(regenerated);

					if (streams === 1) {
						decodeStream(tree, p, litEnd, regenerated, literals, 0);
					}
					else {
						var s1 = bytes[p] | bytes[p + 1] << 8;
						var s2 = bytes[p + 2] | bytes[p + 3] << 8;
						var s3 = bytes[p + 4] | bytes[p + 5] << 8;
						var segment = regenerated + 3 >> 2;
						var q = p + 6;

						decodeStream(tree, q, q + s1, segment, literals, 0);
						decodeStream(tree, q + s1, q + s1 + s2, segment, literals, segment);
						decodeStream(tree, q + s1 + s2, q + s1 + s2 + s3, segment, literals, segment * 2);
						decodeStream(tree, q + s1 + s2 + s3, litEnd, regenerated - segment * 3, literals, segment * 3);
					}

					p = litEnd;
				}

				/* Sequences. */
				var nb = bytes[p++];

				if (nb >= 128) {
					if (nb < 255) {
						nb = (nb - 128 << 8) + bytes[p++];
					}
					else {
						nb = bytes[p] + (bytes[p + 1] << 8) + 0x7f00;
						p += 2;
					}
				}

				var used = 0;

				if (nb) {
					var modes = bytes[p++];

					[['Literals', modes >> 6, 35], ['Offsets', modes >> 4 & 3, 31], ['Matches', modes >> 2 & 3, 52]].forEach(function (one) {
						var mode = one[1];

						if (mode === 0) {
							tables[one[0]] = standard[one[0]];
						}
						else if (mode === 1) {
							tables[one[0]] = {Log: 0, Symbol: new Uint8Array([bytes[p]]), Bits: new Uint8Array(1), Base: new Uint16Array(1)};
							p += 1;
						}
						else if (mode === 2) {
							var c = counts(p, one[2]);

							tables[one[0]] = table(c[0], c[1]);
							p += c[2];
						}
						else if (!tables[one[0]]) {
							throw new Error('Elemenx Blend: a table of zstd repeated with none before');
						}
					});

					var stream = new Backward(p, end);
					var ll = tables.Literals;
					var of = tables.Offsets;
					var ml = tables.Matches;
					var sl = stream.Read(ll.Log);
					var so = stream.Read(of.Log);
					var sm = stream.Read(ml.Log);
					var n;

					for (n = 0; n < nb; n++) {
						var offsetCode = of.Symbol[so];
						var matchCode = ml.Symbol[sm];
						var literalCode = ll.Symbol[sl];
						var offset = Math.pow(2, offsetCode) + stream.Read(offsetCode);
						var match = matchBase[matchCode] + stream.Read(matchBits[matchCode]);
						var literal = literalBase[literalCode] + stream.Read(literalBits[literalCode]);

						if (offset > 3) {
							offset -= 3;
							repeat = [offset, repeat[0], repeat[1]];
						}
						else {
							var index = literal === 0 ? offset : offset - 1;

							if (index === 3) {
								offset = repeat[0] - 1;
								repeat = [offset, repeat[0], repeat[1]];
							}
							else {
								offset = repeat[index];

								if (index === 1) repeat = [offset, repeat[0], repeat[2]];
								else if (index === 2) repeat = [offset, repeat[0], repeat[1]];
							}
						}

						grow(literal + match);

						out.set(literals.subarray(used, used + literal), size);

						size += literal;
						used += literal;

						if (offset > size || offset < 1)
							throw new Error('Elemenx Blend: an offset of zstd before the start');

						var from = size - offset;
						var k;

						for (k = 0; k < match; k++)
							out[size + k] = out[from + k];

						size += match;

						if (n + 1 < nb) {
							sl = ll.Base[sl] + stream.Read(ll.Bits[sl]);
							sm = ml.Base[sm] + stream.Read(ml.Bits[sm]);
							so = of.Base[so] + stream.Read(of.Bits[so]);
						}
					}
				}

				/* What is left of the literals. */
				grow(literals.length - used);

				out.set(literals.subarray(used), size);

				size += literals.length - used;
				at = end;
			}

			if (checksum)
				at += 4;
		}

		return out.subarray(0, size);
	},

	/* The file as it is: its header, its blocks, its DNA. */
	Tree: function (data) {
		var bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
		var head;
		var pointer;
		var little;
		var view;
		var blocks = [];
		var at;
		var dna = null;

		if (this.Packed(bytes))
			bytes = this.Unpack(bytes);

		head = String.fromCharCode.apply(null, bytes.subarray(0, 12));

		if (head.slice(0, 7) !== 'BLENDER')
			throw new Error('Elemenx Blend: not a file of Blender');

		pointer = head[7] === '-' ? 8 : 4;
		little = head[8] === 'v';
		view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
		at = 12;

		while (at + 16 + pointer <= bytes.length) {
			var code = String.fromCharCode(bytes[at], bytes[at + 1], bytes[at + 2], bytes[at + 3]).replace(/\0+$/, '');
			var size = view.getInt32(at + 4, little);
			var address = pointer === 8 ? view.getUint32(at + 8, little) + view.getUint32(at + 12, little) * 4294967296 : view.getUint32(at + 8, little);
			var start = at + 8 + pointer + 8;

			if (!little && pointer === 8)
				address = view.getUint32(at + 12, little) + view.getUint32(at + 8, little) * 4294967296;

			var block = {Code: code, Size: size, Address: address, Type: view.getInt32(at + 8 + pointer, little), Count: view.getInt32(at + 12 + pointer, little), Start: start};

			if (start + size > bytes.length)
				throw new Error('Elemenx Blend: a block past the end of the file');

			blocks.push(block);

			if (code === 'DNA1')
				dna = this.Dna(bytes, start, little);

			if (code === 'ENDB') break;

			at = start + size;
		}

		if (!dna)
			throw new Error('Elemenx Blend: a file of Blender with no DNA');

		var tree = {Version: head.slice(9, 12), Pointer: pointer, Little: little, Bytes: bytes, View: view, Blocks: blocks, Dna: dna};

		tree.ByAddress = blocks.filter(function (block) {
			return block.Address;
		}).sort(function (a, b) {
			return a.Address - b.Address;
		});

		return tree;
	},

	/* The structs a file tells: names, types, their lengths, the fields of each struct with where each is. */
	Dna: function (bytes, at, little) {
		var view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
		var names = [];
		var types = [];
		var lengths = [];
		var structs = [];
		var p = at + 4;
		var i;

		function list (into) {
			var count;
			var n;

			p += 4;
			count = view.getInt32(p, little);
			p += 4;

			for (n = 0; n < count; n++) {
				var start = p;

				while (bytes[p]) p++;

				into.push(String.fromCharCode.apply(null, bytes.subarray(start, p)));

				p++;
			}

			p = at + (p - at + 3 & ~3);
		}

		list(names);
		list(types);

		p += 4;

		for (i = 0; i < types.length; i++) {
			lengths.push(view.getInt16(p, little));

			p += 2;
		}

		p = at + (p - at + 3 & ~3);
		p += 4;

		var count = view.getInt32(p, little);

		p += 4;

		for (i = 0; i < count; i++) {
			var type = view.getInt16(p, little);
			var fields = view.getInt16(p + 2, little);
			var list2 = [];
			var offset = 0;
			var f;

			p += 4;

			for (f = 0; f < fields; f++) {
				var ft = view.getInt16(p, little);
				var name = names[view.getInt16(p + 2, little)];
				var pointer = name.charAt(0) === '*' || name.charAt(0) === '(';
				var dims = (name.match(/\[(\d+)\]/g) || []).map(function (d) {
					return Number(d.slice(1, -1));
				});
				var many = dims.reduce(function (a, b) {
					return a * b;
				}, 1);

				list2.push({Type: types[ft], TypeIndex: ft, Name: name.replace(/^[*(]+|\).*$|\[.*$/g, '').replace(/^\*+/, ''), Raw: name, Pointer: pointer, Dims: dims, Offset: offset, Size: (pointer ? 0 : lengths[ft]) * many});

				p += 4;
				offset += pointer ? -1 : lengths[ft] * many;

				if (pointer) {
					/* A pointer's size is the file's: set when read (Struct), its offset after it then. */
					list2[list2.length - 1].Many = many;
				}
			}

			structs.push({Type: types[type], Fields: list2});
		}

		return {Names: names, Types: types, Lengths: lengths, Structs: structs};
	},

	/* The fields of a struct with their offsets in a file of its pointer size (once a struct). */
	Layout: function (tree, index) {
		var cache = tree.Layouts || (tree.Layouts = {});
		var struct = tree.Dna.Structs[index];
		var offset = 0;

		if (cache[index])
			return cache[index];

		cache[index] = struct.Fields.map(function (field) {
			var size = field.Pointer ? tree.Pointer * (field.Many || 1) : field.Size;
			var one = Object.assign({}, field, {Offset: offset, Size: size});

			offset += size;

			return one;
		});

		return cache[index];
	},

	/* The index of the struct of a type, -1 for none. */
	StructOf: function (tree, type) {
		var map = tree.StructIndex;
		var i;

		if (!map) {
			map = tree.StructIndex = {};

			for (i = 0; i < tree.Dna.Structs.length; i++)
				map[tree.Dna.Structs[i].Type] = i;
		}

		return map[type] === undefined ? -1 : map[type];
	},

	/* The block an address is in (its start, or within it), null for none. */
	Find: function (tree, address) {
		var list = tree.ByAddress;
		var low = 0;
		var high = list.length - 1;

		if (!address) return null;

		while (low <= high) {
			var mid = low + high >> 1;
			var block = list[mid];

			if (address < block.Address) high = mid - 1;
			else if (address >= block.Address + block.Size) low = mid + 1;
			else return block;
		}

		return null;
	},

	/* A value of a field at a byte of the file. */
	Value: function (tree, field, at) {
		var view = tree.View;
		var little = tree.Little;
		var self = this;
		var count = field.Dims.reduce(function (a, b) {
			return a * b;
		}, 1);
		var one;
		var list;
		var i;

		function pointer (p) {
			return tree.Pointer === 8 ? view.getUint32(p, little) + view.getUint32(p + 4, little) * 4294967296 : view.getUint32(p, little);
		}

		if (field.Pointer)
			return count > 1 ? Array.apply(null, new Array(count)).map(function (x, k) {
				return pointer(at + k * tree.Pointer);
			}) : pointer(at);

		if (field.Type === 'char' && field.Dims.length) {
			var end = at;

			while (end < at + count && tree.Bytes[end]) end++;

			return String.fromCharCode.apply(null, tree.Bytes.subarray(at, end));
		}

		one = {
			'char': function (p) {
				return view.getInt8(p);
			},
			'uchar': function (p) {
				return view.getUint8(p);
			},
			'int8_t': function (p) {
				return view.getInt8(p);
			},
			'uint8_t': function (p) {
				return view.getUint8(p);
			},
			'short': function (p) {
				return view.getInt16(p, little);
			},
			'ushort': function (p) {
				return view.getUint16(p, little);
			},
			'int': function (p) {
				return view.getInt32(p, little);
			},
			'uint': function (p) {
				return view.getUint32(p, little);
			},
			'int32_t': function (p) {
				return view.getInt32(p, little);
			},
			'uint32_t': function (p) {
				return view.getUint32(p, little);
			},
			'float': function (p) {
				return view.getFloat32(p, little);
			},
			'double': function (p) {
				return view.getFloat64(p, little);
			},
			'int64_t': function (p) {
				return view.getUint32(p, little) + view.getInt32(p + 4, little) * 4294967296;
			},
			'uint64_t': function (p) {
				return view.getUint32(p, little) + view.getUint32(p + 4, little) * 4294967296;
			}
		}[field.Type];

		if (!one) {
			/* A struct of its own: read as one. */
			var index = self.StructOf(tree, field.Type);
			if (index < 0) return null;

			var size = tree.Dna.Lengths[field.TypeIndex];

			if (count === 1)
				return self.Struct(tree, at, index);

			list = [];

			for (i = 0; i < count; i++)
				list.push(self.Struct(tree, at + i * size, index));

			return list;
		}

		if (count === 1) return one(at);

		var width = tree.Dna.Lengths[field.TypeIndex];

		list = [];

		for (i = 0; i < count; i++)
			list.push(one(at + i * width));

		return list;
	},

	/*
	 * A struct read as an object, at a byte of the file, a block (its first) or an address (where it is in its block), of
	 * the struct of index (else the block's).
	 */
	Struct: function (tree, at, index) {
		var self = this;
		var start;
		var type = index;
		var out = {};

		if (typeof at === 'object' && at) {
			start = at.Start;
			type = type === undefined ? at.Type : type;
		}
		else if (index === undefined) {
			var block = this.Find(tree, at);
			if (!block)
				return null;

			start = block.Start + (at - block.Address);
			type = type === undefined ? block.Type : type;
		}
		else {
			start = at;
		}

		this.Layout(tree, type).forEach(function (field) {
			out[field.Name] = self.Value(tree, field, start + field.Offset);
		});

		out.$Type = tree.Dna.Structs[type].Type;
		out.$At = start;

		return out;
	},

	/* The bytes of the block at an address (from it to the block's end), null for none. */
	Data: function (tree, address) {
		var block = this.Find(tree, address);
		if (!block)
			return null;

		return tree.Bytes.subarray(block.Start + (address - block.Address), block.Start + block.Size);
	},

	/* The items of a ListBase (first, last): the structs of its links, in order. */
	List: function (tree, base, type) {
		var out = [];
		var at = base ? base.first : 0;
		var index = type ? this.StructOf(tree, type) : undefined;
		var seen = 0;

		while (at && seen++ < 100000) {
			var item = this.Struct(tree, this.Address(tree, at), index);
			if (!item) break;

			out.push(item);

			at = item.next;
		}

		return out;
	},

	/* An address as a byte of the file (where its struct is), for Struct with an index. */
	Address: function (tree, address) {
		var block = this.Find(tree, address);

		return block ? block.Start + (address - block.Address) : 0;
	},

	/* The blocks of a code ('ME' meshes, 'OB' objects) read as their structs, their names without the code. */
	OfCode: function (tree, code) {
		var self = this;

		return tree.Blocks.filter(function (block) {
			return block.Code === code;
		}).map(function (block) {
			var one = self.Struct(tree, block);

			one.$Name = one.id && one.id.name ? one.id.name.slice(2) : '';
			one.$Address = block.Address;

			return one;
		});
	},

	Meshes: function (tree) {
		return this.OfCode(tree, 'ME');
	},

	Objects: function (tree) {
		return this.OfCode(tree, 'OB');
	},

	/* The layers of a CustomData: [{Type, Name, Data (address)}]. */
	Layers: function (tree, data) {
		var self = this;
		var index = this.StructOf(tree, 'CustomDataLayer');
		var size = tree.Dna.Lengths[tree.Dna.Types.indexOf('CustomDataLayer')];
		var at = data && data.layers ? this.Address(tree, data.layers) : 0;
		var out = [];
		var i;

		for (i = 0; at && i < data.totlayer; i++) {
			var layer = self.Struct(tree, at + i * size, index);

			out.push({Type: layer.type, Name: layer.name, Data: layer.data});
		}

		return out;
	},

	/* Numbers of an address: count items of width each (Float32Array of floats, Int32Array of ints). */
	Numbers: function (tree, address, count, kind) {
		var bytes = this.Data(tree, address);
		var out = kind === 'float' ? new Float32Array(count) : new Int32Array(count);
		var view;
		var i;

		if (!bytes)
			return null;

		view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

		for (i = 0; i < count && i * 4 + 4 <= bytes.length; i++)
			out[i] = kind === 'float' ? view.getFloat32(i * 4, tree.Little) : view.getInt32(i * 4, tree.Little);

		return out;
	},

	/*
	 * The geometry of a mesh: {Positions (Z up as the file), Faces: [corner vertices], UV (a list of each corner's [u, v])
	 * , Groups: [{Name, Weights: {vertex: weight}}], Materials (each face's slot)}. Of Blender 3.5 and after (attributes:
	 * position, .corner_vert, face_offset_indices) and before (MVert, MPoly, MLoop).
	 */
	Mesh: function (tree, mesh) {
		var self = this;
		var verts = mesh.verts_num !== undefined ? mesh.verts_num : mesh.totvert;
		var faces = mesh.faces_num !== undefined ? mesh.faces_num : mesh.totpoly;
		var corners = mesh.corners_num !== undefined ? mesh.corners_num : mesh.totloop;
		var vdata = this.Layers(tree, mesh.vert_data || mesh.vdata);
		var ldata = this.Layers(tree, mesh.corner_data || mesh.ldata);
		var pdata = this.Layers(tree, mesh.face_data || mesh.pdata);
		var positions = null;
		var cornerVerts = null;
		var offsets = null;
		var uv = null;
		var slots = null;
		var groups = [];

		vdata.forEach(function (layer) {
			if (layer.Name === 'position')
				positions = self.Numbers(tree, layer.Data, verts * 3, 'float');
		});
		ldata.forEach(function (layer) {
			if (layer.Name === '.corner_vert')
				cornerVerts = self.Numbers(tree, layer.Data, corners, 'int');
		});
		pdata.forEach(function (layer) {
			if (layer.Name === 'material_index')
				slots = self.Numbers(tree, layer.Data, faces, 'int');
		});

		/*
		 * Its first map of UV: a layer of two floats a corner (type 49, its name not one of Blender's own, a dot first), or
		 * before 3.5 of MLoopUV (type 16: two floats and a flag).
		 */
		ldata.forEach(function (layer) {
			var stride = layer.Type === 16 ? 3 : 2;
			var list;
			var k;

			if (uv || layer.Type !== 49 && layer.Type !== 16 || !layer.Name || layer.Name.charAt(0) === '.') return;

			list = self.Numbers(tree, layer.Data, corners * stride, 'float');

			if (!list) return;

			uv = new Float32Array(corners * 2);

			for (k = 0; k < corners; k++) {
				uv[k * 2] = list[k * stride];
				uv[k * 2 + 1] = list[k * stride + 1];
			}
		});

		if (mesh.face_offset_indices || mesh.poly_offset_indices)
			offsets = this.Numbers(tree, mesh.face_offset_indices || mesh.poly_offset_indices, faces + 1, 'int');

		/* Before 3.5: MVert, MPoly, MLoop. */
		if (!positions && mesh.mvert) {
			var mvert = this.StructOf(tree, 'MVert');
			var vsize = tree.Dna.Lengths[tree.Dna.Types.indexOf('MVert')];
			var base = this.Address(tree, mesh.mvert);
			var i;

			positions = new Float32Array(verts * 3);

			for (i = 0; i < verts; i++) {
				var v = this.Struct(tree, base + i * vsize, mvert);

				positions.set(v.co, i * 3);
			}
		}

		if (!cornerVerts && mesh.mloop) {
			var loopSize = tree.Dna.Lengths[tree.Dna.Types.indexOf('MLoop')];
			var loops = this.Numbers(tree, mesh.mloop, corners * loopSize / 4, 'int');

			cornerVerts = new Int32Array(corners);

			for (i = 0; i < corners; i++)
				cornerVerts[i] = loops[i * loopSize / 4];
		}

		if (!offsets && mesh.mpoly) {
			var mpoly = this.StructOf(tree, 'MPoly');
			var psize = tree.Dna.Lengths[tree.Dna.Types.indexOf('MPoly')];
			var pbase = this.Address(tree, mesh.mpoly);

			offsets = new Int32Array(faces + 1);
			slots = slots || new Int32Array(faces);

			for (i = 0; i < faces; i++) {
				var poly = this.Struct(tree, pbase + i * psize, mpoly);

				offsets[i] = poly.loopstart;
				slots[i] = poly.mat_nr || 0;
			}

			offsets[faces] = corners;
		}

		if (!positions || !cornerVerts || !offsets)
			throw new Error('Elemenx Blend: a mesh it cannot read (' + (mesh.$Name || '') + ')');

		/* Its vertex groups: names on the mesh (3.0 and after) or the object, the weights of each vertex. */
		var names = this.List(tree, mesh.vertex_group_names, 'bDeformGroup').map(function (group) {
			return group.name;
		});
		var deform = null;

		vdata.forEach(function (layer) {
			if (layer.Type === 2)
				deform = layer.Data;
		});

		if (!deform && mesh.dvert)
			deform = mesh.dvert;

		if (deform && names.length) {
			var dsize = tree.Dna.Lengths[tree.Dna.Types.indexOf('MDeformVert')];
			var dindex = this.StructOf(tree, 'MDeformVert');
			var dbase = this.Address(tree, deform);
			var wsize = tree.Dna.Lengths[tree.Dna.Types.indexOf('MDeformWeight')];

			groups = names.map(function (name) {
				return {Name: name, Weights: {}};
			});

			for (i = 0; dbase && i < verts; i++) {
				var dv = this.Struct(tree, dbase + i * dsize, dindex);
				var wbase = dv.dw ? this.Address(tree, dv.dw) : 0;
				var k;

				for (k = 0; wbase && k < dv.totweight; k++) {
					var group = tree.View.getInt32(wbase + k * wsize, tree.Little);
					var weight = tree.View.getFloat32(wbase + k * wsize + 4, tree.Little);

					if (groups[group])
						groups[group].Weights[i] = weight;
				}
			}
		}

		var list = [];

		for (i = 0; i < faces; i++)
			list.push(Array.prototype.slice.call(cornerVerts, offsets[i], offsets[i + 1]));

		/* Its slots of material: an array of addresses, totcol long (or as many as its faces name). */
		var slotCount = mesh.totcol !== undefined ? mesh.totcol : 0;
		var materials = [];

		if (mesh.totcol === undefined && slots) {
			for (i = 0; i < faces; i++)
				slotCount = Math.max(slotCount, slots[i] + 1);
		}

		var addresses = mesh.mat ? this.Data(tree, mesh.mat) : null;

		for (i = 0; addresses && i < slotCount && (i + 1) * tree.Pointer <= addresses.length; i++) {
			var view = new DataView(addresses.buffer, addresses.byteOffset + i * tree.Pointer, tree.Pointer);

			materials.push(tree.Pointer === 8 ? view.getUint32(0, tree.Little) + view.getUint32(4, tree.Little) * 4294967296 : view.getUint32(0, tree.Little));
		}

		return {Name: mesh.$Name, Positions: positions, Faces: list, Offsets: offsets, UV: uv, Groups: groups, Slots: slots, Materials: materials};
	},

	/*
	 * The matrix of an object (by columns), Z up: its place, its turn (Euler XYZ, or its quaternion) and its size; in its
	 * parent's as Blender has it (the parent's, then its inverse when parented, then its own).
	 */
	Placed: function (object) {
		var math = this.$Service('Math');
		var loc = object.loc || [0, 0, 0];
		var size = object.size || [1, 1, 1];
		var quat;
		var x;
		var y;
		var z;
		var w;

		if (object.rotmode === 0 && object.quat) {
			quat = object.quat;
		}
		else {
			var r = object.rot || [0, 0, 0];
			var c = r.map(function (v) {
				return Math.cos(v / 2);
			});
			var s = r.map(function (v) {
				return Math.sin(v / 2);
			});

			/* XYZ: the turn round X first. q = qz qy qx, as [w, x, y, z]. */
			quat = [c[0] * c[1] * c[2] + s[0] * s[1] * s[2], s[0] * c[1] * c[2] - c[0] * s[1] * s[2], c[0] * s[1] * c[2] + s[0] * c[1] * s[2], c[0] * c[1] * s[2] - s[0] * s[1] * c[2]];
		}

		w = quat[0];
		x = quat[1];
		y = quat[2];
		z = quat[3];

		return math.Compose(loc, [1 - 2 * (y * y + z * z), 2 * (x * y + z * w), 2 * (x * z - y * w), 0, 2 * (x * y - z * w), 1 - 2 * (x * x + z * z), 2 * (y * z + x * w), 0, 2 * (x * z + y * w), 2 * (y * z - x * w), 1 - 2 * (x * x + y * y), 0, 0, 0, 0, 1], size);
	},

	/* The matrix of an object in the world of the file (Z up): its parents' first. */
	World: function (tree, object, byAddress) {
		var math = this.$Service('Math');
		var own = this.Placed(object);
		var parent = object.parent ? byAddress[object.parent] : null;
		if (!parent) return own;

		return math.Multiply(math.Multiply(this.World(tree, parent, byAddress), object.parentinv || math.Identity()), own);
	},

	/*
	 * The file as an asset of Gltf: a node for each object (Y up: its place and turn turned), a mesh of its mesh in
	 * triangles (normals of its faces, smooth where they meet), its UV, its groups; materials by name.
	 */
	Read: function (data, options) {
		var self = this;
		var math = this.$Service('Math');
		var gltf = this.$Service('Gltf');
		var tree = data && data.Dna ? data : this.Tree(data);
		var wanted = options && options.Objects ? options.Objects : null;
		var objects = this.Objects(tree);
		var meshes = {};
		var materials = [];
		var materialIndex = {};
		var nodes = [];
		var assetMeshes = [];
		var byAddress = {};
		var worlds = [];

		/* The root turns Z up to Y up (-90 degrees round X), as a file of Blender is. */
		nodes.push({Name: 'Blender', Parent: -1, Children: [], Translation: [0, 0, 0], Rotation: [-Math.SQRT1_2, 0, 0, Math.SQRT1_2], Scale: [1, 1, 1], Mesh: -1, Skin: -1, Light: -1});
		worlds.push(math.Identity());

		this.Meshes(tree).forEach(function (mesh) {
			meshes[mesh.$Address] = mesh;
		});

		objects.forEach(function (object) {
			byAddress[object.$Address] = object;
		});

		objects = objects.filter(function (object) {
			return !wanted || wanted.indexOf(object.$Name) >= 0;
		});

		objects.forEach(function (object) {
			var node = {Name: object.$Name, Parent: 0, Children: [], Translation: [0, 0, 0], Rotation: [0, 0, 0, 1], Scale: [1, 1, 1], Mesh: -1, Skin: -1, Light: -1};
			var mesh = meshes[object.data];

			worlds.push(self.World(tree, object, byAddress));

			if (mesh) {
				var made = self.Mesh(tree, mesh);
				var parts = {};

				made.Faces.forEach(function (face, f) {
					var slot = made.Slots ? made.Slots[f] : 0;

					(parts[slot] = parts[slot] || []).push(f);
				});

				node.Mesh = assetMeshes.length;
				node.Groups = made.Groups;

				assetMeshes.push(Object.keys(parts).map(function (slot) {
					var material = made.Materials[slot] ? self.Struct(tree, self.Address(tree, made.Materials[slot]), self.StructOf(tree, 'Material')) : null;
					var name = material && material.id ? material.id.name.slice(2) : 'Default';

					if (materialIndex[name] === undefined) {
						materialIndex[name] = materials.length;

						materials.push(gltf.Material({name: name, pbrMetallicRoughness: {baseColorFactor: material ? [material.r, material.g, material.b, material.a === undefined ? 1 : material.a] : [0.8, 0.8, 0.8, 1], metallicFactor: material && material.metallic || 0, roughnessFactor: material && material.roughness !== undefined ? material.roughness : 0.5}}, {}));
					}

					return {Geometry: self.Triangles(made, parts[slot]), Material: materialIndex[name]};
				}));
			}

			nodes.push(node);
		});

		/* Parents: within the objects read (else the root); each its place in its parent's. */
		objects.forEach(function (object, k) {
			var node = nodes[k + 1];
			var at = object.parent ? objects.indexOf(byAddress[object.parent]) + 1 : 0;
			var local = gltf.Node({matrix: math.Multiply(math.Invert(worlds[at]) || math.Identity(), worlds[k + 1])});

			node.Parent = at;
			node.Translation = local.Translation;
			node.Rotation = local.Rotation;
			node.Scale = local.Scale;

			nodes[at].Children.push(k + 1);
		});

		return {Nodes: nodes, Meshes: assetMeshes, Materials: materials, Images: [], Skins: [], Animations: [], Lights: [], Scene: [0]};
	},

	/* Faces of a mesh made triangles (a fan each), each corner its own vertex (its UV), normals smooth by position. */
	Triangles: function (made, faces) {
		var positions = [];
		var uvs = [];
		var indices = [];
		var smooth = new Float32Array(made.Positions.length);
		var corner = [];

		faces.forEach(function (f) {
			var face = made.Faces[f];
			var p = made.Positions;
			var n = [0, 0, 0];
			var k;

			/* Its normal (Newell). */
			for (k = 0; k < face.length; k++) {
				var a = face[k] * 3;
				var b = face[(k + 1) % face.length] * 3;

				n[0] += (p[a + 1] - p[b + 1]) * (p[a + 2] + p[b + 2]);
				n[1] += (p[a + 2] - p[b + 2]) * (p[a] + p[b]);
				n[2] += (p[a] - p[b]) * (p[a + 1] + p[b + 1]);
			}

			face.forEach(function (v) {
				smooth[v * 3] += n[0];
				smooth[v * 3 + 1] += n[1];
				smooth[v * 3 + 2] += n[2];
			});
		});

		faces.forEach(function (f) {
			var face = made.Faces[f];
			var first = positions.length / 3;
			var start = made.Offsets[f];
			var k;

			face.forEach(function (v, j) {
				positions.push(made.Positions[v * 3], made.Positions[v * 3 + 1], made.Positions[v * 3 + 2]);
				uvs.push(made.UV ? made.UV[(start + j) * 2] : 0, made.UV ? 1 - made.UV[(start + j) * 2 + 1] : 0);
				corner.push(v);
			});

			for (k = 1; k + 1 < face.length; k++)
				indices.push(first, first + k, first + k + 1);
		});

		var normals = new Float32Array(positions.length);

		corner.forEach(function (v, i) {
			var x = smooth[v * 3];
			var y = smooth[v * 3 + 1];
			var z = smooth[v * 3 + 2];
			var l = Math.sqrt(x * x + y * y + z * z) || 1;

			normals[i * 3] = x / l;
			normals[i * 3 + 1] = y / l;
			normals[i * 3 + 2] = z / l;
		});

		return {Positions: new Float32Array(positions), Normals: normals, UVs: new Float32Array(uvs), Colors: null, Indices: positions.length / 3 > 65535 ? new Uint32Array(indices) : new Uint16Array(indices), Corners: new Int32Array(corner)};
	},

	Load: function (url, callback) {
		var self = this;
		var request = new XMLHttpRequest();

		request.open('GET', url);

		request.responseType = 'arraybuffer';

		request.onload = function () {
			var asset;

			if (request.status >= 400) {
				callback(new Error('Elemenx Blend: ' + url + ' gave ' + request.status), null);

				return;
			}

			try {
				asset = self.Read(request.response);
			}
			catch (error) {
				callback(error, null);

				return;
			}

			callback(null, asset);
		};

		request.onerror = function () {
			callback(new Error('Elemenx Blend: ' + url + ' could not be fetched'), null);
		};

		request.send();
	}
});
