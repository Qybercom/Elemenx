<!-- generated -->
# Blend

Файлы Blender (.blend), прочитанные без Blender. Файл .blend — это память Blender, записанная как есть, и описание её структур (DNA) лежит в самом файле. Поэтому читатель не привязан к версии: он берёт имена и размеры полей из DNA. Файлы Blender 3 и новее обычно сжаты zstd, у сервиса есть свой распаковщик (RFC 8878, без зависимостей).

Read(data, options) отдаёт ассет в той же форме, что и Gltf:
- на каждый объект узел с его местом, поворотом (Эйлер XYZ или кватернион) и размером;
- родитель учитывается вместе с обратной матрицей родителя (parentinv), как в Blender;
- сетка разбита на треугольники, у каждого слота материала своя часть, первая UV-карта сохраняется;
- нормали сглажены по позиции, группы вершин лежат в `Groups: [{Name, Weights: {вершина: вес}}]`;
- материал хранит имя, цвет, металличность и шероховатость.

Сверху стоит узел «Blender», он поворачивает Z-вверх в Y-вверх. `options.Objects` задаёт имена нужных объектов (по умолчанию читаются все). Сетки читаются в обоих видах: атрибуты Blender 3.5 и новее (`position`, `.corner_vert`, смещения граней) и MVert/MPoly/MLoop старых версий. Модификаторы (Subdivision, Multires) не применяются, берётся базовая сетка.

Tree(data) отдаёт файл как есть: блоки до ENDB, DNA с полями каждой структуры. Struct(tree, at, index) читает любую структуру в объект: указатели остаются адресами, вложенные структуры становятся объектами, массивы списками. Find(tree, address) ищет блок по адресу. Meshes(tree) и Objects(tree) перечисляют сетки и объекты, Mesh(tree, mesh) отдаёт геометрию сетки так, как она лежит в файле.

Unpack(bytes, most) распаковывает zstd: кадры идут подряд, пропускаемые кадры пропускаются, распаковывается не больше most байт (по умолчанию MaxBytes, 2 ГБ). ModelFormats узнаёт .blend по заголовку, а сжатый файл по расширению, и читает его через Read. Запись в .blend не поддерживается.

## Методы

- `Unpack(bytes, most)`
- `Tree(data)`
- `Find(tree, address)`
- `Struct(tree, at, index)`
- `Meshes(tree)`
- `Objects(tree)`
- `Mesh(tree, mesh)`
- `Read(data, options)`
- `Load(url, callback)`

## Пример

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

## Тесты

- [unpacks zstd as zlib packs it: every level, with and without a checksum, many frames and a skipped one](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Blend/Blend.node.test.js#L314) — `libraries/ElemenxGraphics/services/Blend/Blend.node.test.js`
- [reads the tree of a file: its blocks to ENDB, its DNA, structs of its blocks and of their addresses](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Blend/Blend.node.test.js#L353) — `libraries/ElemenxGraphics/services/Blend/Blend.node.test.js`
- [reads its objects as an asset of Gltf: Y up, parents with their inverse, triangles, UV, groups and materials](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Blend/Blend.node.test.js#L375) — `libraries/ElemenxGraphics/services/Blend/Blend.node.test.js`
- [reads a file packed by zstd, and one of Blender 2 (MVert, MPoly, MLoop) the same](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Blend/Blend.node.test.js#L425) — `libraries/ElemenxGraphics/services/Blend/Blend.node.test.js`
- [is one of the formats of ModelFormats, read only](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Blend/Blend.node.test.js#L448) — `libraries/ElemenxGraphics/services/Blend/Blend.node.test.js`
- [tells what is wrong with a file](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Blend/Blend.node.test.js#L458) — `libraries/ElemenxGraphics/services/Blend/Blend.node.test.js`
- [lets an application add types of blocks and kinds of graphs; the library lists its own](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/blueprints.test.js#L631) — `tests/regression/blueprints.test.js`
