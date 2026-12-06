/*
 * Renderer: the graphics of three dimensions on WebGL2, with no library: a camera and a renderer that draws shapes
 * (of the Meshes Service) with the shaders given to it; the numbers of space are of the Math Service.
 *
 * The camera runs in Node too (it reads no page):
 * - The matrices, the vectors, the rays and the noise are of the Math Service of ElemenxCommon.
 * - Camera(options) returns a camera ({Position, Target, Up, Fov, Near, Far, Ortho: the height of a view of parallel
 *   rays, 0 for a perspective}): View(), Projection(aspect),
 *   Matrix(aspect) (both), Orbit(target, yaw, pitch, distance) (it looks at target from round it), Ray(x, y, width,
 *   height) ({Origin, Direction} through a point of the screen), Project(point, width, height) ({X, Y, Depth,
 *   Visible}: where a point of space is on the screen).
 * - Patch(source, from, to): a shader with a text of it given to another; throws when the shader has none of it.
 * - CloudBlock(size): the block of noise of clouds (RGBA of size on each side, a Uint8Array for Volume), the same each
 *   time; Work() the worker that makes it off the main thread.
 *   Chunks.Lights is the light of up to 4 points on a surface, with the shadows of up to 4 balls (lighting(position,
 *   normal, view, shine, specular); the global lightShade dims its first light). Chunks.Shadow reads a shadow map
 *   (sunShadow(position, normal): 0 in the shadow, 1 in the light; uniforms uShadowMap, uShadowMatrix, uShadowBias,
 *   uShadowOn). Chunks.SkyLight is the light of the sky along a way (skyLight(way, spread, sky, ground, sun, gain): 0 a
 *   mirror, 1 what is lit all round), of ground and sky only as it is: a renderer's Replaces ({text: what goes in its
 *   place}) puts other texts in place of theirs in each shader it compiles (a Scene its graph of the light of the sky,
 *   shader/sky-light); a program is kept by its text with them in place, so another one put in makes another program.
 *
 * Create(canvas, options) returns a renderer, or null where there is no WebGL2 (options: Alpha, Antialias, Ratio); its
 * Destroy lets go of all it made, its context kept with those let go and given back the oldest first only when the page
 * would have more than MostContexts (10) living and let go (Contexts: {Live, Released}; Release(room) gives them back),
 * or ReleaseAfter (3000 ms) after the programs it was making are made (Later(lose)): giving one back waits for the card to
 * finish all it was given.
 * - Program(vertex, fragment, behind): the shaders compiled (each one once), their uniforms found; an error of GLSL is thrown
 *   with its log. With options Patient the card does that in the background and nothing waits for it: Ready(program) tells
 *   whether it is done (one not done after options Patience ms, 10 s, is waited for then, one at a time half a second
 *   apart, where the card has made none by itself, as some make a program only when it is used or waited for, or on a
 *   canvas shown nowhere), Progress() is {Done, Total, Needed} of the programs (behind: one nothing waits for), and a Draw with
 *   one not done yet waits, as it must. A slow shader so holds no frame up. Check(vertex, fragment) asks the card at once
 *   whether two shaders compile: their logs, or null. The attributes have fixed places: aPosition, aNormal, aUV, aColor, aInstance (and aInstance2 to
 *   aInstance5, one of each copy of an instanced mesh), aMaterials, aMaterials2 and aMaterials3 (the weights of 12
 *   materials of a ground, Materials of a geometry: 12 numbers a vertex, or 8 for the first two; 0 where it has none),
 *   aLayer (of copies, four numbers each; of a geometry with Morphs, one number a vertex: the geomorph of a ground).
 * - Mesh(geometry, mode) returns a mesh (mode: triangles, lines, line-strip, line-loop or points; triangles by default): Update(geometry), Triangles(indices) (its triangles again, its points kept: a level of detail of clusters), Instance(data, count, from) (data {aInstance: {Size, Data}, ...}: the
 *   copies of the mesh drawn at once; from: another mesh given the same just now, whose buffers it reads, nothing sent again), Destroy(); Lines(points, loop) and Points(positions, extra) (extra {aColor:
 *   {Size, Data}}) make meshes of lines and of points.
 * - Texture(source, options) (a canvas, a picture, or {Width, Height, Data}; options Repeat, Nearest) returns a texture (Update(picture) puts another canvas or picture in it)
 *   for a uniform sampler2D; Volume(size, data) a repeating block of size^3 RGBA bytes for a sampler3D; Cube(size) a cube of six faces for a samplerCube, which Bake(cube, program, uniforms)
 *   draws once: the program is Shaders.Quad with a fragment shader that takes the direction of each texel from
 *   cubeDirection(uFace, vQuad) (Chunks.Cube): a surface of noise computed once, sampled at every frame.
 * - Target(width, height, {Colors, Depth, DepthTexture, Float, Exact, Samples, Mipmaps}) returns textures to draw into: Textures,
 *   Depth (with DepthTexture), Begin(), End() (it resolves the samples and makes the mipmaps), Read(index, callback) (a color
 *   read back with no wait: callback(error, data), bytes, or of Exact (floats of 32 bits, unfiltered) floats), Destroy(),
 *   KeepColors() (a target drawn once, kept for its colors: its depth and the buffers of its samples let go); CopyDepth() the
 *   depth drawn so far into the target drawn into now, copied into a depth texture it keeps ({Handle}; null on the canvas);
 *   Viewport(x, y, width, height) draws in a part of it. Texture takes options Float for an array of floats, Single for
 *   one byte a texel (a mask, read as .r), Srgb for the colors of a picture, Mipmaps, and Wrap and Filter of a sampler of glTF.
 * - Shadow(size) returns a shadow map, a depth texture for a uniform sampler2DShadow (Begin(region): what is drawn till End()
 *   goes into it, region [x, y, width, height] of texels only that part of it, cleared; Raw: the same for a sampler2D, to read
 *   its depths): between its Begin() and End() the
 *   draws write only its depth, as seen from the light; Destroy().
 * - Draw(mesh, program, uniforms, settings): settings Mode (triangles, lines, line-strip, line-loop, points), Blend
 *   (alpha; add; over: its color over what is behind, the alpha of that kept; veil: the same, that alpha gone as far as it
 *   covers it; premultiplied: its color added and what is behind dimmed by its alpha, the light and the shade of gas; or none), Depth (test, true; lequal: what is drawn again over the same surface passes), DepthWrite (true), Cull (back, front or none), Instances (the copies).
 *   The value of a uniform is a number, an array (of a vector, a matrix or a list of them), true or false, or a texture.
 * - Shared(values): marks a set of values many draws share (the camera, the light, the shadows of a pass) and returns it;
 *   draws given values made of it (Object.create(values) with their own) set what it holds on a program once, then only
 *   their own. Marked again after any change of it.
 * - Counts(): what it drew since it was made, {Draws, Triangles} (the copies of an instanced mesh counted): the
 *   difference of two of them is what a frame, or a second, costs.
 * - Resize(width, height, ratio), Clear(color) ([r, g, b, a], 0 to 1), Winding(clockwise) (the front of a triangle goes round
 *   clockwise: a world drawn as a mirror shows it), DepthRange(near, far) (what is drawn next lays its depth within near and
 *   far of the buffer, 0 to 1: a near pass of its own nearer than all a far one drew; DepthRange() all of it again), Lost
 *   (the context was taken by the browser),
 *   Destroy().
 */
Elemenx.Service('Renderer', {
	$Meta: {
		Description: 'The graphics of three dimensions on WebGL2: a camera and a renderer of shapes with shaders.',
		Methods: ['Create(canvas, options)', 'Camera(options)', 'Source(names)', 'CloudBlock(size)', 'Work()', 'Patch(source, from, to)']
	},
	$OnCreate: function () {
		this.Chunks.Noise = this.NoiseChunk();
	},

	/* The noise of the shaders: the Kernel of Noise (once in a shader: ENX_NOISE), noise3, fbm3, ridge3 and hash3 of it (ENX_SHADER_NOISE). */
	NoiseChunk: function () {
		return [
			this.$Service('Noise').GLSLChunk(['f_n_hash', 'f_n_value0', 'enx_pcg3', 'enx_value2', 'enx_white', 'enx_white2', 'enx_white3']),
			'#ifndef ENX_SHADER_NOISE',
			'#define ENX_SHADER_NOISE',
			'float hash3(vec3 p) { return f_n_hash(int(p.x), int(p.y), int(p.z)); }',
			'float noise3(vec3 x) { return f_n_value0(x.x, x.y, x.z); }',
			/* The octaves of n_octaves of the Kernel (fbm, ridged) of its value noise alone: what n_octaves reads of all the noises is not made. */
			'float fbm3(vec3 p, int octaves) { float total = 0.0, amplitude = 0.5, weight = 0.0; for (int i = 0; i < 8; i++) { if (i >= octaves) break; total += noise3(p) * amplitude; weight += amplitude; p = p * 2.03 + vec3(1.7, 9.2, 3.1); amplitude *= 0.5; } return weight != 0.0 ? total / weight : 0.0; }',
			'float ridge3(vec3 p, int octaves) { float total = 0.0, amplitude = 0.5, weight = 0.0; for (int i = 0; i < 8; i++) { if (i >= octaves) break; total += (1.0 - abs(noise3(p) * 2.0 - 1.0)) * amplitude; weight += amplitude; p = p * 2.03 + vec3(1.7, 9.2, 3.1); amplitude *= 0.5; } return weight != 0.0 ? total / weight : 0.0; }',
			'#endif'
		].join('\n');
	},

	/* The places of the attributes, the same in every program: a mesh binds its buffers to them. */
	Locations: {aPosition: 0, aNormal: 1, aUV: 2, aColor: 3, aInstance: 4, aInstance2: 5, aInstance3: 6, aInstance4: 7, aInstance5: 8, aJoints: 9, aWeights: 10, aFrames: 11, aMaterials: 12, aMaterials2: 13, aMaterials3: 14, aLayer: 15},

	Camera: function (options) {
		var math = this.$Service('Math');
		var settings = options || {};
		var camera = {
			Position: settings.Position || [0, 0, 10],
			Target: settings.Target || [0, 0, 0],
			Up: settings.Up || [0, 1, 0],
			Fov: settings.Fov || 50,
			Near: settings.Near || 0.1,
			Far: settings.Far || 1000,
			Ortho: settings.Ortho || 0
		};

		camera.View = function () {
			return math.LookAt(camera.Position, camera.Target, camera.Up);
		};

		camera.Projection = function (aspect) {
			var half = camera.Ortho / 2;
			if (half)
				return math.Orthographic(-half * (aspect || 1), half * (aspect || 1), -half, half, camera.Near, camera.Far);

			return math.Perspective(camera.Fov, aspect || 1, camera.Near, camera.Far);
		};

		camera.Matrix = function (aspect) {
			return math.Multiply(camera.Projection(aspect), camera.View());
		};

		/* Round a point: yaw about the axis Y, pitch up from its plane (radians), at a distance. */
		camera.Orbit = function (target, yaw, pitch, distance) {
			var flat = Math.cos(pitch) * distance;

			camera.Target = target.slice();
			camera.Position = [target[0] + Math.sin(yaw) * flat, target[1] + Math.sin(pitch) * distance, target[2] + Math.cos(yaw) * flat];

			return camera;
		};

		camera.Ray = function (x, y, width, height) {
			/* An eye that stands on what it looks at has no ray: the matrix of no view is the identity. */
			var inverse = math.Invert(camera.Matrix(width / Math.max(1, height))) || math.Identity();
			var nx = x / Math.max(1, width) * 2 - 1;
			var ny = 1 - y / Math.max(1, height) * 2;
			var near = math.Apply(inverse, [nx, ny, -1]);
			var far = math.Apply(inverse, [nx, ny, 1]);

			return {Origin: near, Direction: math.Vectors.Normalize(math.Vectors.Subtract(far, near))};
		};

		camera.Project = function (point, width, height) {
			var m = camera.Matrix(width / Math.max(1, height));
			var x = point[0];
			var y = point[1];
			var z = point[2];
			var w = m[3] * x + m[7] * y + m[11] * z + m[15];
			var cx = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
			var cy = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
			var cz = (m[2] * x + m[6] * y + m[10] * z + m[14]) / w;

			return {X: (cx + 1) / 2 * width, Y: (1 - cy) / 2 * height, Depth: cz, Visible: w > 0 && cz >= -1 && cz <= 1};
		};

		return camera;
	},

	/* The source of its members, for a worker (Workers): CloudBlock runs there as it does here. */
	/*
	 * A shader changed in one place: from (a text of it) given to (to). Regression: a change of the text of a shader made a
	 * replace of it find nothing, and its program was made as it was, with no word of it: it throws now.
	 */
	Patch: function (source, from, to) {
		if (String(source).indexOf(from) === -1)
			throw new Error('Elemenx Renderer: the shader has no ' + JSON.stringify(from) + ' to patch');

		return String(source).split(from).join(to);
	},

	Source: function (names) {
		return this.$Service('Workers').Source(this, names);
	},

	/* The workers of the pictures of numbers (CloudBlock): one is enough. */
	Work: function () {
		return this.$Service('Workers').Pool('Renderer', {Renderer: ['CloudBlock']}, 1);
	},

	/*
	 * The block of noise of clouds, size on each side, RGBA in a Uint8Array (for Volume): red for the shape, Perlin eaten
	 * by Worley; green, blue and alpha Worley ever finer, for the edges. It repeats on all sides, the same each time.
	 */
	CloudBlock: function (size) {
		var data = new Uint8Array(size * size * size * 4);
		var random = 7;
		var large;
		var small;
		var x;
		var y;
		var z;

		function next () {
			random = (random * 16807) % 2147483647;

			return random / 2147483647;
		}

		function points (cells) {
			var made = new Float32Array(cells * cells * cells * 3);
			var i;

			for (i = 0; i < made.length; i++)
				made[i] = next();

			return {Cells: cells, Points: made};
		}

		function worley (field, x, y, z) {
			var cells = field.Cells;
			var at = [x * cells, y * cells, z * cells];
			var cell = [Math.floor(at[0]), Math.floor(at[1]), Math.floor(at[2])];
			var least = 9;
			var a;
			var b;
			var c;

			for (a = -1; a <= 1; a++) {
				for (b = -1; b <= 1; b++) {
					for (c = -1; c <= 1; c++) {
						var i = (((cell[0] + a) % cells + cells) % cells + ((cell[1] + b) % cells + cells) % cells * cells + ((cell[2] + c) % cells + cells) % cells * cells * cells) * 3;
						var dx = cell[0] + a + field.Points[i] - at[0];
						var dy = cell[1] + b + field.Points[i + 1] - at[1];
						var dz = cell[2] + c + field.Points[i + 2] - at[2];

						least = Math.min(least, dx * dx + dy * dy + dz * dz);
					}
				}
			}

			return Math.max(0, 1 - Math.sqrt(least));
		}

		function billow (fields, u, v, w) {
			return worley(fields[0], u, v, w) * 0.625 + worley(fields[1], u, v, w) * 0.25 + worley(fields[2], u, v, w) * 0.125;
		}

		large = [points(3), points(6), points(12)];
		small = [points(5), points(10), points(20)];

		for (z = 0; z < size; z++) {
			for (y = 0; y < size; y++) {
				for (x = 0; x < size; x++) {
					var i = (x + y * size + z * size * size) * 4;
					var u = x / size;
					var v = y / size;
					var w = z / size;
					var low = billow(large, u, v, w);
					var fine = billow(small, u, v, w);

					data[i] = Math.min(255, Math.max(0, (low * 0.75 + fine * 0.3 - 0.1) * 255));
					data[i + 1] = fine * 255;
					data[i + 2] = low * 255;
					data[i + 3] = worley(small[1], u, v, w) * 255;
				}
			}
		}

		return data;
	},

	/* The vertex shader of a quad over the whole target (Bake draws it): vQuad from -1 to 1. */
	Shaders: {
		Quad: [
			'#version 300 es',
			'precision highp float;',
			'in vec3 aPosition;',
			'out vec2 vQuad;',
			'void main() {',
			'	vQuad = aPosition.xy;',
			'	gl_Position = vec4(aPosition.xy, 0.0, 1.0);',
			'}'
		].join('\n')
	},

	/* Parts of shaders: the same noise as Noise, the light of points with the shadows of balls, the directions of a cube. */
	Chunks: {
		Cube: [
			'uniform int uFace;',
			'vec3 cubeDirection(int face, vec2 p) {',
			'	if (face == 0) return normalize(vec3(1.0, -p.y, -p.x));',
			'	if (face == 1) return normalize(vec3(-1.0, -p.y, p.x));',
			'	if (face == 2) return normalize(vec3(p.x, 1.0, p.y));',
			'	if (face == 3) return normalize(vec3(p.x, -1.0, -p.y));',
			'	if (face == 4) return normalize(vec3(p.x, -p.y, 1.0));',
			'	return normalize(vec3(-p.x, -p.y, -1.0));',
			'}'
		].join('\n'),

		/*
		 * The noise of the shaders (noise3, fbm3, ridge3, hash3): of the Kernel of the Noise Service (Noise.GLSLChunk, its one
		 * source), made when the Service is ($OnCreate, NoiseChunk): the very numbers of Math.Noise and of Noise. Regression: they
		 * were written again here, of a hash of their own (pcg3).
		 */
		Noise: '',

		Lights: [
			'uniform vec3 uLightPositions[4];',
			'uniform vec3 uLightColors[4];',
			'uniform int uLightCount;',
			'uniform vec3 uAmbient;',
			'uniform vec4 uOccluders[4];',
			'uniform int uOccluderCount;',
			'uniform vec3 uSkyLight;',
			'uniform vec3 uFloorLight;',
			/* The way to the sun, for the light of the sky (skyLight: see SkyLight, the same text, a graph of a Scene put in its place). */
			'uniform vec3 uSkySun;',
			'vec3 skyLight(vec3 way, float spread, vec3 sky, vec3 ground, vec3 sun, float gain) {',
			'	return mix(ground, sky, way.y * 0.5 + 0.5);',
			'}',
			'float lightShade = 1.0;',
			'float shadow(vec3 position, vec3 light) {',
			'	float lit = 1.0;',
			'	vec3 way = light - position;',
			'	float far = length(way);',
			'	vec3 direction = way / far;',
			'	for (int i = 0; i < 4; i++) {',
			'		if (i >= uOccluderCount) break;',
			'		vec3 center = uOccluders[i].xyz - position;',
			'		float along = dot(center, direction);',
			'		if (along <= 0.0 || along >= far) continue;',
			'		float miss = length(center - direction * along);',
			'		float radius = uOccluders[i].w;',
			'		lit *= smoothstep(radius * 0.8, radius * 1.15, miss);',
			'	}',
			'	return lit;',
			'}',
			'vec3 lighting(vec3 position, vec3 normal, vec3 view, float shine, float specular) {',
			'	vec3 total = skyLight(normal, 1.0, uSkyLight, uFloorLight, uSkySun, 1.25);',
			'	for (int i = 0; i < 4; i++) {',
			'		if (i >= uLightCount) break;',
			'		vec3 toLight = normalize(uLightPositions[i] - position);',
			'		float diffuse = max(dot(normal, toLight), 0.0);',
			'		if (diffuse <= 0.0) continue;',
			'		float lit = shadow(position, uLightPositions[i]) * (i == 0 ? lightShade : 1.0);',
			'		vec3 middle = normalize(toLight + view);',
			'		float gloss = pow(max(dot(normal, middle), 0.0), shine) * specular;',
			'		total += uLightColors[i] * (diffuse + gloss) * lit;',
			'	}',
			'	return total;',
			'}'
		].join('\n'),

		/*
		 * The light of the sky along a way (one model for what mirrors it and what it lights): spread 0 a mirror, 1 what is
		 * lit all round; sky its light, ground the light of the ground, sun the way to the sun, gain how much brighter the sky
		 * is along a way than on the mean. As it is, of ground and sky only; a Scene puts its graph in its place (Replaces).
		 */
		SkyLight: [
			'vec3 skyLight(vec3 way, float spread, vec3 sky, vec3 ground, vec3 sun, float gain) {',
			'	return mix(ground, sky, way.y * 0.5 + 0.5);',
			'}'
		].join('\n'),

		Shadow: [
			'uniform highp sampler2DShadow uShadowMap;',
			'uniform highp sampler2DShadow uShadowNear;',
			'uniform sampler2D uShadowRaw;',
			'uniform sampler2D uShadowNearRaw;',
			'uniform vec3 uShadowSoft;',
			'uniform sampler2D uBounce;',
			'uniform sampler2D uGlow;',
			'uniform float uGlowOn;',
			'uniform vec3 uGlowPlace;',
			'uniform vec4 uCloudShade;',
			'uniform float uSkyFloor;',
			'uniform sampler2D uCloudMap;',
			'uniform vec4 uLocal[72];',
			'uniform highp sampler2DShadow uLampShadow0;',
			'uniform highp sampler2DShadow uLampShadow1;',
			'uniform mat4 uLampMatrix0;',
			'uniform mat4 uLampMatrix1;',
			'uniform int uLocalCount;',
			'uniform mat4 uShadowMatrix;',
			'uniform mat4 uShadowNearMatrix;',
			'uniform float uShadowBias;',
			'uniform float uShadowNearBias;',
			'uniform float uShadowOn;',
			'uniform float uBounceOn;',
			/* Cascades: four views of the sun in the quarters of the map, each of a slice of the view, farther ones wider; splits: where each ends from the eye. */
			'uniform mat4 uCascades[4];',
			'uniform vec4 uCascadeSplits;',
			'uniform vec4 uCascadeSoft;',
			'uniform vec4 uCascadeBias;',
			'uniform float uCascadeOn;',
			/*
			 * The maps of the shadows have no levels: read at level 0 (textureLod), the same, and the loops round them stay loops.
			 * Regression: texture() in a loop (of derivatives) made the compiler of a card (ANGLE, HLSL) unroll and flatten it,
			 * in every program of a lit surface: the load waited minutes.
			 */
			'float shadowIn(highp sampler2DShadow map, vec3 place, float texel) {',
			'	float sum = 0.0;',
			'	for (int x = -1; x <= 1; x++) {',
			'		for (int y = -1; y <= 1; y++) {',
			'			sum += textureLod(map, vec3(place.xy + vec2(float(x), float(y)) * texel * 1.2, place.z), 0.0);',
			'		}',
			'	}',
			'	return sum / 9.0;',
			'}',
			/*
			 * A sun is a disc, not a point: what stands near casts a hard shadow, what stands far a soft one. It looks round for
			 * what hides the place, how far off that is gives the width of the edge, and that many texels are read, each pixel
			 * turning its pattern: the frames that add up take the grain away.
			 */
			'uniform float uSteady;',
			'float softIn(highp sampler2DShadow map, sampler2D raw, vec3 place, float texel, float light) {',
			/* What moves keeps little of its frames, so their adding up takes no grain from it: there the pattern stands, and the edge stays narrow. */
			'	float turn = uSteady > 0.5 ? 0.0 : fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) * 6.2831853;',
			'	float found = 0.0;',
			'	float count = 0.0;',
			'	for (int i = 0; i < 6; i++) {',
			'		float r = sqrt((float(i) + 0.5) / 6.0) * 7.0 * texel;',
			'		float a = float(i) * 2.399963 + turn;',
			'		float depth = textureLod(raw, place.xy + vec2(cos(a), sin(a)) * r, 0.0).r;',
			'		if (depth < place.z - 0.0002) {',
			'			found += depth;',
			'			count += 1.0;',
			'		}',
			'	}',
			'	if (count < 0.5) return 1.0;',
			'	float wide = clamp((place.z - found / count) * light, 1.1, uSteady > 0.5 ? 3.0 : 16.0) * texel;',
			'	float sum = 0.0;',
			'	for (int i = 0; i < 12; i++) {',
			'		float r = sqrt((float(i) + 0.5) / 12.0) * wide;',
			'		float a = float(i) * 2.399963 + turn;',
			'		sum += textureLod(map, vec3(place.xy + vec2(cos(a), sin(a)) * r, place.z), 0.0);',
			'	}',
			'	return sum / 12.0;',
			'}',
			/*
			 * Where a point falls in the far map: in cascade i, its quarter, kept off its edge so its neighbour is never read; with no
			 * cascades (i -1), in all of the map. w: how much of the map is taken there (its edge fades), 0 out of it.
			 */
			'vec4 farPlace(int i, vec3 position, vec3 normal) {',
			'	int c = max(i, 0);',
			'	vec4 at = i < 0 ? uShadowMatrix * vec4(position + normal * uShadowBias, 1.0) : uCascades[c] * vec4(position + normal * uCascadeBias[c], 1.0);',
			'	float edge = max(abs(at.x), abs(at.y));',
			'	if (edge >= 1.0 || at.z >= 1.0) return vec4(0.0);',
			'	vec3 place = at.xyz * 0.5 + 0.5;',
			'	if (i >= 0) place.xy = vec2(float(c - (c / 2) * 2), float(c / 2)) * 0.5 + clamp(place.xy, 0.012, 0.988) * 0.5;',
			'	return vec4(place, i < 0 ? 1.0 - smoothstep(0.85, 1.0, edge) : 1.0);',
			'}',
			/*
			 * The far map: by the cascade the distance from the eye falls in, and into the next over the last eighth of it, so no seam
			 * shows. One place reads the map, in a loop of at most two: each read inlines a search, and every program has the chunk.
			 */
			'float farShadow(vec3 position, vec3 normal) {',
			'	int first = -1;',
			'	float blend = 0.0;',
			'	if (uCascadeOn > 0.5) {',
			'		float d = length(position);',
			'		if (d >= uCascadeSplits.w) return 1.0;',
			'		first = d < uCascadeSplits.x ? 0 : d < uCascadeSplits.y ? 1 : d < uCascadeSplits.z ? 2 : 3;',
			'		float end = uCascadeSplits[first];',
			'		float start = first == 0 ? 0.0 : uCascadeSplits[first - 1];',
			'		blend = smoothstep(end - (end - start) * 0.12, end, d);',
			'	}',
			'	float texel = 1.0 / float(textureSize(uShadowMap, 0).x);',
			'	float lit = 0.0;',
			'	for (int k = 0; k < 2; k++) {',
			'		if (k == 1 && blend <= 0.0) break;',
			'		float share = k == 0 ? 1.0 - blend : blend;',
			'		int i = first < 0 ? -1 : first + k;',
			'		if (i > 3) {',
			'			lit += share;',
			'			break;',
			'		}',
			'		vec4 place = farPlace(i, position, normal);',
			'		float one = 1.0;',
			'		if (place.w > 0.0) one = mix(1.0, uShadowSoft.z > 0.5 ? softIn(uShadowMap, uShadowRaw, place.xyz, texel, i < 0 ? uShadowSoft.x : uCascadeSoft[max(i, 0)]) : shadowIn(uShadowMap, place.xyz, texel), place.w);',
			'		lit += one * share;',
			'	}',
			'	return lit;',
			'}',
			/*
			 * The near map first (of what is near the eye, or of the hero alone with the cascades): as sharp as its texel is small;
			 * with the cascades it gives way to them over the edge of its square, so no line shows where it ends.
			 */
			'float sunShadow(vec3 position, vec3 normal) {',
			'	if (uShadowOn < 0.5) return 1.0;',
			'	float near = 1.0;',
			'	float away = 1.0;',
			'	if (uShadowOn > 1.5) {',
			'		vec4 at = uShadowNearMatrix * vec4(position + normal * uShadowNearBias, 1.0);',
			'		float inside = max(abs(at.x), abs(at.y));',
			'		if (inside < (uCascadeOn > 0.5 ? 0.97 : 0.92) && abs(at.z) < 1.0) {',
			'			float texel = 1.0 / float(textureSize(uShadowNear, 0).x);',
			'			near = uShadowSoft.z > 0.5 ? softIn(uShadowNear, uShadowNearRaw, at.xyz * 0.5 + 0.5, texel, uShadowSoft.y) : shadowIn(uShadowNear, at.xyz * 0.5 + 0.5, texel);',
			'			away = uCascadeOn > 0.5 ? smoothstep(0.75, 0.97, inside) : 0.0;',
			'		}',
			'	}',
			'	return away > 0.0 ? mix(near, farShadow(position, normal), away) : near;',
			'}',
			'vec3 sunBounce(vec3 position) {',
			'	if (uGlowOn > 0.5) return texture(uGlow, (position.xz + uGlowPlace.xy) / uGlowPlace.z + 0.5).rgb;',
			'	if (uBounceOn < 0.5) return vec3(0.0);',
			'	vec4 at = uShadowMatrix * vec4(position, 1.0);',
			'	return pow(textureLod(uBounce, at.xy * 0.5 + 0.5, 3.0).rgb, vec3(2.2)) * 0.55;',
			'}',
			/*
			 * The daylight in the rooms of a ship standing (Scene: SceneAboard): a box turned by its yaw (uIndoorAt.xyz its middle
			 * from the eye, w its yaw; uIndoorHalf.xyz its half sizes, w 1 + what of the day still comes in), the daylight going
			 * over a quarter of a metre at its sides; 1 out of it, and with no box (w 0).
			 */
			'uniform vec4 uIndoorAt;',
			'uniform vec4 uIndoorHalf;',
			'float indoorDaylight(vec3 position) {',
			'	if (uIndoorHalf.w < 0.5) return 1.0;',
			'	vec3 off = position - uIndoorAt.xyz;',
			'	vec3 inside = abs(vec3(cos(uIndoorAt.w) * off.x - sin(uIndoorAt.w) * off.z, off.y, sin(uIndoorAt.w) * off.x + cos(uIndoorAt.w) * off.z)) - uIndoorHalf.xyz;',
			'	return mix(uIndoorHalf.w - 1.0, 1.0, smoothstep(-0.25, 0.25, max(max(inside.x, inside.y), inside.z)));',
			'}',
			/* The shadows of the clouds that are there: the map of what they hold, along the way to the sun; none in the rooms of a ship. */
			'float sunLit(vec3 position, vec3 normal) {',
			'	float cloud = uCloudShade.w > 0.0 ? texture(uCloudMap, (position.xz + uCloudShade.xy) * uCloudShade.z + 0.5).r : 0.0;',
			'	return sunShadow(position, normal) * (1.0 - uCloudShade.w * cloud) * indoorDaylight(position + normal * 0.3);',
			'}',
			/* Lamps, fires, what shines near: each to its radius, a spot within its cone. Their light has no shadow. */
			'float lampSeen(int index, vec3 position) {',
			'	vec4 at = (index == 0 ? uLampMatrix0 : uLampMatrix1) * vec4(position, 1.0);',
			'	vec3 place = at.xyz / at.w * 0.5 + 0.5;',
			'	if (at.w <= 0.0 || place.x < 0.0 || place.y < 0.0 || place.x > 1.0 || place.y > 1.0 || place.z > 1.0) return 1.0;',
			'	float texel = 1.0 / 1024.0;',
			'	float sum = 0.0;',
			'	for (int x = -1; x <= 1; x += 2) {',
			'		for (int y = -1; y <= 1; y += 2) {',
			'			vec3 near = vec3(place.xy + vec2(float(x), float(y)) * texel, place.z - 0.0015);',
			'			sum += index == 0 ? textureLod(uLampShadow0, near, 0.0) : textureLod(uLampShadow1, near, 0.0);',
			'		}',
			'	}',
			'	return sum * 0.25;',
			'}',
			/*
			 * A lamp under rock sees all round (Scene, lampShadows): the six faces of a cube from it (+x, -x, +y, -y, +z, -z),
			 * 3 by 2 in its map, each of 90 degrees to far; the face the way to the point goes most along.
			 */
			'float lampAround(int index, vec3 position, vec3 lamp, float far) {',
			'	vec3 d = position - lamp;',
			'	vec3 a = abs(d);',
			'	float m;',
			'	vec2 face;',
			'	float tile;',
			'	if (a.x >= a.y && a.x >= a.z) { m = a.x; tile = d.x > 0.0 ? 0.0 : 1.0; face = d.x > 0.0 ? vec2(d.z, d.y) : vec2(-d.z, d.y); }',
			'	else if (a.y >= a.z) { m = a.y; tile = d.y > 0.0 ? 2.0 : 3.0; face = d.y > 0.0 ? vec2(d.x, d.z) : vec2(d.x, -d.z); }',
			'	else { m = a.z; tile = d.z > 0.0 ? 4.0 : 5.0; face = d.z > 0.0 ? vec2(-d.x, d.y) : vec2(d.x, d.y); }',
			'	if (m >= far) return 1.0;',
			'	float near = 0.1;',
			'	float depth = ((far + near) / (far - near) - 2.0 * far * near / ((far - near) * m)) * 0.5 + 0.5;',
			'	float texel = 1.0 / 512.0;',
			'	vec2 uv = clamp(face / m * 0.5 + 0.5, vec2(texel * 2.0), vec2(1.0 - texel * 2.0));',
			'	vec2 cell = vec2(mod(tile, 3.0), floor(tile / 3.0));',
			'	float sum = 0.0;',
			'	for (int x = -1; x <= 1; x += 2) {',
			'		for (int y = -1; y <= 1; y += 2) {',
			'			vec3 at = vec3((cell + uv + vec2(float(x), float(y)) * texel * 0.5) / 3.0, depth - 0.0006);',
			'			sum += index == 0 ? textureLod(uLampShadow0, at, 0.0) : textureLod(uLampShadow1, at, 0.0);',
			'		}',
			'	}',
			'	return sum * 0.25;',
			'}',
			/*
			 * The light of the lamps on a point, and with shine over 0 the glint of each in it too (gloss: what is wet, as the
			 * rock of a cave): the same light, cone and shadow.
			 */
			'vec3 localLit(vec3 position, vec3 normal, float shine, out vec3 gloss) {',
			'	vec3 total = vec3(0.0);',
			'	vec3 v = normalize(-position);',
			'	gloss = vec3(0.0);',
			'	for (int i = 0; i < uLocalCount; i++) {',
			'		vec4 place = uLocal[i * 3];',
			'		vec4 aim = uLocal[i * 3 + 2];',
			'		vec3 to = place.xyz - position;',
			'		float far = length(to);',
			'		if (far >= place.w) continue;',
			'		vec3 way = to / max(far, 0.001);',
			'		float fall = 1.0 - far * far / (place.w * place.w);',
			'		float cone = aim.w > -1.5 ? smoothstep(aim.w, aim.w + 0.08, dot(-way, aim.xyz)) : 1.0;',
			/* The two nearest lamps look down at the world and know what stands in their light. */
			'		if (i < 2 && uLocal[i * 3 + 1].a > 1.5) cone *= lampAround(i, position + normal * 0.08, place.xyz, uLocal[i * 3 + 1].a - 1.0);',
			'		else if (i < 2 && uLocal[i * 3 + 1].a > 0.5) cone *= lampSeen(i, position + normal * 0.06);',
			'		vec3 lit = uLocal[i * 3 + 1].rgb * fall * fall / (1.0 + far * far * 0.25 * min(1.0, 400.0 / (place.w * place.w))) * cone;',
			'		total += lit * max(dot(normal, way) * 0.85 + 0.15, 0.0);',
			'		if (shine > 0.0) gloss += lit * pow(max(dot(normal, normalize(way + v)), 0.0), 48.0) * shine * step(0.0, dot(normal, way));',
			'	}',
			'	return total;',
			'}',
			'vec3 localLight(vec3 position, vec3 normal) {',
			'	vec3 gloss;',
			'	return localLit(position, normal, 0.0, gloss);',
			'}',
			/* How much of the sky a place sees, of the light of its field. */
			'float skySeen(vec3 position) {',
			/* By night the air fills what the day leaves dark: a wood has no holes of pure black. */
			'	return uGlowOn > 0.5 ? max(texture(uGlow, (position.xz + uGlowPlace.xy) / uGlowPlace.z + 0.5).a, uSkyFloor) : 1.0;',
			'}',
			/*
			 * The light of probes (uProbeOn, of SceneProbes): what comes to each voxel round the eye from all round, worked out of
			 * its probes as far as they see it (no light through a wall), uProbeCount voxels along x, y and z, the first at
			 * uProbeBox.xyz from the eye, uProbeBox.w metres wide. In uProbe (one texture: the programs of models have no unit
			 * more free), four blocks one over the other: the spherical harmonics of the first band of red, green and blue, and
			 * how much of each voxel is free; each block the layers of y, 8 a row, each of x by z. What is read there is of the
			 * free voxels alone (divided by the free part): a wall beside gives nothing.
			 */
			'uniform float uProbeOn;',
			'uniform sampler2D uProbe;',
			'uniform vec4 uProbeBox;',
			'uniform vec3 uProbeCount;',
			/* What comes round a point of the voxels (c, in voxels) over the side of a normal, and how free the voxels are there. */
			'vec3 probeSeen(vec3 c, vec3 normal, out float free) {',
			'	vec2 at = clamp(c.xz, vec2(0.5), uProbeCount.xz - 0.5);',
			'	float y = clamp(c.y - 0.5, 0.0, uProbeCount.y - 1.001);',
			'	float layer = floor(y);',
			'	float t = y - layer;',
			'	vec2 size = vec2(uProbeCount.x * 8.0, uProbeCount.z * uProbeCount.y / 2.0);',
			'	vec2 low = (at + vec2(mod(layer, 8.0) * uProbeCount.x, floor(layer / 8.0) * uProbeCount.z)) / size;',
			'	vec2 high = (at + vec2(mod(layer + 1.0, 8.0) * uProbeCount.x, floor((layer + 1.0) / 8.0) * uProbeCount.z)) / size;',
			'	vec2 block = vec2(0.0, 0.25);',
			'	free = mix(textureLod(uProbe, low + block * 3.0, 0.0).r, textureLod(uProbe, high + block * 3.0, 0.0).r, t);',
			'	if (free < 0.02) return vec3(0.0);',
			'	vec4 lobe = vec4(0.886227, 1.023328 * normal.y, 1.023328 * normal.z, 1.023328 * normal.x) / free;',
			'	vec3 seen = vec3(dot(mix(textureLod(uProbe, low, 0.0), textureLod(uProbe, high, 0.0), t), lobe), dot(mix(textureLod(uProbe, low + block, 0.0), textureLod(uProbe, high + block, 0.0), t), lobe), dot(mix(textureLod(uProbe, low + block * 2.0, 0.0), textureLod(uProbe, high + block * 2.0, 0.0), t), lobe));',
			'	return max(seen, vec3(0.0)) / 3.14159265;',
			'}',
			/*
			 * What a surface gets round it (the mean of what comes over its side), half a voxel out along its normal; weight: 1
			 * inside the voxels, to 0 over their last 4. That point in a wall (what hangs from a roof, set in its rock): a voxel
			 * further out; in one still, nothing. Regression: there the sky was taken, and the stones under the roof of a tunnel
			 * shone white.
			 */
			'vec3 probeLight(vec3 position, vec3 normal, out float weight) {',
			'	vec3 c = (position + normal * uProbeBox.w * 0.5 - uProbeBox.xyz) / uProbeBox.w;',
			'	vec3 edge = min(c, uProbeCount - c);',
			'	float free;',
			'	weight = clamp(min(min(edge.x, edge.y), edge.z) * 0.25, 0.0, 1.0);',
			'	if (weight <= 0.0) return vec3(0.0);',
			'	vec3 seen = probeSeen(c, normal, free);',
			'	if (free < 0.02) seen = probeSeen(c + normal, normal, free);',
			'	return seen;',
			'}',
			/* What a surface gets round it: of the probes where they are, else the sky it sees (sky: of its side) and the bounce of the sun. */
			/*
			 * The daylight of a cave round the eye (uCaveOn, Scene caveLight), in the texture of the probes when they are off:
			 * uCaveCount points along x, y and z, uCaveBox.w metres apart, the first at uCaveBox.xyz from the eye, the layers
			 * of y side by side along x; 1 out of it.
			 */
			'uniform float uCaveOn;',
			'uniform vec4 uCaveBox;',
			'uniform vec3 uCaveCount;',
			'float caveDaylight(vec3 position) {',
			'	if (uCaveOn < 0.5) return 1.0;',
			'	vec3 c = (position - uCaveBox.xyz) / uCaveBox.w;',
			'	if (any(lessThan(c, vec3(0.0))) || any(greaterThan(c, uCaveCount - 1.0))) return 1.0;',
			'	float j = min(floor(c.y), uCaveCount.y - 2.0);',
			'	float wide = uCaveCount.x * uCaveCount.y;',
			'	vec2 a = vec2((j * uCaveCount.x + c.x + 0.5) / wide, (c.z + 0.5) / uCaveCount.z);',
			'	return mix(texture(uProbe, a).r, texture(uProbe, a + vec2(uCaveCount.x / wide, 0.0)).r, clamp(c.y - j, 0.0, 1.0));',
			'}',
			/* What comes round a surface of the ground of a volume, which knows its own daylight (its vertices): no cave of the eye over it. */
			'vec3 aroundOpen(vec3 position, vec3 normal, vec3 sky) {',
			'	vec3 open = sky * skySeen(position) + sunBounce(position);',
			'	if (uProbeOn < 0.5) return open;',
			'	float weight;',
			'	vec3 probed = probeLight(position, normal, weight);',
			'	return mix(open, probed, weight);',
			'}',
			'vec3 aroundLight(vec3 position, vec3 normal, vec3 sky) {',
			'	float indoor = indoorDaylight(position + normal * 0.3);',
			'	vec3 open = (sky * skySeen(position) + sunBounce(position)) * caveDaylight(position + normal * 0.5);',
			'	if (uProbeOn < 0.5) return open * indoor;',
			'	float weight;',
			'	vec3 probed = probeLight(position, normal, weight);',
			'	return mix(open, probed, weight) * indoor;',
			'}',
			/* The same for what is drawn very many times (grass): one and the same now, its name kept for them. */
			'vec3 aroundSoft(vec3 position, vec3 normal, vec3 sky) {',
			'	return aroundLight(position, normal, sky);',
			'}'
		].join('\n')
	},

	/*
	 * The contexts of the page (one for all its applications, as the browser counts them): how many renderers live, and the
	 * contexts of those let go not given back yet (WEBGL_lose_context of each, the oldest first).
	 */
	Contexts: {Live: 0, Released: []},

	/* At most this many contexts in the page, living and let go (a browser keeps some 16, and loses the oldest past them). */
	MostContexts: 10,

	/*
	 * A context let go given back this long after (milliseconds) the programs it was still making are made: the card has
	 * finished all it was given by then, giving it back holds the page up no more. Regression: kept till the page had more
	 * than MostContexts, each held all the card had of its scene; a page of tests of 24 scenes in a row had 9 of them, and its
	 * graphics process 1.7 GB, not 0.5.
	 */
	ReleaseAfter: 3000,

	/* Gives back the oldest contexts let go while the page would have more than MostContexts with room more of them. */
	Release: function (room) {
		var contexts = this.Contexts;

		while (contexts.Released.length && contexts.Live + contexts.Released.length + (room || 0) > this.MostContexts)
			contexts.Released.shift().loseContext();
	},

	/* One context let go given back ReleaseAfter later, unless given back before. */
	Later: function (lose) {
		var self = this;

		window.setTimeout(function () {
			var index = self.Contexts.Released.indexOf(lose);
			if (index === -1) return;

			self.Contexts.Released.splice(index, 1);

			lose.loseContext();
		}, this.ReleaseAfter);
	},

	Create: function (canvas, options) {
		var self = this;
		var settings = options || {};
		var gl = null;
		var programs = {};
		var shaders = {};
		var meshes = [];
		var textures = [];

		/*
		 * What is let go off its list: the last in its place (the order of a list is not kept). Regression: each spliced out
		 * of its place, a renderer letting go of all of them (a scene gone) moved the rest each time, a page held up for most
		 * of a minute; and one not in it took the last.
		 */
		function forget (list, item) {
			var at = list.indexOf(item);
			if (at === -1) return;

			list[at] = list[list.length - 1];

			list.pop();
		}
		var modes;
		var gpuQuad = null;
		/* The blank textures of the samplers a draw gives none, by the type of the sampler (see blank). */
		var blanks = {};
		var patient = !!settings.Patient;
		/* How long a program not made is not waited for (ms): after that Ready waits for it once. */
		var patience = settings.Patience === undefined ? 10000 : Number(settings.Patience);
		var parallel = null;
		/* When a program past its patience was last waited for here (one at a time, Ready), and the most of the slant of a texture. */
		/* The sets of values Shared marked: each a number, another at each mark (see Draw). */
		var shares = new WeakMap();
		var shareMark = 0;
		var forcedAt = 0;
		var slantMost = null;
		/* Whether the card has made a program by itself (not waited for): one that does is never waited for on a shown canvas. */
		var selfMade = false;
		var current = {};
		var counts = {Draws: 0, Triangles: 0};
		/* The arrays held till the next Hold (the common ones of a frame): given again, the very same, they are what they were. */
		var held = new WeakSet();
		var bound;
		var renderer;

		/*
		 * The texture and the sampler of each unit, kept as the context keeps them: a frame binds again mostly what is bound
		 * already, thousands of times. The context's own calls keep it, so a texture bound by any code is known; once for a
		 * context (a canvas gives the same one again).
		 */
		function bindings (context) {
			var state = {Unit: 0, Units: []};
			var raw;

			if (context.ElemenxUnits)
				return context.ElemenxUnits;

			raw = {Active: context.activeTexture, Texture: context.bindTexture, Sampler: context.bindSampler, DeleteTexture: context.deleteTexture, DeleteSampler: context.deleteSampler};

			function slot (unit) {
				return state.Units[unit] || (state.Units[unit] = {Textures: {}, Sampler: undefined});
			}

			context.activeTexture = function (unit) {
				if (state.Unit === unit - context.TEXTURE0) return;

				state.Unit = unit - context.TEXTURE0;

				raw.Active.call(context, unit);
			};
			context.bindTexture = function (target, texture) {
				var at = slot(state.Unit);
				if (at.Textures[target] === texture) return;

				at.Textures[target] = texture;

				raw.Texture.call(context, target, texture);
			};
			context.bindSampler = function (unit, sampler) {
				var at = slot(unit);
				if (at.Sampler === sampler) return;

				at.Sampler = sampler;

				raw.Sampler.call(context, unit, sampler);
			};
			/* What is deleted is bound nowhere any more. */
			context.deleteTexture = function (texture) {
				state.Units.forEach(function (at) {
					Object.keys(at.Textures).forEach(function (target) {
						if (at.Textures[target] === texture)
							at.Textures[target] = null;
					});
				});

				raw.DeleteTexture.call(context, texture);
			};
			context.deleteSampler = function (sampler) {
				state.Units.forEach(function (at) {
					if (at.Sampler === sampler)
						at.Sampler = null;
				});

				raw.DeleteSampler.call(context, sampler);
			};
			context.ElemenxUnits = state;

			return state;
		}

		/* Room for one more context: the oldest let go given back first, while there are too many (Release). */
		self.Release(1);

		try {
			gl = canvas.getContext('webgl2', {alpha: !!settings.Alpha, antialias: settings.Antialias !== false, premultipliedAlpha: false, preserveDrawingBuffer: !!settings.Preserve});
		}
		catch (error) {
			gl = null;
		}

		if (!gl)
			return null;

		self.Contexts.Live++;

		bound = bindings(gl);

		/* A mesh with no weights of materials has none: 0, not the 1 of the last part of what is not given. */
		gl.vertexAttrib4f(12, 0, 0, 0, 0);
		gl.vertexAttrib4f(13, 0, 0, 0, 0);

		parallel = gl.getExtension('KHR_parallel_shader_compile');
		modes = {'triangles': gl.TRIANGLES, 'lines': gl.LINES, 'line-strip': gl.LINE_STRIP, 'line-loop': gl.LINE_LOOP, 'points': gl.POINTS};

		/* A shader with the texts of Replaces of the renderer put in place of theirs (the light of the sky of a graph: SkyLight). */
		function replaced (source) {
			Object.keys(renderer.Replaces || {}).forEach(function (from) {
				if (source.indexOf(from) !== -1)
					source = source.split(from).join(renderer.Replaces[from]);
			});

			return source;
		}

		function compile (type, given) {
			var source = replaced(given);
			var key = type + ':' + source;
			var shader = shaders[key];
			if (shader)
				return shader;

			shader = gl.createShader(type);

			gl.shaderSource(shader, source);
			gl.compileShader(shader);

			/* Asking waits for the card: what is patient asks when the program is done. */
			if (!patient && !gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
				throw new Error('Elemenx Renderer: the shader does not compile: ' + gl.getShaderInfoLog(shader));

			shaders[key] = shader;

			return shader;
		}

		/* A program the card has finished, or one that is waited for here: its log read and its uniforms found. */
		/* The most slant a texture may be read at (8 at most): asked of the card once. Regression: asked for each texture, the page waited for the card each time (2 s of a load). */
		function slantOf (slant) {
			if (slantMost === null)
				slantMost = Math.min(8, gl.getParameter(slant.MAX_TEXTURE_MAX_ANISOTROPY_EXT));

			return slantMost;
		}

		function settle (program) {
			var handle = program.Handle;
			var count;
			var i;
			var info;

			if (program.Settled) return;

			program.Settled = true;

			if (!gl.getProgramParameter(handle, gl.LINK_STATUS) && !gl.isContextLost()) {
				gl.getAttachedShaders(handle).forEach(function (shader) {
					if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS))
						throw new Error('Elemenx Renderer: the shader does not compile: ' + gl.getShaderInfoLog(shader));
				});

				throw new Error('Elemenx Renderer: the program does not link: ' + gl.getProgramInfoLog(handle));
			}

			count = gl.getProgramParameter(handle, gl.ACTIVE_UNIFORMS) || 0;
			program.List = [];

			for (i = 0; i < count; i++) {
				info = gl.getActiveUniform(handle, i);

				program.Uniforms[info.name.replace(/\[0\]$/, '')] = {Name: info.name.replace(/\[0\]$/, ''), Location: gl.getUniformLocation(handle, info.name), Type: info.type, Size: info.size, Sampler: [gl.SAMPLER_2D, gl.SAMPLER_3D, gl.SAMPLER_CUBE, gl.SAMPLER_2D_SHADOW, gl.SAMPLER_2D_ARRAY].indexOf(info.type) !== -1};

				program.List.push(program.Uniforms[info.name.replace(/\[0\]$/, '')]);
			}

			program.Samplers = program.List.filter(function (one) {
				return one.Sampler;
			});
		}

		function buffer (target, data) {
			var handle = gl.createBuffer();

			gl.bindBuffer(target, handle);
			gl.bufferData(target, data, gl.STATIC_DRAW);

			return handle;
		}

		/* An attribute of a mesh: its buffer bound to its place, divisor 1 for the ones of each copy. */
		function attribute (mesh, name, size, data, divisor) {
			var location = self.Locations[name];
			var values = data instanceof Float32Array ? data : new Float32Array(data);
			if (location === undefined || !values.length) return;

			if (mesh.Buffers[name]) {
				gl.bindBuffer(gl.ARRAY_BUFFER, mesh.Buffers[name]);

				if (mesh.Sizes[name] >= values.byteLength) {
					gl.bufferSubData(gl.ARRAY_BUFFER, 0, values);
				}
				else {
					gl.bufferData(gl.ARRAY_BUFFER, values, gl.DYNAMIC_DRAW);

					mesh.Sizes[name] = values.byteLength;
				}
			}
			else {
				mesh.Buffers[name] = buffer(gl.ARRAY_BUFFER, values);
				mesh.Sizes[name] = values.byteLength;
			}

			point(mesh, name, location, mesh.Buffers[name], size, divisor);
		}

		/*
		 * Where an attribute of a mesh reads (its array object keeps it): told again only when its buffer, its size or its
		 * divisor is another. Regression: told again at each upload, of each copy of each list, thousands of calls a frame.
		 */
		function point (mesh, name, location, handle, size, divisor) {
			var was = mesh.Points[name];
			if (was && was.Buffer === handle && was.Size === size && was.Divisor === (divisor || 0)) return;

			gl.bindBuffer(gl.ARRAY_BUFFER, handle);
			gl.enableVertexAttribArray(location);
			gl.vertexAttribPointer(location, size, gl.FLOAT, false, 0, 0);
			gl.vertexAttribDivisor(location, divisor || 0);

			mesh.Points[name] = {Buffer: handle, Size: size, Divisor: divisor || 0};
		}

		/* An attribute of a mesh 0 for each vertex: no buffer (one it had let go), read off in its array object. */
		function constant (mesh, name) {
			var location = self.Locations[name];

			if (mesh.Buffers[name]) {
				gl.deleteBuffer(mesh.Buffers[name]);

				delete mesh.Buffers[name];
				delete mesh.Sizes[name];
			}

			delete mesh.Points[name];

			gl.disableVertexAttribArray(location);
			gl.vertexAttrib4f(location, 0, 0, 0, 0);
		}

		/* Four numbers of each group of a vertex (stride of them), from the first of them. */
		function split (values, count, from, stride) {
			var part = new Float32Array(count * 4);
			var i;

			for (i = 0; i < count; i++) {
				part[i * 4] = values[i * stride + from];
				part[i * 4 + 1] = values[i * stride + from + 1];
				part[i * 4 + 2] = values[i * stride + from + 2];
				part[i * 4 + 3] = values[i * stride + from + 3];
			}

			return part;
		}

		function mesh (geometry, mode) {
			var made = {VAO: gl.createVertexArray(), Buffers: {}, Sizes: {}, Points: {}, Count: 0, Indexed: false, Mode: mode || 'triangles', Instances: 0};

			made.Update = function (shape) {
				var count = shape.Positions.length / 3;
				var indices;

				made.Vertices = count;

				gl.bindVertexArray(made.VAO);

				attribute(made, 'aPosition', 3, shape.Positions);

				/* Of none, 0 for each vertex with no buffer (Regression: a buffer of zeros each, 11 MB of them on a ground). */
				if (shape.Normals && shape.Normals.length) attribute(made, 'aNormal', 3, shape.Normals);
				else constant(made, 'aNormal');

				if (shape.UVs && shape.UVs.length) attribute(made, 'aUV', 2, shape.UVs);
				else constant(made, 'aUV');

				if (shape.Colors && shape.Colors.length) {
					attribute(made, 'aColor', shape.Colors.length / count, shape.Colors);
				}
				else {
					gl.disableVertexAttribArray(self.Locations.aColor);
					gl.vertexAttrib4f(self.Locations.aColor, 1, 1, 1, 1);
				}

				if (shape.Joints && shape.Joints.length) {
					attribute(made, 'aJoints', 4, shape.Joints);
					attribute(made, 'aWeights', 4, shape.Weights);
				}

				/*
				 * How far a vertex of a ground is from the level over it (Morphs, SceneTerrainGenerator.Mesh): one a vertex, in the
				 * place of aLayer (of copies of others: a mesh of none leaves it as it is, its copies' own).
				 */
				if (shape.Morphs && shape.Morphs.length === count)
					attribute(made, 'aLayer', 1, shape.Morphs);

				/* The weights of the materials of a ground: 12 a vertex (or 8), as attributes of 4; none: 0. */
				if (shape.Materials && count && (shape.Materials.length === count * 12 || shape.Materials.length === count * 8)) {
					attribute(made, 'aMaterials', 4, split(shape.Materials, count, 0, shape.Materials.length / count));
					attribute(made, 'aMaterials2', 4, split(shape.Materials, count, 4, shape.Materials.length / count));

					if (shape.Materials.length === count * 12) {
						attribute(made, 'aMaterials3', 4, split(shape.Materials, count, 8, 12));
					}
					else {
						gl.disableVertexAttribArray(self.Locations.aMaterials3);
						gl.vertexAttrib4f(self.Locations.aMaterials3, 0, 0, 0, 0);
					}
				}
				else {
					gl.disableVertexAttribArray(self.Locations.aMaterials);
					gl.disableVertexAttribArray(self.Locations.aMaterials2);
					gl.disableVertexAttribArray(self.Locations.aMaterials3);
					gl.vertexAttrib4f(self.Locations.aMaterials3, 0, 0, 0, 0);
				}

				if (shape.Indices && shape.Indices.length) {
					/* A list of the very type it is drawn by given as it is (Regression: each was copied, 190 MB of copies at a time on the ground). */
					indices = count > 65535 ? shape.Indices instanceof Uint32Array ? shape.Indices : new Uint32Array(shape.Indices) : shape.Indices instanceof Uint16Array ? shape.Indices : new Uint16Array(shape.Indices);

					if (made.Index)
						gl.deleteBuffer(made.Index);

					made.Index = buffer(gl.ELEMENT_ARRAY_BUFFER, indices);
					made.IndexType = count > 65535 ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
					made.Count = shape.Indices.length;
					made.Indexed = true;
				}
				else {
					made.Count = count;
					made.Indexed = false;
				}

				gl.bindVertexArray(null);

				current.VAO = null;

				return made;
			};

			/*
			 * Its triangles again (a list of indices of its points), its points as they are: what a level of detail of
			 * clusters (SceneClusters) draws of them now, the points of all its levels kept on the card.
			 */
			made.Triangles = function (indices) {
				var wide = made.Vertices > 65535;
				var data = wide ? indices instanceof Uint32Array ? indices : new Uint32Array(indices) : new Uint16Array(indices);

				gl.bindVertexArray(made.VAO);

				if (made.Index)
					gl.deleteBuffer(made.Index);

				made.Index = buffer(gl.ELEMENT_ARRAY_BUFFER, data);
				made.IndexType = wide ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT;
				made.Count = data.length;
				made.Indexed = true;

				gl.bindVertexArray(null);

				current.VAO = null;

				return made;
			};

			/*
			 * The attributes of each copy: {aInstance: {Size, Data}, ...}, count the copies. from: another mesh given the same
			 * just now, whose buffers it reads (the shape of a shadow of a list, its lines): nothing sent to the card again.
			 */
			made.Instance = function (data, count, from) {
				gl.bindVertexArray(made.VAO);

				Object.keys(data).forEach(function (name) {
					var location = self.Locations[name];

					if (from && from.Buffers[name] && location !== undefined) point(made, name, location, from.Buffers[name], data[name].Size, 1);
					else attribute(made, name, data[name].Size, data[name].Data, 1);
				});

				gl.bindVertexArray(null);

				current.VAO = null;

				made.Instances = count;

				return made;
			};

			made.Destroy = function () {
				Object.keys(made.Buffers).forEach(function (name) {
					gl.deleteBuffer(made.Buffers[name]);
				});

				if (made.Index)
					gl.deleteBuffer(made.Index);

				if (current.VAO === made.VAO)
					current.VAO = null;

				gl.deleteVertexArray(made.VAO);

				forget(meshes, made);
			};

			meshes.push(made);

			return made.Update(geometry);
		}

		/* A program keeps what was set in it: most of what a frame sets, for each batch again, is what stands there already. */
		/*
		 * An array held (Hold: the common ones of a frame, never changed in their place till the next) and given again, the very
		 * same, is what it was: not read again (a list of 72 lamps for each of thousands of draws took milliseconds). Another is
		 * read against what was set (one changed in its place is a change), kept in numbers of its own made once (no copy for
		 * each draw).
		 */
		function unchanged (info, value, data) {
			var last = info.Last;
			var i = 0;
			var size;

			if (!data) {
				if (last === value) return true;

				info.Last = value;

				return false;
			}

			if (data === info.Given && held.has(data)) return true;

			info.Given = data;
			size = data.length;

			if (last && info.Size === size) {
				while (i < size && last[i] === data[i])
					i++;

				if (i === size) return true;
			}
			else {
				info.Last = new Float64Array(size);
				info.Size = size;
			}

			info.Last.set(data);

			return false;
		}

		/* How many colors a fragment shader writes: its highest layout(location = n) out, plus one; 1 with none. */
		function outputsOf (fragment) {
			var most = 0;

			String(fragment).replace(/layout\s*\(\s*location\s*=\s*(\d+)\s*\)\s*out\b/g, function (all, at) {
				most = Math.max(most, Number(at) + 1);

				return all;
			});

			return most || 1;
		}

		/* The unit a sampler of a program reads: told to the program only when it is another one than the last. */
		function sampled (info, location, unit) {
			if (info.Unit === unit) return;

			info.Unit = unit;

			gl.uniform1i(location, unit);
		}

		/*
		 * The blank texture of a type of sampler: one texel of nothing (a depth of 1 that compares as lit, for a shadow), made
		 * once. A sampler given no texture reads it: left on the unit it had, it could meet a texture of another type there,
		 * and the browser drops a draw with two types of texture on one unit.
		 */
		function blank (type) {
			var handle;
			var pixel = new Uint8Array(4);
			var face;

			if (blanks[type])
				return blanks[type];

			handle = gl.createTexture();

			if (type === gl.SAMPLER_3D || type === gl.SAMPLER_2D_ARRAY) {
				gl.bindTexture(type === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D_ARRAY, handle);
				gl.texImage3D(type === gl.SAMPLER_3D ? gl.TEXTURE_3D : gl.TEXTURE_2D_ARRAY, 0, gl.RGBA8, 1, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
			}
			else if (type === gl.SAMPLER_CUBE) {
				gl.bindTexture(gl.TEXTURE_CUBE_MAP, handle);

				for (face = 0; face < 6; face++)
					gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
			}
			else if (type === gl.SAMPLER_2D_SHADOW) {
				gl.bindTexture(gl.TEXTURE_2D, handle);
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.DEPTH_COMPONENT16, 1, 1, 0, gl.DEPTH_COMPONENT, gl.UNSIGNED_SHORT, new Uint16Array([65535]));
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
			}
			else {
				gl.bindTexture(gl.TEXTURE_2D, handle);
				gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, pixel);
			}

			gl.texParameteri(type === gl.SAMPLER_3D ? gl.TEXTURE_3D : type === gl.SAMPLER_2D_ARRAY ? gl.TEXTURE_2D_ARRAY : type === gl.SAMPLER_CUBE ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
			gl.texParameteri(type === gl.SAMPLER_3D ? gl.TEXTURE_3D : type === gl.SAMPLER_2D_ARRAY ? gl.TEXTURE_2D_ARRAY : type === gl.SAMPLER_CUBE ? gl.TEXTURE_CUBE_MAP : gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);

			blanks[type] = {Handle: handle};

			return blanks[type];
		}

		/*
		 * A texture on a unit: nothing told the context where the unit holds it already, not even which unit is active.
		 * Regression: the unit made active for each sampler of each draw, 3400 calls a frame, all but 500 for nothing.
		 */
		function put (unit, target, handle) {
			var at = bound.Units[unit];
			if (at && at.Textures[target] === handle) return;

			gl.activeTexture(gl.TEXTURE0 + unit);
			gl.bindTexture(target, handle);
		}

		/*
		 * Of a program set over a shared set (Draw): which of its uniforms the set holds (In), and those a draw gave of its own
		 * over it (Over, Count), what the set holds there not on the program now.
		 */
		function overOf (uniforms, shared, program) {
			var made = {In: {}, Over: {}, Count: 0};
			var names = Object.keys(uniforms);
			var i;

			for (i = 0; i < names.length; i++) {
				if (program.Uniforms[names[i]] && !program.Uniforms[names[i]].Sampler && holds(made, names[i], shared)) {
					made.Over[names[i]] = true;
					made.Count++;
				}
			}

			return made;
		}

		/* Whether a shared set holds a value of a name, asked once for a program set over it. */
		function holds (over, name, shared) {
			if (over.In[name] === undefined)
				over.In[name] = name in shared;

			return over.In[name];
		}

		/*
		 * A draw over the shared set on its program already (Draw): its samplers, each on its unit as before; its own values;
		 * and what of the set another draw had put its own over, back. Regression: all the uniforms of the program walked by
		 * name and compared for each draw, a hundred of them, the same for all the draws of a pass.
		 */
		function own (program, uniforms, shared, units) {
			var samplers = program.Samplers;
			var over = program.Over;
			var names = Object.keys(uniforms);
			var info;
			var value;
			var i;

			for (i = 0; i < samplers.length; i++) {
				value = uniforms[samplers[i].Name];

				uniform(samplers[i], value !== undefined && value !== null ? value : blank(samplers[i].Type), units);
			}

			for (i = 0; i < names.length; i++) {
				info = program.Uniforms[names[i]];

				if (!info || info.Sampler) continue;

				value = uniforms[names[i]];

				if (value !== undefined && value !== null)
					uniform(info, value, units);

				if (!over.Over[names[i]] && holds(over, names[i], shared)) {
					over.Over[names[i]] = true;
					over.Count++;
				}
			}

			if (!over.Count) return;

			for (info in over.Over) {
				if (!over.Over[info] || Object.prototype.hasOwnProperty.call(uniforms, info)) continue;

				over.Over[info] = false;
				over.Count--;

				if (shared[info] !== undefined && shared[info] !== null)
					uniform(program.Uniforms[info], shared[info], units);
			}
		}

		/* The value of a uniform set by its type, as the program found it. */
		function uniform (info, value, units) {
			var location = info.Location;
			var data = value && value.length !== undefined ? value : null;
			if (!info.Sampler && unchanged(info, value, data)) return;

			switch (info.Type) {
				case gl.FLOAT:
					if (data) gl.uniform1fv(location, data);
					else gl.uniform1f(location, Number(value) || 0);

					break;
				case gl.FLOAT_VEC2:
					gl.uniform2fv(location, data);

					break;
				case gl.FLOAT_VEC3:
					gl.uniform3fv(location, data);

					break;
				case gl.FLOAT_VEC4:
					gl.uniform4fv(location, data);

					break;
				case gl.INT:
				case gl.BOOL:
					if (data) gl.uniform1iv(location, data);
					else gl.uniform1i(location, value === true ? 1 : Number(value) || 0);

					break;
				case gl.FLOAT_MAT3:
					gl.uniformMatrix3fv(location, false, data);

					break;
				case gl.FLOAT_MAT4:
					gl.uniformMatrix4fv(location, false, data);

					break;
				case gl.SAMPLER_2D:
				case gl.SAMPLER_2D_SHADOW:
					put(units.Next, gl.TEXTURE_2D, value ? value.Handle : null);

					if (value && value.Sampler || bound.Units[units.Next] && bound.Units[units.Next].Sampler)
						gl.bindSampler(units.Next, value && value.Sampler ? value.Sampler : null);

					sampled(info, location, units.Next);

					units.Next++;

					break;
				case gl.SAMPLER_3D:
					put(units.Next, gl.TEXTURE_3D, value ? value.Handle : null);

					sampled(info, location, units.Next);

					units.Next++;

					break;
				case gl.SAMPLER_CUBE:
					put(units.Next, gl.TEXTURE_CUBE_MAP, value ? value.Handle : null);

					sampled(info, location, units.Next);

					units.Next++;

					break;
				/* The layers of one texture (SceneTextures.Array: the tiles of the materials of a ground). */
				case gl.SAMPLER_2D_ARRAY:
					put(units.Next, gl.TEXTURE_2D_ARRAY, value ? value.Handle : null);

					sampled(info, location, units.Next);

					units.Next++;

					break;
				default:
					break;
			}
		}

		renderer = {
			GL: gl,
			Canvas: canvas,
			Width: canvas.width,
			Height: canvas.height,
			Ratio: 1,
			Lost: false,

			/*
			 * Texts of its shaders put in place of others in each it compiles ({text: what goes in its place}), set before its
			 * programs are made: the light of the sky of a graph (Scene, shader/sky-light) in place of SkyLight of Chunks.
			 */
			Replaces: {},

			Program: function (vertex, fragment, behind) {
				/* By the text it is made of, what Replaces put in it too: another light of the sky (a graph given anew) is another program. */
				var key = replaced(vertex) + '\n--\n' + replaced(fragment);
				var program = programs[key];
				var handle;

				if (program)
					return program;

				handle = gl.createProgram();

				gl.attachShader(handle, compile(gl.VERTEX_SHADER, vertex));
				gl.attachShader(handle, compile(gl.FRAGMENT_SHADER, fragment));

				Object.keys(self.Locations).forEach(function (name) {
					gl.bindAttribLocation(handle, self.Locations[name], name);
				});

				gl.linkProgram(handle);

				/* Outputs: how many colors it writes (its last layout(location = n) out, plus one); into a target of more, the rest are left as they were. */
				program = {Handle: handle, Uniforms: {}, Settled: false, Behind: !!behind, Outputs: outputsOf(fragment), Made: Date.now()};

				if (!patient)
					settle(program);

				programs[key] = program;

				return program;
			},

			/*
			 * Whether two shaders compile, asked of the card at once (a program waited for tells it only when drawn): the logs
			 * of the ones that do not, null when both do. For what is made of a graph, checked once before it is drawn.
			 */
			Check: function (vertex, fragment) {
				var logs = [];

				[[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]].forEach(function (pair) {
					var shader = gl.createShader(pair[0]);

					gl.shaderSource(shader, replaced(pair[1]));
					gl.compileShader(shader);

					if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost())
						logs.push(gl.getShaderInfoLog(shader) || '');

					gl.deleteShader(shader);
				});

				return logs.length ? logs.join('\n') : null;
			},

			Ready: function (program) {
				if (program.Settled) return true;

				if (!parallel || gl.getProgramParameter(program.Handle, parallel.COMPLETION_STATUS_KHR)) {
					selfMade = selfMade || !!parallel;

					settle(program);

					return true;
				}

				/*
				 * Not made yet: not waited for. Past its patience (Patience, 10 s) it is waited for here, one at a time, half a second
				 * apart, only where the card makes none by itself (none made so far: it makes a program when it is used or waited
				 * for) or on a canvas shown nowhere (not in the page, of no size, a hidden page). Regression: there what drew it only
				 * once it was made waited for it forever (a globe never came). Regression: those past their patience were waited for
				 * in the frame, all of them at once (Progress asks each), on a card making them by itself too: the page frozen 30 to
				 * 80 s (the ground alone 21 s).
				 */
				if (Date.now() - program.Made < patience || Date.now() - forcedAt < 500 || selfMade && canvas.isConnected && canvas.offsetWidth > 0 && !(typeof document !== 'undefined' && document.hidden)) return false;

				forcedAt = Date.now();

				settle(program);

				return true;
			},

			/* What it drew since it was made: the draws and the triangles of them (each copy of an instanced mesh counted). */
			Counts: function () {
				return {Draws: counts.Draws, Triangles: counts.Triangles};
			},

			Progress: function () {
				var made = {Done: 0, Total: 0, Needed: 0};

				Object.keys(programs).forEach(function (key) {
					var ready = renderer.Ready(programs[key]);

					made.Total++;
					made.Done += ready ? 1 : 0;
					made.Needed += ready || programs[key].Behind ? 0 : 1;
				});

				return made;
			},

			Mesh: function (geometry, mode) {
				return mesh(geometry, mode);
			},

			Lines: function (points, loop) {
				var positions = [];

				points.forEach(function (point) {
					positions.push(point[0], point[1], point[2]);
				});

				return mesh({Positions: positions}, loop ? 'line-loop' : 'line-strip');
			},

			Points: function (positions, extra) {
				var made = mesh({Positions: positions}, 'points');

				if (extra && extra.aColor) {
					gl.bindVertexArray(made.VAO);

					attribute(made, 'aColor', extra.aColor.Size, extra.aColor.Data);

					gl.bindVertexArray(null);

					current.VAO = null;
				}

				return made;
			},

			Texture: function (source, options) {
				var settings = options || {};
				var handle = gl.createTexture();
				var texture = {Handle: handle};
				var slant = settings.Mipmaps ? gl.getExtension('EXT_texture_filter_anisotropic') : null;

				gl.bindTexture(gl.TEXTURE_2D, handle);

				/* Single: one byte a texel (a mask), read as .r; its rows are not padded to four bytes. */
				function single () {
					gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
					gl.texImage2D(gl.TEXTURE_2D, 0, gl.R8, source.Width, source.Height, 0, gl.RED, gl.UNSIGNED_BYTE, source.Data instanceof Uint8Array ? source.Data : new Uint8Array(source.Data));
					gl.pixelStorei(gl.UNPACK_ALIGNMENT, 4);
				}

				if (source && source.Data && settings.Single) single();
				else if (source && source.Data && settings.Float) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, source.Width, source.Height, 0, gl.RGBA, gl.FLOAT, source.Data);
				else if (source && source.Data) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, source.Width, source.Height, 0, gl.RGBA, gl.UNSIGNED_BYTE, source.Data instanceof Uint8Array ? source.Data : new Uint8Array(source.Data));
				else gl.texImage2D(gl.TEXTURE_2D, 0, settings.Srgb ? gl.SRGB8_ALPHA8 : gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);

				if (settings.Mipmaps)
					gl.generateMipmap(gl.TEXTURE_2D);

				/* A picture seen at a slant stays sharp along its length. */
				if (settings.Mipmaps && slant)
					gl.texParameterf(gl.TEXTURE_2D, slant.TEXTURE_MAX_ANISOTROPY_EXT, slantOf(slant));

				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, settings.Repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, settings.Repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, settings.Nearest ? gl.NEAREST : settings.Mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, settings.Nearest ? gl.NEAREST : gl.LINEAR);

				texture.Destroy = function () {
					gl.deleteTexture(handle);

					forget(textures, texture);
				};

				/* Another picture of a canvas or an image into the same texture, as a screen changes. */
				texture.Update = function (picture) {
					gl.bindTexture(gl.TEXTURE_2D, handle);
					gl.texImage2D(gl.TEXTURE_2D, 0, settings.Srgb ? gl.SRGB8_ALPHA8 : gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, picture);

					if (settings.Mipmaps)
						gl.generateMipmap(gl.TEXTURE_2D);

					return texture;
				};

				textures.push(texture);

				return texture;
			},

			/* A block of noise for a uniform sampler3D: size^3 of RGBA bytes, repeating on all sides. */
			Volume: function (size, data) {
				var handle = gl.createTexture();
				var texture = {Handle: handle};

				gl.bindTexture(gl.TEXTURE_3D, handle);
				gl.texImage3D(gl.TEXTURE_3D, 0, gl.RGBA8, size, size, size, 0, gl.RGBA, gl.UNSIGNED_BYTE, data);
				gl.generateMipmap(gl.TEXTURE_3D);
				gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_S, gl.REPEAT);
				gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_T, gl.REPEAT);
				gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_WRAP_R, gl.REPEAT);
				gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
				gl.texParameteri(gl.TEXTURE_3D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

				texture.Destroy = function () {
					gl.deleteTexture(handle);

					forget(textures, texture);
				};

				textures.push(texture);

				return texture;
			},

			/* A cube of six square faces, size pixels each, for a uniform samplerCube: empty until Bake draws it or Write fills it. */
			Cube: function (size) {
				var handle = gl.createTexture();
				var side = Math.max(1, Math.round(size || 256));
				var cube = {Handle: handle, Size: side, Cube: true};
				var face;

				gl.bindTexture(gl.TEXTURE_CUBE_MAP, handle);

				for (face = 0; face < 6; face++)
					gl.texImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, 0, gl.RGBA, side, side, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);

				gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
				gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
				gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
				gl.texParameteri(gl.TEXTURE_CUBE_MAP, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);

				cube.Destroy = function () {
					gl.deleteTexture(handle);

					forget(textures, cube);
				};

				/*
				 * Texels of the CPU into a face (0 to 5, as cubeDirection has them): RGBA bytes of rows from row on, their first row
				 * the one of p.y = -1; with mipmaps, its smaller levels made again (once all is written).
				 */
				cube.Write = function (face, data, row, mipmaps) {
					var rows = Math.round(data.length / 4 / side);

					gl.bindTexture(gl.TEXTURE_CUBE_MAP, handle);
					gl.texSubImage2D(gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, 0, 0, row || 0, side, rows, gl.RGBA, gl.UNSIGNED_BYTE, data instanceof Uint8Array ? data : new Uint8Array(data.buffer || data));

					if (mipmaps)
						gl.generateMipmap(gl.TEXTURE_CUBE_MAP);

					return cube;
				};

				textures.push(cube);

				return cube;
			},

			/*
			 * Draws the six faces of a cube once with a program: its fragment shader takes the direction of each texel
			 * from cubeDirection(uFace, vQuad) (Chunks.Cube), so a surface made of noise is computed once, not at every
			 * frame; with only, that face alone, so a large one takes six frames and stops none; with strip [row, rows], that strip of
			 * the face alone, for one that would still stop a frame. The vertex shader is Shaders.Quad (aPosition of a quad from -1 to 1, vQuad).
			 */
			Bake: function (cube, program, uniforms, only, strip) {
				var target = gl.createFramebuffer();
				var face;
				var values;

				if (!gpuQuad)
					gpuQuad = mesh({Positions: [-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], Indices: [0, 1, 2, 0, 2, 3]});

				current.Target = null;

				gl.bindFramebuffer(gl.FRAMEBUFFER, target);
				gl.viewport(0, 0, cube.Size, cube.Size);

				if (strip) {
					gl.enable(gl.SCISSOR_TEST);
					gl.scissor(0, Math.floor(cube.Size * strip[0] / strip[1]), cube.Size, Math.ceil(cube.Size / strip[1]));
				}

				for (face = only === undefined ? 0 : only; face < (only === undefined ? 6 : only + 1); face++) {
					gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_CUBE_MAP_POSITIVE_X + face, cube.Handle, 0);

					values = Object.assign({}, uniforms || {}, {uFace: face});

					renderer.Draw(gpuQuad, program, values, {Depth: false, DepthWrite: false, Cull: 'none'});
				}

				if (strip)
					gl.disable(gl.SCISSOR_TEST);

				gl.bindFramebuffer(gl.FRAMEBUFFER, null);
				gl.deleteFramebuffer(target);
				gl.bindTexture(gl.TEXTURE_CUBE_MAP, cube.Handle);

				if (only === undefined || only === 5 && (!strip || strip[0] === strip[1] - 1))
					gl.generateMipmap(gl.TEXTURE_CUBE_MAP);

				gl.viewport(0, 0, renderer.Width, renderer.Height);

				return cube;
			},

			/* Textures to draw into: what is drawn between Begin() and End() goes to them, each output of a shader to its own. */
			Target: function (width, height, options) {
				var settings = options || {};
				var count = settings.Colors || 1;
				var frame = gl.createFramebuffer();
				var depth = settings.Depth ? gl.createRenderbuffer() : null;
				var made = {Width: width, Height: height, Textures: [], Depth: null, Count: count, Buffers: count};
				var outputs = [];
				var many = settings.Samples ? gl.createFramebuffer() : null;
				var colors = [];
				var deep = settings.Samples ? gl.createRenderbuffer() : null;
				var i;

				gl.bindFramebuffer(gl.FRAMEBUFFER, frame);

				/* Exact: floats of 32 bits, read as they are (no filter between them): numbers a shader works out, to read back (Read). */
				if (settings.Exact)
					gl.getExtension('EXT_color_buffer_float');

				for (i = 0; i < count; i++) {
					var handle = gl.createTexture();

					gl.bindTexture(gl.TEXTURE_2D, handle);
					gl.texImage2D(gl.TEXTURE_2D, 0, settings.Exact ? gl.RGBA32F : settings.Float ? gl.RGBA16F : gl.RGBA8, width, height, 0, gl.RGBA, settings.Exact || settings.Float ? gl.FLOAT : gl.UNSIGNED_BYTE, null);
					gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, settings.Exact ? gl.NEAREST : settings.Mipmaps ? gl.LINEAR_MIPMAP_LINEAR : gl.LINEAR);
					gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, settings.Exact ? gl.NEAREST : gl.LINEAR);
					gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
					gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
					gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.TEXTURE_2D, handle, 0);

					made.Textures.push({Handle: handle});
					outputs.push(gl.COLOR_ATTACHMENT0 + i);
				}

				gl.drawBuffers(outputs);

				if (depth) {
					gl.bindRenderbuffer(gl.RENDERBUFFER, depth);
					gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, width, height);
					gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, depth);
				}

				if (settings.DepthTexture) {
					made.Depth = {Handle: gl.createTexture()};

					gl.bindTexture(gl.TEXTURE_2D, made.Depth.Handle);
					gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, width, height);
					gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
					gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
					gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
					gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
					gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, made.Depth.Handle, 0);
				}

				/* DepthFrom: the depth texture of another target (of DepthTexture, as large), to draw over what it holds (tested, not written). */
				if (settings.DepthFrom && settings.DepthFrom.Depth)
					gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, settings.DepthFrom.Depth.Handle, 0);

				/* What is drawn with samples goes to buffers of its own (one for each color), and to the textures when it ends. */
				if (many) {
					gl.bindFramebuffer(gl.FRAMEBUFFER, many);

					for (i = 0; i < count; i++) {
						colors.push(gl.createRenderbuffer());

						gl.bindRenderbuffer(gl.RENDERBUFFER, colors[i]);
						gl.renderbufferStorageMultisample(gl.RENDERBUFFER, settings.Samples, settings.Float ? gl.RGBA16F : gl.RGBA8, width, height);
						gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, gl.RENDERBUFFER, colors[i]);
					}

					gl.drawBuffers(outputs);
					gl.bindRenderbuffer(gl.RENDERBUFFER, deep);
					gl.renderbufferStorageMultisample(gl.RENDERBUFFER, settings.Samples, gl.DEPTH_COMPONENT24, width, height);
					gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, deep);
				}

				gl.bindFramebuffer(gl.FRAMEBUFFER, null);

				/* Where its draws go (the buffers of its samples, if it has them), and whether they have a depth (CopyDepth). */
				made.Drawn = many || frame;
				made.Deep = !!(many || depth || settings.DepthTexture || settings.DepthFrom && settings.DepthFrom.Depth);

				made.Begin = function () {
					gl.bindFramebuffer(gl.FRAMEBUFFER, many || frame);
					gl.viewport(0, 0, width, height);

					current.Target = made;

					made.Outputs(count);
				};

				/* How many of its colors the draws write: the first n (the rest left as they are). */
				made.Outputs = function (n) {
					var list = [];
					var k;

					if (made.Buffers === n) return;

					for (k = 0; k < count; k++)
						list.push(k < n ? gl.COLOR_ATTACHMENT0 + k : gl.NONE);

					gl.drawBuffers(list);

					made.Buffers = n;
				};

				/* One of its colors cleared to a value (the others kept). */
				made.ClearColor = function (index, value) {
					gl.clearBufferfv(gl.COLOR, index, value);
				};

				/*
				 * One of its colors (index) read back with no wait of the page: copied into a buffer of the card, told when the card
				 * has it (a fence), callback(error, data): RGBA bytes a texel (Uint8Array), of an Exact target its floats
				 * (Float32Array), row by row from its bottom.
				 */
				made.Read = function (index, callback) {
					var exact = !!settings.Exact;
					var data = exact ? new Float32Array(width * height * 4) : new Uint8Array(width * height * 4);
					var buffer = gl.createBuffer();
					var sync;

					gl.bindFramebuffer(gl.READ_FRAMEBUFFER, frame);
					gl.readBuffer(gl.COLOR_ATTACHMENT0 + (index || 0));
					gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
					gl.bufferData(gl.PIXEL_PACK_BUFFER, data.byteLength, gl.STREAM_READ);
					gl.readPixels(0, 0, width, height, gl.RGBA, exact ? gl.FLOAT : gl.UNSIGNED_BYTE, 0);
					gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
					gl.readBuffer(gl.COLOR_ATTACHMENT0);
					gl.bindFramebuffer(gl.READ_FRAMEBUFFER, current.Target ? current.Target.Drawn : null);

					sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);

					gl.flush();

					function wait () {
						var status = gl.isContextLost() ? gl.WAIT_FAILED : gl.clientWaitSync(sync, 0, 0);

						if (status === gl.TIMEOUT_EXPIRED) {
							setTimeout(wait, 4);

							return;
						}

						gl.deleteSync(sync);

						if (status === gl.WAIT_FAILED) {
							gl.deleteBuffer(buffer);

							callback(new Error('Elemenx Renderer: a target could not be read'));

							return;
						}

						gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
						gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, data);
						gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
						gl.deleteBuffer(buffer);

						callback(null, data);
					}

					setTimeout(wait, 0);
				};

				made.End = function () {
					var k;
					var list;

					if (current.Target === made)
						current.Target = null;

					if (many) {
						gl.bindFramebuffer(gl.READ_FRAMEBUFFER, many);
						gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, frame);

						/* Each color to its texture, one at a time (a blit reads one buffer). */
						for (k = 0; k < count; k++) {
							list = [];

							for (i = 0; i < count; i++)
								list.push(i === k ? gl.COLOR_ATTACHMENT0 + k : gl.NONE);

							gl.readBuffer(gl.COLOR_ATTACHMENT0 + k);
							gl.drawBuffers(list);
							gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
						}

						gl.readBuffer(gl.COLOR_ATTACHMENT0);
						gl.drawBuffers(outputs);
						gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
						gl.bindFramebuffer(gl.READ_FRAMEBUFFER, null);
						gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, null);
					}

					if (settings.Mipmaps) {
						gl.bindTexture(gl.TEXTURE_2D, made.Textures[0].Handle);
						gl.generateMipmap(gl.TEXTURE_2D);
					}

					gl.bindFramebuffer(gl.FRAMEBUFFER, null);
					gl.viewport(0, 0, renderer.Width, renderer.Height);
				};

				/*
				 * Its colors kept, what drew them let go: its depth and the buffers of its samples (a picture baked once, read as a
				 * texture from then on). Regression: the depth of each baked picture of a plant was kept with it, 39 MB of 31.
				 */
				made.KeepColors = function () {
					if (current.Target === made)
						made.End();

					if (depth) {
						gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
						gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, null);
						gl.bindFramebuffer(gl.FRAMEBUFFER, null);
						gl.deleteRenderbuffer(depth);

						depth = null;
					}

					if (many) {
						gl.deleteFramebuffer(many);

						colors.forEach(function (one) {
							gl.deleteRenderbuffer(one);
						});

						gl.deleteRenderbuffer(deep);

						many = null;
						colors = [];
						deep = null;
					}
				};

				made.Destroy = function () {
					made.Textures.forEach(function (texture) {
						gl.deleteTexture(texture.Handle);
					});

					if (made.Depth)
						gl.deleteTexture(made.Depth.Handle);

					if (many) {
						gl.deleteFramebuffer(many);

						colors.forEach(function (one) {
							gl.deleteRenderbuffer(one);
						});

						gl.deleteRenderbuffer(deep);
					}

					if (depth)
						gl.deleteRenderbuffer(depth);

					if (made.Copy) {
						gl.deleteTexture(made.Copy.Handle);
						gl.deleteFramebuffer(made.Copy.Frame);
					}

					gl.deleteFramebuffer(frame);

					forget(textures, made);
				};

				textures.push(made);

				return made;
			},

			Viewport: function (x, y, width, height) {
				gl.viewport(x, y, width, height);
			},

			/*
			 * The depth drawn so far into the target drawn into now, copied into a depth texture of its own (one kept by the
			 * target, as large; its samples resolved), to read in a shader while its depth is drawn again: {Handle}. Null on the
			 * canvas, or of a target of no depth.
			 */
			CopyDepth: function () {
				var target = current.Target;
				var copy;

				if (!target || !target.Deep) return null;

				copy = target.Copy;

				if (!copy) {
					copy = target.Copy = {Handle: gl.createTexture(), Frame: gl.createFramebuffer()};

					gl.bindTexture(gl.TEXTURE_2D, copy.Handle);
					gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, target.Width, target.Height);
					gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
					gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
					gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
					gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
					gl.bindFramebuffer(gl.FRAMEBUFFER, copy.Frame);
					gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, copy.Handle, 0);
					gl.drawBuffers([gl.NONE]);
					gl.readBuffer(gl.NONE);
				}

				gl.bindFramebuffer(gl.READ_FRAMEBUFFER, target.Drawn);
				gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, copy.Frame);
				gl.blitFramebuffer(0, 0, target.Width, target.Height, 0, 0, target.Width, target.Height, gl.DEPTH_BUFFER_BIT, gl.NEAREST);
				gl.bindFramebuffer(gl.FRAMEBUFFER, target.Drawn);

				return copy;
			},

			/* A depth texture seen from a light: what is drawn between Begin() and End() writes only into it. */
			Shadow: function (size) {
				var side = Math.max(1, Math.round(size || 2048));
				var handle = gl.createTexture();
				var target = gl.createFramebuffer();
				var raw = gl.createSampler();
				var map = {Handle: handle, Size: side, Raw: {Handle: handle, Sampler: raw}};

				gl.samplerParameteri(raw, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
				gl.samplerParameteri(raw, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
				gl.samplerParameteri(raw, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
				gl.samplerParameteri(raw, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
				gl.samplerParameteri(raw, gl.TEXTURE_COMPARE_MODE, gl.NONE);

				gl.bindTexture(gl.TEXTURE_2D, handle);
				gl.texStorage2D(gl.TEXTURE_2D, 1, gl.DEPTH_COMPONENT24, side, side);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE);
				gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL);
				gl.bindTexture(gl.TEXTURE_2D, null);

				gl.bindFramebuffer(gl.FRAMEBUFFER, target);
				gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.TEXTURE_2D, handle, 0);
				gl.drawBuffers([gl.NONE]);
				gl.readBuffer(gl.NONE);
				gl.bindFramebuffer(gl.FRAMEBUFFER, null);

				/* Region [x, y, width, height] in texels: only that part drawn and cleared (a cascade in its quarter); all of it by default. */
				map.Begin = function (region) {
					var part = region || [0, 0, side, side];

					current.Target = null;

					gl.bindFramebuffer(gl.FRAMEBUFFER, target);
					gl.viewport(part[0], part[1], part[2], part[3]);
					gl.depthMask(true);

					current.Write = true;

					gl.enable(gl.SCISSOR_TEST);
					gl.scissor(part[0], part[1], part[2], part[3]);
					gl.clear(gl.DEPTH_BUFFER_BIT);
					gl.enable(gl.POLYGON_OFFSET_FILL);
					gl.polygonOffset(1.5, 3);
				};

				map.End = function () {
					gl.disable(gl.SCISSOR_TEST);
					gl.disable(gl.POLYGON_OFFSET_FILL);
					gl.bindFramebuffer(gl.FRAMEBUFFER, null);
					gl.viewport(0, 0, renderer.Width, renderer.Height);
				};

				map.Destroy = function () {
					gl.deleteFramebuffer(target);
					gl.deleteTexture(handle);

					forget(textures, map);
				};

				textures.push(map);

				return map;
			},

			Resize: function (width, height, ratio) {
				var scale = ratio || settings.Ratio || 1;
				var w = Math.max(1, Math.round(width * scale));
				var h = Math.max(1, Math.round(height * scale));

				if (canvas.width !== w)
					canvas.width = w;

				if (canvas.height !== h)
					canvas.height = h;

				renderer.Width = w;
				renderer.Height = h;
				renderer.Ratio = scale;

				gl.viewport(0, 0, w, h);
			},

			/* Which way the front of a triangle goes round: clockwise for a world drawn as a mirror shows it (its turn is the other way). */
			Winding: function (clockwise) {
				gl.frontFace(clockwise ? gl.CW : gl.CCW);
			},

			/* The part of the depth buffer what is drawn next lays its depth in (0 to 1); none given: all of it. */
			DepthRange: function (near, far) {
				gl.depthRange(near === undefined ? 0 : near, far === undefined ? 1 : far);
			},

			/*
			 * Arrays (and typed arrays) of uniforms the caller will not change in their place till the next Hold, the common ones of
			 * a frame: given again, the very same, they are not read again. Those of the Hold before are let go.
			 */
			/*
			 * A set of values many draws share (the camera, the light, the shadows of a pass): draws given values made of it
			 * (Object.create(values) and their own) set what it holds on a program once, then only their own. Marked again after
			 * any change of it; it returns it.
			 */
			Shared: function (values) {
				shares.set(values, ++shareMark);

				return values;
			},

			Hold: function (values) {
				held = new WeakSet();

				(values || []).forEach(function (value) {
					if (value && typeof value === 'object' && typeof value.length === 'number')
						held.add(value);
				});
			},

			/* colorOnly: the depth kept (a target that draws over the depth of another). */
			Clear: function (color, colorOnly) {
				var value = color || [0, 0, 0, 1];
				var k;


				gl.clearColor(value[0], value[1], value[2], value[3] === undefined ? 1 : value[3]);

				if (colorOnly) {
					gl.clear(gl.COLOR_BUFFER_BIT);

					return;
				}

				gl.depthMask(true);

				current.Write = true;

				/* A target of more colors: the first takes the color, the others nought (nothing written there yet). */
				if (current.Target && current.Target.Count > 1) {
					current.Target.Outputs(1);

					gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

					current.Target.Outputs(current.Target.Count);

					for (k = 1; k < current.Target.Count; k++)
						gl.clearBufferfv(gl.COLOR, k, [0, 0, 0, 0]);

					return;
				}

				gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
			},

			Draw: function (made, program, uniforms, options) {
				var draw = options || {};
				var units = {Next: 0};
				var name = draw.Mode || made.Mode;
				var mode = modes.hasOwnProperty(name) ? modes[name] : gl.TRIANGLES;
				var instances = draw.Instances === undefined ? made.Instances : draw.Instances;
				var list;
				var value;
				var blend = draw.Blend === 'add' || draw.Blend === 'over' || draw.Blend === 'alpha' || draw.Blend === 'veil' || draw.Blend === 'premultiplied' ? draw.Blend : '';
				var cull = draw.Cull === 'none' || draw.Cull === false ? '' : draw.Cull === 'front' ? 'front' : 'back';
				var shared;
				var mark;
				var i;

				if (renderer.Lost) return;

				settle(program);

				/* The state of the context is set only where it differs from what the draw before left. */
				if (current.Program !== program.Handle) {
					gl.useProgram(program.Handle);

					current.Program = program.Handle;
				}

				/* Into a target of more colors: as many as the program writes, the rest left as they were. */
				if (current.Target && current.Target.Count > 1)
					current.Target.Outputs(Math.min(current.Target.Count, program.Outputs));

				/*
				 * The uniforms of the program, not all that was given: a set of them is shared by many programs. Of values over a
				 * set Shared marked (made of it: Object.create), once that set is on the program only those of the draw itself.
				 */
				shared = uniforms ? Object.getPrototypeOf(uniforms) : null;
				mark = shared ? shares.get(shared) : undefined;

				if (mark !== undefined && program.Shared === shared && program.SharedMark === mark) {
					own(program, uniforms, shared, units);
				}
				else {
					list = uniforms ? program.List : [];

					for (i = 0; i < list.length; i++) {
						value = uniforms[list[i].Name];

						if (value !== undefined && value !== null) uniform(list[i], value, units);
						else if (list[i].Sampler) uniform(list[i], blank(list[i].Type), units);
					}

					program.Shared = mark === undefined ? null : shared;
					program.SharedMark = mark;
					program.Over = mark === undefined ? null : overOf(uniforms, shared, program);
				}

				if (current.Depth !== (draw.Depth !== false)) {
					current.Depth = draw.Depth !== false;

					if (current.Depth) gl.enable(gl.DEPTH_TEST);
					else gl.disable(gl.DEPTH_TEST);
				}

				/* Depth 'lequal': what is drawn again over the very same surface passes where it stands. */
				if (current.Func !== (draw.Depth === 'lequal')) {
					current.Func = draw.Depth === 'lequal';

					gl.depthFunc(current.Func ? gl.LEQUAL : gl.LESS);
				}

				if (current.Write !== (draw.DepthWrite !== false)) {
					current.Write = draw.DepthWrite !== false;

					gl.depthMask(current.Write);
				}

				/* What adds light leaves the alpha alone, and so does over: there it holds marks of what lies under. */
				if (current.Blend !== blend) {
					current.Blend = blend;

					if (blend) gl.enable(gl.BLEND);
					else gl.disable(gl.BLEND);

					if (blend === 'add') gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE, gl.ZERO, gl.ONE);
					else if (blend === 'over') gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
					else if (blend === 'alpha') gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
					/* veil: its color over what is behind, and the alpha of what is behind (how glossy it is) gone as far as it covers it. */
					else if (blend === 'veil') gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE_MINUS_SRC_ALPHA);
					/* premultiplied: what glows (rgb) over what is behind, dimmed as far as it hides it (alpha), the alpha behind kept. */
					else if (blend === 'premultiplied') gl.blendFuncSeparate(gl.ONE, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
				}

				if (current.Cull !== cull) {
					current.Cull = cull;

					if (cull) gl.enable(gl.CULL_FACE);
					else gl.disable(gl.CULL_FACE);

					if (cull)
						gl.cullFace(cull === 'front' ? gl.FRONT : gl.BACK);
				}

				/* Its mesh bound only when another was: what makes or changes a mesh binds its own and lets it go (current.VAO null). */
				if (current.VAO !== made.VAO) {
					gl.bindVertexArray(made.VAO);

					current.VAO = made.VAO;
				}

				counts.Draws++;

				if (mode === gl.TRIANGLES)
					counts.Triangles += Math.floor(made.Count / 3) * (instances || 1);

				if (made.Indexed && instances) gl.drawElementsInstanced(mode, made.Count, made.IndexType, 0, instances);
				else if (made.Indexed) gl.drawElements(mode, made.Count, made.IndexType, 0);
				else if (instances) gl.drawArraysInstanced(mode, 0, made.Count, instances);
				else gl.drawArrays(mode, 0, made.Count);
			},

			Destroy: function () {
				var pending = [];

				meshes.slice().forEach(function (each) {
					each.Destroy();
				});

				textures.slice().forEach(function (each) {
					each.Destroy();
				});

				/*
				 * A program the card is still making is let go once it is made. Regression: deleted while being made (a scene left
				 * while it loaded, all its programs asked for at once), the browser told GL_INVALID_VALUE for each when it ended.
				 */
				Object.keys(programs).forEach(function (key) {
					var handle = programs[key].Handle;

					if (parallel && !programs[key].Settled && !gl.isContextLost() && !gl.getProgramParameter(handle, parallel.COMPLETION_STATUS_KHR)) pending.push(handle);
					else gl.deleteProgram(handle);
				});

				if (pending.length)
					letGo(pending, 0, function () {
						if (lose)
							self.Later(lose);
					});

				Object.keys(shaders).forEach(function (key) {
					gl.deleteShader(shaders[key]);
				});

				programs = {};
				shaders = {};

				canvas.removeEventListener('webglcontextlost', lost);
				canvas.removeEventListener('webglcontextrestored', restored);

				/*
				 * Regression: the context itself is given back, not when the canvas is collected. A browser keeps some 16 of
				 * them; a page that made and dropped many scenes (the catalogue: 30) had the browser lose the oldest, living ones,
				 * and then give no more. But not at once: giving it back waits for the card to finish all it was given (a page
				 * held up for most of a minute as scenes left the view, tests timed out letting theirs go). Kept with those let
				 * go, given back the oldest first only when the page has more than MostContexts (Release).
				 */
				var lose = gl.getExtension('WEBGL_lose_context');

				self.Contexts.Live = Math.max(0, self.Contexts.Live - 1);

				if (lose)
					self.Contexts.Released.push(lose);

				if (lose && !pending.length)
					self.Later(lose);

				self.Release(0);
			}
		};

		/* The programs still being made when it was let go: deleted as each is made (a minute at most), a few times a second. */
		function letGo (handles, tries, done) {
			window.setTimeout(function () {
				var left = handles.filter(function (handle) {
					if (!gl.isContextLost() && tries < 240 && !gl.getProgramParameter(handle, parallel.COMPLETION_STATUS_KHR)) return true;

					if (!gl.isContextLost())
						gl.deleteProgram(handle);

					return false;
				});

				if (left.length) letGo(left, tries + 1, done);
				else done();
			}, 250);
		}

		function lost (event) {
			event.preventDefault();

			renderer.Lost = true;
		}

		/* A context given back has none of the old programs nor buffers: the owner makes its own again. */
		function restored () {
			programs = {};
			shaders = {};
			meshes = [];
			textures = [];
			gpuQuad = null;
			blanks = {};
			current = {};
			bound.Unit = 0;
			bound.Units = [];
			renderer.Lost = false;

			if (settings.Restored)
				settings.Restored(renderer);
		}

		canvas.addEventListener('webglcontextlost', lost);
		canvas.addEventListener('webglcontextrestored', restored);

		return renderer;
	}
});
