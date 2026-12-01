<!-- generated -->
# SceneCanopy

Земля сверху как картинка: слои её биомов (SceneBiomes.Layers — трава, подлесок, кроны) поверх грунта, нарисованные видеокартой в текстуру участка (метры земли, x и z). Каждый тексель такого размера, какой задан: чем мельче, тем больше видно каждую крону; чем крупнее, тем точнее их среднее. Где растёт каждая часть биома, решает граф её правила (SceneSower: библиотечный граф scatter или свой Graph), переведённый в GLSL; случайное число вещи (Random) заменено долей вещей, которые там вырастают. Поэтому пятна леса на картинке там же, где то же правило сажает деревья.

Parts(names) — части биомов по именам (их номер — номер биома в карте биомов), у каждой граф того, где она растёт: {Key, Lands: [{Name, Ground, Layers}], Parts: [{Land, Layer, Rule, Shape, Patch, Fill, Height, Radius, Color, Graph}]}; делается один раз для одних и тех же имён.

Presence(rule) — граф того, где растёт правило и насколько густо: результаты Grow (1 или 0) и Keep (доля его вещей, которые там вырастают: 1 − Clumps у библиотечного графа). Из графа правила убирается Random; граф, который читает Random иначе, получает 0,5. null у правила без графа посева (Under, Fixed, Rows, Line).

Grows(names, land, x, z, place) — доля каждого слоя в точке, посчитанная в странице ({Grass, Under, Crowns}, от 0 до 1) теми же графами, что и на видеокарте; place {Height, Slope, Free (0–1: что оставляют дороги и дома), Water}.

Draw(renderer, target, request) — рисует участок в target (RGBA по 8 бит): rgb — цвет (корень из него; при чтении возводится в квадрат), a — высота того, что стоит над грунтом (64 м = 1). request: Lands (имена биомов), Origin ([x, z] в метрах: угол с наименьшими x и z, нижняя строка target), Size (метров на сторону), Place (текстура: высота, уклон, свобода, вода на тексель; null — ровно, свободно, сухо), Land (текстура номера биома на тексель в красном канале 0–255, или номер одного биома), Ground (текстура цвета грунта или null — Ground биома), Texel (метров на тексель вместо Size), Rect ([x, y, ширина, высота] в текселях target: рисуется только эта часть, Origin — её угол), Out (0 — цвет; 1 — доля каждого слоя: r трава, g подлесок, b кроны; 2 — сколько закрывают кроны по их узору, в r; 3 — только то, что стоит над грунтом (подлесок, кроны, тень под ними), чтобы накладывать на другую землю: rgb — его цвет, умноженный на долю, которую оно закрывает (корень), a — эта доля), Packed (текстура PlanetInputs вместо Place и Land), Free (текстура, где растёт: её красный канал, см. Free). Тексель шире восьмой части самого мелкого пятна (Patch) или трети видимой по одной кроны рисуется как среднее k×k точек (до 4×4): участок рисуется в k раз мельче, затем берётся среднее блоков.

Clipmap(renderer, options) — кольца картинок вокруг точки (clipmap): Levels уровней по Side текселей на сторону, самый мелкий — Finest метров на тексель, каждый следующий вдвое крупнее, все вокруг точки, данной Update (окно сдвигается шагами по Step текселей). Тексель уровня хранится там, где его мировой номер по модулю Side (картинка свёрнута в кольцо: Repeat), поэтому при сдвиге окна перерисовываются только открывшиеся полосы — не больше Budget текселей за вызов Update (сначала самые мелкие уровни), плитками не больше Tile на сторону. options: {Lands, Levels (7), Side (1024), Finest (0,5), Step (32), Budget (262144), Tile (256), Inputs (function (level, [x, z, ширина, высота] в метрах) → {Land, Place, Ground} для Draw этой части; без неё — биом 0, ровно)}. Возвращает {Levels [{Target, Texel, Wanted ([x, z] — мировой тексель угла окна), Shown ([x0, z0, x1, z1] в метрах — что из него нарисовано; null — ничего), Queue}], Update(x, z) ({Baked, Waiting} в текселях), Values() (униформы GLSL), GLSL() (canopyRead(at, foot) для шейдера: самый мелкий уровень, который показывает точку на два текселя от края, с текселем не меньше половины foot (метров на пиксель; остальное — мип-уровни), последняя восьмая окна плавно переходит в следующий уровень; rgb — цвет (снова в квадрате), a — высота над грунтом в метрах; без уровня — a = −1), Bytes (сколько занимает в видеокарте), Destroy()}.

Levels — сколько уровней у колец сцены (7). ReadGLSL(levels, out) — GLSL чтения колец: униформы (Values) и canopyRead(at, foot). OverGLSL(levels) — наложение растущего на землю в шейдере: canopyOver(albedo, way, foot, far, open) — по направлению точки на планете (uCanopyMiddle, uCanopyX, uCanopyNorth — система колец, uCanopyRadius — радиус в метрах), canopyLaid(albedo, at, foot, far, open, power, tint) — по координатам локации (power 2,2 — для шейдера, который освещает линейные цвета; tint — множитель цвета, чтобы он был так же ярок, как растения вблизи в свете этого шейдера: uCanopyLandTint земли локации, uCanopyGroundTint земли планеты — его берёт canopyOver). Накладывается дальше uCanopyFrom метров от глаза; uCanopyOn = 0 — ничего.

PlanetInputs(renderer, planet, frame) — что планета под плоским местом (frame {Middle, X, North}, Radius в метрах: точка Middle·R + X·x − North·z), посчитанное видеокартой по её графам (ScenePictures.Source): {Lands (имена биомов по порядку номеров), Ready() (программы собраны: видеокарта собирает их в фоне), Inputs(level, [x, z, ширина, высота], texel) (для Clipmap: текстура клеток по четыре текселя уровня, не меньше 4 м, RGBA 16-битных чисел: высота в метрах, уклон, номер биома, вода 1 или 0; {Packed}), Destroy()}; null для планеты без шейдера. Без рек и правок: только рельеф её графов. Сначала высоты (с клеткой по краям), потом из них уклон, климат и биом: рельеф один раз на клетку (три вызова рельефа в одной программе видеокарта собирала 4 минуты, один — 26 с).

PlanetWays(planet, frame, reach) — где на планете ничего не растёт вокруг плоского места (frame — как у PlanetInputs), в пределах reach км от его центра, в его метрах: {Lines: [{Points ([[x, z]...]), Half (м)}], Discs: [{At ([x, z]), Radius, Soft (м)}]} — её реки (русла с изгибами, шириной канала), трассы (16 м) и поселения (дома и поля вокруг них, как на её картинках).

Free(renderer, rect, size, shapes) — маска того, где ничего не растёт, для части колец ([x, z, ширина, высота] в метрах, size — [ширина, высота] в текселях), из фигур ({Lines, Discs} как у PlanetWays, плюс дороги земли): текстура цели, хранимой для этого размера; красный 1 там, где растёт, 0 там, где фигура закрывает весь тексель (между — какую долю закрывает); null, если фигур в части нет.

SiteWays(site, reach) — где на планете не растёт дикое вокруг места земли (site — Planet опций плоской земли: {Options, Latitude, Longitude, Turn}), в пределах reach км, так, как его держит свободным посев (Wild у Free SceneSower): {Areas (поселения — многоугольники из 24 сторон), Lines ([{Points, Reach}]: реки и трассы)} в метрах места; то же, что кольца вокруг него оставляют голым (PlanetWays). Делается один раз на место (те же опции — тот же объект).

## Методы

- `Presence(rule)`
- `Parts(names)`
- `Grows(names, land, x, z, place)`
- `Draw(renderer, target, request)`
- `Clipmap(renderer, options)`
- `ReadGLSL(levels, out)`
- `OverGLSL(levels)`
- `PlanetInputs(renderer, planet, frame)`
- `PlanetWays(planet, frame, reach)`
- `SiteWays(site, reach)`
- `Free(renderer, rect, size, shapes)`

## Тесты

- [tells where a rule grows and how thick of its own graph, its chance taken out](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L59) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [works out the part of each layer on the card as the page does](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L90) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [draws a wood as its crowns and a steppe as its grass, a coarse texel the mean of the fine ones](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L120) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [keeps levels of pictures round a point, drawn again only in the strips a move brings, read by a shader](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L194) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [keeps the roads and the settlements of a part free of what grows](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L292) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
- [works out what a planet is under a place on the card: its heights, its sea and its lands](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js#L339) — `libraries/ElemenxGraphics/services/SceneCanopy/SceneCanopy.test.js`
