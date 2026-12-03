<!-- generated -->
# Physics

Как движутся вещи отдельно от того, что их показывает: шаги одной длины (Steps), смешивание двух шагов для показа (Blend), пружины (Spring), машина на шинах и подвеске (Car) и корабль в космосе (Ship). Сцену не знает: получает состояние и ввод, возвращает новое состояние.

Призма (Shape: 'prism') — неподвижное тело. Points [[x, z]...] задают выпуклый контур вокруг середины (порядок обхода любой), Height — высоту. Шар, капсула и ящик сталкиваются с ней: шар по ближайшей точке поверхности, ящик углами (а углы призмы — с ящиком). Ray в неё попадает. Друг с другом призмы не сталкиваются.

Форма tube — неподвижная труба: ось Points ([[x, y, z]...] от At), Radius — наружный радиус, Wall — толщина стенки (десятая часть радиуса). Что снаружи, остаётся снаружи (не ближе Radius + радиус тела к оси), что внутри — внутри (не дальше Radius − Wall − радиус тела), сторона определяется тем, где центр тела. Концы открыты: за ними стенки нет, через них входят и выкатываются. Шар, капсула (её концы и середина) и углы коробки сталкиваются с ней; луч встречает её стенку снаружи, а изнутри — внутреннюю.

Fluid принимает и землю: Ground — высота или функция (x, z); жидкость ложится на неё, выталкивается по нормали склона и потому стекает вниз, а ударившись, теряет скорость вдоль поверхности тем сильнее, чем сильнее удар (брызги). Friction — доля скорости вдоль земли, теряемая за секунду (0.3). Step — длина шага (1/120 с; длиннее — дешевле и грубее). MaxSpeed — ни одна частица не быстрее (то, что сильно растолкнуло давлением, не улетает). Keep(test) оставляет только частицы, для которых test(частица, номер) истинно (то, что впиталось или утекло, уходит). Particles() сообщает и Age — сколько секунд частица живёт.

Земля с объёмом. Solid мира — функция (x, y, z): больше нуля в скале, примерно на столько метров вглубь. Тогда пол, стены и свод пещеры держат тела так же, как обычная земля, нормаль — по росту плотности, а Ray попадает и в них.

CarDefaults — то, что берёт машина, которой не задано своё: Top (наибольшая скорость, 92 м/с) и Redline (красная зона двигателя, 7500 об/мин). Стрелки приборов машины (Drive speed и rpm) читают те же значения.

Машина, лодка и корабль (Car, Boat, Ship) считаются графом физики — видом графов physics сервиса Blueprints. Граф — это один шаг: каждый этап алгоритма отдельный блок (функция этого сервиса с тем же именем), каждое число — свойство блока. Берётся граф библиотеки (ElemenxCommon/physics/car, boat, ship) или свой граф машины: settings.PhysicsGraph (граф или его имя). Машина: CarGrip (сцепление), CarSteer (руль), CarDrive (двигатель и тормоза, правила коробки — блок CarGearbox), CarDrag (сопротивление), CarTyres (шины, их кривая — блок CarTyre), CarMove, CarRide (подвеска). Лодка: BoatMotor, BoatRudder, BoatMove, BoatRide. Корабль: ShipTurn, ShipThrottle, ShipThrust. Граф превращается в код один раз (GraphCode(graph, kind)), поэтому считается почти так же быстро, как прежний код, и даёт те же числа. RideDefaults и GearboxDefaults — числа подвески и коробки, когда блок их не задал.

## Методы

- `GraphCode(graph, kind)`
- `Steps(clock, elapsed, length, each)`
- `Blend(from, to, part)`
- `Spring(value, speed, target, stiffness, damping, elapsed)`
- `Car(state, input, surface, settings, elapsed)`
- `Gearbox(state, input, settings, gas, braking, speed, elapsed, told)`
- `Hit(state, normal, depth, at, settings)`
- `Boat(state, input, sea, bed, settings, elapsed)`
- `Bounce(way, normal, depth, bounce)`
- `Ship(state, input, settings, elapsed)`
- `World(settings)`
- `Cloth(settings)`
- `Rope(settings)`
- `Waves(settings)`
- `Fluid(settings)`

## Тесты

- [Physics runs steps of one length, whatever the frames are, and blends what shows](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L5332) — `tests/regression/library-scene.test.js`
- [Physics shifts the gears of a car: up near the red line, without drive while it changes, into reverse when stopped and asked back, by hand with a manual](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L5371) — `tests/regression/library-scene.test.js`
- [Physics drives a car: slowed by grass, on its springs, leaning as it goes](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L5456) — `tests/regression/library-scene.test.js`
- [Physics keeps the wheels on the road: each on a spring of its own, the body riding over them](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L5541) — `tests/regression/library-scene.test.js`
- [Physics stops and turns a car as it is told: brakes, grip, downforce, steering](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L5635) — `tests/regression/library-scene.test.js`
- [Physics turns a car by a table of its own, whatever the speed, and a touch of the key is a little turn](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L5682) — `tests/regression/library-scene.test.js`
- [Physics holds a car level in a turn by its bars, and keeps all its wheels down](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L6287) — `tests/regression/library-scene.test.js`
- [Physics turns a car as sharply as it is told, with no more lean for that](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L6322) — `tests/regression/library-scene.test.js`
- [Physics is a simulator or an arcade by its numbers, and lets the tail go when it is asked](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L6352) — `tests/regression/library-scene.test.js`
- [Physics takes a car off a wall: out of it, its way into it gone, turned round the corner that struck](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L6468) — `tests/regression/library-scene.test.js`
- [Physics brings a ship to rest, all of it, and then it stays](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L6499) — `tests/regression/library-scene.test.js`
- [Physics flies a ship: its speed comes after its throttle, its axes stay square](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L6523) — `tests/regression/library-scene.test.js`

+33 ещё в тех же файлах
