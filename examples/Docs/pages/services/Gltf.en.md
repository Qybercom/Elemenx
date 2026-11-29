<!-- generated -->
# Gltf

glTF 2.0, the models other programs make (Blender and the rest export it; FBX and OBJ come through ModelFormats).

- Parse(data, callback, options): data an ArrayBuffer, a Uint8Array or the JSON of a .gltf (its text or the object); calls back (error, asset). options Buffers: {uri: ArrayBuffer} for the files a .gltf names.
- Load(url, callback): fetches a .glb or a .gltf with the files it names, and its pictures where there is a page.
- Write(asset, options): an asset as a .glb (an ArrayBuffer), or the JSON of a .gltf with its buffer inside ({Text: true}): nodes, meshes, materials with their pictures, skins, clips, lamps (KHR_lights_punctual), light over 1 (KHR_materials_emissive_strength), moved pictures (KHR_texture_transform), unlit.
- The asset: {Nodes: [{Name, Parent, Children, Translation, Rotation, Scale, Mesh, Skin}], Meshes: [[{Geometry, Material}]], Lights: [{Name, Type, Color, Intensity, Range, Outer}] (a node with one has its Light), Materials: [{Name, BaseColor, Metallic, Roughness, Emissive, ColorMap, NormalMap, MetalMap, OcclusionMap, EmissiveMap, Alpha, Cutoff, DoubleSided, Unlit}], Images: [{Data, Type, URI, Picture}], Skins: [{Joints, Inverse}], Animations: [{Name, Length, Channels: [{Node, Path, Times, Values, Step}]}], Scene (the indices of its roots)}. A Geometry has Positions, Normals, UVs, Indices, and Joints and Weights when it is skinned.
- Unpack(image, callback, size) the picture of an image of an asset unpacked of its bytes (an ImageBitmap; callback(error, picture)), its longer side at most size when told (a scene asks the size it is seen at); Let(image) lets go of it once it is on the card, to unpack again when another needs it (Load lets go of each once read); Tiny(picture) it in 32 x 32 bytes ({Size, Data}), as each image of Load keeps it (Tiny, with its Mean color and its Width and Height).
- The extensions read: KHR_mesh_quantization, KHR_texture_transform, KHR_materials_unlit, KHR_materials_specular, KHR_materials_clearcoat, KHR_materials_emissive_strength, EXT_meshopt_compression (Meshopt(mode, source, count, stride, filter) decodes one buffer); a file that requires another is refused: 'Elemenx Gltf: extension <name> is not supported'.
- A file of another is read with care: an accessor that reads past its buffer view, an index past the vertices, a node that is a child twice or of itself (a cycle), a meshopt stream of a wrong stride, are errors ('Elemenx Gltf: ...'); an accessor with no buffer view holds MaxValues numbers at most (16 777 216; options MaxValues of Parse), a meshopt buffer MaxBytes (1 GB; options MaxBytes).

The same functions run in Node: they read no page, but for the pictures of Load.

## Methods

- `Parse(data, callback, options)`
- `Load(url, callback)`
- `Unpack(image, callback, size)`
- `Let(image)`
- `Tiny(picture)`
- `Write(asset, options)`
- `Meshopt(mode, source, count, stride, filter)`

## Example

```example
<pre class="elemenx-code" style="white-space: pre-wrap;">{{Text}}</pre>
<script>
({
	Text: '',

	$OnCreate: function () {
		var gltf = this.$Service('Gltf');
		var self = this;
		var json = {
			asset: {version: '2.0'},
			scenes: [{nodes: [0]}],
			nodes: [{name: 'Triangle', mesh: 0, translation: [0, 1, 0]}],
			meshes: [{primitives: [{attributes: {POSITION: 0}}]}],
			accessors: [{bufferView: 0, componentType: 5126, count: 3, type: 'VEC3'}],
			bufferViews: [{buffer: 0, byteLength: 36}],
			buffers: [{byteLength: 36, uri: 'data:application/octet-stream;base64,AAAAAAAAAAAAAAAAAACAPwAAAAAAAAAAAAAAAAAAgD8AAAAA'}]
		};

		gltf.Parse(json, function (error, asset) {
			self.Text = error ? String(error) : 'Nodes: ' + asset.Nodes.map(function (node) {
				return node.Name;
			}).join(', ') + '\nTriangles: ' + asset.Meshes[0][0].Geometry.Indices.length / 3 + '\n\nIn a scene: <SceneObject Kind="unit" Model="assets/hero.glb" Clip="Idle" />';
		});
	}
})
</script>
```

## Tests

- [reads a GLB: its nodes, meshes, materials, skins, animations and pictures](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L13435) — `tests/regression/library-scene.test.js`
- [refuses what it cannot read, and says why](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L13466) — `tests/regression/library-scene.test.js`
- [decodes meshopt: the example of the specification, each mode and each filter](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L13482) — `tests/regression/library-scene.test.js`
- [refuses a glTF that reads past its buffers, is too large, indexes past its vertices or has nodes in a cycle](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L13560) — `tests/regression/library-scene.test.js`
- [makes a model of a file: 1 tall on the ground, its clips found by their names, its skeleton in frames of a texture](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L13623) — `tests/regression/library-scene.test.js`
- [finds the legs of a skeleton by the names of its thighs, a Biped too, and keeps them out of its upper body](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L13696) — `tests/regression/library-scene.test.js`
- [makes the frames of the clips of standing and going first, then the one played, and lets each be seen before the rest](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L13733) — `tests/regression/library-scene.test.js`
- [measures a skinned model by where its skeleton holds it, not by the numbers of its vertices](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L13805) — `tests/regression/library-scene.test.js`
- [plays the only clip of a file by itself, and bakes one animation once](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L13845) — `tests/regression/library-scene.test.js`
- [makes clips from a skeleton by the names of its bones: the walk of the graphs, legs in turn, arms let down](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L13882) — `tests/regression/library-scene.test.js`
- [bakes a long clip in steps, and joins the pieces of a location by material](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L14004) — `tests/regression/library-scene.test.js`
- [reads the clip of an FBX as text and lays it on another skeleton, by what its bones are](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L14030) — `tests/regression/library-scene.test.js`

+16 more in the same files
