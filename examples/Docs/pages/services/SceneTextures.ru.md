<!-- generated -->
# SceneTextures

Текстуры материалов, которые делаются кодом один раз и хранятся картинками: вблизи они такие же резкие, как и есть, а вдали гладкие. Они запекаются на видеокарте в плитки, которые повторяются без шва: у каждого шума рецепта целое число клеток на плитку. У плиток есть мип-уровни, и под углом они не размываются (анизотропная фильтрация).

Рецепт — {Title, Group (ground, road, build, other), Metres (сторона плитки в метрах мира), Size (текселей по стороне, 1024), Params ({Name: {Value, Min, Max, Title}} — что крутит лаборатория или игра; в коде это uniform p_<Name>), Code}. Code — тело функции GLSL от uv (0..1 по плитке), px (тексель в uv) и seed, которое пишет c (цвет, линейный), r (шероховатость), h (высоту, 0..1) и ao (сколько света доходит, 0..1).

Помощники повторяются вместе с плиткой:
- tex_hash(cell, period, seed), tex_hash2 — хэши клетки;
- tex_noise(p, period, seed) — шум значений с периодом в клетках;
- tex_fbm(uv, period, octaves, seed) — октавы шума;
- tex_cells(uv, period, seed) — клетки вокруг точек: {f1, f2, id, id2};
- tex_blades(uv, cells, length, width, way, spread, seed) — травинки, видимые сверху: {cover, along (0 у корня, 1 у кончика), id, lean};
- tex_line(q, a, b) — расстояние до отрезка; tex_ramp(t, a, b, c) — три цвета по t.

Методы:
- Define(name, recipe), Get(name), Has(name), Names(group);
- Bake(renderer, name, params) — плитка на этом рендерере: {Color (альбедо в sRGB, шероховатость в a), Surface (нормаль xy, высота, свет), Metres, Size, Name}; для тех же params делается один раз. Кроме своих параметров рецепта params принимает Seed и Size (меньше — для быстрого просмотра). Запекание в два прохода: цвет и высота, затем нормаль по соседним текселям высоты. Forget(renderer, name) выбрасывает плитку любого размера; Keyed(name, params) — по чему плитка узнаётся ({Key, Values, Size, Slot}: Slot — её имя, а при размере не из рецепта name@size); Let(renderer, slot) выбрасывает одну хранимую плитку;
- Array(renderer, names, params) — плитки names как слои двух текстур-массивов ({Color, Surface, Layers, Metres}) для земли из многих материалов. Плитки с размером не из рецепта отпускаются, как только скопированы в массив (рисует их только он); массив тех же материалов другого размера заменяет прежний. Сцена просит размер по тому, как землю видно: тексели ближайшей земли под глазом на экране (вдвое с запасом), степень двойки от 64 до размера рецепта; растёт сразу, уменьшается, когда хватает вчетверо меньшего 30 секунд. Раньше плитки были 1024 на высоте сотен метров и лежали на видеокарте дважды — около 170 МБ в Orbit над местом;
- Chunk() — GLSL помощников и tex_sample(color, surface, place, metres, ...), которым земля берёт плитку: два слоя плитки, повёрнутых и сдвинутых друг относительно друга и смешанных шумом места, чтобы глаз не находил сетки;
- Source(name) — фрагментный шейдер запекания рецепта.

Встроены:
- lawn — плотный газон из травинок: светлые и тёмные куртины, сухие травинки и опавшие листья по параметрам Density, Length, Dry, Leaves, Tufts;
- grassy-soil — песчаная земля с пятнами травы и розетками сорняков: Cover (сколько травы, 0..1), Weeds, Pebbles;
- asphalt — щебень заполнителя в тёмном вяжущем, мелкие поры, протёртые места, залитые трещины и пятна масла: Wear, Cracks, Stains.

Bake возвращает null, пока видеокарта ещё собирает его программы (у рендера с Patient): его спрашивают снова в следующем кадре, ничего не ждёт; Array — null, пока не запечены все его плитки. Максимум анизотропии спрашивается у видеокарты один раз (SlantOf).

## Методы

- `Define(name, recipe)`
- `Get(name)`
- `Has(name)`
- `Names(group)`
- `Source(name)`
- `Keyed(name, params)`
- `Bake(renderer, name, params)`
- `Array(renderer, names, params)`
- `Forget(renderer, name)`
- `Let(renderer, slot)`
- `Chunk(layered)`

## Тесты

- [bakes a recipe into a tile that repeats with no seam, with mipmaps, once for the same params](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js#L51) — `libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js`
- [bakes a recipe by a program of one color out, its normals of its height](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js#L103) — `libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js`
- [bakes no tile nor array till its programs are made, then bakes them](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js#L138) — `libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js`
- [keeps the arrays of grounds asked in turn, and gives back the textures of one it lets go](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js#L179) — `libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js`
- [lets go of the tiles of a size of their own once in their array, and of the array of the same materials at another size](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js#L233) — `libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js`
- [reads a tile the same from pixel to pixel where a pixel covers many tiles, and noises finer than a pixel as their mean](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js#L312) — `libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js`
- [shows a texture in TextureLab as a tile or a ground, a slider for each param, and tells change](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js#L360) — `libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js`
- [draws the materials of a ground that name a texture with their tiles, a layer each, bound to its land](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js#L400) — `libraries/ElemenxGraphics/services/SceneTextures/SceneTextures.test.js`
- [defines the materials and the textures of their resources, one of an Application in the place of one of them](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/blueprints.test.js#L995) — `tests/regression/blueprints.test.js`
- [draws a road by the materials of its surfaces and the ground by its own, all of them compiled](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene-roads.test.js#L119) — `tests/regression/library-scene-roads.test.js`
- [keeps from the shaders what would blur, flicker or show as noise](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L2365) — `tests/regression/library-scene.test.js`
