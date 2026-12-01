<!-- generated -->
# Renderer

Трёхмерная графика на WebGL2 без библиотек: камера и рендерер, который рисует фигуры (сервис Meshes) заданными шейдерами; матрицы, векторы и шум — в сервисе Math. Camera(options) — камера (Ortho — высота вида в параллельных лучах) с View, Projection, Matrix, Orbit(target, yaw, pitch, distance), Ray(x, y, width, height), Project(point, width, height). Chunks.Noise — шум Math в шейдерах, Chunks.Lights — свет до 4 точек с тенями до 4 шаров, Chunks.Shadow — чтение карты теней (Shadow(size) рендерера: Begin() и End()), Target(width, height, {Colors, Depth, DepthTexture, Float, Samples, Mipmaps}) — текстуры, в которые рисуют (несколько цветов работают и с Samples: каждый приходит в свою текстуру; программа пишет столько цветов, сколько выходов layout(location = n) объявила, остальные остаются как были; Clear даёт первому цвет, остальным ноль; DepthFrom — текстура глубины другой цели того же размера, чтобы рисовать поверх того, что в ней, а Clear(color, true) очищает только цвет), CopyDepth() — копия глубины, нарисованной в текущую цель, в её собственную текстуру глубины (сэмплы сведены), чтобы читать её в шейдере, пока глубину рисуют заново ({Handle}; null на холсте или у цели без глубины), Viewport(x, y, width, height), Texture с Float для массива чисел. Create(canvas, options) возвращает рендерер (или null без WebGL2; с Patient программы собираются видеокартой в фоне и ничего их не ждёт: Ready(program) говорит, готова ли, Progress() — {Done, Total, Needed}; программа, не готовая дольше Patience мс (по умолчанию 10 с), дожидается — по одной раз в полсекунды и только там, где видеокарта сама ещё не собрала ни одной (некоторые собирают программу, только когда её используют или ждут), или на холсте, которого не видно; видимая сцена на обычной видеокарте ждёт фоновую сборку, не замирая): Program(vertex, fragment), Mesh(geometry) с Update, Instance(data, count, from) (from — другая сетка, которой только что дали те же копии: эта читает её буферы, ничего не отправляя в видеокарту снова; куда читает атрибут, задаётся заново, только когда меняется буфер) и Destroy, Lines, Points, Texture, Draw(mesh, program, uniforms, settings) (Mode, Blend, Depth, DepthWrite, Cull, Instances), Cube(size) — куб из шести граней для samplerCube: Bake рисует его шейдером, cube.Write(face, data, row, mipmaps) заливает в грань байты RGBA с процессора, полосами строк; Shared(values) — общий набор значений многих отрисовок (камера, свет, тени прохода): отрисовка, чьи значения сделаны поверх него (Object.create(values) и свои), ставит то, что в нём, на программу один раз, дальше только свои; после любого изменения набор помечают снова; возвращает его. Текстура привязывается к блоку, только если там другая (и блок не переключается зря). Hold(values) — массивы униформ, которые вызывающий не меняет на месте до следующего Hold (общие для кадра): тот же массив, переданный снова, не перечитывается (список из 72 ламп на тысячи вызовов стоил миллисекунды), а массив не из Hold, изменённый на месте, по-прежнему отправляется заново; сетка привязывается только когда меняется; DepthRange(near, far) — в какую часть буфера глубины (от 0 до 1) ложится глубина того, что рисуется дальше: свой ближний проход оказывается ближе всего, что нарисовал дальний (интерьер корабля над поверхностью планеты), DepthRange() возвращает весь буфер; Counts() (сколько нарисовано с создания: {Draws, Triangles}, копии инстансной сетки считаются; разница двух замеров — цена кадра или секунды), Resize, Clear, Lost, Destroy (удаляет сетки, текстуры и программы и сразу отдаёт браузеру сам контекст: браузер держит около 16 контекстов, и страница, создавшая и убравшая много сцен, иначе заставляла его гасить старые живые и потом не давать новых). Камера работает и в Node.

Атрибуты aMaterials, aMaterials2 и aMaterials3 — веса 12 материалов земли (Materials геометрии: 12 чисел на вершину или 8 для первых двух). Где их нет, они равны 0. aLayer — у копий четыре числа на копию, у геометрии с Morphs — одно число на вершину (geomorph земли).

Destroy рендерера освобождает всё, что он сделал, но контекст WebGL отдаёт браузеру не сразу: возврат контекста ждёт, пока видеокарта доделает всё, что ей дали (страница замирала на десятки секунд, когда сцены уходили из вида). Контекст встаёт в очередь отпущенных (Contexts: {Live, Released}), и самые старые из них отдаются, только когда живых и отпущенных на странице больше MostContexts (10; браузер держит около 16 и сам теряет самые старые, живые, сверх этого). Release(room) отдаёт лишние с местом ещё для room.

Patch(source, from, to) — шейдер, в котором текст from заменён на to. Если такого текста в шейдере нет, бросает ошибку (раньше замена молча ничего не меняла, и программа собиралась без неё).

Chunks.SkyLight — свет неба вдоль направления: `skyLight(way, spread, sky, ground, sun, gain)` (spread 0 — зеркало, 1 — то, что освещено со всех сторон; sky — свет неба, ground — свет земли, sun — направление на солнце, gain — во сколько раз небо вдоль направления ярче среднего). Сам по себе он только смешивает землю и небо; тот же текст стоит в Chunks.Lights. Replaces рендерера ({текст: что встаёт на его место}; программа хранится по тексту уже с подстановками, так что другая подстановка даёт другую программу) подставляет свои тексты в каждый шейдер, который он собирает или проверяет: так Scene ставит на место SkyLight свой граф света неба.

Target с Exact — цель из 32-битных чисел без фильтрации (то, что считает шейдер, чтобы прочитать назад). Read(index, callback) у цели читает её цвет назад без остановки страницы: через буфер видеокарты и fence, callback(error, data) — байты, у Exact — числа Float32Array, строки снизу.

Отпущенный контекст отдаётся браузеру и сам, через ReleaseAfter (3000 мс) после того, как доделаны программы, которые он ещё собирал (Later(lose)): к этому времени видеокарта закончила его работу, и возврат страницу не держит. Раньше отпущенные контексты держались, пока на странице их не станет больше MostContexts, и каждый держал всю память видеокарты своей сцены: в тесте из 24 сцен подряд их набиралось 9, а процесс видеокарты занимал 1,7 ГБ.

## Методы

- `Camera(options)`
- `Patch(source, from, to)`
- `Work()`
- `CloudBlock(size)`
- `Release(room)`
- `Later(lose)`
- `Create(canvas, options)`

## Пример

```example
<canvas #Canvas style="display: block; width: 100%; height: 260px; border-radius: 8px; background: #05070c;"></canvas>
<p class="elemenx-text small muted">{{Note}}</p>
<script>
({
	Note: 'A torus, a ball and a bar merged into one mesh, lit and turning.',

	$OnReady: function () {
		var self = this;
		var graphics = this.$Service('Renderer');
		var meshes = this.$Service('Meshes');
		var canvas = this.$Ref('Canvas');
		var renderer = graphics.Create(canvas);
		var head = '#version 300 es\nprecision highp float;\n';
		var program;
		var mesh;
		var camera = graphics.Camera({Fov: 40});
		var angle = 0;

		if (!renderer) {
			this.Note = 'This browser has no WebGL2.';

			return;
		}

		program = renderer.Program(head + [
			'in vec3 aPosition;',
			'in vec3 aNormal;',
			'in vec3 aColor;',
			'uniform mat4 uModel;',
			'uniform mat4 uViewProjection;',
			'uniform mat3 uNormalMatrix;',
			'out vec3 vNormal;',
			'out vec3 vColor;',
			'void main() {',
			'	vNormal = uNormalMatrix * aNormal;',
			'	vColor = aColor;',
			'	gl_Position = uViewProjection * uModel * vec4(aPosition, 1.0);',
			'}'
		].join('\n'), head + [
			'in vec3 vNormal;',
			'in vec3 vColor;',
			'out vec4 outColor;',
			'void main() {',
			'	float light = max(dot(normalize(vNormal), normalize(vec3(0.6, 0.8, 0.5))), 0.0);',
			'	outColor = vec4(vColor * (0.15 + 0.85 * light), 1.0);',
			'}'
		].join('\n'));

		/* Three shapes merged into one mesh, each of its color. */
		mesh = renderer.Mesh(meshes.Merge([
			{Geometry: meshes.Torus({Radius: 1, Tube: 0.3}), Color: [0.25, 0.55, 1]},
			{Geometry: meshes.Icosphere({Radius: 0.5, Detail: 2}), Color: [1, 0.6, 0.2]},
			{Geometry: meshes.Box({Width: 0.3, Height: 2.6, Depth: 0.3}), Color: [0.9, 0.9, 0.95]}
		]));

		function frame () {
			var model = graphics.Compose([0, 0, 0], graphics.Multiply(graphics.Rotation([0, 1, 0], angle), graphics.Rotation([1, 0, 0], 0.5)), 1);

			if (!canvas.isConnected) return;

			angle += 0.01;

			renderer.Resize(canvas.clientWidth, canvas.clientHeight, window.devicePixelRatio || 1);
			renderer.Clear([0.02, 0.03, 0.05, 1]);

			camera.Orbit([0, 0, 0], 0, 0.3, 5);

			renderer.Draw(mesh, program, {uModel: model, uNormalMatrix: graphics.NormalMatrix(model), uViewProjection: camera.Matrix(renderer.Width / renderer.Height)});

			self.Frame = window.requestAnimationFrame(frame);
		}

		frame();
	},

	$OnDestroy: function () {
		window.cancelAnimationFrame(this.Frame);
	}
})
</script>
```

## Тесты

- [puts a body on its orbit of Kepler at a time, and describes stars and planets](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L74) — `tests/regression/library-scene.test.js`
- [makes the same system of the same seed: a star, planets by their distance, moons, rings and belts](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L120) — `tests/regression/library-scene.test.js`
- [multiplies, inverts and projects matrices, and makes shapes of triangles](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L155) — `tests/regression/library-scene.test.js`
- [turns a line into a body, makes a roof of two slopes, flat faces and a box of parallel light](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L186) — `tests/regression/library-scene.test.js`
- [has the same noise on the CPU as in the shaders, so a heightmap matches a baked surface](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L227) — `tests/regression/library-scene.test.js`
- [Renderer waits for a program not made after its Patience, once](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L5781) — `tests/regression/library-scene.test.js`
- [Renderer makes programs behind the page for who is patient, and sets in a program only what changed](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L5814) — `tests/regression/library-scene.test.js`
- [Renderer sets the state of the context only where it changes, and only the uniforms a program has](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene.test.js#L5925) — `tests/regression/library-scene.test.js`
- [is put by a Scene in place of SkyLight of the Renderer, a function of GLSL of the graph](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/sky-light.test.js#L74) — `tests/regression/sky-light.test.js`
- [lets go of all its meshes with it, one let go twice taking no other off its list](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Renderer/Renderer.test.js#L21) — `libraries/ElemenxGraphics/services/Renderer/Renderer.test.js`
- [gives the contexts of renderers let go back only past MostContexts of the page, the oldest first](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Renderer/Renderer.test.js#L54) — `libraries/ElemenxGraphics/services/Renderer/Renderer.test.js`
- [gives the context of a renderer let go back ReleaseAfter later, though the page has room for it](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/services/Renderer/Renderer.test.js#L104) — `libraries/ElemenxGraphics/services/Renderer/Renderer.test.js`

+81 ещё в тех же файлах
