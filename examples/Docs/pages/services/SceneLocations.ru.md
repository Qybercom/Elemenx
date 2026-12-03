<!-- generated -->
# SceneLocations

SceneLocations: локации планеты ScenePlanet. Каждая локация — клетка её поверхности (ScenePlanet.CellAt: квадрат грани куба или шестиугольник икосаэдра), которую сцена показывает подробно, рядом — соседи. Они задаются в самой планете (параметрах ScenePlanet.Make): LocationSize (размер клетки, км, 4), Grid (cube — квадраты, по умолчанию; hex — шестиугольники, 12 из них пятиугольники) и Locations {ID: локация}. Локация: {ID (её клетки), Kind (generated — из графа мира планеты в этой точке; model — файл, адрес в Model), World (свой граф мира, если её правили; иначе — планеты в этой точке), Passages ([{Side (0–3: +X, +Z, −X, −Z локации; у шестиугольника 0–5 по кругу), At (0–1 вдоль стороны), Kind (road, path, river, tunnel, gate), Width (м), Mode (seamless — в соседа заходят бесшовно; passage — через проход), To (ID соседа)}]), Beyond (что за стороной, рядом с которой нет заданной локации или есть только проходы в неё: cliff — обрыв, wall — стена по контуру, void — пропасть, sea — море, far — дальняя земля планеты; по умолчанию far)}. Клетка без заданной локации — планета как есть, сгенерированная.

- Location(planet, id) — локация целиком: место (широта, долгота, поворот осей, размер, контур и стороны в метрах), вид, модель, граф мира, проходы, Beyond и стороны с соседями. Граф мира планеты — квадратная земля вокруг контура с полями (Extent(place)), его шаг Border делает то, что за контуром, а проходы — дороги (у реки — река) от стороны к середине и ворота в стене у прохода вида gate. Сторона, рядом с которой задана локация, а проходов на ней нет, открыта целиком: за ней та локация. Эскиз её земли — свой и того, что есть у клеток вокруг (Around), поэтому по обе стороны контура земля одна и та же.
- At(planet, широта, долгота) — ID локации точки.
- Open(planet, id) — стороны, к которым можно пристроить новую локацию.
- Tell(planet, id, changes) и Forget(planet, id) — задать или убрать локацию (копия планеты).
- Passage(planet, id, passage) — проход на стороне и такой же у соседа на обращённой стороне, чтобы вели друг в друга.
- Owned(planet, id) — что у клетки своё, в метрах её места, одинаково для любой локации, которая на это смотрит: {Place, Layers (слои эскиза: поселения, точки которых в этой клетке, магистрали, обрезанные точно по её контуру, и пещеры), Ways (дороги между ними, проложенные шагом Roads мира SceneWorld по её земле, без сети соседей: [{ID, Class, Points}])}. У клетки со своим World или моделью ничего нет. Запоминается для планеты с той же отметкой (Stamp) и тем же заданным в клетке.
- Around(planet, id) — эскиз локации вместе с тем, что есть у клеток вокруг (Owned соседей и соседей по диагонали), переведённым в её систему координат через точки планеты, и реками через неё: {Sketch, Ways}. Одна и та же точка планеты одинакова в каждой локации, где она есть. От соседних клеток берётся только то, что подходит к её квадрату; их ID — с ID той клетки (клетка:предмет), у поселения ID свой.
- Stamp(planet) — то, что делает землю локаций планеты такой, какая она есть, текстом (её параметры без заданных локаций и запечённого); по нему Owned и запоминает. Когда у планеты появляются реки, поселения или шоссе, это уже другая отметка.
- Bordered(planet, cell, place) — контур локации так, как его принимает шаг Border: что за ним, проходы и открытые стороны.
- Bake(planet, id, side, given) — планета, в которую запечена земля локации: её высоты со всеми правками (side × side по квадрату её земли, 64) или данные высоты ({Side, Heights} — для модели). Так глобус, поверхность при спуске и горизонт соседних локаций показывают локацию такой, какой её сделали. Forget убирает и запечённое. Земля самих локаций строится из планеты как она есть, без запечённого, поэтому правки не накладываются дважды.

В GameEditor правка открытой локации планеты сама сохраняется в планету (её World) и запекается в неё, когда правки ненадолго затихают.

В редакторе планеты — инструмент «Локация»: щелчок выбирает клетку, панель задаёт вид, модель, «за краем» и проходы, «Открыть» открывает локацию в редакторе сцены GameEditor с землёй планеты в этой точке.

Реки планеты, проходящие через локацию, становятся реками её эскиза (слой rivers): линии типа river по их пути, на уровне реки, но не выше земли планеты в этой точке (уровень реки планеты — уровень её сетки с залитыми котловинами, в горной котловине он на километр выше дна), каждая точка со своим уровнем (Downhill false: одинаково в каждой локации, где она есть), шириной 15 м × √стока. Путь петляет: точка каждые 400 м со сдвигом вбок волнами в километр и в сотни метров, одинаковыми для одной реки.

Поселения планеты (Settlements у ScenePlanet: ключ или список), точки которых лежат в клетке локации, становятся поселениями её эскиза (слой settlements): область типа settlement своего вида вокруг точки поселения (город около 900 м в поперечнике середины, посёлок 450, деревня 180), целиком, даже если заходит за контур: у соседней локации оно тоже есть (Around). Контур поселения — по земле: от середины во все стороны, пока земля не уходит под море, не поднимается и не опускается слишком сильно относительно середины (30 м плюс 6% пути) и не круче 25% — так город у берега обрезан берегом, а в долине вытянут вдоль неё; вдоль трассы, проходящей через поселение, оно тянется в полтора раза дальше. Slope (уклон земли) и Contour (направление вдоль горизонтали, радианы) поселения — чтобы его улицы шли вдоль склона. Towns(planet, place, trunks) даёт этот слой (trunks — эскиз трасс, Trunks), Streams(planet, place) — слой рек, а Sketch(planet, place) — весь эскиз земли локации.

Магистрали планеты (Highways), проходящие через локацию, становятся дорогами её эскиза (слой trunks, Trunk: true, Class): от точки, где магистраль входит через контур, до точки, где выходит, и немного за контур. На общей стороне соседних локаций это одна и та же точка планеты. Trunks(planet, place) даёт этот слой, Trunks(planet, place, true) — обрезанный точно по контуру (остальное у соседа). В локации шаг Roads прокладывает магистраль по рельефу и подводит к ней поселения; проходы на краях тоже становятся дорогами до ближайшего поселения (или до середины). Опция планеты LocationRoads: false отключает дороги локаций.

Пещеры локаций. Где земля локации круто поднимается (холмы, горы), её набросок получает до двух пещер (Caverns): вход на склоне круче 0,3 с подъёмом над ним не меньше 40 м, ход в 120–260 м в скалу, почти ровный и чуть вниз, с изгибом, и зал в конце, если над ним хватает камня. У пещеры свой Seed (от зерна планеты), поэтому её стены одинаковы в каждой локации, где она видна. Мир такой локации сеет то, что растёт в пещерах (dripstones, cave-floor, cave-crystals). Caves: false у планеты — без пещер.

## Методы

- `Owned(planet, id)`
- `Stamp(planet)`
- `Around(planet, id)`
- `Bordered(planet, cell, place)`
- `At(planet, latitude, longitude)`
- `Location(planet, id)`
- `Open(planet, id)`
- `Tell(planet, id, changes)`
- `Forget(planet, id)`
- `Bake(planet, id, side, given)`
- `Passage(planet, id, passage)`

## Тесты

- [finds the location of a point, its place, its sides and its World: the ground of the planet there](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L18) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [tells locations, the sides still open beside them, and passages that lead both ways](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L39) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [lays its locations out in hexagons too: six sides, passages on them both ways](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L67) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [makes what is past its outline: a cliff falls, a passage keeps its way open with a road to the middle, a wall stands with a gate, a side with a location beside and no passage stays open](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L87) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [bakes an edited location into the planet: its globe and its surface show the edit, the location beside and its own ground are as they were](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L152) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [has the settlements of its planet as settlements of its sketch, round their points and within it](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L188) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [digs caves into the mountains of a location, a hall at the end of each, and sows what grows in them; none on gentle land](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L217) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [stretches a settlement along a road through it, and tells the slope of its ground and the way along its level](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L252) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [lays a river of its planet in its bed though the planet tells it far over the ground, the same level in the location beside](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L293) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [has the highways of its planet as roads of its sketch, meeting those of the location beside at their border](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L349) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [makes one ground on both sides of an outline: the same heights, lands, looks, settlements and roads at each point of the planet](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L401) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`
- [tells what a cell has of its own and what a location has of the cells round it, and lays roads made before as they are](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js#L517) — `libraries/ElemenxGraphics/services/SceneLocations/SceneLocations.test.js`

+8 ещё в тех же файлах
