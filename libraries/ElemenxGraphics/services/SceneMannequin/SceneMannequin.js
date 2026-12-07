/*
 * SceneMannequin: a person made wholly of code, as detailed as a model of a file, and the base a generator of characters
 * builds on: its proportions are numbers, its skin a surface of them, its skeleton the bones Mixamo names, its clips made of
 * poses. It gives an asset as Gltf reads one, so a Scene draws it, skins it and plays its clips as any model of a file.
 * - Options(options): the person: Height (metres, 1.78), Build (0 slim to 1 heavy, 0.5), Muscle (0 to 1, 0.5), Sex (0 a
 *   man to 1 a woman, 0), Head, Legs, Shoulders, Hips (scales round 1), Detail (the size of the cells of its skin, metres,
 *   0.006: finer is more triangles), Color (of its skin, '#c9b9a6'), Eyes (the color of the irises, '#4a5a6a'), Hair
 *   (short, bob or none; a man short, a woman a bob) and HairColor ('#3a2a1e').
 * - Skeleton(options): its bones in their rest (standing as a T): [{Name (mixamorig:...), Parent (index, -1), At [x, y, z]
 *   (in the world, metres, facing +Z, its left side +X)}].
 * - Shapes(options, bones): what its body is made of: [{Kind (cone: a round cone From To, R1 R2; ball: At, R; ellipsoid: At,
 *   Radii; box: At, Half, Round), Bone (its index), Blend (how softly it melts into the rest), Cut (true: taken away),
 *   Limb (LeftArm, RightArm, LeftLeg, RightLeg; none: the trunk): a limb melts into the trunk, not into another limb; Melt
 *   (how softly it melts, when not as Blend, which is also how far its bone weighs)}]. A loft: From, To, Radii of its slices
 *   round it, T (the part of its length they span), Range (the part of it drawn). A plate (an ear): At, A, B (its plane),
 *   N (its normal), Outline, Low, High (along N), Round.
 * - Distance(shapes, point): how far a point is out of the body (under 0 in it), and Near(shapes, point): the shapes near it
 *   with their own distances, for the weights of the skin.
 * - Asset(options): {Nodes, Meshes, Materials, Images, Skins, Animations, Motions, Scene}: the person as Gltf gives one, its
 *   skin a mesh of the surface of its shapes (surface nets over a grid fine only near it), its eyes balls of their own, each
 *   corner skinned to the 4 bones nearest by the shapes it is of; Clips(bones) its clips.
 * - Clips(bones, options): the clips of a person ([{Name, Length, Channels}]): its gaits (Gaits: idle, walk, jog, sprint,
 *   walk-back, run-back, strafe-left, strafe-right, strafe-left-run, strafe-right-run, crouch, crouch-walk, jump,
 *   jump-forward, stairs-up, stairs-down: the walk with the feet lifted higher, its steps fitted to the stairs by the feet
 *   of a Scene) and its poses (Poses: t-pose, attention, lie-front, lie-back, lie-left, lie-right, crawl, aim-hip,
 *   aim-shoulder, aim-bow, sit (on a seat), sit-ground (on the ground, knees up), drive, hang, pull-up,
 *   swim-breaststroke, swim-crawl, swim-back), each of its graph (a pose: Pose 1, every bone of its keys). An arm is
 *   lowered (z), then swung (x), then turned (y): a swing of an arm held out level only twists it (regression: the arms of
 *   aim-shoulder went up over the head). Pose(bones, pose) the turns of the bones of a pose. Actions: clips of graphs of actions
 *   (float, fall, land, hit, stagger, die, reload, punch, attack, sword-slash, sword-thrust, block, interact, pick-up,
 *   vault, cast, enter-car, climb-step, climb-ladder, canopy-in), not of Clips: SceneModels lays them on a skeleton when
 *   first played; a graph's Loop 0 plays once, Hold 1 keeps its last pose, Upper 1 is of the arms (played on the legs
 *   that go, a layer of a Scene).
 * - Gait(bones, graph, options): a clip of a graph of a gait (blueprints/animation/<name> of the library by its name, an
 *   Application's of that name in its place, or a graph given): its legs of the path of the feet (GaitPose: a foot on the
 *   ground is a point of it, so it never slides; two bones reach the ankle), the rest of the body of the keys of the graph,
 *   its stride what the feet travel, fitted to the legs of the person (LegOf). Its numbers and keys were set beside clips
 *   of Mixamo (their files are not in the library): within degrees of them. Source(graph, options): a clip of a graph as
 *   Fbx.Parse reads a file (Bones, Length, Curves; Stride, Leg), what SceneModels.Retarget lays on another skeleton.
 * - Define(name, options): a model of SceneModels of that name, made when it is first asked for (Load), as a file is.
 * SceneModels has the model mannequin of it (Options of none). The same functions run in Node: they read no page.
 */
Elemenx.Service('SceneMannequin', {
	$Meta: {
		Description: 'A person made wholly of code, as detailed as a model of a file: its skin, its skeleton of Mixamo and its clips.',
		Methods: ['Options(options)', 'Skeleton(options)', 'Shapes(options, bones)', 'BodyData(options)', 'BodyPlace(profiles, options, point)', 'Lofts(profiles, options, bones)', 'LoftRadius(shape, t, angle)', 'LoftFlat(shape)', 'OutlineDistance(outline, point)', 'ReliefAt(relief, point)', 'FingerProfile(stations, length, reach)', 'Hair(options, bones, shapes)', 'HairCards(options, bones, shapes)', 'HairPicture(color)', 'Distance(shapes, point)', 'Near(shapes, point)', 'Asset(options)', 'Clips(bones, options)', 'Gait(bones, graph, options)', 'Source(graph, options)', 'Pose(bones, pose)', 'Define(name, options)']
	},

	Options: function (options) {
		var given = options || {};

		function number (key, fallback, low, high) {
			var value = given[key] === undefined || given[key] === null || given[key] === '' || isNaN(Number(given[key])) ? fallback : Number(given[key]);

			return Math.max(low, Math.min(high, value));
		}

		return {
			Height: number('Height', 1.78, 0.5, 2.6),
			Build: number('Build', 0.5, 0, 1),
			Muscle: number('Muscle', 0.5, 0, 1),
			Sex: number('Sex', 0, 0, 1),
			Head: number('Head', 1, 0.8, 1.25),
			Legs: number('Legs', 1, 0.85, 1.15),
			Shoulders: number('Shoulders', 1, 0.8, 1.2),
			Hips: number('Hips', 1, 0.8, 1.25),
			Detail: number('Detail', 0.008, 0.003, 0.03),
			Color: given.Color || '#c9b9a6',
			Eyes: given.Eyes || '#4a5a6a',
			/* Its hair: short, bob (to the chin) or none; a man short, a woman a bob, unless told. */
			Hair: ['short', 'bob', 'none'].indexOf(given.Hair) >= 0 ? given.Hair : number('Sex', 0, 0, 1) >= 0.5 ? 'bob' : 'short',
			HairColor: given.HairColor || '#3a2a1e'
		};
	},

	/* The names of its bones, as Mixamo names them. */
	Prefix: 'mixamorig:',

	/* The passes of smoothing of a skin (Meshes.Smooth). */
	SmoothPasses: 4,

	Skeleton: function (options) {
		var o = this.Options(options);
		var h = o.Height;
		var legs = o.Legs;
		var profiles = this.BodyData(o);
		/*
		 * The joints of the shoulders as far apart as the reference has them (its Marks): set by hand, 2.7 cm wider each side
		 * than a real body, the arms stood out of the trunk with a gap at the armpit.
		 */
		var shoulder = (profiles && profiles.Marks.Shoulder ? profiles.Marks.Shoulder[0] : 0.105 - o.Sex * 0.01) * o.Shoulders;
		/* The hip joints as far apart as a real body has them (the profiles of BodyData; 0.063 of the height for a man). */
		var hip = (profiles ? profiles.Marks.HipX : 0.05 + o.Sex * 0.008) * o.Hips;
		var bones = [];
		var self = this;
		var prefix = this.Prefix;

		function add (name, parent, at) {
			bones.push({Name: prefix + name, Parent: parent, At: [at[0] * h, at[1] * h, at[2] * h]});

			return bones.length - 1;
		}

		/*
		 * The joints of the legs where a person has them: the hip at 0.53 of the height, the knee at 0.285, the ankle at
		 * 0.046 (the thigh as long as the shank); the hips a little over the hip joints. The chest, the neck and the head stand
		 * of base, where they were before the hips came up (regression: the hip joint at 0.5, a thigh shorter than the shank,
		 * a run of bent knees). The joints of the hips and the knees where the reference has them (its Marks): at 0.53, the
		 * trunk measured over joints at 0.545 (a woman) hung 2.5 cm low, its buttocks over the backs of the thighs. The hips
		 * (the root) stay where they were: the clips of the graphs move them by metres (down to the ground, lying).
		 */
		var base = 0.5 * legs + 0.03;
		var marks = profiles ? profiles.Marks : {};
		var top = 0.53 * legs + 0.035;
		var joint = (marks.Hip || 0.53) * legs;
		var hips = add('Hips', -1, [0, top, 0]);
		var spine = add('Spine', hips, [0, top + 0.05, 0.004]);
		var spine1 = add('Spine1', spine, [0, base + 0.14, 0.006]);
		var spine2 = add('Spine2', spine1, [0, base + 0.2, 0.004]);
		var neck = add('Neck', spine2, [0, base + 0.3, -0.004]);
		var head = add('Head', neck, [0, base + 0.345, 0.004]);

		add('HeadTop_End', head, [0, base + 0.345 + 0.125 * o.Head, 0.004]);

		/* The eyes where the face of the profiles has them. */
		var eye = profiles ? self.BodyPlace(profiles, o, profiles.Marks.Eye).map(function (v) {
			return v / h;
		}) : [0.0185 * o.Head, base + 0.403 + (o.Head - 1) * 0.06, 0.042 * o.Head];

		add('LeftEye', head, [Math.abs(eye[0]), eye[1], eye[2]]);
		add('RightEye', head, [-Math.abs(eye[0]), eye[1], eye[2]]);
		add('Jaw', head, [0, base + 0.37, 0.012]);

		[['Left', 1], ['Right', -1]].forEach(function (side) {
			var s = side[1];
			var name = side[0];
			var clavicle = add(name + 'Shoulder', spine2, [s * 0.022, base + 0.282, 0.002]);
			var arm = add(name + 'Arm', clavicle, [s * shoulder, base + 0.287, -0.004]);
			var fore = add(name + 'ForeArm', arm, [s * (shoulder + 0.172), base + 0.287, -0.006]);
			var wrist = shoulder + 0.172 + 0.146;
			var hand = add(name + 'Hand', fore, [s * wrist, base + 0.287, -0.004]);

			/* The fingers: three bones and an end each, from the knuckles of the palm; the thumb from its root at the wrist. */
			[['Thumb', 0.012, 0.018, [0.022, 0.016, 0.012], -0.006], ['Index', 0.054, 0.0135, [0.024, 0.015, 0.011], 0], ['Middle', 0.056, 0.0035, [0.027, 0.017, 0.012], 0.001], ['Ring', 0.054, -0.0065, [0.025, 0.016, 0.011], 0], ['Pinky', 0.049, -0.0155, [0.019, 0.012, 0.01], -0.001]].forEach(function (finger) {
				var x = wrist + finger[1];
				var z = finger[2];
				var parent = hand;
				var thumb = finger[0] === 'Thumb';
				var y = base + 0.287 + finger[4];
				var real = profiles && profiles.HandBones ? profiles.HandBones[['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].indexOf(finger[0])] : null;
				var k;

				for (k = 0; k < 4; k++) {
					/*
					 * Of a real hand (HandBones: its joints in its frame, x along it, y to its back, z to its thumb), else as
					 * set here. Regression: set here, the palm was narrow and the fingers parallel, the thumb short.
					 */
					var at = real ? [s * (wrist + real[k][0]), base + 0.287 + real[k][1], -0.004 + real[k][2]] : [s * x, y, z];

					parent = add(name + 'Hand' + finger[0] + (k + 1), parent, at);

					/* The thumb goes forward and out, the others along the arm. */
					if (thumb) {
						x += (finger[3][k] || 0.008) * 0.72;
						z += (finger[3][k] || 0.008) * 0.62;
						y -= (finger[3][k] || 0.008) * 0.15;
					}
					else {
						x += finger[3][k] || 0.009;
					}
				}
			});

			var thigh = add(name + 'UpLeg', hips, [s * hip, joint, 0.002]);
			var knee = add(name + 'Leg', thigh, [s * (hip - 0.004), (marks.Knee ? marks.Knee[1] : 0.285) * legs, 0.006]);
			var ankle = add(name + 'Foot', knee, [s * (hip - 0.008), 0.046, -0.006]);
			var toe = add(name + 'ToeBase', ankle, [s * (hip - 0.006), 0.014, 0.074]);

			add(name + 'Toe_End', toe, [s * (hip - 0.004), 0.012, 0.108]);

			return thigh;
		});

		return bones;
	},

	/*
	 * The profiles of a real body for options (resources/models/mannequin-body: lofts measured of the MakeHuman body, a man
	 * and a woman, mixed by Sex): {Marks, Trunk, Head, Thigh, Shin, UpperArm, ForeArm}; null when the library has none.
	 */
	BodyData: function (options) {
		var o = this.Options(options);
		var data = Elemenx.Resources('Data', 'ElemenxGraphics/models/mannequin-body');
		var key = [o.Sex, o.Build, o.Muscle].join('|');

		if (!data || !data.Variants || !data.Variants.male) return null;

		this.BodyMixed = this.BodyMixed && this.BodyMixed.Data === data ? this.BodyMixed : {Data: data, Of: {}};

		if (this.BodyMixed.Of[key])
			return this.BodyMixed.Of[key];

		function mix (a, b, t) {
			if (typeof a === 'number') return a + (b - a) * t;

			/* Lists of other lengths (the outlines of the ears): the nearer one. */
			if (Array.isArray(a) && (!Array.isArray(b) || a.length !== b.length)) return t < 0.5 ? a : b;

			if (Array.isArray(a))
				return a.map(function (one, i) {
					return mix(one, b[i], t);
				});

			if (a && typeof a === 'object')
				return Object.keys(a).reduce(function (all, k) {
					all[k] = mix(a[k], b[k], t);

					return all;
				}, {});

			return a;
		}

		/*
		 * Of a build and a muscle (Build: weight, Muscle; 0.5 the average): the radii of its parts times the factors of the
		 * bodies measured round them (Shapes, coarse: 8 slices of 12 angles, "<muscle>-<weight>" of 0, 1, 2), mixed as both are.
		 */
		function shaped (variant) {
			var m = Math.max(0, Math.min(2, o.Muscle * 2));
			var w = Math.max(0, Math.min(2, o.Build * 2));
			var m0 = Math.min(1, Math.floor(m));
			var w0 = Math.min(1, Math.floor(w));
			var out;

			if (!variant.Shapes || Math.abs(m - 1) < 1e-6 && Math.abs(w - 1) < 1e-6) return variant;

			function grid (mi, wi, part) {
				var one = mi === 1 && wi === 1 ? null : variant.Shapes[mi + '-' + wi];

				return one && one[part] ? one[part] : null;
			}

			function factor (part, si, aj) {
				var sum = 0;

				[[m0, w0, (1 - (m - m0)) * (1 - (w - w0))], [m0 + 1, w0, (m - m0) * (1 - (w - w0))], [m0, w0 + 1, (1 - (m - m0)) * (w - w0)], [m0 + 1, w0 + 1, (m - m0) * (w - w0)]].forEach(function (corner) {
					var rows = grid(corner[0], corner[1], part);
					var value = 1;

					if (rows) {
						var i = Math.min(rows.length - 2, Math.floor(si));
						var j = Math.floor(aj) % rows[0].length;
						var j2 = (j + 1) % rows[0].length;
						var f = si - i;
						var g = aj - Math.floor(aj);

						value = ((rows[i][j] * (1 - g) + rows[i][j2] * g) * (1 - f) + (rows[i + 1][j] * (1 - g) + rows[i + 1][j2] * g) * f) / 1000;
					}

					sum += corner[2] * value;
				});

				return sum;
			}

			out = Object.assign({}, variant);

			Object.keys(variant.Shapes[Object.keys(variant.Shapes)[0]]).forEach(function (part) {
				var radii = variant[part].Radii;

				out[part] = Object.assign({}, variant[part], {Radii: radii.map(function (row, k) {
					return row.map(function (r, a) {
						return r * factor(part, k / Math.max(1, radii.length - 1) * 7, a / row.length * 12);
					});
				})});
			});

			return out;
		}

		this.BodyMixed.Of[key] = o.Sex > 0 && data.Variants.female ? mix(shaped(data.Variants.male), shaped(data.Variants.female), o.Sex) : shaped(data.Variants.male);

		return this.BodyMixed.Of[key];
	},

	/*
	 * Where a point of the reference body (fractions of its height) stands on this skeleton, metres: up from its hip joints
	 * to the top of its head as the skeleton has them, its depth by the hip joints.
	 */
	BodyPlace: function (profiles, options, point) {
		var o = this.Options(options);
		var marks = profiles.Marks;
		var hip = marks.Hip * o.Legs;
		var top = 0.5 * o.Legs + 0.03 + 0.345 + 0.125 * o.Head;

		return [point[0] * o.Height, (hip + (point[1] - marks.Hip) * (top - hip) / (1 - marks.Hip)) * o.Height, (point[2] - marks.HipZ + 0.002) * o.Height];
	},

	/* The lofts of a body: its trunk cut at the joints of its spine (a bone each), its head, its arms and its legs. */
	Lofts: function (profiles, options, bones) {
		var self = this;
		var o = this.Options(options);
		var h = o.Height;
		var lofts = [];

		function at (name) {
			return bones[self.Find(bones, name)].At;
		}

		/* Its sections turned by ref (forward, +Z; the back of the hand for a hand), as they were measured. */
		function loft (part, from, to, range, name, blend, mirror, ref) {
			var d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
			var length = Math.hypot(d[0], d[1], d[2]) || 1e-9;
			var u = [d[0] / length, d[1] / length, d[2] / length];
			var r = ref || [0, 0, 1];
			var along = u[0] * r[0] + u[1] * r[1] + u[2] * r[2];
			var f = [r[0] - u[0] * along, r[1] - u[1] * along, r[2] - u[2] * along];
			var fl = Math.hypot(f[0], f[1], f[2]) || 1e-9;
			var most = 0;

			f = [f[0] / fl, f[1] / fl, f[2] / fl];

			part.Radii.forEach(function (row) {
				row.forEach(function (r) {
					most = Math.max(most, r);
				});
			});

			lofts.push({Kind: 'loft', From: from, To: to, Length: length, U: u, F: f, S: [u[1] * f[2] - u[2] * f[1], u[2] * f[0] - u[0] * f[2], u[0] * f[1] - u[1] * f[0]], Radii: part.Radii, T: part.T, Range: range, Mirror: !!mirror, Unit: h / 10000, Most: most * h / 10000, Bone: self.Find(bones, name), Blend: blend * h});
		}

		/* The trunk and the neck: one profile, a piece of it for each bone of the spine, from the crotch to the skull. */
		var from = this.BodyPlace(profiles, o, profiles.Trunk.From);
		var to = this.BodyPlace(profiles, o, profiles.Trunk.To);
		var cuts = ['Spine', 'Spine1', 'Spine2', 'Neck', 'Head'].map(function (name) {
			return Math.max(0, Math.min(1, (at(name)[1] - from[1]) / (to[1] - from[1])));
		});
		var names = ['Hips', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'];

		names.forEach(function (name, i) {
			var low = i ? cuts[i - 1] : 0;
			var high = i < cuts.length ? cuts[i] : 1;

			/* Pieces of one profile meet as they are (Melt): melted, each joint of the spine was a ring round the trunk. */
			if (high > low) {
				loft(profiles.Trunk, from, to, [Math.max(0, low - 0.01), Math.min(1, high + 0.01)], name, 0.012, false);

				lofts[lofts.length - 1].Melt = 0.0005 * h;
			}
		});

		/* The head a skin of its own, finer (Face): its neck goes into the neck of the trunk. */
		loft(profiles.Head, this.BodyPlace(profiles, o, profiles.Head.From), this.BodyPlace(profiles, o, profiles.Head.To), [0, 1], 'Head', 0.012, false);

		lofts[lofts.length - 1].Face = true;

		/* The ears: plates of the outline measured, from inside the skull to their rims, of the head and its skin. */
		if (profiles.Ear) {
			var ear = profiles.Ear;
			var place = this.BodyPlace(profiles, o, ear.At);
			var outline = ear.Outline.map(function (point) {
				return [point[0] * h / 10000, point[1] * h / 10000];
			});
			var reach = 0;

			outline.forEach(function (point) {
				reach = Math.max(reach, Math.hypot(point[0], point[1]));
			});

			/* Its relief in metres (the grid of its plane measured), if it has one. */
			var unit = h / 10000;
			var scaled = function (grid) {
				return grid.map(function (col) {
					return col.map(function (v) {
						return v * unit;
					});
				});
			};
			var relief = ear.Relief ? {Cell: ear.Relief.Cell * h, Origin: [ear.Relief.Origin[0] * h, ear.Relief.Origin[1] * h], Size: ear.Relief.Size, Edge: scaled(ear.Relief.Edge), Front: scaled(ear.Relief.Front), Back: scaled(ear.Relief.Back)} : null;
			if (relief)
				reach = Math.max(reach, Math.hypot(relief.Origin[0], relief.Origin[1]), Math.hypot(relief.Origin[0] + relief.Size[0] * relief.Cell, relief.Origin[1] + relief.Size[1] * relief.Cell));

			[1, -1].forEach(function (s) {
				var flip = function (v) {
					return [v[0] * s, v[1], v[2]];
				};

				lofts.push({Kind: 'plate', At: [place[0] * s, place[1], place[2]], A: flip(ear.A), B: flip(ear.B), N: flip(ear.Normal), Outline: outline, Relief: relief, Low: -0.018 * h / 1.78, High: Math.max(0.003, ear.Thick * h / 2), Round: 0.002 * h / 1.78, Reach: reach + 0.02 * h / 1.78, Bone: self.Find(bones, 'Head'), Blend: 0.006 * h, Melt: 0.0015 * h, Face: true});
			});
		}

		/* The limbs along their own bones, the right of the left mirrored. */
		['Left', 'Right'].forEach(function (n) {
			var mirror = n === 'Right';

			[['Thigh', 'UpLeg', 'Leg'], ['Shin', 'Leg', 'Foot'], ['UpperArm', 'Arm', 'ForeArm'], ['ForeArm', 'ForeArm', 'Hand']].forEach(function (one) {
				var part = profiles[one[0]];

				loft(part, at(n + one[1]), at(n + one[2]), part.T, n + one[1], 0.014, mirror);

				/* The shin and the forearm meet the thigh and the arm as they are: melted, the knee and the elbow were a ring. */
				if (one[0] === 'Shin' || one[0] === 'ForeArm')
					lofts[lofts.length - 1].Melt = 0.002 * h;

				/*
				 * The thigh round at its top: its flat top made a groove round the groin where the trunk (measured on the
				 * subdivided body) ends narrower. Melted no wider: a wider melt filled the gap between the thighs.
				 */
				if (one[0] === 'Thigh')
					lofts[lofts.length - 1].Dome = true;

				/*
				 * Of the profiles of a real body the thigh and the trunk are the same skin over the crotch: melted by its
				 * Blend (2.3 cm) they swelled by 6 mm round the hips.
				 */
				if (one[0] === 'Thigh' && profiles.Marks.Knee)
					lofts[lofts.length - 1].Melt = 0.005 * h;

				/*
				 * The upper arm of a real body round at its start, within the trunk: cut flat, the front of the deltoid (out
				 * past the skin of the trunk there) showed its end, a line down the front of the shoulder.
				 */
				if (one[0] === 'UpperArm' && profiles.Marks.Knee)
					lofts[lofts.length - 1].Dome = true;

				/*
				 * The hand a skin of its own: of a real body, the end of the forearm within it, a little thinner, so it meets it
				 * under its skin (Stub). Regression: a round cone there stood out of the flat wrist, a tongue over the palm.
				 */
				if (one[0] === 'ForeArm' && profiles.Marks.Knee) {
					/*
					 * The forearm ends at the wrist, its rim round: to 1.04 of it, cut flat, its end stood over the root of the
					 * palm, a cuff round the wrist.
					 */
					lofts[lofts.length - 1].Range = [part.T[0], 1];
					lofts[lofts.length - 1].Round = 0.004 * h;
					/* And thinner into it from 0.85 of it (4 mm, its stub under it showing as a band; as thick, a cuff): 2.5 mm. */
					lofts[lofts.length - 1].Ease = 0.0025 * h;
					lofts[lofts.length - 1].EaseFrom = 0.85;

					/* To the wrist, its rim round (to 1.04 of it, its flat end stood out of the palm by the thumb, a crease). */
					loft(part, at(n + 'ForeArm'), at(n + 'Hand'), [0.75, 1], n + 'ForeArm', 0.014, mirror);

					lofts[lofts.length - 1].Shrink = 0.002 * h;
					lofts[lofts.length - 1].Round = 0.004 * h;
					lofts[lofts.length - 1].Hand = n;
					lofts[lofts.length - 1].Stub = true;
				}

				/* The shin ends in a dome within the foot (a skin of its own): cut flat, its end showed as a crack over the heel. */
				if (one[0] === 'Shin' && profiles.Foot)
					lofts[lofts.length - 1].Dome = true;

				/* The foot a skin of its own (Foot): the end of the shin within it, a little thinner, so it meets it under its skin. */
				if (one[0] === 'Shin' && profiles.Foot) {
					loft(part, at(n + 'Leg'), at(n + 'Foot'), [0.6, part.T[1]], n + 'Leg', 0.014, mirror);

					lofts[lofts.length - 1].Shrink = 0.0015 * h;
					lofts[lofts.length - 1].Foot = n;
				}
			});

			/* Pieces of one profile, each of its bone, joined as they are (Melt); its shapes of a hand marked. */
			function pieces (part, from, to, names, cuts, blend, hand, foot) {
				var d = [to[0] - from[0], to[1] - from[1], to[2] - from[2]];
				var length = Math.hypot(d[0], d[1], d[2]) || 1e-9;
				var ts = cuts.map(function (point) {
					return ((point[0] - from[0]) * d[0] + (point[1] - from[1]) * d[1] + (point[2] - from[2]) * d[2]) / (length * length);
				});

				names.forEach(function (name, i) {
					var low = i ? ts[i - 1] : part.T[0];
					var high = i < ts.length ? ts[i] : part.End || part.T[1];
					if (high <= low) return;

					loft(part, from, to, [low - (i ? 0.02 : 0), high + (i < ts.length ? 0.02 : 0)], name, blend, mirror, hand ? [0, 1, 0] : null);

					/*
					 * Of a hand (of profiles of a real one) joined as they are: melted (even 0.0005 of the height), the same
					 * skin of two pieces swelled into a ring at each joint of a finger.
					 */
					lofts[lofts.length - 1].Melt = (hand && profiles.HandBones ? 0.00001 : 0.0005) * h;

					if (hand)
						lofts[lofts.length - 1].Hand = n;

					if (foot)
						lofts[lofts.length - 1].Foot = n;
				});
			}

			/* The foot over its sole, from the heel to the tips of the toes; the toes of their bone. */
			if (profiles.Foot) {
				var ankle = at(n + 'Foot');
				var foot = profiles.Foot;
				var side = mirror ? -1 : 1;

				var heel = [ankle[0] + side * foot.Heel[0] * h, foot.Above * h, ankle[2] + foot.Heel[2] * h];
				var tip = [ankle[0] + side * foot.Toe[0] * h, foot.Above * h, ankle[2] + foot.Toe[2] * h];

				/* Measured with its toes, cut a little past their roots: the skin between them; the toes go on apart. */
				pieces(foot.Roots ? Object.assign({}, foot, {End: foot.Roots + 0.06}) : foot, heel, tip, [n + 'Foot', n + 'ToeBase'], [at(n + 'ToeBase')], 0.012, false, true);

				/* Its toes apart, each where the frame of the foot has it (across, up from the ground, along from the ankle), of the bone of the toes. */
				var ahead = [tip[0] - heel[0], 0, tip[2] - heel[2]];
				var long = Math.hypot(ahead[0], ahead[2]) || 1e-9;

				ahead = [ahead[0] / long, 0, ahead[2] / long];

				(profiles.Toes || []).forEach(function (toe) {
					var place = function (point) {
						var x = point[0] * h * side;

						return [ankle[0] + ahead[2] * x + ahead[0] * point[2] * h, point[1] * h, ankle[2] - ahead[0] * x + ahead[2] * point[2] * h];
					};

					loft(toe, place(toe.From), place(toe.To), toe.T, n + 'ToeBase', 0.003, mirror, [0, 1, 0]);

					/* Melted a little into the foot and each other: the skin between their roots. */
					lofts[lofts.length - 1].Melt = 0.0025 * h;
					lofts[lofts.length - 1].Foot = n;
					lofts[lofts.length - 1].Dome = true;
				});
			}

			/* The hand: the palm from the wrist to the knuckle of the middle finger, each finger from its root to its tip. */
			if (profiles.Palm) {
				/*
				 * The palm to the knuckles, its end under the roots of the fingers of the generator (FingerShape): past them its
				 * flat end stood out over them as a step.
				 */
				pieces(profiles.FingerShape && !profiles.HandBones ? Object.assign({}, profiles.Palm, {End: 1}) : profiles.Palm, at(n + 'Hand'), at(n + 'HandMiddle1'), [n + 'Hand'], [], 0.004, true);

				/* Of a real hand (HandBones) the rim of its end rounded (sharp, a line across the hand at the knuckles). */
				if (profiles.HandBones) {
					lofts[lofts.length - 1].Round = 0.004 * h;
					/*
					 * And thinner to its end past the knuckles (3 mm from 0.85), under the fingers: its rim there was a ridge across
					 * the palm side at their roots (6 mm thinner, the roots of the fingers stood apart, grooves between them).
					 */
					lofts[lofts.length - 1].Ease = 0.003 * h;
					lofts[lofts.length - 1].EaseFrom = 0.85;
				}

				/*
				 * The ball of the thumb: from within the palm to the middle of the thumb, melted into both (its root stands out of the
				 * palm). Not of a real hand (HandBones): its palm is measured with the ball of its thumb. Regression: the ball
				 * twice, the palm by the thumb 5 to 8 mm thick, a mound on the back of the hand.
				 */
				var wrist = at(n + 'Hand');
				var knuckle = at(n + 'HandIndex1');
				var within = [wrist[0] + (knuckle[0] - wrist[0]) * 0.35, wrist[1] - 0.004 * h, wrist[2] + (knuckle[2] - wrist[2]) * 0.35];

				if (!profiles.HandBones)
					lofts.push({Kind: 'cone', From: within, To: at(n + 'HandThumb2'), R1: (profiles.ThumbShape ? 0.011 : 0.013) * h, R2: (profiles.ThumbShape ? 0.005 : 0.009) * h, Bone: self.Find(bones, n + 'HandThumb1'), Blend: 0.006 * h, Melt: 0.009 * h, Hand: n});

				['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].forEach(function (finger, f) {
					var root = n + 'Hand' + finger;

					/*
					 * A finger but the thumb of the generator of fingers (FingerProfile): one profile from its knuckle to its tip,
					 * a piece of it on each bone, so no joint is a ring or a bead. Regression: a profile a phalanx, each its own,
					 * made fingers of beads.
					 */
					/*
					 * The thumb too of a real hand (ThumbShape: from the root of its metacarpal, within the ball of the thumb, to
					 * its tip). Regression: of MakeHuman's shape and a cone for its ball, a short stub with a flat end.
					 */
					var shape = f ? profiles.FingerShape && profiles.FingerShape[f - 1] : profiles.ThumbShape;

					if (shape) {
						var from = at(root + '1');
						var to = at(root + '4');
						var bones3 = [0, 1, 2].map(function (k) {
							return Math.hypot.apply(null, [0, 1, 2].map(function (c) {
								return at(root + (k + 2))[c] - at(root + (k + 1))[c];
							}));
						});
						var reach = 1 + 0.15 * bones3[2] / (bones3[0] + bones3[1] + bones3[2]);

						pieces(self.FingerProfile(shape, Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) * reach / h * 10000, reach), from, to, [root + '1', root + '2', root + '3'], [at(root + '2'), at(root + '3')], 0.002, true);

						/*
						 * Of a real hand (HandBones) its root melted into the palm and the finger before it (1 cm), as the webs
						 * between the fingers are. Regression: joined as it is, the end of the palm was a line across the hand at the
						 * knuckles; melted by 3.5 mm, the webs were grooves 4 to 8 mm deep on the palm side, by 7 mm, still grooves
						 * between the pads at the roots of the fingers, into the palm.
						 */
						if (profiles.HandBones) {
							lofts[lofts.length - 3].Melt = 0.006 * h;

							/*
							 * Round at its start, within the palm (its start thinner there): flat, it stood out of the side of the palm by
							 * the forefinger and of the ball of the thumb by the wrist.
							 */
							lofts[lofts.length - 3].Dome = true;
						}

						lofts[lofts.length - 1].Dome = true;

						return;
					}

					/* Each phalanx along its own bone (measured so: a finger at rest is bent), joined at its knuckles as they are. */
					if (profiles.Phalanges) profiles.Phalanges[f].forEach(function (phalanx, k) {
						loft(phalanx, at(root + (k + 1)), at(root + (k + 2)), phalanx.T, root + (k + 1), 0.002, mirror, [0, 1, 0]);

						lofts[lofts.length - 1].Melt = 0.0006 * h;
						lofts[lofts.length - 1].Hand = n;
						lofts[lofts.length - 1].Dome = true;
					});
					else pieces(profiles.Fingers[f], at(root + '1'), at(root + '4'), [root + '1', root + '2', root + '3'], [at(root + '2'), at(root + '3')], 0.002, true);
				});
			}
		});

		return lofts;
	},

	/*
	 * The generator of a finger: its profile (Radii, T, End) of its shape along it (stations [t, side, back, pad] in thousandths
	 * of its length, t from its knuckle 0 to its tip 1000: half its width, how far to its back and to its pad), each section
	 * a rounded square (a superellipse) of them; length in the units of its loft, reach the part of the line of its bones the
	 * tip is at (past its last bone). Over the web, as wide as its first station (it is within the palm there); of stations
	 * measured back of its knuckle (t under 0), its pad as they have it there, not made fuller at its root (made fuller over
	 * measured pads, the roots of the fingers stood out under the palm).
	 */
	FingerProfile: function (stations, length, reach) {
		var rows = 56;
		/*
		 * From 0.04 back of its knuckle; of stations measured back of it, from 0.15 back, within the palm (from 0.04, its flat
		 * start stood out of the back of the hand, a line at the knuckles; round there, a knob by the little finger).
		 */
		var start = stations[0][0] < 0 ? Math.max(stations[0][0], -150) : -40;
		var angles = 24;
		var power = 2.4;
		var radii = [];
		var k;

		function at (t) {
			var i = 0;

			if (t <= stations[0][0]) return stations[0];

			while (i < stations.length - 2 && stations[i + 1][0] < t)
				i++;

			var a = stations[i];
			var b = stations[i + 1];
			var f = Math.max(0, Math.min(1, (t - a[0]) / ((b[0] - a[0]) || 1)));

			return [t, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f, a[3] + (b[3] - a[3]) * f];
		}

		/* A bump at a place along it (a joint), as wide as width. */
		function bump (t, at, width) {
			return Math.exp(-((t - at) / width) * ((t - at) / width));
		}

		/*
		 * Measured from where it leaves the palm only (the thumb, from 0.45 of it): no bumps of the joints and the root of a
		 * finger on it (its knuckle is in what is measured), its first cut (the web in it) left out, back of its second cut
		 * as that, a little thinner to its start, within the palm. Regression: its knuckle bump a ring round it, and back of its
		 * first cut a cylinder as thick as the web.
		 */
		var late = stations[0][0] > 200;

		for (k = 0; k < rows; k++) {
			var t = start + ((1000 - start) * k) / (rows - 1);
			/*
			 * Its shape as measured (held to 0.8 of its width, the fingers of the hand of a real body's size were two thirds
			 * as thick as the reference's), then made: a little wider and higher at its joints (0.47 and 0.76 of it; more,
			 * rings round them),
			 * as the bones of the mannequin are) with the creases of its pad under them, its back flattened by the nail, and its
			 * tip a cap of a quarter of an ellipse from 0.9 of it, round to its end (from 0.82, and thinner to it, the tips
			 * were a third thin at 0.9 of the hand; from 0.88, a millimetre or three). Regression: held as thick to its tip, its
			 * end a half ball, a finger was a stump.
			 */
			var station = at(Math.min(800, late ? Math.max(t, stations[1][0]) : t));
			var joints = late ? 0 : bump(t, 470, 45) + 0.8 * bump(t, 760, 40);
			var u = Math.max(0, (t - 900) / 100);
			var cap = Math.sqrt(Math.max(0, 1 - u * u));
			var along = Math.max(0, Math.min(1, t / 1000));
			/* Wider at its root (the web between the fingers), fuller under it (it goes into the pads of the palm), thinner to its tip. */
			var side = station[1] * (1 + 0.03 * joints + (late ? 0 : 0.15) * bump(t, 120, 130)) * (1 - 0.03 * along);
			var back = station[2] * (1 + 0.05 * joints) * (1 - 0.03 * along) * (1 - 0.08 * u);
			/* Back of its knuckle, within the palm, narrower and lower to its start, to half (its start stood out of the side of the palm, at the little finger). */
			var inside = t < 0 ? Math.min(1, -t / 150) : 0;

			side *= 1 - 0.5 * inside;
			back *= 1 - 0.5 * inside;

			var pad = station[3] * (1 - 0.04 * joints + 0.08 * bump(t, 900, 60) + (stations[0][0] < 0 || late ? 0 : 0.35) * bump(t, 60, 130)) * (1 - 0.04 * along);

			/*
			 * Its pad too within the palm (30 %). Regression: as the palm's skin there, melted with it, it swelled out of it, a
			 * ridge along the palm from each finger.
			 */
			pad *= 1 - 0.3 * inside;

			if (late && t < stations[1][0]) {
				var under = (stations[1][0] - t) / (stations[1][0] - start);
				var thin = 1 - 0.4 * under * under * (3 - 2 * under);

				/*
				 * Wider round 0.3 of it (35 %), its metacarpal in the ball of the thumb. Regression: the hand there was 2 to 4 mm
				 * narrow on the side of the thumb.
				 */
				var ball = Math.exp(-((t - 300) / 150) * ((t - 300) / 150));

				side *= thin * (1 + 0.35 * ball);
				back *= thin;
				pad *= thin;
			}

			var row = [];
			var j;

			for (j = 0; j < angles; j++) {
				var angle = j / angles * Math.PI * 2;
				var c = Math.cos(angle);
				var s = Math.sin(angle);
				/* Toward its back (F, angle 0) as far as its back, the other way as its pad, sideways as half its width; the nail flatter. */
				var a = (c >= 0 ? back : pad) || 1;
				var n = c >= 0 ? power + 1.4 * u : power;

				row.push(Math.max(1, Math.round(length * 0.001 * Math.max(0.12, cap) / Math.pow(Math.pow(Math.abs(c) / a, n) + Math.pow(Math.abs(s) / side, n), 1 / n))));
			}

			radii.push(row);
		}

		return {Radii: radii, T: [start / 1000 * reach, reach], End: reach};
	},

	/*
	 * The hair of a body of profiles (Hair of its options: short, bob or none; HairColor): a skin of its own over the
	 * head, all of the bone Head, of the hairline of a person (heights round the head from the eyes). Null with none.
	 */
	Hair: function (options, bones, shapes) {
		var o = this.Options(options);
		var h = o.Height / 1.78;
		var head = shapes.filter(function (shape) {
			return shape.Kind === 'loft' && shape.Face;
		})[0];
		var eye = bones[this.Find(bones, 'LeftEye')].At[1];
		var bob = o.Hair === 'bob';
		/* From the front round to the back, every 20 degrees: the forehead, the temples, over the ears, the nape. */
		var short = [0.062, 0.06, 0.05, 0.035, 0.024, 0.02, 0.0, -0.035, -0.07, -0.085];
		var hung = [0.062, 0.06, 0.05, -0.11, -0.11, -0.11, -0.11, -0.11, -0.11, -0.11];
		var shape;
		var skin;
		var index = this.Find(bones, 'Head');
		var joints = [];
		var weights = [];
		var i;

		if (!head || o.Hair === 'none') return null;

		/* A shell under the cards (HairCards): thin, so no skin shows between them. */
		shape = {Kind: 'hair', Of: head, Thick: (bob ? 0.008 : 0.0035) * h, Strands: 0, Line: (bob ? hung : short).map(function (v) {
			return eye + v * h;
		}), Hang: bob ? eye + 0.01 * h : null, Bottom: eye - (bob ? 0.11 : 0.09) * h, Bone: index, Blend: 0.004 * h};
		shape.Bounds = this.ShapeBounds(shape);
		skin = this.Skin([shape], Math.min(o.Detail, 0.004));

		for (i = 0; i < skin.Positions.length / 3; i++) {
			joints.push(index, 0, 0, 0);
			weights.push(1, 0, 0, 0);
		}

		return {Positions: new Float32Array(skin.Positions), Normals: new Float32Array(skin.Normals), UVs: new Float32Array(skin.Positions.length / 3 * 2), Colors: null, Indices: skin.Positions.length / 3 > 65535 ? new Uint32Array(skin.Indices) : new Uint16Array(skin.Indices), Joints: new Float32Array(joints), Weights: new Float32Array(weights)};
	},

	/*
	 * The hair as cards over its shell: strips of strands from roots on the scalp over its hairline, combed down and back from
	 * the crown, lying on the head in layers (each farther out), as long as the style is (short: 6 cm; a bob: down to where it
	 * hangs, then straight down to its bottom); their picture of strands, cut by its alpha (HairPicture), seen from both sides.
	 * Every corner of the head. Null for no hair.
	 */
	HairCards: function (options, bones, shapes) {
		var self = this;
		var o = this.Options(options);
		var h = o.Height / 1.78;
		var head = shapes.filter(function (shape) {
			return shape.Kind === 'loft' && shape.Face;
		})[0];
		var bob = o.Hair === 'bob';
		var index = this.Find(bones, 'Head');
		var eye = bones[this.Find(bones, 'LeftEye')].At[1];
		var line = (bob ? [0.062, 0.06, 0.05, -0.11, -0.11, -0.11, -0.11, -0.11, -0.11, -0.11] : [0.066, 0.064, 0.054, 0.04, 0.028, 0.024, 0.004, -0.03, -0.065, -0.08]).map(function (v) {
			return eye + v * h;
		});
		var hang = eye + 0.01 * h;
		var bottom = eye - (bob ? 0.115 : 0.09) * h;
		var layers = bob ? [0.007, 0.012, 0.017] : [0.004, 0.0065, 0.009];
		var seed = 7;
		var made = {Positions: [], Normals: [], UVs: [], Indices: [], Joints: [], Weights: []};

		if (!head || o.Hair === 'none') return null;

		/* The whorl at the crown, a little behind the top: what the hair is combed away from. */
		var crown = [head.From[0] - head.F[0] * 0.03 * h, head.From[1] + head.U[1] * head.Length * 0.92, head.From[2] - head.F[2] * 0.03 * h];

		function random () {
			seed = (seed * 1103515245 + 12345) % 2147483648;

			return seed / 2147483648;
		}

		/* The hairline at a way round the head (0 its front, both sides alike), as the shell has it. */
		function lineAt (turn) {
			var round = Math.abs(turn) / Math.PI * (line.length - 1);
			var i = Math.min(line.length - 2, Math.floor(round));

			return line[i] + (line[i + 1] - line[i]) * (round - i);
		}

		/* A point at a height and a way round the head, out of its skin by off; its outward. */
		function around (y, turn, off) {
			var t = Math.max(0, Math.min(1, (y - head.From[1]) / (head.To[1] - head.From[1])));
			var r = self.LoftRadius(head, t, turn);
			var c = [head.From[0] + head.U[0] * t * head.Length, head.From[1] + head.U[1] * t * head.Length, head.From[2] + head.U[2] * t * head.Length];
			var out = [head.F[0] * Math.cos(turn) + head.S[0] * Math.sin(turn), head.F[1] * Math.cos(turn) + head.S[1] * Math.sin(turn), head.F[2] * Math.cos(turn) + head.S[2] * Math.sin(turn)];

			return {At: [c[0] + out[0] * (r + off), c[1] + out[1] * (r + off), c[2] + out[2] * (r + off)], Out: out};
		}

		/*
		 * The skin of the head along a way out of its middle (a ray to where its distance turns), out of it by off; its outward
		 * the way. Over the crown too, where the radius of its profile goes to nothing. Regression: the cards at the top, set
		 * out level, stood up off it.
		 */
		var middle = [head.From[0] + head.U[0] * head.Length * 0.55, head.From[1] + head.U[1] * head.Length * 0.55, head.From[2] + head.U[2] * head.Length * 0.55];

		function onto (way, off) {
			var l = Math.hypot(way[0], way[1], way[2]) || 1;
			var u = [way[0] / l, way[1] / l, way[2] / l];
			var low = 0;
			var high = 0.25 * h;
			var k;

			for (k = 0; k < 22; k++) {
				var r = (low + high) / 2;

				if (self.ShapeDistance(head, [middle[0] + u[0] * r, middle[1] + u[1] * r, middle[2] + u[2] * r]) < 0) low = r;
				else high = r;
			}

			return {At: [middle[0] + u[0] * (low + off), middle[1] + u[1] * (low + off), middle[2] + u[2] * (low + off)], Out: u};
		}

		/* Of a point near the head: its height and its way round it. */
		function placeOf (p) {
			var rel = [p[0] - head.From[0], p[1] - head.From[1], p[2] - head.From[2]];

			return {Y: p[1], Turn: Math.atan2(rel[0] * head.S[0] + rel[1] * head.S[1] + rel[2] * head.S[2], rel[0] * head.F[0] + rel[1] * head.F[1] + rel[2] * head.F[2])};
		}

		layers.forEach(function (off, layer) {
			var count = Math.round((bob ? 700 : 900) * (1 - layer * 0.2));
			var n;

			for (n = 0; n < count; n++) {
				/* Roots even over the upper half of the head (a way of an even sphere), none under the line. */
				var rise = -0.45 + random() * 1.45;
				var spin = random() * Math.PI * 2;
				var flat = Math.sqrt(Math.max(0, 1 - Math.min(1, rise) * Math.min(1, rise)));
				var root = onto([Math.cos(spin) * flat, Math.min(1, rise), Math.sin(spin) * flat], off * h);
				if (root.At[1] < lineAt(placeOf(root.At).Turn)) continue;

				var length = (bob ? 0.2 : 0.055 + random() * 0.025) * h;
				var steps = bob ? 12 : 6;
				var width = (bob ? 0.022 : 0.016) * h * (0.8 + random() * 0.4);
				var column = Math.floor(random() * 4);
				var path = [root];
				var p = root.At;
				var k;

				/* Combed: away from the crown along the skin, and down more the farther it goes. */
				for (k = 1; k <= steps; k++) {
					var away = [p[0] - crown[0], p[1] - crown[1], p[2] - crown[2]];
					/* At the whorl itself (no way away from it) it goes back. Regression: cards stood up off the crown. */
					if (Math.hypot(away[0], away[1], away[2]) < 0.02 * h)
						away = [away[0] - head.F[0] * 0.02 * h, away[1] - head.F[1] * 0.02 * h, away[2] - head.F[2] * 0.02 * h];

					var down = k / steps;
					var way = [away[0] * (1 - down * 0.6), away[1] * (1 - down * 0.6) - down * 0.08, away[2] * (1 - down * 0.6)];
					var wl = Math.hypot(way[0], way[1], way[2]) || 1;
					var step = length / steps;
					var next = [p[0] + way[0] / wl * step, p[1] + way[1] / wl * step, p[2] + way[2] / wl * step];
					var at = placeOf(next);
					var laid;

					/* A bob hangs straight under where it hangs, as wide as the head is there; over it it lies on the head. */
					if (bob && at.Y < hang) {
						laid = around(hang, at.Turn, off * h);
						laid = {At: [laid.At[0], Math.max(bottom, at.Y), laid.At[2]], Out: laid.Out};
					}
					else {
						laid = onto([next[0] - middle[0], next[1] - middle[1], next[2] - middle[2]], off * h + (k / steps) * 0.002 * h);
					}

					if (!bob && laid.At[1] < bottom) break;

					/* Over the face it stops at the hairline (a bob a short fringe): no strand falls on the eyes. */
					if (Math.abs(at.Turn) < 1.1 && laid.At[1] < lineAt(at.Turn) - (bob ? 0.03 : 0.008) * h) break;

					path.push(laid);

					p = laid.At;

					if (bob && p[1] <= bottom) break;
				}

				if (path.length < 2) continue;

				var base = made.Positions.length / 3;

				path.forEach(function (point, j) {
					var a = path[Math.max(0, j - 1)].At;
					var b = path[Math.min(path.length - 1, j + 1)].At;
					var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
					var side = [d[1] * point.Out[2] - d[2] * point.Out[1], d[2] * point.Out[0] - d[0] * point.Out[2], d[0] * point.Out[1] - d[1] * point.Out[0]];
					var sl = Math.hypot(side[0], side[1], side[2]) || 1;
					var half = width * 0.5 * (1 - 0.45 * j / (path.length - 1));

					[-1, 1].forEach(function (s) {
						made.Positions.push(point.At[0] + side[0] / sl * half * s, point.At[1] + side[1] / sl * half * s, point.At[2] + side[2] / sl * half * s);
						made.Normals.push(point.Out[0], point.Out[1], point.Out[2]);
						made.UVs.push((column + (s > 0 ? 1 : 0)) / 4, j / (path.length - 1));
						made.Joints.push(index, 0, 0, 0);
						made.Weights.push(1, 0, 0, 0);
					});

					if (j)
						made.Indices.push(base + j * 2 - 2, base + j * 2 - 1, base + j * 2, base + j * 2 - 1, base + j * 2 + 1, base + j * 2);
				});
			}
		});

		return {Positions: new Float32Array(made.Positions), Normals: new Float32Array(made.Normals), UVs: new Float32Array(made.UVs), Colors: null, Indices: made.Positions.length / 3 > 65535 ? new Uint32Array(made.Indices) : new Uint16Array(made.Indices), Joints: new Float32Array(made.Joints), Weights: new Float32Array(made.Weights)};
	},

	/*
	 * The picture of the cards of hair: four columns of strands (one a card), each strand a thin wavy line of the color of
	 * the hair a little lighter or darker, fading out at its end, some shorter; its alpha cuts the rest (with the color of
	 * the hair under it: no dark rim as it is made smaller). {Width, Height, Data, Mean} as Renderer takes a picture.
	 */
	HairPicture: function (color) {
		var width = 256;
		var height = 512;
		var data = new Uint8Array(width * height * 4);
		var seed = 11;
		var c;
		var t;

		function random () {
			seed = (seed * 1103515245 + 12345) % 2147483648;

			return seed / 2147483648;
		}

		for (t = 0; t < width * height; t++) {
			data[t * 4] = Math.round(color[0] * 255);
			data[t * 4 + 1] = Math.round(color[1] * 255);
			data[t * 4 + 2] = Math.round(color[2] * 255);
		}

		for (c = 0; c < 4; c++) {
			var strands = 30;
			var s;

			for (s = 0; s < strands; s++) {
				var x0 = c * 64 + 3 + random() * 58;
				var end = 0.6 + random() * 0.4;
				var shade = 0.7 + random() * 0.6;
				var wave = random() * Math.PI * 2;
				var y;

				for (y = 0; y < height * end; y++) {
					var v = y / height;
					var x = x0 + Math.sin(v * 9 + wave) * 2.2;
					/* Thinner and fainter to its end. */
					var fade = Math.min(1, (end - v) / 0.25);
					var radius = 1.3 * (1 - v * 0.4);
					var dx;

					for (dx = -2; dx <= 2; dx++) {
						var px = Math.round(x) + dx;
						var a = Math.max(0, 1 - Math.abs(px - x) / radius) * fade;
						var q = (y * width + Math.min(c * 64 + 63, Math.max(c * 64, px))) * 4;

						if (a * 255 > data[q + 3]) {
							data[q] = Math.min(255, Math.round(color[0] * shade * 255));
							data[q + 1] = Math.min(255, Math.round(color[1] * shade * 255));
							data[q + 2] = Math.min(255, Math.round(color[2] * shade * 255));
							data[q + 3] = Math.round(a * 255);
						}
					}
				}
			}
		}

		return {Width: width, Height: height, Data: data, Mean: [color[0], color[1], color[2]]};
	},

	/*
	 * Of the relief of a plate (a grid of its plane: Cell, Origin, Size, and of each cell Edge: how far out of it, Front and
	 * Back: its two faces along its normal; metres), at a point of its plane: [edge, front, back], past the grid the edge
	 * as far again.
	 */
	ReliefAt: function (relief, q) {
		var gi = (q[0] - relief.Origin[0]) / relief.Cell;
		var gj = (q[1] - relief.Origin[1]) / relief.Cell;
		var ci = Math.max(0, Math.min(relief.Size[0] - 1.001, gi));
		var cj = Math.max(0, Math.min(relief.Size[1] - 1.001, gj));
		var i = Math.floor(ci);
		var j = Math.floor(cj);
		var f = ci - i;
		var g = cj - j;
		var past = Math.hypot(gi - ci, gj - cj) * relief.Cell;

		function at (grid) {
			return (grid[i][j] * (1 - f) + grid[i + 1][j] * f) * (1 - g) + (grid[i][j + 1] * (1 - f) + grid[i + 1][j + 1] * f) * g;
		}

		return [at(relief.Edge) + past, at(relief.Front), at(relief.Back)];
	},

	/* How far a point of a plane is out of a convex outline ([[u, v], ...] round it): under 0 within it. */
	OutlineDistance: function (outline, q) {
		var best = Infinity;
		var inside = true;
		var i;

		for (i = 0; i < outline.length; i++) {
			var a = outline[i];
			var b = outline[(i + 1) % outline.length];
			var e = [b[0] - a[0], b[1] - a[1]];
			var w = [q[0] - a[0], q[1] - a[1]];
			var t = Math.max(0, Math.min(1, (w[0] * e[0] + w[1] * e[1]) / (e[0] * e[0] + e[1] * e[1] || 1e-12)));

			best = Math.min(best, Math.hypot(w[0] - e[0] * t, w[1] - e[1] * t));

			if (e[0] * w[1] - e[1] * w[0] < 0)
				inside = false;
		}

		return inside ? -best : best;
	},

	/* The radius of a loft at a part t of its length, an angle round it (radians; the right of a left one mirrored). */
	LoftRadius: function (shape, t, angle) {
		/* Its radii as one list of numbers in metres, what it is read by made once (a body reads them millions of times). */
		var flat = shape.Flat || this.LoftFlat(shape);
		var count = flat.Count;
		var k = (t - shape.T[0]) * flat.Along;
		var a = (shape.Mirror ? -angle : angle) * flat.Round;
		var i;
		var j;
		var f;
		var g;
		var j2;
		var data = flat.Data;
		var row;
		var row2;

		k = k < 0 ? 0 : k > flat.Last ? flat.Last : k;
		a = a < 0 ? a + count : a;
		a = a >= count ? a - count : a;
		i = k | 0;
		j = a | 0;
		f = k - i;
		g = a - j;
		j2 = j + 1 === count ? 0 : j + 1;
		row = i * count;
		row2 = row + count;

		return (data[row + j] + (data[row + j2] - data[row + j]) * g) * (1 - f) + (data[row2 + j] + (data[row2 + j2] - data[row2 + j]) * g) * f;
	},

	/*
	 * The radii of a loft as one list (Data, metres), how many round it (Count), how its length and its angle are read: its
	 * grid made Up times as fine each way by a spline (Catmull-Rom) through its radii, read straight between them after. Regression:
	 * read straight between the radii given, a body was cut in facets where the slope of its radii turned.
	 */
	LoftFlat: function (shape) {
		var rows = shape.Radii;
		var count = rows[0].length;
		var up = Math.max(1, Math.min(this.LoftUp, Math.floor(Math.sqrt(250000 / (rows.length * count)))));
		var along = (rows.length - 1) * up + 1;
		var round = count * up;
		var data = new Float32Array(along * round);
		var last = rows.length - 1;
		var unit = shape.Unit;
		var i;
		var j;

		/*
		 * Held between the two radii it goes between: a spline rings past a step (a hip over a thigh) and cut a groove under
		 * it. Regression: a line round the body where the trunk of the subdivided reference ends.
		 */
		function spline (a, b, c, d, t) {
			var value = b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));

			return value < (b < c ? b : c) ? b < c ? b : c : value > (b > c ? b : c) ? b > c ? b : c : value;
		}

		function radius (row, column) {
			return rows[row < 0 ? 0 : row > last ? last : row][(column + count) % count];
		}

		for (i = 0; i < along; i++) {
			var k = Math.floor(i / up);
			var f = i / up - k;

			if (k >= last) {
				k = last;
				f = 0;
			}

			for (j = 0; j < round; j++) {
				var c = Math.floor(j / up);
				var g = j / up - c;
				var near = [-1, 0, 1, 2].map(function (dk) {
					return spline(radius(k + dk, c - 1), radius(k + dk, c), radius(k + dk, c + 1), radius(k + dk, c + 2), g);
				});

				data[i * round + j] = Math.max(0, spline(near[0], near[1], near[2], near[3], f)) * unit;
			}
		}

		shape.Flat = {Data: data, Count: round, Along: (along - 1) / (shape.T[1] - shape.T[0]), Last: along - 1.000001, Round: round / (Math.PI * 2)};

		return shape.Flat;
	},

	/* How many times finer a loft is read than its radii are given (LoftFlat). */
	LoftUp: 4,

	/* The index of a bone by its name without the prefix. */
	Find: function (bones, name) {
		var whole = this.Prefix + name;
		var i;

		for (i = 0; i < bones.length; i++) {
			if (bones[i].Name === whole) return i;
		}

		return -1;
	},

	Shapes: function (options, bones) {
		var o = this.Options(options);
		var h = o.Height;
		var self = this;
		var shapes = [];
		var fat = 0.85 + o.Build * 0.35;
		var muscle = 0.9 + o.Muscle * 0.2;
		var woman = o.Sex;

		function at (name) {
			return bones[self.Find(bones, name)].At;
		}

		function bone (name) {
			return self.Find(bones, name);
		}

		function mix (a, b, t) {
			return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
		}

		function off (p, x, y, z) {
			return [p[0] + x * h, p[1] + y * h, p[2] + z * h];
		}

		function cone (from, to, r1, r2, name, blend) {
			shapes.push({Kind: 'cone', From: from, To: to, R1: r1 * h, R2: r2 * h, Bone: bone(name), Blend: (blend || 0.012) * h});
		}

		function ball (center, r, name, blend) {
			shapes.push({Kind: 'ball', At: center, R: r * h, Bone: bone(name), Blend: (blend || 0.012) * h});
		}

		function ellipsoid (center, radii, name, blend) {
			shapes.push({Kind: 'ellipsoid', At: center, Radii: [radii[0] * h, radii[1] * h, radii[2] * h], Bone: bone(name), Blend: (blend || 0.014) * h});
		}

		function box (center, half, round, name, blend) {
			shapes.push({Kind: 'box', At: center, Half: [half[0] * h, half[1] * h, half[2] * h], Round: round * h, Bone: bone(name), Blend: (blend || 0.006) * h});
		}

		var hips = at('Hips');
		var spine = at('Spine');
		var spine1 = at('Spine1');
		var spine2 = at('Spine2');
		var neck = at('Neck');
		var head = at('Head');

		/* The trunk: the pelvis and the seat, the belly, the ribs and the chest, the breast, the back of the shoulders. */
		ellipsoid(off(hips, 0, -0.008, -0.004), [0.078 * fat * o.Hips + woman * 0.01, 0.062, 0.06 * fat], 'Hips', 0.03);
		[1, -1].forEach(function (s) {
			ellipsoid(off(hips, s * 0.038 * o.Hips, -0.04, -0.034), [0.044 * fat, 0.052, 0.042 * fat + woman * 0.006], 'Hips', 0.03);
		});
		/*
		 * The ribs an egg over the waist, narrowing up to the collarbones; the waist under them (regression: three shapes of the
		 * same width melted by 8 cm made a barrel, the top of the ribs a shelf at the shoulders).
		 */
		ellipsoid(off(spine, 0, 0.01, 0.004 + (o.Build - 0.5) * 0.02), [0.07 * fat - woman * 0.01, 0.085, 0.056 * fat + (o.Build - 0.5) * 0.02], 'Spine', 0.03);
		ellipsoid(off(spine1, 0, 0.012, 0.002), [0.082 * fat - woman * 0.01, 0.08, 0.062 * fat], 'Spine1', 0.03);
		ellipsoid(off(spine2, 0, 0.01, 0.0), [0.096 * o.Shoulders * muscle - woman * 0.01, 0.075, 0.066 * fat], 'Spine2', 0.03);
		[1, -1].forEach(function (s) {
			/* The muscles of the chest, rounded into the ribs (no edge at their top); a woman's breast over them. */
			ellipsoid(off(spine2, s * 0.048, 0.042, 0.036), [0.05, 0.034, 0.02 + o.Muscle * 0.008], 'Spine2', 0.028);

			if (woman > 0)
				ball(off(spine2, s * 0.047, 0.012, 0.052), 0.012 + woman * 0.026, 'Spine2', 0.02);

			/* The trapezius: from the neck down to the shoulder, low and thin, the neck standing out of it. */
			cone(off(neck, 0, -0.004, -0.014), off(spine2, s * 0.09 * o.Shoulders, 0.068, -0.01), 0.029 * muscle, 0.023 * muscle, 'Spine2', 0.02);

			ellipsoid(off(spine2, s * 0.05, 0.03, -0.045), [0.05, 0.075, 0.03], 'Spine2', 0.02);
		});

		/* The neck and the head: the skull, the jaw and the chin, the brow, the cheekbones, the nose, the lips and the ears. */
		cone(off(neck, 0, -0.02, 0), off(head, 0, 0.012, 0.006), 0.031 * muscle, 0.029, 'Neck', 0.016);

		var hs = o.Head;
		var face = off(head, 0, 0.058 * hs, 0);

		ellipsoid(off(face, 0, 0.016 * hs, -0.008 * hs), [0.047 * hs, 0.059 * hs, 0.058 * hs], 'Head', 0.01);
		ellipsoid(off(face, 0, -0.032 * hs, 0.016 * hs), [0.042 * hs - woman * 0.005, 0.036 * hs, 0.042 * hs], 'Jaw', 0.012);

		/* The chin as far forward as the lips (regression: it sat back under them, the face had none, a lump under it). */
		ball(off(face, 0, -0.056 * hs, 0.045 * hs), 0.015 * hs, 'Jaw', 0.012);

		cone(off(face, 0.022 * hs, 0.012 * hs, 0.048 * hs), off(face, -0.022 * hs, 0.012 * hs, 0.048 * hs), 0.0072 * hs, 0.0072 * hs, 'Head', 0.014);
		[1, -1].forEach(function (s) {
			ball(off(face, s * 0.034 * hs, -0.006 * hs, 0.03 * hs), 0.013 * hs, 'Head', 0.016);

			ellipsoid(off(face, s * 0.046 * hs, -0.002 * hs, -0.002 * hs), [0.005 * hs, 0.017 * hs, 0.011 * hs], 'Head', 0.004);

			/* The sockets of the eyes: taken away under the brow. */
			shapes.push({Kind: 'ball', At: at(s > 0 ? 'LeftEye' : 'RightEye'), R: 0.0082 * hs * h, Bone: bone('Head'), Blend: 0.003 * h, Cut: true});
		});
		/* The nose: from under the brow, narrow at its bridge. */
		cone(off(face, 0, -0.001 * hs, 0.051 * hs), off(face, 0, -0.016 * hs, 0.063 * hs), 0.0042 * hs, 0.0078 * hs, 'Head', 0.005);

		ellipsoid(off(face, 0, -0.032 * hs, 0.05 * hs), [0.015 * hs, 0.0048 * hs, 0.008 * hs], 'Jaw', 0.003);
		ellipsoid(off(face, 0, -0.039 * hs, 0.048 * hs), [0.014 * hs, 0.0052 * hs, 0.008 * hs], 'Jaw', 0.003);

		/* The arms and the hands. */
		[['Left', 1], ['Right', -1]].forEach(function (side) {
			var n = side[0];
			var s = side[1];
			var arm = at(n + 'Arm');
			var fore = at(n + 'ForeArm');
			var wrist = at(n + 'Hand');

			/* The deltoid: round over the joint, the widest of the shoulders. */
			ball(off(arm, s * 0.008, -0.002, 0), 0.034 * muscle, n + 'Arm', 0.02);

			cone(arm, fore, 0.032 * muscle * fat, 0.024, n + 'Arm', 0.016);

			ellipsoid(off(mix(arm, fore, 0.5), 0, 0.006, 0.012), [0.05, 0.02 * muscle, 0.018 * muscle], n + 'Arm', 0.012);
			ellipsoid(off(mix(arm, fore, 0.45), 0, -0.004, -0.014), [0.055, 0.021 * muscle, 0.018 * muscle], n + 'Arm', 0.012);

			ball(fore, 0.023, n + 'ForeArm', 0.014);

			cone(fore, wrist, 0.026 * muscle, 0.017, n + 'ForeArm', 0.014);

			ellipsoid(off(mix(fore, wrist, 0.25), 0, 0.006, 0), [0.05, 0.022 * muscle, 0.02], n + 'ForeArm', 0.012);

			/* The palm: from the wrist to the knuckles, flat, the heel of the thumb; a hand is made finer, its shapes marked. */
			var first = shapes.length;

			box(off(wrist, s * 0.03, 0.001, -0.001), [0.03, 0.0085, 0.0215], 0.0075, n + 'Hand', 0.006);

			ellipsoid(off(wrist, s * 0.02, -0.004, 0.014), [0.022, 0.011, 0.014], n + 'Hand', 0.006);

			['Thumb', 'Index', 'Middle', 'Ring', 'Pinky'].forEach(function (finger) {
				var thick = {Thumb: 0.0076, Index: 0.0052, Middle: 0.0054, Ring: 0.005, Pinky: 0.0044}[finger];
				var k;

				for (k = 1; k <= 3; k++) {
					var a = at(n + 'Hand' + finger + k);
					var b = at(n + 'Hand' + finger + (k + 1));

					cone(a, b, thick * (1 - (k - 1) * 0.1), thick * (0.92 - (k - 1) * 0.1), n + 'Hand' + finger + k, 0.0018);
				}
			});

			shapes.slice(first).forEach(function (shape) {
				shape.Hand = n;
			});

			/* Where a hand comes out of its arm: a piece of the arm, thinner than it, so the hand meets it under its skin. */
			shapes.push({Kind: 'cone', From: off(wrist, -s * 0.03, 0, 0), To: wrist, R1: 0.015 * h, R2: 0.0145 * h, Bone: bone(n + 'ForeArm'), Blend: 0.004 * h, Hand: n, Stub: true});

			/* The legs and the feet. */
			var thigh = at(n + 'UpLeg');
			var knee = at(n + 'Leg');
			var ankle = at(n + 'Foot');
			var toe = at(n + 'ToeBase');
			var end = at(n + 'Toe_End');

			/*
			 * The thigh: slimmer at its top than the hips were, a little out from the joint, so the two keep a gap under the crotch
			 * as a person's do (regression: thighs of 0.054 met in the middle down to the knees, the hips 39 cm wide).
			 */
			cone(off(thigh, s * 0.008, -0.01, 0), knee, 0.043 * fat + woman * 0.007, 0.034, n + 'UpLeg', 0.022);

			ellipsoid(off(mix(thigh, knee, 0.42), s * 0.006, 0, 0.018), [0.032 * muscle, 0.1, 0.029 * muscle], n + 'UpLeg', 0.016);

			ball(off(knee, 0, 0.004, 0.006), 0.031, n + 'Leg', 0.016);

			cone(knee, ankle, 0.034 * muscle, 0.018, n + 'Leg', 0.016);

			ellipsoid(off(mix(knee, ankle, 0.27), 0, 0, -0.02), [0.03 * muscle, 0.07, 0.03 * muscle], n + 'Leg', 0.016);

			ball(ankle, 0.021, n + 'Foot', 0.01);

			/* The foot: the heel, its arch to the ball, the toes. */
			box(off(mix(ankle, toe, 0.42), 0, -0.0135, -0.006), [0.025, 0.017, 0.05], 0.014, n + 'Foot', 0.012);

			ball(off(ankle, 0, -0.024, -0.028), 0.022, n + 'Foot', 0.01);
			[[-0.017, 0.0072], [-0.006, 0.0064], [0.004, 0.006], [0.013, 0.0056], [0.021, 0.0052]].forEach(function (one, index) {
				var root = off(toe, s * one[0] * (index === 0 ? 1 : 1), -0.004, 0);
				var tip = off(end, s * one[0], -0.004, -(index * 0.006));

				cone(root, tip, one[1] * 1.3, one[1] * 1.15, n + 'ToeBase', 0.006);
			});
		});

		/*
		 * Of the profiles of a real body (BodyData: lofts measured of the MakeHuman body, CC0): the trunk, the neck, the head,
		 * the arms to the wrists and the legs to the ankles, each a loft along its bones; the hands, the feet and the toes stay
		 * of their shapes. Regression: a body of balls and eggs looked like none.
		 */
		var profiles = this.BodyData(o);

		if (profiles) {
			shapes = shapes.filter(function (shape) {
				var name = bones[shape.Bone] ? bones[shape.Bone].Name.replace(self.Prefix, '') : '';

				return shape.Stub && !profiles.Marks.Knee || shape.Hand && !shape.Stub && !profiles.Palm || /Foot|Toe/.test(name) && !profiles.Foot;
			});

			this.Lofts(profiles, o, bones).forEach(function (shape) {
				shapes.push(shape);
			});
		}

		/*
		 * The limb of each shape (LeftArm, RightArm, LeftLeg, RightLeg; none: the trunk, the head): a limb melts into the trunk,
		 * not into another limb. Regression: the thighs melted into one another down to the knees, the legs went as one.
		 */
		shapes.forEach(function (shape) {
			var name = bones[shape.Bone] ? bones[shape.Bone].Name.replace(self.Prefix, '') : '';
			var limb = /^(Left|Right)(Arm|ForeArm|Hand)/.exec(name) || /^(Left|Right)(UpLeg|Leg|Foot|Toe)/.exec(name);
			if (limb)
				shape.Limb = limb[1] + (/Arm|Hand/.test(limb[2]) ? 'Arm' : 'Leg');
		});

		return shapes;
	},

	/* Distance of a point to a shape, under 0 inside it. */
	ShapeDistance: function (shape, p) {
		var a;
		var b;
		var ba;
		var pa;
		var l2;
		var t;
		var d;

		if (shape.Kind === 'ball')
			return Math.hypot(p[0] - shape.At[0], p[1] - shape.At[1], p[2] - shape.At[2]) - shape.R;

		/* A loft: how far out of its radius at that part of it, that angle; past its ends, how far past them too. */
		/*
		 * A plate (an ear): its outline in its plane (A, B), from Low to High along its normal, its edges rounded by Round.
		 */
		if (shape.Kind === 'plate') {
			pa = [p[0] - shape.At[0], p[1] - shape.At[1], p[2] - shape.At[2]];

			var h = pa[0] * shape.N[0] + pa[1] * shape.N[1] + pa[2] * shape.N[2];
			var flat = [pa[0] * shape.A[0] + pa[1] * shape.A[1] + pa[2] * shape.A[2], pa[0] * shape.B[0] + pa[1] * shape.B[1] + pa[2] * shape.B[2]];
			var relief = shape.Relief ? this.ReliefAt(shape.Relief, flat) : null;
			var slab = (relief ? Math.max(relief[2] - h, h - relief[1]) : Math.max(shape.Low - h, h - shape.High)) + shape.Round;
			var edge = (relief ? relief[0] : this.OutlineDistance(shape.Outline, flat)) + shape.Round;

			return (edge > 0 && slab > 0 ? Math.hypot(edge, slab) : Math.max(edge, slab)) - shape.Round;
		}

		/*
		 * Hair: over the head (a loft, Of) by Thick, above its line (Line: heights round it, from the front, both sides
		 * alike), under it to Bottom; under Hang it hangs as wide as the head is there (a bob), with strands (Strands).
		 */
		if (shape.Kind === 'hair') {
			var of = shape.Of;
			var rel = [p[0] - of.From[0], p[1] - of.From[1], p[2] - of.From[2]];
			var hx = rel[0] * of.F[0] + rel[1] * of.F[1] + rel[2] * of.F[2];
			var hy = rel[0] * of.S[0] + rel[1] * of.S[1] + rel[2] * of.S[2];
			var turn = Math.atan2(hy, hx);
			var round = Math.abs(turn) / Math.PI * (shape.Line.length - 1);
			var li = Math.min(shape.Line.length - 2, Math.floor(round));
			var line = shape.Line[li] + (shape.Line[li + 1] - shape.Line[li]) * (round - li);
			var thick = shape.Thick * (1 + shape.Strands * Math.sin(turn * 60));
			/* The skin of the head grown by its thickness (round over its top, as the head is). Regression: a stalk on the crown. */
			var outer = this.ShapeDistance(of, p) - thick * 0.8;

			if (shape.Hang !== null && p[1] < shape.Hang)
				outer = Math.min(outer, (Math.sqrt(hx * hx + hy * hy) - this.LoftRadius(of, (shape.Hang - of.From[1]) / (of.To[1] - of.From[1]), turn) - thick) * 0.8);

			return Math.max(outer, (line - p[1]) * 0.8, (shape.Bottom - p[1]) * 0.8);
		}

		if (shape.Kind === 'loft') {
			pa = [p[0] - shape.From[0], p[1] - shape.From[1], p[2] - shape.From[2]];
			t = (pa[0] * shape.U[0] + pa[1] * shape.U[1] + pa[2] * shape.U[2]) / shape.Length;

			var x = pa[0] * shape.F[0] + pa[1] * shape.F[1] + pa[2] * shape.F[2];
			var y = pa[0] * shape.S[0] + pa[1] * shape.S[1] + pa[2] * shape.S[2];
			var along = t < shape.Range[0] ? (shape.Range[0] - t) * shape.Length : t > shape.Range[1] ? (t - shape.Range[1]) * shape.Length : 0;

			d = Math.sqrt(x * x + y * y) - this.LoftRadius(shape, Math.max(shape.Range[0], Math.min(shape.Range[1], t)), Math.atan2(y, x));

			/*
			 * Short of the true distance (0.8): where its radius turns fast round it the difference of radii is more than the
			 * way to the skin. Regression: the skin had holes where a cell of the grid was taken for far from it.
			 */
			d += shape.Shrink || 0;

			/* Ease: thinner to its end by Ease from EaseFrom (of its length) on, smoothly (the forearm into the hand). */
			if (shape.Ease && t > shape.EaseFrom) {
				var eased = Math.min(1, (t - shape.EaseFrom) / (shape.Range[1] - shape.EaseFrom));

				d += shape.Ease * eased * eased * (3 - 2 * eased);
			}

			/*
			 * Round: its ends flat, their rims rounded by Round (the palm at the knuckles: its sharp rim was a line across the
			 * hand between the roots of the fingers; at the wrist, a crease by the ball of the thumb).
			 */
			if (shape.Round) {
				var rim = shape.Round;
				var qd = d + rim;
				var qe = Math.max(shape.Range[0] - t, t - shape.Range[1]) * shape.Length + rim;

				return (Math.sqrt(Math.max(qd, 0) * Math.max(qd, 0) + Math.max(qe, 0) * Math.max(qe, 0)) + Math.min(Math.max(qd, qe), 0) - rim) * 0.8;
			}

			if (along <= 0)
				return d * 0.8;

			/*
			 * Past its end: a dome of the radius there where it is small and ends so (Dome: a phalanx, a toe; the root of the
			 * thumb was cut flat), else flat, rounded at its rim (a dome of a wide end would stand out of what it goes into).
			 */
			if (shape.Dome) {
				var rho = Math.sqrt(x * x + y * y);
				var reach = Math.sqrt(rho * rho + along * along);

				/*
				 * Even: a round of a radius that turns round it (an ellipse) goes to the mean of its radius at its pole, so
				 * its tip is smooth. Regression: a navel at the end of a flat trunk of a creature.
				 */
				if (shape.Even) {
					var end = t < shape.Range[0] ? shape.Range[0] : shape.Range[1];
					var own = rho - d;
					var mean = (this.LoftRadius(shape, end, 0) + this.LoftRadius(shape, end, Math.PI / 2) + this.LoftRadius(shape, end, Math.PI) + this.LoftRadius(shape, end, -Math.PI / 2)) / 4;
					var w = reach > 1e-9 ? rho / reach : 0;

					return (reach - (mean + (own - mean) * w)) * 0.8;
				}

				return (reach - (rho - d)) * 0.8;
			}

			return (d > 0 ? Math.sqrt(d * d + along * along) : along) * 0.8;
		}

		if (shape.Kind === 'ellipsoid') {
			var q = [(p[0] - shape.At[0]) / shape.Radii[0], (p[1] - shape.At[1]) / shape.Radii[1], (p[2] - shape.At[2]) / shape.Radii[2]];
			var k0 = Math.hypot(q[0], q[1], q[2]);
			var k1 = Math.hypot(q[0] / shape.Radii[0], q[1] / shape.Radii[1], q[2] / shape.Radii[2]);

			return k1 > 1e-12 ? k0 * (k0 - 1) / k1 : -Math.min(shape.Radii[0], shape.Radii[1], shape.Radii[2]);
		}

		if (shape.Kind === 'box') {
			var dx = Math.abs(p[0] - shape.At[0]) - shape.Half[0] + shape.Round;
			var dy = Math.abs(p[1] - shape.At[1]) - shape.Half[1] + shape.Round;
			var dz = Math.abs(p[2] - shape.At[2]) - shape.Half[2] + shape.Round;

			return Math.hypot(Math.max(dx, 0), Math.max(dy, 0), Math.max(dz, 0)) + Math.min(Math.max(dx, dy, dz), 0) - shape.Round;
		}

		/* A round cone: the segment From To, its radius going from R1 to R2. */
		a = shape.From;
		b = shape.To;
		ba = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
		pa = [p[0] - a[0], p[1] - a[1], p[2] - a[2]];
		l2 = ba[0] * ba[0] + ba[1] * ba[1] + ba[2] * ba[2] || 1e-12;
		t = Math.max(0, Math.min(1, (pa[0] * ba[0] + pa[1] * ba[1] + pa[2] * ba[2]) / l2));
		d = Math.hypot(pa[0] - ba[0] * t, pa[1] - ba[1] * t, pa[2] - ba[2] * t);

		return d - (shape.R1 + (shape.R2 - shape.R1) * t);
	},

	/* The bounds of a shape, grown by its blend: [x0, y0, z0, x1, y1, z1]. */
	ShapeBounds: function (shape) {
		/*
		 * As far out as it melts (by its Melt, else its Blend). Regression: of its Blend alone, a shape melted wider than that
		 * (the root of a finger) was cut off by its bounds, a straight line across the hand.
		 */
		var grow = Math.max(shape.Blend || 0, shape.Melt || 0) * 2;
		var r;

		if (shape.Kind === 'hair') {
			r = shape.Of.Most + shape.Thick * 1.5 + grow;

			return [shape.Of.From[0] - r, shape.Bottom - grow, shape.Of.From[2] - r, shape.Of.From[0] + r, shape.Of.To[1] + shape.Thick + grow, shape.Of.From[2] + r];
		}

		if (shape.Kind === 'plate') {
			r = shape.Reach + grow;

			return [shape.At[0] - r, shape.At[1] - r, shape.At[2] - r, shape.At[0] + r, shape.At[1] + r, shape.At[2] + r];
		}

		if (shape.Kind === 'loft') {
			var a = [0, 1].map(function (k) {
				var t = shape.Range[k] * shape.Length;

				return [shape.From[0] + shape.U[0] * t, shape.From[1] + shape.U[1] * t, shape.From[2] + shape.U[2] * t];
			});

			r = shape.Most + grow;

			return [Math.min(a[0][0], a[1][0]) - r, Math.min(a[0][1], a[1][1]) - r, Math.min(a[0][2], a[1][2]) - r, Math.max(a[0][0], a[1][0]) + r, Math.max(a[0][1], a[1][1]) + r, Math.max(a[0][2], a[1][2]) + r];
		}

		if (shape.Kind === 'cone') {
			r = Math.max(shape.R1, shape.R2) + grow;

			return [Math.min(shape.From[0], shape.To[0]) - r, Math.min(shape.From[1], shape.To[1]) - r, Math.min(shape.From[2], shape.To[2]) - r, Math.max(shape.From[0], shape.To[0]) + r, Math.max(shape.From[1], shape.To[1]) + r, Math.max(shape.From[2], shape.To[2]) + r];
		}

		r = shape.Kind === 'ball' ? [shape.R, shape.R, shape.R] : shape.Kind === 'ellipsoid' ? shape.Radii : shape.Half;

		return [shape.At[0] - r[0] - grow, shape.At[1] - r[1] - grow, shape.At[2] - r[2] - grow, shape.At[0] + r[0] + grow, shape.At[1] + r[1] + grow, shape.At[2] + r[2] + grow];
	},

	/*
	 * How far a point is out of the body: the shapes of the trunk melted together (smooth union), the cut ones taken away;
	 * each limb melted into the trunk, the limbs then joined as they are (no limb melts into another: Limb).
	 */
	Distance: function (shapes, p) {
		var trunk = 1e9;
		/* Lists of its own, used again (it is called millions of times a body: no list or object made a call). */
		var held = this.DistanceHeld || (this.DistanceHeld = {Shapes: [], Values: [], Names: [], Own: []});
		var count = 0;
		var limbs = 0;
		var d;
		var i;
		var j;

		for (i = 0; i < shapes.length; i++) {
			var shape = shapes[i];
			var b = shape.Bounds;
			if (b && (p[0] < b[0] || p[1] < b[1] || p[2] < b[2] || p[0] > b[3] || p[1] > b[4] || p[2] > b[5])) continue;

			if (shape.Limb) {
				held.Shapes[count] = shape;
				held.Values[count] = this.ShapeDistance(shape, p);
				count++;
			}
			else {
				trunk = this.Melt(trunk, shape, this.ShapeDistance(shape, p));
			}
		}

		if (!count)
			return trunk;

		for (i = 0; i < count; i++) {
			for (j = 0; j < limbs && held.Names[j] !== held.Shapes[i].Limb; j++);

			if (j === limbs) {
				held.Names[j] = held.Shapes[i].Limb;
				held.Own[j] = trunk;
				limbs++;
			}

			held.Own[j] = this.Melt(held.Own[j], held.Shapes[i], held.Values[i]);
		}

		d = trunk;

		for (j = 0; j < limbs; j++)
			d = Math.min(d, held.Own[j]);

		return d;
	},

	/* A shape melted into what is (smooth union by its Melt, else its Blend; a cut one taken away). */
	Melt: function (into, shape, e) {
		var k = shape.Melt === undefined ? shape.Blend : shape.Melt;
		var hh;

		if (shape.Cut) {
			/* Smooth subtraction. */
			hh = Math.max(0, Math.min(1, 0.5 - 0.5 * (into + e) / k));

			return into * (1 - hh) + -e * hh + k * hh * (1 - hh);
		}

		hh = Math.max(0, Math.min(1, 0.5 + 0.5 * (e - into) / k));

		return e * (1 - hh) + into * hh - k * hh * (1 - hh);
	},

	Near: function (shapes, p) {
		var self = this;

		return shapes.filter(function (shape) {
			var b = shape.Bounds;

			return !shape.Cut && (!b || !(p[0] < b[0] || p[1] < b[1] || p[2] < b[2] || p[0] > b[3] || p[1] > b[4] || p[2] > b[5]));
		}).map(function (shape) {
			return {Shape: shape, Distance: self.ShapeDistance(shape, p)};
		});
	},

	/*
	 * The skin of the shapes: surface nets over a grid of cells of size Detail, made only where the surface passes (the coarse
	 * cells, 4 times larger, that it crosses or nears). {Positions, Normals, Indices}.
	 */
	Skin: function (shapes, detail) {
		var self = this;
		var fine = detail;
		var coarse = fine * 4;
		var low = [Infinity, Infinity, Infinity];
		var high = [-Infinity, -Infinity, -Infinity];
		var values = {};
		var cells = {};
		var positions = [];
		var normals = [];
		var indices = [];
		var crossing = [];
		var made = [];
		var x;
		var y;
		var z;

		shapes.forEach(function (shape) {
			var b = shape.Bounds = self.ShapeBounds(shape);

			low = [Math.min(low[0], b[0]), Math.min(low[1], b[1]), Math.min(low[2], b[2])];
			high = [Math.max(high[0], b[3]), Math.max(high[1], b[4]), Math.max(high[2], b[5])];
		});

		var n = [Math.ceil((high[0] - low[0]) / coarse) + 1, Math.ceil((high[1] - low[1]) / coarse) + 1, Math.ceil((high[2] - low[2]) / coarse) + 1];
		var steps = Math.round(coarse / fine);
		var nf = [n[0] * steps + 1, n[1] * steps + 1, n[2] * steps + 1];
		/*
		 * What the field is at each corner (NaN: not yet) and the corner of each cell (-2: not yet), in lists of numbers when
		 * the grid is not too big: a lookup of an object was a quarter of the time of a body.
		 */
		var whole = nf[0] * nf[1] * nf[2];
		var at = [0, 0, 0];

		if (whole < 4e7) {
			values = new Float32Array(whole).fill(NaN);
			cells = new Int32Array(whole).fill(-2);
		}

		function value (i, j, k) {
			var key = i + nf[0] * (j + nf[1] * k);
			var v = values[key];

			if (v === undefined || v !== v) {
				at[0] = low[0] + i * fine;
				at[1] = low[1] + j * fine;
				at[2] = low[2] + k * fine;
				v = values[key] = self.Distance(shapes, at);
			}

			return v;
		}

		/* The coarse cells the surface passes near: their middle within a diagonal of it (seeds: it is followed from them). */
		for (z = 0; z < n[2]; z++) {
			for (y = 0; y < n[1]; y++) {
				for (x = 0; x < n[0]; x++) {
					var middle = self.Distance(shapes, [low[0] + (x + 0.5) * coarse, low[1] + (y + 0.5) * coarse, low[2] + (z + 0.5) * coarse]);
					if (Math.abs(middle) < coarse * 1.6)
						crossing.push([x, y, z]);
				}
			}
		}

		/* A fine cell the surface crosses has a corner of the skin: the mean of where it crosses the edges of the cell. */
		var edges = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];

		function cell (i, j, k) {
			var key = i + nf[0] * (j + nf[1] * k);
			var corners;
			var inside = 0;
			var sum = [0, 0, 0];
			var count = 0;

			if (cells[key] !== undefined && cells[key] !== -2) return cells[key];

			if (i < 0 || j < 0 || k < 0 || i >= nf[0] - 1 || j >= nf[1] - 1 || k >= nf[2] - 1) {
				cells[key] = -1;

				return -1;
			}

			corners = [value(i, j, k), value(i + 1, j, k), value(i, j + 1, k), value(i + 1, j + 1, k), value(i, j, k + 1), value(i + 1, j, k + 1), value(i, j + 1, k + 1), value(i + 1, j + 1, k + 1)];

			corners.forEach(function (v) {
				if (v < 0)
					inside++;
			});

			if (!inside || inside === 8) {
				cells[key] = -1;

				return -1;
			}

			edges.forEach(function (edge) {
				var a = corners[edge[0]];
				var b = corners[edge[1]];
				if (a < 0 === b < 0) return;

				var t = a / (a - b);

				sum[0] += (edge[0] & 1) + ((edge[1] & 1) - (edge[0] & 1)) * t;
				sum[1] += (edge[0] >> 1 & 1) + ((edge[1] >> 1 & 1) - (edge[0] >> 1 & 1)) * t;
				sum[2] += (edge[0] >> 2 & 1) + ((edge[1] >> 2 & 1) - (edge[0] >> 2 & 1)) * t;
				count++;
			});

			cells[key] = positions.length / 3;

			made.push([i, j, k]);
			positions.push(low[0] + (i + sum[0] / count) * fine, low[1] + (j + sum[1] / count) * fine, low[2] + (k + sum[2] / count) * fine);

			return cells[key];
		}

		/*
		 * A quad for each edge of the grid the surface crosses: the edge from the lowest corner P of a cell along an axis a is
		 * shared by the cells P, P - b, P - b - c, P - c (b, c the other two axes in turn); that order goes round a, so the
		 * quad faces +a, turned when the inside is at the far end.
		 */
		crossing.forEach(function (c) {
			var i;
			var j;
			var k;

			for (k = c[2] * steps; k < (c[2] + 1) * steps; k++) {
				for (j = c[1] * steps; j < (c[1] + 1) * steps; j++) {
					for (i = c[0] * steps; i < (c[0] + 1) * steps; i++)
						cell(i, j, k);
				}
			}
		});

		/* Each cell of a corner, those its quads made too (the surface past the coarse cells found), until none is left. */
		var done;

		for (done = 0; done < made.length; done++) {
			var p = made[done];

			/*
			 * The cells past it the other way too (its quads only reach the cells under it on each axis): the surface is
			 * followed all round from any cell of it. Regression: holes where no coarse cell found it from below.
			 */
			cell(p[0] + 1, p[1], p[2]);
			cell(p[0], p[1] + 1, p[2]);
			cell(p[0], p[1], p[2] + 1);

			[0, 1, 2].forEach(function (a) {
				var b = (a + 1) % 3;
				var d = (a + 2) % 3;
				var far = p.slice();
				var near = value(p[0], p[1], p[2]);
				var quad;

				far[a]++;

				if (near < 0 === value(far[0], far[1], far[2]) < 0) return;

				quad = [[0, 0], [1, 0], [1, 1], [0, 1]].map(function (step) {
					var q = p.slice();

					q[b] -= step[0];
					q[d] -= step[1];

					return cell(q[0], q[1], q[2]);
				});

				if (quad.indexOf(-1) >= 0) return;

				if (near < 0) indices.push(quad[0], quad[1], quad[2], quad[0], quad[2], quad[3]);
				else indices.push(quad[0], quad[2], quad[1], quad[0], quad[3], quad[2]);
			});
		}

		/*
		 * The skin made smooth (Taubin, its size kept) and its normals of the smooth skin. Regression: the corners where the
		 * grid found them and the normals of the field, its creases with them, made a body look carved of wood.
		 */
		return this.$Service('Meshes').Smooth({Positions: positions, Normals: normals, Indices: indices}, this.SmoothPasses);
	},

	/*
	 * The skin of the whole: the body of its Detail, each hand of cells of 3 mm at most (its fingers round) as a closed skin of
	 * its own over a palm of the body a little smaller, under it; their weights each of their own shapes.
	 */
	Body: function (shapes, o) {
		var self = this;
		var body = shapes.filter(function (shape) {
			return !shape.Face && !shape.Foot && (!shape.Hand || shape.Kind === 'box');
		}).map(function (shape) {
			var less = 0.0015 * o.Height;

			if (!shape.Hand) return shape;

			return Object.assign({}, shape, {Half: [shape.Half[0] - less, shape.Half[1] - less, shape.Half[2] - less], Round: Math.max(0, shape.Round - less)});
		});
		var parts = [body].concat(['Left', 'Right'].map(function (side) {
			return shapes.filter(function (shape) {
				return shape.Hand === side;
			});
		}), [shapes.filter(function (shape) {
			return shape.Face;
		})], ['Left', 'Right'].map(function (side) {
			return shapes.filter(function (shape) {
				return shape.Foot === side;
			});
		}));
		var made = {Positions: [], Normals: [], Indices: [], Joints: [], Weights: []};

		parts.forEach(function (list, index) {
			if (!list.length) return;

			/* The hands and the feet of 3 mm, the face of 2.5, the rest of Detail. */
			var skin = self.Skin(list, index === 3 ? Math.min(o.Detail, 0.0025) : index ? Math.min(o.Detail, 0.003) : o.Detail);
			var weighted = self.Weights(list, skin.Positions, o.Height);
			var base = made.Positions.length / 3;

			function add (into, from, shift) {
				var i;

				for (i = 0; i < from.length; i++)
					into.push(from[i] + shift);
			}

			add(made.Positions, skin.Positions, 0);
			add(made.Normals, skin.Normals, 0);
			add(made.Joints, weighted.Joints, 0);
			add(made.Weights, weighted.Weights, 0);
			add(made.Indices, skin.Indices, base);
		});

		return {Positions: made.Positions, Normals: made.Normals, Indices: made.Indices, Weighted: {Joints: made.Joints, Weights: made.Weights}};
	},

	/* The weights of each corner: the 4 bones whose shapes it is nearest, by how near (Joints, Weights: 4 a corner). */
	Weights: function (shapes, positions, scale) {
		var joints = [];
		var weights = [];
		var i;

		for (i = 0; i < positions.length; i += 3) {
			var p = [positions[i], positions[i + 1], positions[i + 2]];
			var near = this.Near(shapes, p);
			var by = {};
			var list;
			var total = 0;
			var closest = near.reduce(function (best, one) {
				return !best || one.Distance < best.Distance ? one : best;
			}, null);
			/* A corner of a limb goes with its own limb and the trunk, not with another limb near it (the other thigh). */
			var limb = closest ? closest.Shape.Limb || '' : '';
			if (limb)
				near = near.filter(function (one) {
					return !one.Shape.Limb || one.Shape.Limb === limb;
				});

			near.forEach(function (one) {
				var w = Math.exp(-Math.max(0, one.Distance) / (one.Shape.Blend * 0.6 + scale * 0.002));

				by[one.Shape.Bone] = (by[one.Shape.Bone] || 0) + w;
			});

			list = Object.keys(by).map(function (bone) {
				return [Number(bone), by[bone]];
			}).sort(function (a, b) {
				return b[1] - a[1];
			}).slice(0, 4);

			if (!list.length)
				list = [[0, 1]];

			list.forEach(function (one) {
				total += one[1];
			});

			while (list.length < 4)
				list.push([0, 0]);

			list.forEach(function (one) {
				joints.push(one[0]);
				weights.push(total ? one[1] / total : 0);
			});
		}

		return {Joints: joints, Weights: weights};
	},

	/*
	 * A ball of its own (an eye): its positions round a middle, its triangles in three lists by where they look (+Z): the
	 * white of it, its iris and its pupil (Parts), each drawn of a material of its own.
	 */
	Ball: function (center, radius, rows) {
		var positions = [];
		var normals = [];
		var parts = [[], [], []];
		var r;
		var c;

		for (r = 0; r <= rows; r++) {
			var v = r / rows * Math.PI;

			for (c = 0; c <= rows * 2; c++) {
				var u = c / (rows * 2) * Math.PI * 2;
				/* Its pole looks forward (+Z): the iris and the pupil end on its rings, round (regression: a pole up cut them jagged). */
				var n = [Math.sin(v) * Math.sin(u), -Math.sin(v) * Math.cos(u), Math.cos(v)];

				positions.push(center[0] + n[0] * radius, center[1] + n[1] * radius, center[2] + n[2] * radius);
				normals.push(n[0], n[1], n[2]);
			}
		}

		/*
		 * The rows go from the front back: the pupil the rows within 10 degrees of it, the iris within 30 (an eye of 12 mm: a
		 * pupil of 4, an iris of 12), each row whole. Regression: of the mean of its corners the edge of the iris was a saw,
		 * and it took most of the eye.
		 */
		function where (row) {
			var turn = (row + 0.5) / rows * 180;

			return turn < 10 ? 2 : turn < 30 ? 1 : 0;
		}

		for (r = 0; r < rows; r++) {
			for (c = 0; c < rows * 2; c++) {
				var a = r * (rows * 2 + 1) + c;
				var b = a + rows * 2 + 1;

				parts[where(r)].push(a, b, a + 1);
				parts[where(r)].push(a + 1, b, b + 1);
			}
		}

		return {Positions: positions, Normals: normals, Parts: parts};
	},

	Asset: function (options) {
		var self = this;
		var o = this.Options(options);
		var bones = this.Skeleton(o);
		var shapes = this.Shapes(o, bones);
		var skin = this.Body(shapes, o);
		var weighted = skin.Weighted;
		var color = this.Color(o.Color);
		var iris = this.Color(o.Eyes);
		var nodes;
		var eyes;
		var skins;

		/* The nodes: each bone at its place in its parent (its rest standing as a T: no turn), then the skin and the eyes. */
		nodes = bones.map(function (bone) {
			var parent = bone.Parent === -1 ? [0, 0, 0] : bones[bone.Parent].At;

			return {Name: bone.Name, Parent: bone.Parent, Children: [], Translation: [bone.At[0] - parent[0], bone.At[1] - parent[1], bone.At[2] - parent[2]], Rotation: [0, 0, 0, 1], Scale: [1, 1, 1], Mesh: -1, Skin: -1};
		});

		nodes.forEach(function (node, index) {
			if (node.Parent !== -1)
				nodes[node.Parent].Children.push(index);
		});

		skins = [{Joints: bones.map(function (bone, index) {
			return index;
		}), Inverse: new Float32Array([].concat.apply([], bones.map(function (bone) {
			return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -bone.At[0], -bone.At[1], -bone.At[2], 1];
		})))}];

		nodes.push({Name: 'Body', Parent: -1, Children: [], Translation: [0, 0, 0], Rotation: [0, 0, 0, 1], Scale: [1, 1, 1], Mesh: 0, Skin: 0});

		/* The eyes: balls on the bones of the eyes, wholly theirs. */
		eyes = ['LeftEye', 'RightEye'].map(function (name) {
			var index = self.Find(bones, name);
			var ball = self.Ball(bones[index].At, 0.0068 * o.Head * o.Height, 36);
			var count = ball.Positions.length / 3;
			var i;

			ball.Joints = [];
			ball.Weights = [];

			for (i = 0; i < count; i++) {
				ball.Joints.push(index, 0, 0, 0);
				ball.Weights.push(1, 0, 0, 0);
			}

			return ball;
		});

		nodes.push({Name: 'Eyes', Parent: -1, Children: [], Translation: [0, 0, 0], Rotation: [0, 0, 0, 1], Scale: [1, 1, 1], Mesh: 1, Skin: 0});

		/* The hair, a mesh of its own (Hair, of its material). */
		var hair = this.BodyData(o) ? this.Hair(o, bones, shapes) : null;
		var cards = hair ? this.HairCards(o, bones, shapes) : null;

		if (hair)
			nodes.push({Name: 'Hair', Parent: -1, Children: [], Translation: [0, 0, 0], Rotation: [0, 0, 0, 1], Scale: [1, 1, 1], Mesh: 2, Skin: 0});

		if (cards)
			nodes.push({Name: 'HairCards', Parent: -1, Children: [], Translation: [0, 0, 0], Rotation: [0, 0, 0, 1], Scale: [1, 1, 1], Mesh: 3, Skin: 0});

		var clips = this.Clips(bones, o);
		var motions = {};
		var picture = this.HairPicture(this.Color(o.HairColor));

		clips.forEach(function (clip) {
			if (clip.Stride)
				motions[clip.Name] = {Animation: clip, Stride: clip.Stride};
		});

		return {
			Nodes: nodes,
			Meshes: [[{Geometry: {Positions: new Float32Array(skin.Positions), Normals: new Float32Array(skin.Normals), UVs: new Float32Array(skin.Positions.length / 3 * 2), Colors: null, Indices: skin.Positions.length / 3 > 65535 ? new Uint32Array(skin.Indices) : new Uint16Array(skin.Indices), Joints: new Float32Array(weighted.Joints), Weights: new Float32Array(weighted.Weights)}, Material: 0}], this.Joined(eyes).map(function (geometry, index) {
				return {Geometry: geometry, Material: 1 + index};
			})].concat(hair ? [[{Geometry: hair, Material: 4}]] : [], cards ? [[{Geometry: cards, Material: 5}]] : []),
			Materials: [this.Material('Skin', color, 0.62), this.Material('Eyes', [0.92, 0.9, 0.88], 0.12), this.Material('Iris', iris, 0.1), this.Material('Pupil', [0.02, 0.02, 0.025], 0.05), this.Material('Hair', this.Color(o.HairColor), 0.78), this.CardsMaterial()],
			Images: [{Data: null, Type: '', URI: '', Picture: picture, Mean: picture.Mean}],
			Skins: skins,
			Animations: clips,
			Motions: motions,
			Lights: [],
			Scene: nodes.map(function (node, index) {
				return node.Parent === -1 ? index : -1;
			}).filter(function (index) {
				return index >= 0;
			})
		};
	},

	/* Balls as one: their corners shared, a geometry for each of their lists of triangles. */
	Joined: function (balls) {
		var made = {Positions: [], Normals: [], Joints: [], Weights: []};
		var lists = [[], [], []];

		balls.forEach(function (ball) {
			var base = made.Positions.length / 3;

			['Positions', 'Normals', 'Joints', 'Weights'].forEach(function (key) {
				made[key].push.apply(made[key], ball[key]);
			});

			ball.Parts.forEach(function (part, which) {
				part.forEach(function (index) {
					lists[which].push(base + index);
				});
			});
		});

		var shared = {Positions: new Float32Array(made.Positions), Normals: new Float32Array(made.Normals), UVs: new Float32Array(made.Positions.length / 3 * 2), Colors: null, Joints: new Float32Array(made.Joints), Weights: new Float32Array(made.Weights)};

		return lists.map(function (list) {
			return Object.assign({}, shared, {Indices: new Uint16Array(list)});
		});
	},

	/* The material of the cards of hair: its picture (the first of the asset), cut by its alpha, seen from both sides. */
	CardsMaterial: function () {
		var made = this.Material('HairCards', [1, 1, 1], 0.7);

		made.ColorMap = {Image: 0, Sampler: null, Set: 0, Offset: [0, 0], Repeat: [1, 1], Scale: 1, Strength: 1};
		made.Alpha = 'MASK';
		made.Cutoff = 0.4;
		made.DoubleSided = true;
		made.Specular = 0.5;

		return made;
	},

	Material: function (name, color, rough) {
		return {Name: name, BaseColor: [color[0], color[1], color[2], 1], Metallic: 0, Roughness: rough, Emissive: [0, 0, 0], Clearcoat: 0, CoatRoughness: 0, Transmission: 0, ColorMap: null, MetalMap: null, NormalMap: null, OcclusionMap: null, EmissiveMap: null, Alpha: 'OPAQUE', Cutoff: 0.5, DoubleSided: false, Unlit: false, Specular: 1, SpecularColor: [1, 1, 1], SpecularMap: null};
	},

	Color: function (value) {
		var text = String(value || '').replace('#', '');

		if (Array.isArray(value))
			return value.slice(0, 3);

		return text.length === 6 ? [parseInt(text.slice(0, 2), 16) / 255, parseInt(text.slice(2, 4), 16) / 255, parseInt(text.slice(4, 6), 16) / 255] : [0.8, 0.75, 0.7];
	},

	/* SceneMannequin: poses and clips */

	/* A turn of degrees round x, then y, then z of the parent: a quaternion. */
	Turn: function (degrees) {
		var r = Math.PI / 360;
		var x = [Math.sin((degrees[0] || 0) * r), 0, 0, Math.cos((degrees[0] || 0) * r)];
		var y = [0, Math.sin((degrees[1] || 0) * r), 0, Math.cos((degrees[1] || 0) * r)];
		var z = [0, 0, Math.sin((degrees[2] || 0) * r), Math.cos((degrees[2] || 0) * r)];

		function times (a, b) {
			return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
		}

		/* The arm lowered first (z, its own), then swung (x) and turned (y). */
		return times(y, times(x, z));
	},

	/*
	 * The turns of the bones of a pose: {Bone: [x, y, z] degrees} by names without the prefix and the side (L, R for Left,
	 * Right: LArm), a hand of fingers (LFingers: how far they curl, degrees; LThumb), Root ([x, y, z] metres, the hips moved)
	 * and Body ([x, y, z] degrees, the whole turned at the hips). {Turns: [quaternion of each bone], Root}.
	 */
	Pose: function (bones, pose) {
		var self = this;
		var turns = bones.map(function () {
			return [0, 0, 0, 1];
		});

		Object.keys(pose).forEach(function (key) {
			var value = pose[key];
			var name = key.replace(/^L(?=[A-Z])/, 'Left').replace(/^R(?=[A-Z])/, 'Right');
			var index;

			if (key === 'Root') return;

			if (/^(Left|Right)(Fingers|Thumb)$/.test(name)) {
				var side = name.indexOf('Left') === 0 ? 'Left' : 'Right';
				var fingers = /Thumb$/.test(name) ? ['Thumb'] : ['Index', 'Middle', 'Ring', 'Pinky'];

				fingers.forEach(function (finger) {
					[1, 2, 3].forEach(function (k) {
						/* A finger curls down round the axis along the palm (z of a hand held out). */
						var at = self.Find(bones, side + 'Hand' + finger + k);
						if (at >= 0)
							turns[at] = self.Turn(finger === 'Thumb' ? [0, (side === 'Left' ? -1 : 1) * value * 0.6, 0] : [0, 0, (side === 'Left' ? -1 : 1) * value]);
					});
				});

				return;
			}

			index = self.Find(bones, name === 'Body' ? 'Hips' : name);

			if (index >= 0)
				turns[index] = self.Turn(value);
		});

		return {Turns: turns, Root: pose.Root || [0, 0, 0]};
	},

	/* A clip of poses at moments of it (a function of the part of it, 0 to 1): channels of rotation for each bone and the hips moved. */
	Clip: function (bones, name, length, count, poseAt, loop, stride, hold, upper) {
		var self = this;
		var rest = bones[0].At;
		var times = [];
		var rotations = bones.map(function () {
			return [];
		});
		var places = [];
		var i;

		for (i = 0; i <= count; i++) {
			var t = i / count;
			var made = this.Pose(bones, poseAt(loop ? t % 1 : t));

			times.push(t * length);

			made.Turns.forEach(function (turn, index) {
				rotations[index].push(turn[0], turn[1], turn[2], turn[3]);
			});

			places.push(rest[0] + made.Root[0], rest[1] + made.Root[1], rest[2] + made.Root[2]);
		}

		var channels = bones.map(function (bone, index) {
			return {Node: index, Path: 'rotation', Times: new Float32Array(times), Values: new Float32Array(rotations[index]), Size: 4, Step: false};
		}).filter(function (channel) {
			var v = channel.Values;
			var k;

			/* A bone that never turns needs no channel. */
			for (k = 0; k < v.length; k += 4) {
				if (Math.abs(v[k]) > 1e-6 || Math.abs(v[k + 1]) > 1e-6 || Math.abs(v[k + 2]) > 1e-6) return true;
			}

			return false;
		});

		channels.push({Node: 0, Path: 'translation', Times: new Float32Array(times), Values: new Float32Array(places), Size: 3, Step: false});

		return {Name: name, Length: length, Channels: channels, Stride: stride || 0, Loop: loop !== false, Hold: !!hold, Upper: !!upper, Made: self.Prefix};
	},

	/* SceneMannequin: gaits of graphs */

	/* The clips of graphs of the library (blueprints/animation/<name>): each its own graph, an Application's in its place. */
	Gaits: ['idle', 'walk', 'jog', 'sprint', 'walk-back', 'run-back', 'strafe-left', 'strafe-right', 'strafe-left-run', 'strafe-right-run', 'crouch', 'crouch-walk', 'jump', 'jump-forward', 'stairs-up', 'stairs-down'],

	/* The length of a leg of the mannequin of no options (hip to ankle, metres): the graphs are of its size. */
	LegOf: function (bones) {
		var self = this;
		var sum = 0;

		[['LeftUpLeg', 'LeftLeg'], ['LeftLeg', 'LeftFoot']].forEach(function (pair) {
			var a = bones[self.Find(bones, pair[0])].At;
			var b = bones[self.Find(bones, pair[1])].At;

			sum += Math.sqrt((a[0] - b[0]) * (a[0] - b[0]) + (a[1] - b[1]) * (a[1] - b[1]) + (a[2] - b[2]) * (a[2] - b[2]));
		});

		return sum;
	},

	/*
	 * The values of a graph of a gait at a phase (0 to 1 of its cycle), a function: its graph run (of the library by its name,
	 * ElemenxGraphics/animation/<name>, or a graph given), each phase once.
	 */
	GaitValues: function (graph) {
		var blueprints = this.$Service('Blueprints');
		var read = typeof graph === 'string' ? Elemenx.Resources('Blueprints', 'ElemenxGraphics/animation/' + graph) : graph;
		var made;
		var cache = {};

		if (!read)
			throw new Error('Elemenx SceneMannequin: no graph of the gait ' + graph);

		made = blueprints.Code(read) || blueprints.Compile(read);

		return function (phase) {
			var key = Math.round(phase * 1e6);
			if (!cache[key])
				cache[key] = made.Run({}, {Phase: phase});

			return cache[key];
		};
	},

	/*
	 * The pose of a gait at a phase ({Bone: [x, y, z] degrees, Root: [x, y, z] metres}): of the values of its graph, the legs
	 * of the path of the feet. A foot on the ground is a point of the ground (the heel while its toes are up, the joint of the
	 * toes while its heel is) going back at the speed of the body, so it never slides; in the air it goes on, lifted (Lift),
	 * leaving and landing at the speed of the ground. Its pitch is of the graph; its ankle follows of the point and the pitch;
	 * the thigh and the knee are two bones that reach it, the knee ahead (and out by Pole); the toes stay flat on the ground
	 * while the heel is up (no more than ToeBend). The rest of the body is of the graph: the right side is the left half a
	 * cycle on (turns round y and z turned over), or its own keys (Right...); the hips are turned by Yaw, the chest by Chest
	 * of the world and the head looks ahead. Still: in place (the feet where they stand, both of one phase: a crouch, a jump).
	 * Back: the cycle run back in time. Offset: the legs half a cycle on (a gait mirrored). Scale: of the legs, over those of
	 * the mannequin the graph is of (its metres).
	 */
	GaitPose: function (bones, values, phase, scale, size) {
		var self = this;
		var D = Math.PI / 180;
		var v0 = values(0);
		var still = !!v0.Still;
		var at = v0.Back ? ((1 - phase) % 1 + 1) % 1 : phase;
		var offset = v0.Offset || 0;
		var direction = (v0.Direction || 0) * D;
		var travel = [Math.sin(direction), 0, Math.cos(direction)];
		var pose = {};
		var now = values(at);
		var hipsRest = bones[0].At;
		var height = v0.Height === undefined ? 1 : v0.Height;
		var vectors = this.$Service('Math').Vectors;
		var add = vectors.Add;
		var sub = vectors.Subtract;
		var times3 = vectors.Scale;
		var dot = vectors.Dot;
		var cross = vectors.Cross;
		var unit = vectors.Normalize;

		function times (a, b) {
			return [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
		}

		function back (q) {
			return [-q[0], -q[1], -q[2], q[3]];
		}

		function rotate (q, p) {
			var r = times(times(q, [p[0], p[1], p[2], 0]), back(q));

			return [r[0], r[1], r[2]];
		}

		function round (axis, angle) {
			var s = Math.sin(angle / 2);

			return [axis[0] * s, axis[1] * s, axis[2] * s, Math.cos(angle / 2)];
		}

		/* The part of a direction across another (a side, of a front). */
		function across (a, b) {
			return unit(sub(a, times3(b, dot(a, b))));
		}

		/* A quaternion of the columns of a matrix. */
		function basis (x, y, z) {
			var trace = x[0] + y[1] + z[2];
			var k;

			if (trace > 0) {
				k = 0.5 / Math.sqrt(trace + 1);

				return [(y[2] - z[1]) * k, (z[0] - x[2]) * k, (x[1] - y[0]) * k, 0.25 / k];
			}

			if (x[0] > y[1] && x[0] > z[2]) {
				k = 2 * Math.sqrt(1 + x[0] - y[1] - z[2]);

				return [0.25 * k, (y[0] + x[1]) / k, (z[0] + x[2]) / k, (y[2] - z[1]) / k];
			}

			if (y[1] > z[2]) {
				k = 2 * Math.sqrt(1 + y[1] - x[0] - z[2]);

				return [(y[0] + x[1]) / k, 0.25 * k, (z[1] + y[2]) / k, (z[0] - x[2]) / k];
			}

			k = 2 * Math.sqrt(1 + z[2] - x[0] - y[1]);

			return [(z[0] + x[2]) / k, (z[1] + y[2]) / k, 0.25 * k, (x[1] - y[0]) / k];
		}

		/* The turn that lays a direction a (its side s0) along b, its side as near s as it may be. */
		function lay (a, s0, b, s) {
			var side = across(s, b);

			return times(basis(b, side, cross(b, side)), back(basis(a, s0, cross(a, s0))));
		}

		/* A turn as the degrees of Turn (y of x of z). */
		function degrees (q) {
			var x = q[0];
			var y = q[1];
			var z = q[2];
			var w = q[3];

			return [Math.asin(Math.max(-1, Math.min(1, -2 * (y * z - x * w)))) / D, Math.atan2(2 * (x * z + y * w), 1 - 2 * (x * x + y * y)) / D, Math.atan2(2 * (x * y + z * w), 1 - 2 * (x * x + z * z)) / D];
		}

		function rest (name) {
			return bones[self.Find(bones, name)].At;
		}

		function turn (name) {
			pose[name] = pose[name] || [0, 0, 0];

			return pose[name];
		}

		/*
		 * A pose (Pose: lying, sitting, swimming): every bone of its keys, no path of the feet; the right side its own keys or
		 * the left's of the same moment, mirrored; the hips moved by Root.
		 */
		if (v0.Pose) {
			Object.keys(now).forEach(function (key) {
				var found = /^([A-Za-z0-9]+)\.([xyz])$/.exec(key);
				var axis;

				if (/^(Left|Right)(Fingers|Thumb)$/.test(key)) {
					pose[key] = now[key];

					if (/^Left/.test(key) && now[key.replace('Left', 'Right')] === undefined)
						pose[key.replace('Left', 'Right')] = now[key];

					return;
				}

				if (!found || found[1] === 'Root') return;

				axis = 'xyz'.indexOf(found[2]);
				turn(found[1])[axis] = now[key];

				if (/^Left/.test(found[1]) && now[key.replace('Left', 'Right')] === undefined)
					turn(found[1].replace('Left', 'Right'))[axis] = (axis === 0 ? 1 : -1) * now[key];
			});

			pose.Root = [(now['Root.x'] || 0) * scale, (now['Root.y'] || 0) * scale, (now['Root.z'] || 0) * scale];

			return pose;
		}

		/* The turns of the graph: each Bone.axis, the right side the left's half a cycle on (or of one phase, in place). */
		Object.keys(now).forEach(function (key) {
			var found = /^([A-Za-z0-9]+)\.([xyz])$/.exec(key);
			var axis;
			var other;

			/* How far the fingers curl (a hand's, the other's half a cycle on): of one number each. */
			if (/^Left(Fingers|Thumb)$/.test(key)) {
				pose[key] = still ? now[key] : values((at + offset) % 1)[key];

				if (now[key.replace('Left', 'Right')] === undefined)
					pose[key.replace('Left', 'Right')] = still ? now[key] : values((at + 0.5 + offset) % 1)[key];

				return;
			}

			if (/^Right(Fingers|Thumb)$/.test(key)) {
				pose[key] = now[key];

				return;
			}

			if (!found || found[1] === 'Root') return;

			axis = 'xyz'.indexOf(found[2]);

			if (/^Left/.test(found[1])) {
				turn(found[1])[axis] = still ? now[key] : values((at + offset) % 1)[key];
				other = key.replace('Left', 'Right');

				if (now[other] === undefined)
					turn(found[1].replace('Left', 'Right'))[axis] = (axis === 0 ? 1 : -1) * (still ? now[key] : values((at + 0.5 + offset) % 1)[key]);
			}
			else {
				turn(found[1])[axis] = now[key];
			}
		});

		/* The body turned: the hips to the travel, the chest of the world, the head ahead. */
		if (v0.Yaw || v0.Chest) {
			turn('Hips')[1] += v0.Yaw || 0;
			['Spine', 'Spine1', 'Spine2'].forEach(function (name) {
				turn(name)[1] += ((v0.Chest || 0) - (v0.Yaw || 0)) / 3;
			});
			turn('Neck')[1] -= (v0.Chest || 0) * 0.3;
			turn('Head')[1] -= (v0.Chest || 0) * 0.7;
		}

		var hipsTurn = this.Turn(pose.Hips || [0, 0, 0]);
		var hipsAt = [(now['Root.x'] || 0) * scale, hipsRest[1] * height + (now['Root.y'] || 0) * scale, (now['Root.z'] || 0) * scale];

		pose.Root = sub(hipsAt, hipsRest);

		['Left', 'Right'].forEach(function (side, which) {
			var sign = which === 0 ? 1 : -1;
			var part = still ? at : (at + which * 0.5 + offset) % 1;
			var mine = values(part);
			var up = rest(side + 'UpLeg');
			var knee = rest(side + 'Leg');
			var ankle = rest(side + 'Foot');
			var ball = rest(side + 'ToeBase');
			var thigh = Math.sqrt(dot(sub(knee, up), sub(knee, up)));
			var shank = Math.sqrt(dot(sub(ankle, knee), sub(ankle, knee)));
			var stance = v0.Stance === undefined ? 1 : v0.Stance;
			var stride = (v0.Stride || 0) * scale;
			var reach = v0[side + 'Reach'] !== undefined ? v0[side + 'Reach'] : v0.Reach || 0;
			var width = (v0[side + 'Width'] !== undefined ? v0[side + 'Width'] : v0.Width || 0) * scale;
			var own = function (name) {
				return mine[side + name] !== undefined ? mine[side + name] : mine[name];
			};
			var pitch = (own('FootPitch') || 0) * D;
			var yaw = direction + sign * (v0.ToeOut || 0) * D;
			var footTurn = times(round([0, 1, 0], yaw), round([1, 0, 0], pitch));
			var toe = own('Toe') || 0;
			var bend = v0.ToeBend === undefined ? 30 : v0.ToeBend;
			var along;
			var lift = 0;
			var t;
			var swing;

			/* Where along the travel the heel's ground point is, and how high the ankle goes. */
			if (still) {
				along = reach * scale + (own('Along') || 0) * scale;
				lift = Math.max(0, (v0.Follow ? (now['Root.y'] || 0) : 0) + (own('Lift') || 0)) * scale;
			}
			else if (part < stance) {
				along = stride * (reach - part);
			}
			else {
				t = (part - stance) / (1 - stance);

				/* Forward of the body in the air: a curve of Hermite, leaving and landing at the speed of the ground. */
				var from = stride * (reach - stance);
				var to = stride * reach;
				var tangent = -stride * (1 - stance);

				along = (2 * t * t * t - 3 * t * t + 1) * from + (t * t * t - 2 * t * t + t) * tangent + (-2 * t * t * t + 3 * t * t) * to + (t * t * t - t * t) * tangent;

				/* Its Lift and Swing are keys of the part of the swing: the graph run at that part (else an arc of the number Lift). */
				swing = values(t);
				lift = (swing.Lift !== undefined ? Math.max(0, swing.Lift) : (v0.Lift || 0) * Math.pow(Math.sin(Math.PI * t), v0.LiftShape || 1.2)) * scale;

				/* The foot a little back or on of the plain path in the air (the heel kicked up behind), a part of the stride. */
				if (swing.Swing !== undefined)
					along += stride * swing.Swing * Math.sin(Math.PI * t);
			}

			/* The toes flat on the ground while the heel is up; off the ground they come back to the keys, the tip clear. */
			if ((still ? lift < 0.002 : part < stance) && pitch > 0)
				toe = Math.max(-bend, -pitch / D);

			if (!still && part >= stance)
				toe += (Math.max(-bend, Math.min(0, -pitch / D)) - toe) * Math.max(0, 1 - t / 0.3);

			/* The ground point, then the pivot of the foot on it: the heel while the toes are up, the joint of the toes while the heel is. */
			var ground = add(times3(travel, along), [sign * width, 0, 0]);
			var heel = [0, 0, ankle[2] - 0.035 * size];
			var restBall = [ball[0] - ankle[0], ball[1], ball[2]];
			var restAnkle = [0, ankle[1], ankle[2]];
			var pivot = pitch > 0 ? restBall : heel;
			var pivotAt = add(ground, rotate(round([0, 1, 0], yaw), sub(pivot, heel)));
			var ankleAt = add(add(pivotAt, rotate(footTurn, sub(restAnkle, pivot))), [0, lift, 0]);

			/* Two bones to the ankle: the hip of the hips turned, the knee ahead (out by Pole). */
			var hip = add(hipsAt, rotate(hipsTurn, sub(up, hipsRest)));
			var reachTo = sub(ankleAt, hip);
			var d = Math.min(Math.sqrt(dot(reachTo, reachTo)), (thigh + shank) * 0.9995);
			var dir = unit(reachTo);
			var poleYaw = direction + sign * (v0.Pole || 0) * D;
			var poleWant = [Math.sin(poleYaw), 0, Math.cos(poleYaw)];
			var alpha = Math.acos(Math.max(-1, Math.min(1, (thigh * thigh + d * d - shank * shank) / (2 * thigh * d))));
			var kneeAt = add(hip, add(times3(dir, thigh * Math.cos(alpha)), times3(across(poleWant, dir), thigh * Math.sin(alpha))));
			var ankleReached = add(hip, times3(dir, d));
			var thighDir = unit(sub(knee, up));
			var shankDir = unit(sub(ankle, knee));
			var thighWorld = lay(thighDir, across([0, 0, 1], thighDir), unit(sub(kneeAt, hip)), poleWant);
			var shankWorld = lay(shankDir, across([0, 0, 1], shankDir), unit(sub(ankleReached, kneeAt)), poleWant);

			pose[side + 'UpLeg'] = degrees(times(back(hipsTurn), thighWorld));
			pose[side + 'Leg'] = degrees(times(back(thighWorld), shankWorld));
			pose[side + 'Foot'] = degrees(times(back(shankWorld), footTurn));
			pose[side + 'ToeBase'] = [toe, 0, 0];
		});

		return pose;
	},

	/*
	 * A clip of a graph of a gait (a graph, or the name of one of the library: blueprints/animation/<name>) for these bones:
	 * its frames posed (GaitPose) at a rate of 30 a second, the hips moved, {Name, Length, Channels, Stride (metres a cycle
	 * over the height, what the feet travel: they do not slide), Loop, Made}. Options: those of Options (Height: its height),
	 * Name (of the clip).
	 */
	Gait: function (bones, graph, options) {
		var self = this;
		var o = this.Options(options);
		var values = this.GaitValues(graph);
		var v0 = values(0);
		var scale = this.LegOf(bones) / this.LegOf(this.Skeleton({}));
		var length = (v0.Length || 1) * Math.sqrt(scale);
		var name = (options && options.Name) || (typeof graph === 'string' ? graph : String(graph.name || 'gait').replace(/^animation-/, ''));
		var loop = v0.Loop === undefined || !!v0.Loop;

		return this.Clip(bones, name, length, Math.max(24, Math.round(length * 30)), function (t) {
			return self.GaitPose(bones, values, t, scale, o.Height);
		}, loop, v0.Still ? 0 : (v0.Stride || 0) * scale / o.Height, !!v0.Hold, !!v0.Upper);
	},

	/*
	 * A clip of a graph as the skeleton and the clip of a file of FBX are read (Fbx.Parse): {Bones: [{Name (with no prefix),
	 * Parent, Translation (metres, of its parent), Pre, Rotation (degrees, its rest: none)}], Length, Curves: {bone: {R: [x,
	 * y, z], T (the hips): [x, y, z]}}, Stride (metres a cycle), Leg (hip to ankle, metres), Loop, Hold, Upper}, the curves of
	 * degrees in the order of FBX (x turns first), unwrapped frame to frame. So SceneModels.Retarget lays it on any skeleton
	 * by the roles of its bones, as it lays a clip of Mixamo. Options: those of Gait.
	 */
	Source: function (graph, options) {
		var read = typeof graph === 'string' && !options ? Elemenx.Resources('Blueprints', 'ElemenxGraphics/animation/' + graph) : null;
		var text = read ? JSON.stringify(read) : '';
		/* Of a graph of the library as it is now, made once (a graph changed is made again: its text is another). */
		var kept = read && this.Sources ? this.Sources[graph] : null;
		if (kept && kept.Text === text) return kept.Clip;

		var bones = this.Skeleton(options || {});
		var clip = this.Gait(bones, graph, options);
		var curves = {};
		var degrees = 180 / Math.PI;

		/* A quaternion as degrees x, y, z of a matrix Rz Ry Rx (FBX: x turns first). */
		function euler (q) {
			var x = q[0];
			var y = q[1];
			var z = q[2];
			var w = q[3];
			var m20 = 2 * (x * z - y * w);

			return [Math.atan2(2 * (y * z + x * w), 1 - 2 * (x * x + y * y)) * degrees, Math.asin(Math.max(-1, Math.min(1, -m20))) * degrees, Math.atan2(2 * (x * y + z * w), 1 - 2 * (y * y + z * z)) * degrees];
		}

		clip.Channels.forEach(function (channel) {
			var times = Array.prototype.slice.call(channel.Times);
			var own = curves[channel.Node] = curves[channel.Node] || {};
			var axes = [[], [], []];
			var k;

			if (channel.Path === 'rotation') {
				for (k = 0; k < times.length; k++) {
					var turned = euler([channel.Values[k * 4], channel.Values[k * 4 + 1], channel.Values[k * 4 + 2], channel.Values[k * 4 + 3]]);

					turned.forEach(function (value, axis) {
						var last = axes[axis][k - 1];

						/* The short way from the frame before: no jump of 360 degrees between two keys. */
						axes[axis].push(last === undefined ? value : value + Math.round((last - value) / 360) * 360);
					});
				}

				own.R = axes.map(function (values) {
					return {Times: times, Values: values};
				});

				return;
			}

			for (k = 0; k < times.length; k++) {
				axes[0].push(channel.Values[k * 3]);
				axes[1].push(channel.Values[k * 3 + 1]);
				axes[2].push(channel.Values[k * 3 + 2]);
			}

			own.T = axes.map(function (values) {
				return {Times: times, Values: values};
			});
		});

		var source = {
			Bones: bones.map(function (bone) {
				var parent = bone.Parent === -1 ? [0, 0, 0] : bones[bone.Parent].At;

				return {ID: bone.Name, Name: bone.Name.replace(/^.*:/, ''), Parent: bone.Parent, Translation: [bone.At[0] - parent[0], bone.At[1] - parent[1], bone.At[2] - parent[2]], Pre: [0, 0, 0], Rotation: [0, 0, 0]};
			}),
			Length: clip.Length,
			Curves: curves,
			Stride: clip.Stride * this.Options(options).Height,
			Leg: this.LegOf(bones),
			Loop: clip.Loop,
			Hold: clip.Hold,
			Upper: clip.Upper
		};

		if (read) {
			this.Sources = this.Sources || {};
			this.Sources[graph] = {Text: text, Clip: source};
		}

		return source;
	},

	/* The poses, of graphs of the library too (blueprints/animation/<name>): standing, lying, crawling, aiming, seated, hanging, swimming. */
	Poses: ['t-pose', 'attention', 'lie-front', 'lie-back', 'lie-left', 'lie-right', 'crawl', 'aim-hip', 'aim-shoulder', 'aim-bow', 'sit', 'sit-ground', 'drive', 'hang', 'pull-up', 'swim-breaststroke', 'swim-crawl', 'swim-back'],

	/* The actions, of graphs of the library too, laid on a skeleton when first played (SceneModels): boarding, floating, falling, hits, death, blows, reloading, using, vaulting. */
	Actions: ['float', 'fall', 'land', 'hit', 'stagger', 'die', 'reload', 'punch', 'attack', 'sword-slash', 'sword-thrust', 'block', 'interact', 'pick-up', 'vault', 'cast', 'enter-car', 'climb-step', 'climb-ladder', 'canopy-in'],

	/* Every clip of the person, each of its graph: the gaits (Gaits), then the poses (Poses). */
	Clips: function (bones, options) {
		var self = this;
		var o = this.Options(options);

		return this.Gaits.concat(this.Poses).map(function (name) {
			return self.Gait(bones, name, o);
		});
	},

	/*
	 * A person of options as a model of SceneModels under a name, made the first time it is asked for (as a file is
	 * fetched), its clips named as they are (and idle, walk, run, jump as a Scene asks).
	 */
	Define: function (name, options) {
		var self = this;
		var o = this.Options(options);

		this.$Service('SceneModels').Define(name, {
			URL: 'mannequin:' + name,
			Group: 'characters',
			Type: 'unit',
			Size: o.Height,
			Clips: {run: 'jog'},
			Generate: function (callback) {
				var asset;

				try {
					asset = self.Asset(o);
				}
				catch (error) {
					callback(error, null);

					return;
				}

				callback(null, asset);
			}
		});

		return name;
	}
});
