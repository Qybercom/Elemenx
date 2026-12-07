<!-- generated -->
# SceneTerrainGenerator

Земля игры, непрерывная: высоты из шума в любой точке (без клеток), её сетки кусками и пути по ней. Flat(options) — земля плоской карты: Size (1000), Height (высота самых высоких холмов, 60), Water (уровень моря от 0 до 1, 0.35), Scale (размер холмов, 180), Ridges (доля гор, 0.4), Seed; у неё есть Bound — докуда от середины она земля: половина Size, а у земли места на планете (Planet) — без конца, ведь земля планеты продолжается за краем; её методы Height(x, z) (ниже 0 — под морем), Normal(x, z), Slope(x, z) (0 — ровно, 1 — стена), Walkable(x, z, options) (только в пределах Bound; MaxSlope, Swim, Blocked(x, z), Over(x, z) — пол настила моста над землёй в этой точке или null: по нему идут и над водой; путь Path заходит на настил только с его концов), Chunk(x, z, size, resolution) — геометрия квадрата с цветами высот и склонов и юбкой под краями, и Morphs — насколько каждая вершина отличается от земли квадрата уровнем выше, вдвое грубее (для geomorph сцены), Path({X, Z}, {X, Z}, options) — путь из точек {X, Y, Z} в обход непроходимого, спрямлённый где можно, или null. Sphere(options) — земля планеты, та самая, что на её запечённой поверхности (шум Renderer, как его запекает шейдер Scene): Radius, Height, Seed, Ocean, Type; её методы Land(direction), Elevation(direction), Point(direction), Altitude(point), Patch(face, u, v, size, resolution). Cells({Width, Height, Depth, Color(x, y)}) — плоская земля карты клеток, одним куском. Работает и в Node.

Рельеф как граф. Параметр Relief земли — граф-генератор Blueprints: входы X и Z, результаты Height (от 0 до 1, как холмы из шума), Moisture и Temperature (от 0 до 1). Его параметры Scale, Ridges, Water и Height берутся из параметров земли, если они заданы, иначе — свои значения графа. LibraryRelief(options) строит граф обычного рельефа этих параметров: те же высоты до бита и тот же климат, с него начинает редактор. Relief(settings) один раз компилирует граф в JavaScript (Blueprints.Code) и кладёт исходник в параметры (ReliefSource), поэтому воркер собирает ту же функцию без графа.

Климат. У поля есть Climate(x, z) → {Moisture, Temperature}: из графа рельефа, а без него — температура 0.72 у моря, падает с высотой (на 0.7 к вершинам) и колеблется по шуму; влажность — свой шум, в пять раз шире холмов.

Биомы по климату. Параметр Biomes земли — список имён биомов SceneBiomes или записей {Biome, Ground, Grass, Climate, Scatter}. Climate — конверт {Height, Moisture, Temperature} или список конвертов, каждый диапазон [от, до] (null — без края; Height в долях Top, ниже 0 — под морем). Поле получает Biome(x, z) → {List: [{Name, Ground, Weight}], Gap}: веса мягкие на стыках (BiomeOf), Gap — точка вне всех конвертов. Paint смешивает палитры биомов, Grassy убирает траву там, где у биома её нет. Список с палитрами кладётся в параметры (BiomeList) для воркеров.

Объём земли. Carves в параметрах вырезают из земли и наращивают её: tunnel (Points [[x, z, y]...], Radius, Flat — ровный пол, Depth; конец без высоты при Depth 0 — устье: его пол выходит на землю, и в туннель можно войти и выйти из него), sphere (At, Radius — выкопанная яма), caves (естественные пещеры из шума — ходы и залы — вокруг Center в пределах Radius: Top и Bottom — глубины слоя, Scale, Width, Halls, Seed; Top 0 выводит их на поверхность), passages (граф подземных ходов — для пеших и для дорог: Nodes [{ID, At [x, z] или [x, z, y] — без y на Depth под землёй, 6; Radius — зал; Depth}], Ways [{From, To, Points — промежуточные, без высоты на ровном уклоне от узла к узлу; Radius, Flat; Width и Height — коробом, как тоннель дороги}]; на развилке из трёх ходов и больше сам собой появляется зал в полтора раза шире самого широкого хода, пол зала на уровне пола ходов; ходы и залы сливаются плавно, под пол слияние не копает; Rough от 0 до 1 — неровные стены естественной пещеры (шум на такую долю половины самого широкого хода, у пола его нет — пол остаётся проходимым), Scale шума (6), Crust, Seed), overhangs (нависающие скалы на крутых склонах: Amount, Scale, Slope, Center и Radius). У поля появляются Density(x, y, z) (твёрдое там, где больше 0) и Volume; куски земли, которых касается вырез, строятся по плотности (Volumetric, surface nets: без щелей между соседями, с юбкой по краю), остальные — как обычно. По такой земле ходят как по локации с этажами (Underground): Height(x, z, y) — пол под тем, кто на высоте y (шаг вверх до Climb, 0.6 м), Blocked — порода там, где тело, CanStep — можно ли шагнуть (вверх не круче Steep), Stands. Всё работает и в воркерах. В графе мира это шаги Tunnel, Caves, Passages и Overhangs.

Passages(carve, height) — граф выреза passages: {Nodes: [{ID, At [x, y, z], Ways (ID ходов), Kind (end, bend, fork, cross — по числу ходов), Hall (радиус зала, 0 — без зала), Floor}], Ways: [{ID, From, To, Points [[x, y, z]...] от узла к узлу, Length, Radius, Flat, Width, Height}]}; ход к неизвестному узлу пропускается. PassageRoute(graph, from, to) — кратчайший путь по графу (Passages или графу тоннелей дорог SceneRoads.TunnelGraph): {Nodes, Ways, Points, Length} или null, если туда не дойти. Трава над устьем хода, открытым небу, не растёт.
Path на такой земле — WayUnder: A* по клеткам, каждая на своём полу, шаги по CanStep (вверх до Climb и не круче Steep, вниз любой спуск), не круче MaxSlope правил, не в море без Swim; путь выпрямляется там, где можно пройти прямо. Height(x, z) без y — поверхность под небом с учётом выкопанного. Второй канал UV кусков земли — доля видимого неба (1 у обычной земли; у объёмной — по пяти лучам вверх сквозь плотность).

Border(options) — контур локации на её земле и то, что за ним: Points (углы), Sides (стороны), Beyond (far — земля как есть; cliff — обрыв на Depth, 250 м; void — пропасть, 3000 м; sea — уходит под море, 40 м; wall — земля как есть, стену ставит шаг Border графа мира), Passages ([{Side, At, Width}] — за ними земля идёт как есть), Open (стороны, открытые целиком), Edge (на скольких метрах меняется, 40). Даёт Height(x, z, h), Distance(x, z) (до контура, снаружи больше 0), Gap(x, z) (1 на пути прохода). Земля Flat с параметром Border получает его в поле Border.

Site({Options, Latitude, Longitude, Turn}) — место планеты ScenePlanet как плоская земля: плоскость, касающаяся планеты в этом месте (X на восток, Z на юг, повёрнутые на Turn). Elevation(x, z) — высота планеты там (метры, уровень моря 0), Sample(x, z) — всё, что планета говорит о точке, Direction(x, z) — направление, Local(direction) — обратно, точка места, в которую приходит направление: этим сшиваются два соседних места, одна и та же точка планеты в обоих.

Материалы земли (SceneMaterials). Поле получает Materials — до 12 материалов своих палитр и эскиза (слоты шейдера земли) — и MaterialSlot (имя → слот). Каждая часть палитры (Sand, Low, High, Rock, Snow, Deep, Road) берёт материал из Materials палитры, иначе из GroundMaterials; элемент эскиза берёт свой Material, иначе материал по типу (LookMaterials). Paint(field, x, z, y, slope, into) при into (12 чисел) прибавляет вес каждого материала в точке так же, как смешиваются цвета. Каждый биом списка Biomes несёт и Scatter — правила рассадки из SceneBiomes, чтобы глобус планеты рисовал по ним леса. Куски земли (Chunk, Piece) несут Materials — 12 весов на вершину, юбка тоже. Трава, скала и снег переходят друг в друга полосой по высоте (линия снега волнистая) и по крутизне, так что соседние вершины склона не делят его на зубцы.

RoadWay(field, from, to, options) — путь дороги по полю от [x, z] до [x, z]: A* по точкам шагом Step (1/64 поля). Подъём тем дороже, чем круче, а уклон больше MaxGrade (0.12) — намного дороже; над водой в Bridge раз (6). Затем лишние точки убираются: остаются только те, где путь отходит от прямой больше чем на полшага. Результат — [[x, z]...] или null. План поселения (SettlementPlan(item, others, sizes, own)) — граф раскладки blueprints/layout/<раскладка> (LayoutBlueprints; Graph вида — свой; own — код своих графов земли, layout/<имя> мира; LayoutRun(name) — его функция, код графов библиотеки уходит в воркеры как LayoutCode). Он строится по раскладке Layout поселения или его вида: grid (сетка вдоль длинной стороны), main (главная улица и переулки), road (деревня вдоль дороги: дорога эскиза через неё, а без неё своя изогнутая главная улица, переулки по очереди в обе стороны; на склоне — улицы-террасы вдоль горизонтали по обе стороны главной и короткие проезды между ними), radial (старый центр: рыночная площадь с улицей вокруг, шесть улиц из неё, кольцо вокруг старого города и кривое кольцо внутри, за кольцом сетка, улицы которой кончаются на кольце), districts (большой город: площадь, шесть прямых улиц из центра, через одну авеню, бульвар вокруг ядра и авеню вокруг середины, сетка в ядре и в каждом районе между лучами своя, повёрнутая по-своему). Деревня по умолчанию road, посёлок radial, город districts; districts нужен охват от 450 м (иначе radial), radial — от 180 м (иначе grid). На склоне (Slope больше 3%) улицы идут вдоль Contour. Участки ставятся вдоль кривых и колец по их направлению у каждого участка. Улица плана может нести Road (тип дороги: avenue, boulevard) и Closed (кольцо). План поселения (SettlementPlan) не ставит участки на чужие дороги, улицы, реки, железные дороги и каньоны эскиза: середина, углы и середины сторон участка должны быть дальше половины ширины пути плюс обочины.

Здания поселений. В деревне иногда встречаются амбар, гараж и церковь; в посёлке — школа, церковь, заправка и гаражи; в городе — школа, многоэтажная парковка, заправка и церковь. Новые кварталы: civic (школа, церковь, вокзал), service (заправка, гаражи, парковка), farm (амбары, водонапорная башня, коттедж). В industry добавлены ангары и водонапорные башни. SettlementSizes знает размеры всех классов SceneBuildingGenerator.

Вырез tunnel принимает Crust — сколько метров земли над ним никогда не вырезается: мелкий тоннель сохраняет потолок, а склон над ним остаётся целым. Без Crust тоннель открывается там, где доходит до поверхности. С Width вырез tunnel — не круглая труба, а короб вокруг своей оси: шириной Width и высотой Height (по умолчанию два радиуса), ровные пол и свод, углы скруглены на Corner (1,5 м). Так вырезают землю тоннели дорог (SceneRoads.Carves): один короб во всю ширину облицовки, без корки.


Квадрат грани глобуса (SpherePatch) несёт в Materials (8 чисел на точку) положение точки на квадрате от 0 до 1 — для его картинки — и юбку под краями: каждую точку края ещё раз, ниже на десятую клетки (не меньше 50 м), видимую с обеих сторон, чтобы квадраты разных размеров не оставляли щелей. Piece(«Sphere», options, roads, [face, u, v, size, resolution, picture, things]) с размером picture и полем, которое красит себя само (ScenePlanet), даёт и Picture, а с размером things — и Things, то, что стоит на квадрате, из той же картинки (ScenePlanet.PatchThings), одним заданием; Piece(«SpherePicture», …, [face, u, v, size, picture]) — одну картинку. Piece(«SphereThings», …, [face, u, v, size, side]) — то, что стоит на квадрате: его леса и дома одной формой (ScenePlanet.PatchThings).

FlatOf(options) — числа плоской карты, заданные или по умолчанию: {Seed, Size, Height, Water, Scale, Ridges} (1000, 60, 0.35, 180, 0.4); от них начинают Flat, её климат, LibraryRelief и блоки SceneWorld. TunnelRadius — радиус тоннеля или прохода без заданного, 2.5 м.

LibraryRelief(options) берёт граф ресурса `ElemenxGraphics/relief` (blueprints/relief.json) и заполняет его параметры (Scale, Ridges, Water, Height, Lapse, Spread, Warmth, Stretch) и зерно `{Seed}` через Blueprints.Fill.

Дневной свет под землёй. Daylight(field, x0, z0, x1, z1, low, options) — сколько света неба доходит до точки под скалой вокруг квадрата: сетка мира (Cell, 2 м) с запасом Reach (24 м); клетка, над которой до неба только воздух, получает весь свет, дальше он идёт по воздуху, теряя Fade (0.78) за клетку, — во вход пещеры и немного внутрь, глубоко под скалой его нет. Сквозь скалу между клетками (тонкий свод) свет не проходит. Та же точка получает тот же свет в любом квадрате; At(x, y, z, normal) — его значение. Квадраты объёма кладут его в вершины, и шейдер земли по нему гасит солнце и небо и рисует камень пещеры. Rock(field, args) — где коробка земли из камня: args [x, y, z первого угла, nx, ny, nz], воксели по метру, байт на воксель (255 камень, 0 воздух) по его середине; слои y по 8 в ряд, каждый nx на nz ({Data, Width, Height}). Под высотой земли камень, там, где вырез меняет плотность, — по плотности. Её берёт сетка света проб (SceneProbes): сама она рисует только поверхности, и то, что под землёй, было для неё воздухом. В воркерах — Piece('Rock', …).

Пещеры наброском. SketchCarves(sketch, height, seed) — вырезы объёма из предметов наброска: линия cave — ходы под землёй (Width, Depth под землёй, 8; Rough, 0.5; Mouth 1 — концы выходят к поверхности; точка [x, z, y] — пол на этой высоте), круги hall — круглый зал (Radius, Depth середины под землёй, 10) и overhang — нависающая скала на крутом вокруг точки (Radius, Amount). Высот они не меняют. PlainRelief(settings) — рельеф библиотеки для земли без графа, планеты и своего шума, по коду, собранному на странице: {Height, Climate(x, z)}. ShareGround(pool, options, made) — то, что опции земли берут с собой в воркеры пула (код и wasm её рельефа), один раз; made — сначала собрать код, если его ещё нет. WasmExports(made) — функции wasm рельефа на общей памяти. SketchTable (resources/terrain/sketch-types.json) — типы наброска: вид (Kind), ставит ли он вещи (Placed), значения по умолчанию (Defaults) и раскраска (Look: Color, Material); строка «*» — общие значения всех типов. SketchDefaults(type) — значения, которые элемент берёт, если не задал своих; с них же редактор начинает новый элемент. SketchTypes, SketchPlaced и LookMaterials собраны из неё. Что каждый тип делает с землёй — его граф (blueprints/sketch/<тип>): входы X, Z, H (высота до него), S (его сила в точке), O (сдвиг шума наброска), Points, Levels, Data, CX, CZ, Around (земля вокруг точки), Target, значения элемента и <значение>Told; результат Height. SketchRun(type) — его функция {Main, Inputs, Parameters}: собирается на странице один раз и отдаётся воркерам через ShareGround; SketchMake(type, graph) ставит типу другой граф. Форма каждого выреза объёма — тоже его граф (blueprints/carve/<вид>: tunnel, sphere, caves, passages, overhangs; входы X, Y, Z, G — земля над точкой, Steep, Points, Packed и значения выреза; результат Density, у нависаний — Share, WX, WZ): CarveRun(type), CarveMake(type, graph). Земля со своими графами (Graphs: {'sketch/<тип>', 'carve/<вид>' или 'layout/<раскладка>': граф или имя ресурса} — так их даёт мир) строится по ним, любая другая — по библиотечным. Их код собирается на странице (GraphCode; GraphCodeOf(graphs) — {имя: код}, SketchCodeOf(type, graph) и CarveCodeOf(type, graph) — код одного графа), ShareGround собирает его до того, как опции уйдут в воркер; SketchRun(type, own) и CarveRun(type, own) берут функцию из этого кода, если там есть граф типа (OwnRun(code) — функция кода, одна на одинаковый код). Site(given) собирает код своих графов планеты места (ScenePlanet.GraphSources) в её опции.

RoadWay, пути Path по земле (Way) и под ней (WayUnder) и PassageRoute ищут путь общим Search сервиса Pathfinding (A*, для ходов — Дейкстра): у каждого свои цена шага и эвристика, поиск один.

Высоту земли тела (Sphere) над радиусом считает граф blueprints/body/elevation: суша графа запекания, горы, холмы и мелкие неровности над морем. Тела «в кратерах» отмечены в resources/planet/surface-types.json (Cratered). Климат отдельной земли (не на планете) — один граф blueprints/ground/climate: его вызывает библиотечный граф рельефа (блок Call), а земля со своим шумом высот (Noise) считает его от высоты своего шума (GroundClimate).

Эскиз над землёй. Sketched(sketch, base, seed) — его предметы, готовые к расчёту: Height(x, z, h) (высота после них), Look(x, z) (цвет и материал), Waters() (реки и озёра; уровень реки по её пути не поднимается вниз по течению, а с Downhill false — уровень каждой точки как задан, сглаженный соседними), Items, Within(x0, z0, x1, z1) — рамка точек, которые спросят дальше (квадрат земли со сдвигами для нормалей): точка в ней перебирает только предметы, чьи рамки её касаются, любая другая — все; Within(null) снова все. Квадрат земли (Mesh) задаёт её сам через Prefetch: высоты те же бит в бит, а квадрат Showcase строится за 27 мс вместо 34 (квадрат 47 м касаются около 2 предметов из 119).

Земля под моделью локации. InsertEdited(ground, edits) — сетка Ground вставленной модели ({Side, Radius, Heights}) после ручных правок, новая. Правка {Mode, Points, Radius, Amount} проводится вдоль линии точек [x, z] поля и действует с весом (1 − (d / Radius)²)² на расстоянии d от линии (Radius по умолчанию 6 м). raise и lower сдвигают высоты на Amount (по умолчанию 2 м), smooth тянет каждую высоту к среднему четырёх соседних на долю Amount (от 0 до 1, по умолчанию 0.6). Правки применяются по порядку. Hidden(edits, x, z) говорит, что решила последняя из правок hide и show над точкой: 1 — земля скрыта, 0 — показана, −1 — таких правок нет. InsertWeight(points, radius, x, z) — вес правки в точке. Эскиз берёт сетку вставки (элемент insert) уже с её Edits. InsertCover(plants, x, z) — насколько зелёный верх вставленной модели в точке поля, от 0 до 1, с плавным переходом между клетками и с учётом поворота Turn; вне сетки и без Plants — 0.

## Методы

- `Relief(settings)`
- `FlatOf(options)`
- `Climate(settings)`
- `LibraryRelief(options)`
- `Flat(options)`
- `Border(options)`
- `OnRoad(field, x, z, width)`
- `Daylight(field, x0, z0, x1, z1, low, options)`
- `Sphere(options)`
- `WasmExports(made)`
- `Work()`
- `ShareGround(pool, options, made)`
- `PlainRelief(settings)`
- `Sketched(sketch, base, seed, own)`
- `SketchRun(type, own)`
- `CarveRun(type, own)`
- `CarveMake(type, graph)`
- `BakeMake(graph)`
- `BakeCodeOf(graph)`
- `SketchMake(type, graph)`
- `GraphCodeOf(graphs)`
- `SketchDefaults(type)`
- `SettlementPlan(item, others, sizes, own)`
- `LayoutRun(name)`
- `SketchChanged(before, after)`
- `FromGrid(options, heights, side)`
- `Heights(field, side)`
- `Field(shape, options, name)`
- `Piece(shape, options, roads, args)`
- `Rock(field, args)`
- `Free(size, side, lines, areas, edge)`
- `Floor(options, side)`
- `Grid(options, side, top, steep)`
- `Source(names)`

## Пример

```example
<pre class="elemenx-code" style="white-space: pre-wrap;">{{Text}}</pre>
<script>
({
	Text: '',

	$OnCreate: function () {
		var terrain = this.$Service('SceneTerrainGenerator');
		var field = terrain.Flat({Size: 400, Height: 40, Seed: 7});
		var way = field.Path({X: 20, Z: 20}, {X: 180, Z: 160});
		var planet = terrain.Sphere({Radius: 6371, Height: 8, Seed: 3, Ocean: 0.6, Type: 'terran'});

		this.Text = 'Height(100, 100): ' + field.Height(100, 100).toFixed(2) + ', Slope: ' + field.Slope(100, 100).toFixed(2) + ', Walkable: ' + field.Walkable(100, 100) + '\n\nPath: ' + (way ? way.length + ' points, ' + way.map(function (point) {
			return Math.round(point.X) + ',' + Math.round(point.Z);
		}).join(' → ') : 'none') + '\n\nSphere: Elevation at the pole ' + planet.Elevation([0, 1, 0]).toFixed(3) + ', at the equator ' + planet.Elevation([1, 0, 0]).toFixed(3);
	}
})
</script>
```

## Тесты

- [gives its ground to land on as the Sphere of SceneTerrainGenerator does: its heights, squares with its colors, the same in a worker](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/ScenePlanet/ScenePlanet.test.js#L260) — `libraries/ElemenxGraphics/services/ScenePlanet/ScenePlanet.test.js`
- [raises, lowers and smooths its heights along a line, by (1 - (d / Radius)^2)^2, the grid given as it was](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneTerrainGenerator/SceneTerrainGenerator.test.js#L1901) — `libraries/ElemenxGraphics/services/SceneTerrainGenerator/SceneTerrainGenerator.test.js`
- [tells what the last of hide and show over a point says, and how much an edit reaches a point](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneTerrainGenerator/SceneTerrainGenerator.test.js#L1930) — `libraries/ElemenxGraphics/services/SceneTerrainGenerator/SceneTerrainGenerator.test.js`
- [holds the snow on steeper ground round a model laid in, of the Steady of its look](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneTerrainGenerator/SceneTerrainGenerator.test.js#L1945) — `libraries/ElemenxGraphics/services/SceneTerrainGenerator/SceneTerrainGenerator.test.js`
- [tells how green the top of a model laid in is at a point of the field, of its Plants: eased between cells, turned as it is](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneTerrainGenerator/SceneTerrainGenerator.test.js#L1976) — `libraries/ElemenxGraphics/services/SceneTerrainGenerator/SceneTerrainGenerator.test.js`
- [makes the very results of its Code, its parameters fixed, in js and in wasm](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/blueprints-ir.test.js#L234) — `tests/regression/blueprints-ir.test.js`
- [makes another function of the same blocks with other values of its parameters](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/blueprints-ir.test.js#L298) — `tests/regression/blueprints-ir.test.js`
- [makes the buildings of a town of their own shapes, each as tall as its Size, its wings within its width and depth](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/buildings.test.js#L120) — `tests/regression/buildings.test.js`
- [makes a graph of numbers of Blueprints a function of a shader: the relief of a ground as near as floats hold it](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/compilers-glsl.test.js#L209) — `tests/regression/compilers-glsl.test.js`
- [gives each ground the very climate it had, of one graph](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/ground-climate.test.js#L59) — `tests/regression/ground-climate.test.js`
- [gives a ground of its own noise in a worker the climate of the page](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/ground-climate.test.js#L80) — `tests/regression/ground-climate.test.js`
- [paints the very bytes the code painted before](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/ground-far.test.js#L49) — `tests/regression/ground-far.test.js`

+90 ещё в тех же файлах
