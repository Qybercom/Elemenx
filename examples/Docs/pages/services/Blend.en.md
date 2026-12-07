<!-- generated -->
# Blend

Blend: the files of Blender (.blend), read. A file is the memory of Blender written out, the structs it holds told in the file itself (its DNA), so it is read of any version of it that has them; packed by zstd (Blender 3 and after) or not.

- Read(data, options): a file as a model in the very form Gltf gives (its asset): a node for each object (its place, turn and size, its parent), a mesh for each mesh of an object (its polygons in triangles, its normals, its first map of UV, its vertex groups as Groups: [{Name, Weights: {vertex: weight}}]), a material for each slot (its name and its color); Z up turned Y up. Options Objects: the names of the objects to read (all by default).
- Tree(data): the file as it is: {Version, Pointer (bytes of an address), Little, Blocks: [{Code, Size, Address, Type, Count, Start}], Dna: {Names, Types, Lengths, Structs: [{Type, Fields: [{Type, Name, Size, Offset}]}]}}; Struct(tree, at, index) reads a struct of it as an object ({field: value}, its pointers addresses, its structs objects, its arrays lists), at a block or an address (of the struct of its block), or at a byte of the file with the index of a struct; Find(tree, address) the block an address is in; Meshes(tree), Objects(tree) the meshes and the objects of it (Struct of each, ID names without their code); Mesh(tree, mesh) the geometry of a mesh as the file has it.
- Unpack(bytes, most): the bytes of zstd unpacked (frames one after another, those skipped skipped; most: the bytes it may make, MaxBytes, 2 GB, by default; more is 'Elemenx Blend: packed data of more than <most> bytes').
- Load(url, callback) fetches and reads: (error, asset).

A file of no header of Blender is 'Elemenx Blend: not a file of Blender'; a block past the end of the file, 'Elemenx Blend: a block past the end of the file'. The same functions run in Node: they read no page, but for Load.

## Methods

- `Unpack(bytes, most)`
- `Tree(data)`
- `Find(tree, address)`
- `Struct(tree, at, index)`
- `Meshes(tree)`
- `Objects(tree)`
- `Mesh(tree, mesh)`
- `Read(data, options)`
- `Load(url, callback)`

## Example

```example
<pre class="elemenx-code" style="white-space: pre-wrap;">{{Text}}</pre>
<script>
({
	Text: '',

	$OnCreate: function () {
		var blend = this.$Service('Blend');
		/* A file of Blender of one triangle, packed by zstd as Blender packs it. */
		var text = atob('KLUv/WBaBQUVAGadZTkQk9MBAAAAAAAUAAAAAAAACn6zdr+6l7K+hlrY7P5MavD/+ACukARyAZyPjpm5u7u7Z1UVwO+NSApaAFIATgCtLqn5Wd+Te7Zpk+O8z5Ry2UQkplSnEXwDJN+egbfNa0ORD5LHTVtzxfYc8aw2kYll6kjXyNg27wPQ+b0vJedCe5Mwk9bLOqm0z0ff+U+qkpHSLKTF61Ie6hR3lVqZymgap2KXSSu05LPZl7Zoy2wveMrshYE2TZ6z4w6raFYwNx5HC3I/rb0h7XnShpmWHHex2tDy2ebj2zenmYoofd5kSuJbR64l0hO86+Qkz2HPvFSP4f6Oopl2pc1YpvLG9JRxRb1juVjt7Jlasz5fG8OyXxoL/yt4KxnW/2PcZgz2sJIkzV2e/nXY768Jji0eRsnxOQarXVNTmpk1p394dHCQNkIaGR6MC4utQvtGMSERAfHgAGpgWFBIQBgdGBT84AQDAwIBIdD2+YS+fT4gAZUWlst/XrRzndVHj/kB7rl27bQW9a2+k7TezvSDeb798n2lvHbs7hWAlqixfCRjIiNJUTKMAYAKERWnA/JrGMMCIkaBBBWVllVGOXmiJRqy5YZ59GQbzP8T8PilsvzjVUwb1d6OAds3X/it50odhTOwSa5zt0wHwpjAWEdUr3p17t1CqolyGhFjx8zB/OHrmFJ+jRObZkCFUQueYeDWeSd/6l14WdYIIpGkPtRpcwZpJ83s7BjcMtqeASlJ0OIXSMRdCKL/rQvMF0QzDKVqTkibjaV/XiopeQXSz8vZxI9O2NJRb771l4O3N3LEz9mvTxNF7vH+RXCKq+oecETIAbHDsOI0+K3z5NiR3dcho0Bxa6ATN/OSPSEeGMUrffZyS5xzwrhQCBHPoAiZI4GiAg==');
		var bytes = new Uint8Array(text.length);
		var asset;
		var i;

		for (i = 0; i < text.length; i++)
			bytes[i] = text.charCodeAt(i);

		asset = blend.Read(bytes);

		this.Text = 'Packed by zstd: ' + blend.Packed(bytes) + '\nBlender ' + blend.Tree(bytes).Version + '\nObjects: ' + asset.Nodes.slice(1).map(function (node) {
			return node.Name + ' at ' + node.Translation.join(', ');
		}).join('; ') + '\nTriangles: ' + asset.Meshes[0][0].Geometry.Indices.length / 3 + '\n\nIn a scene: <SceneObject Kind="unit" Model="assets/hero.blend" />';
	}
})
</script>
```

## Tests

- [unpacks zstd as zlib packs it: every level, with and without a checksum, many frames and a skipped one](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Blend/Blend.node.test.js#L314) — `libraries/ElemenxGraphics/services/Blend/Blend.node.test.js`
- [reads the tree of a file: its blocks to ENDB, its DNA, structs of its blocks and of their addresses](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Blend/Blend.node.test.js#L353) — `libraries/ElemenxGraphics/services/Blend/Blend.node.test.js`
- [reads its objects as an asset of Gltf: Y up, parents with their inverse, triangles, UV, groups and materials](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Blend/Blend.node.test.js#L375) — `libraries/ElemenxGraphics/services/Blend/Blend.node.test.js`
- [reads a file packed by zstd, and one of Blender 2 (MVert, MPoly, MLoop) the same](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Blend/Blend.node.test.js#L425) — `libraries/ElemenxGraphics/services/Blend/Blend.node.test.js`
- [is one of the formats of ModelFormats, read only](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Blend/Blend.node.test.js#L448) — `libraries/ElemenxGraphics/services/Blend/Blend.node.test.js`
- [tells what is wrong with a file](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Blend/Blend.node.test.js#L458) — `libraries/ElemenxGraphics/services/Blend/Blend.node.test.js`
- [lets an application add types of blocks and kinds of graphs; the library lists its own](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/blueprints.test.js#L631) — `tests/regression/blueprints.test.js`
