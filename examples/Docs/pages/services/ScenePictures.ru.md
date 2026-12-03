<!-- generated -->
# ScenePictures

Земля планеты, посчитанная видеокартой так же, как её считает ScenePlanet: графы планеты (плиты, суша, рельеф, долины рек, ветер, подветренность, климат, картинка дальней земли) переведены в GLSL. Только для страницы, в сцене. Планета того, чего шейдер не умеет (Shader её ScenePlanet: Supported — планета данных не из параметров, правила и регионы, запечённые локации, нарисованные штрихи и области), остаётся ScenePlanet. Числа 32-битные: высоты совпадают с процессорными до нескольких метров (в среднем до 0,1 м), картинка — до сотых долей единицы из 255.

- Source(planet) — GLSL планеты, один раз: Text (рельеф: planetRaise) и Climate (климат: planetClimate; биомы: planetBiomes); null, если нельзя.
- Ready(renderer, planet) — может ли видеокарта рисовать её картинки сейчас: её программы компилируются в фоне (начинаются при первом вопросе; в первый раз десятки секунд, потом сразу из кэша браузера).
- Picture(renderer, field, square, callback, keep, sides) — картинка квадрата [грань, u, v, размер, n] в том же виде, что PatchPicture: Color, Normal, Use, Snow, Closed, Biomes (индекс в Lands, 255 — нет), Lands. sides — то, что worker нашёл для неё (ScenePlanet.PatchSides: реки, посёлки, песок и камень, дороги, сетка рек и правок для высот); без них находится здесь. keep — оставить её текстуры видеокарты (Textures, Release()).
- Heights(renderer, field, square, callback) — высоты, крутизна и суша сетки квадрата (с полем margin текселей вокруг), прочитанные назад.
- Raise(renderer, field, square, given) — те же высоты, нарисованные в цели видеокарты, которые остаются для следующего прохода (Picture).

Сцена (GroundPictures, по умолчанию true) рисует видеокартой картинки ближних квадратов планеты, тела которой она «прогрела» (программы начинают компилироваться, когда корабль получает команду сесть на тело); дальние квадраты, а пока программы не готовы — все, красят worker'ы.

## Методы

- `Source(planet)`
- `Heights(renderer, field, square, callback)`
- `Ready(renderer, planet)`
- `Picture(renderer, field, square, callback, keep, given)`

## Тесты

- [asks a planet what its shader is once, one a shader does not do too](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/ground-pictures.test.js#L56) — `tests/regression/ground-pictures.test.js`
