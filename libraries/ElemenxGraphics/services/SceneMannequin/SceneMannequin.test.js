import { beforeAll, describe, expect, it } from 'vitest';
import { loadElemenx } from '../../../../tests/setup.js';
import { Use } from '../../../../tests/library.js';

describe('Contract: SceneMannequin, a person made of code: its skeleton of Mixamo, its skin, its weights and its clips', function () {
	var mannequin;
	var models;
	var asset;

	beforeAll(async function () {
		await loadElemenx();

		Use(['service:SceneModels', 'service:SceneMannequin']);

		mannequin = Elemenx.Service('SceneMannequin');
		models = Elemenx.Service('SceneModels');
		asset = mannequin.Asset({Detail: 0.014});
	});

	it('has the bones Mixamo names, the fingers, the eyes and the jaw among them, each of a parent before it', function () {
		var bones = mannequin.Skeleton({});
		var names = bones.map(function (bone) {
			return bone.Name;
		});

		['Hips', 'Spine2', 'Neck', 'Head', 'Jaw', 'LeftEye', 'RightEye', 'LeftArm', 'RightForeArm', 'LeftHandThumb3', 'RightHandPinky4', 'LeftUpLeg', 'RightToeBase'].forEach(function (name) {
			expect(names).toContain('mixamorig:' + name);
		});
		expect(bones.every(function (bone, index) {
			return bone.Parent < index;
		})).toBe(true);
		expect(bones[mannequin.Find(bones, 'HeadTop_End')].At[1]).toBeCloseTo(1.78, 1);
	});

	it('takes its proportions of options: taller, shorter legs, its numbers kept within their bounds', function () {
		var tall = mannequin.Skeleton({Height: 2});
		var legs = mannequin.Skeleton({Legs: 0.9});
		var normal = mannequin.Skeleton({});
		var knee = mannequin.Find(normal, 'LeftLeg');

		expect(tall[mannequin.Find(tall, 'HeadTop_End')].At[1]).toBeCloseTo(2, 1);
		expect(legs[knee].At[1]).toBeLessThan(normal[knee].At[1]);
		expect(mannequin.Options({Build: 7, Height: 'x'})).toMatchObject({Build: 1, Height: 1.78});
	});

	/* Its skin is closed (each edge of two triangles, nearly all), faces out, stands on the ground, and each corner is skinned whole. */
	it('makes a skin closed and facing out, standing on the ground, of weights that add to one', function () {
		var geometry = asset.Meshes[0][0].Geometry;
		var p = geometry.Positions;
		var edges = {};
		var open = 0;
		var out = 0;
		var low = Infinity;
		var high = -Infinity;
		var i;
		var k;

		for (i = 1; i < p.length; i += 3) {
			low = Math.min(low, p[i]);
			high = Math.max(high, p[i]);
		}

		for (i = 0; i < geometry.Indices.length; i += 3) {
			var a = geometry.Indices[i] * 3;
			var b = geometry.Indices[i + 1] * 3;
			var c = geometry.Indices[i + 2] * 3;
			var u = [p[b] - p[a], p[b + 1] - p[a + 1], p[b + 2] - p[a + 2]];
			var v = [p[c] - p[a], p[c + 1] - p[a + 1], p[c + 2] - p[a + 2]];
			var n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
			if (n[0] * geometry.Normals[a] + n[1] * geometry.Normals[a + 1] + n[2] * geometry.Normals[a + 2] > 0)
				out++;

			for (k = 0; k < 3; k++) {
				var x = geometry.Indices[i + k];
				var y = geometry.Indices[i + (k + 1) % 3];
				var key = Math.min(x, y) + ':' + Math.max(x, y);

				edges[key] = (edges[key] || 0) + 1;
			}
		}

		Object.keys(edges).forEach(function (key) {
			if (edges[key] === 1)
				open++;
		});

		expect(geometry.Indices.length / 3).toBeGreaterThan(5000);
		expect(open / Object.keys(edges).length).toBeLessThan(0.01);
		expect(out / (geometry.Indices.length / 3)).toBeGreaterThan(0.99);
		expect(low).toBeGreaterThan(-0.01);
		expect(low).toBeLessThan(0.02);
		expect(high).toBeCloseTo(1.78, 1);

		for (i = 0; i < geometry.Weights.length; i += 4)
			expect(geometry.Weights[i] + geometry.Weights[i + 1] + geometry.Weights[i + 2] + geometry.Weights[i + 3]).toBeCloseTo(1, 3);
	});

	/* The hand is of its own bones: a corner at a fingertip follows the finger, one at the wrist does not. */
	it('skins a fingertip to its finger and the eyes to the bones of the eyes', function () {
		var bones = mannequin.Skeleton({Detail: 0.014});
		var geometry = asset.Meshes[0][0].Geometry;
		var tip = bones[mannequin.Find(bones, 'LeftHandIndex4')].At;
		var best = -1;
		var nearest = Infinity;
		var finger = mannequin.Find(bones, 'LeftHandIndex3');
		var eyes = asset.Meshes[1][0].Geometry;
		var i;

		for (i = 0; i < geometry.Positions.length; i += 3) {
			var d = Math.hypot(geometry.Positions[i] - tip[0], geometry.Positions[i + 1] - tip[1], geometry.Positions[i + 2] - tip[2]);

			if (d < nearest) {
				nearest = d;
				best = i / 3;
			}
		}

		expect(geometry.Joints[best * 4]).toBe(finger);
		expect([eyes.Joints[0], eyes.Joints[eyes.Joints.length - 4]]).toEqual([mannequin.Find(bones, 'LeftEye'), mannequin.Find(bones, 'RightEye')]);
	});

	it('has its clips, the gaits of them strides, and turns a pose of degrees into the turns of the bones', function () {
		var names = asset.Animations.map(function (clip) {
			return clip.Name;
		});
		var bones = mannequin.Skeleton({});
		var pose = mannequin.Pose(bones, {LLeg: [90, 0, 0], LFingers: 60});
		var knee = pose.Turns[mannequin.Find(bones, 'LeftLeg')];

		['idle', 'walk', 'jog', 'sprint', 'strafe-left', 'crouch-walk', 'lie-front', 'crawl', 'aim-bow', 'sit', 'drive', 'jump', 'pull-up', 'swim-crawl'].forEach(function (name) {
			expect(names).toContain(name);
		});
		/* What its feet travel in a cycle (1.575 m), over its height: they do not slide (tests/regression/mannequin-gaits). */
		expect(asset.Motions.walk.Stride).toBeCloseTo(1.575 / 1.78, 3);
		expect(knee[0]).toBeCloseTo(Math.sin(Math.PI / 4), 5);
		expect(pose.Turns[mannequin.Find(bones, 'LeftHandMiddle2')][2]).not.toBe(0);
		expect(pose.Turns[mannequin.Find(bones, 'RightHandMiddle2')]).toEqual([0, 0, 0, 1]);
	});

	/* A model of SceneModels made of code as a file is: loaded, skinned, its clips played (the hips of a walk move). */
	it('is a model of SceneModels, loaded as a file is, and others of options are defined of it', function () {
		var name = mannequin.Define('mannequin-test', {Detail: 0.016, Height: 1.6});
		var made;
		var failed;

		models.Load(name, function (error, model) {
			failed = error;
			made = model;
		});

		expect(failed).toBe(null);
		expect(models.Has('mannequin')).toBe(true);
		expect(made.Joints).toBe(mannequin.Skeleton({}).length);
		expect(Object.keys(made.Clips)).toContain('walk');
		expect(Object.keys(made.Clips)).toContain('run');
		expect(models.Length(made, 'walk')).toBeCloseTo(mannequin.Gait(mannequin.Skeleton({Height: 1.6}), 'walk', {Height: 1.6}).Length, 6);
		expect(made.Size).toBe(1.6);
	});

	/* Regression: a list of the models made one by one (Make with no Load) got null for the mannequin, not yet generated. */
	it('is made by Make at once, with no Load before, as the models of code are', function () {
		var name = mannequin.Define('mannequin-made', {Detail: 0.02});
		var model = models.Make(name);

		expect(model).not.toBe(null);
		expect(model.Pieces.length).toBeGreaterThan(0);
		expect(models.Make(name)).toBe(model);
	});

	/*
	 * Regression: the thighs melted into one another down to the knees (one smooth union of all its shapes), the legs went
	 * as one; the pupils were cut jagged across a ball whose pole looked up. A limb melts into the trunk only, the corners of
	 * a limb are weighted by its own bones and the trunk's, the pole of an eye looks forward.
	 */
	/*
	 * Regression: measured on the subdivided reference, the top of the thigh stood out of the hips as a fin (4 cm wide), and
	 * held in, the hip ended in a step over it.
	 */
	it('rounds the hips into the thighs: no fin and no step under them', function () {
		[{}, {Sex: 1}].forEach(function (options) {
			var bones = mannequin.Skeleton(options);
			var shapes = mannequin.Shapes(options, bones);
			var hip = bones[mannequin.Find(bones, 'LeftUpLeg')].At[1];
			var most = 0;
			var y;
			var side = function (at) {
				var x;

				for (x = 0.4; x > 0; x -= 0.001) {
					if (mannequin.Distance(shapes, [x, at, 0]) < 0) return x;
				}

				return 0;
			};

			shapes.forEach(function (shape) {
				shape.Bounds = mannequin.ShapeBounds(shape);
			});

			/*
			 * No sudden change of its width round the joint (a fin stood out 4 cm at once, a step fell in so): a real body may
			 * be wider under its hip joint than over it (a woman's hips), but smoothly.
			 */
			for (y = hip - 0.1; y <= hip + 0.05; y += 0.005)
				most = Math.max(most, Math.abs(side(y + 0.005) - side(y)));

			expect(most).toBeLessThan(0.008);
		});
	});

	/*
	 * Regression: the joints of the hips at 0.53 of the height, the trunk (measured over a real body's at 0.545, a woman) hung
	 * 2.5 cm low, its buttocks over the backs of the thighs; the thigh, the same skin as the trunk over the crotch, melted
	 * into it by 2.3 cm, swelled the hips by 6 mm. The trunk is placed over the joints the reference has, the thigh melts thin.
	 */
	it('sets its trunk over the joints of its hips as the reference has them, its thighs melted thin', function () {
		[{}, {Sex: 1}].forEach(function (options) {
			var o = mannequin.Options(options);
			var bones = mannequin.Skeleton(o);
			var profiles = mannequin.BodyData(o);
			var joint = bones[mannequin.Find(bones, 'LeftUpLeg')].At;
			var place = mannequin.BodyPlace(profiles, o, [0, profiles.Marks.Hip, profiles.Marks.HipZ]);
			var thigh = mannequin.Lofts(profiles, o, bones).filter(function (loft) {
				return loft.Bone === mannequin.Find(bones, 'LeftUpLeg') && loft.Kind === 'loft';
			})[0];

			expect(place[1]).toBeCloseTo(joint[1], 6);
			expect(place[2]).toBeCloseTo(joint[2], 6);
			expect(joint[1] / o.Height).toBeCloseTo(profiles.Marks.Hip, 6);
			expect(thigh.Melt).toBeLessThan(0.006 * o.Height);
		});
	});

	/*
	 * Regression: the upper arm of a real body was cut flat at its start, within the trunk; the front of its deltoid stands
	 * out past the skin of the trunk there, and its end showed as a line down the front of the shoulder. It starts round.
	 */
	/*
	 * Regression: the hand (a skin of its own) went into the forearm as a round cone; the wrist of a real body is flat (1.8 cm
	 * over its axis, 2.8 to its sides), the cone stood out of it, a tongue over the palm. It goes in as the end of the forearm.
	 * The forearm is not round at its end: its dome stood in the palm, its root 5 mm thick.
	 */
	it('takes the hand into the forearm as the end of the forearm, thinner, the forearm flat at its end', function () {
		var o = mannequin.Options({});
		var bones = mannequin.Skeleton(o);
		var shapes = mannequin.Shapes(o, bones);
		var stub = shapes.filter(function (shape) {
			return shape.Stub && shape.Hand === 'Left';
		});
		var forearm = shapes.filter(function (shape) {
			return shape.Kind === 'loft' && !shape.Stub && shape.Bone === mannequin.Find(bones, 'LeftForeArm');
		})[0];

		expect(stub.length).toBe(1);
		expect(stub[0].Kind).toBe('loft');
		expect(stub[0].Shrink).toBeGreaterThan(0);
		expect(forearm.Dome).toBeFalsy();
		/* Regression: to 1.04 of it, as thick to its end, it stood over the root of the palm, a cuff: it ends at the wrist, thinner to it, its rim round. */
		expect(forearm.Range[1]).toBe(1);
		expect(forearm.Ease).toBeGreaterThan(0);
		expect(forearm.Round).toBeGreaterThan(0);
	});

	/*
	 * Regression: the bones of the hand were set by hand (the palm 30 % narrow, the fingers parallel, the thumb short), the
	 * thumb was MakeHuman's shape and a cone (a stub with a flat end), the palm cut flat at the knuckles (a line across the
	 * hand). They are of the hand of Blender now (HandBones, ThumbShape), the rim of the palm round.
	 */
	it('makes a hand of a real one: its knuckles apart, its fingers spread, its thumb of its shape, its palm round at its end', function () {
		var o = mannequin.Options({});
		var bones = mannequin.Skeleton(o);
		var profiles = mannequin.BodyData(o);
		var shapes = mannequin.Shapes(o, bones);
		var at = function (name) {
			return bones[mannequin.Find(bones, name)].At;
		};
		var palm = shapes.filter(function (shape) {
			return shape.Kind === 'loft' && shape.Bone === mannequin.Find(bones, 'LeftHand') && !shape.Stub;
		})[0];

		expect(profiles.HandBones.length).toBe(5);
		expect(Math.abs(at('LeftHandIndex1')[2] - at('LeftHandPinky1')[2]) / o.Height).toBeCloseTo(profiles.HandBones[1][0][2] - profiles.HandBones[4][0][2], 6);
		expect((at('LeftHandIndex4')[2] - at('LeftHandIndex1')[2]) / o.Height).toBeGreaterThan(0.003);
		expect((at('LeftHandPinky1')[2] - at('LeftHandPinky4')[2]) / o.Height).toBeGreaterThan(0.005);
		expect(Math.hypot(at('LeftHandThumb4')[0] - at('LeftHandThumb1')[0], at('LeftHandThumb4')[2] - at('LeftHandThumb1')[2]) / o.Height).toBeGreaterThan(0.035);
		expect(shapes.filter(function (shape) {
			return shape.Kind === 'loft' && /LeftHandThumb[123]$/.test(bones[shape.Bone].Name);
		}).length).toBe(3);
		expect(palm.Round).toBeGreaterThan(0);
	});

	/*
	 * Regression: the ball of the thumb was a cone over a palm measured with it, the palm by the thumb 5 to 8 mm thick; the
	 * roots of the fingers, melted by 3.5 mm (and 7), left grooves 4 to 8 mm deep between them; the end of the palm, 6 mm thinner past
	 * the knuckles, set their roots apart.
	 */
	it('makes the palm of a real hand of its own ball of the thumb, the roots of its fingers melted into it', function () {
		var o = mannequin.Options({});
		var bones = mannequin.Skeleton(o);
		var shapes = mannequin.Shapes(o, bones);
		var hand = shapes.filter(function (shape) {
			return shape.Hand === 'Left';
		});
		var palm = hand.filter(function (shape) {
			return shape.Kind === 'loft' && shape.Bone === mannequin.Find(bones, 'LeftHand') && !shape.Stub;
		})[0];
		var roots = hand.filter(function (shape) {
			return shape.Kind === 'loft' && /LeftHand(Thumb|Index|Middle|Ring|Pinky)1$/.test(bones[shape.Bone].Name);
		});

		expect(hand.filter(function (shape) {
			return shape.Kind === 'cone';
		}).length).toBe(0);
		expect(palm.Ease / o.Height).toBeCloseTo(0.003, 6);
		expect(palm.EaseFrom).toBeLessThan(1);
		expect(roots.length).toBe(5);

		roots.forEach(function (root) {
			expect(root.Melt / o.Height).toBeCloseTo(0.006, 6);
		});
	});

	/*
	 * Regression: the ball of the thumb of a real palm peaked sharp at its middle along it, a ridge, two lines over the thumb;
	 * where the thumb leaves it the palm fell 12 mm in 14, an overhang over the thumb and a shelf under it.
	 */
	it('measures the palm of a real hand smooth along it, no steeper than its own way', function () {
		var radii = mannequin.BodyData(mannequin.Options({})).Palm.Radii;
		var j;
		var k;

		for (j = 0; j < radii[0].length; j++) {
			for (k = 1; k < radii.length - 1; k++) {
				/* No sharp peak (radii in ten thousandths of the height: 8 is 1.4 mm; it was 11), no fall over 35 a slice (it was 49). */
				expect(radii[k][j] - (radii[k - 1][j] + radii[k + 1][j]) / 2).toBeLessThan(8);
				expect(radii[k - 1][j] - radii[k][j]).toBeLessThan(35);
			}
		}
	});

	/*
	 * Regression: a shape melted wider than its Blend (the root of a finger, by its Melt) was cut off by its bounds, a straight
	 * line across the hand.
	 */
	it('bounds a shape as far out as it melts', function () {
		var shape = {Kind: 'ball', At: [0, 0, 0], R: 0.01, Blend: 0.001, Melt: 0.005};

		expect(mannequin.ShapeBounds(shape)[3]).toBeCloseTo(0.02, 9);

		shape.Melt = undefined;

		expect(mannequin.ShapeBounds(shape)[3]).toBeCloseTo(0.012, 9);
	});

	/*
	 * Regression: the thumb (measured from where it leaves the palm) got the bumps of the joints of a finger, a ring round
	 * it at its knuckle, and back of its first cut (the web in it) a cylinder as thick as that.
	 */
	it('makes a finger measured from where it leaves the palm with no bumps of a finger, thinner within the palm', function () {
		var late = mannequin.FingerProfile([[450, 120, 100, 110], [470, 100, 100, 100], [800, 90, 90, 90], [1000, 0, 0, 0]], 1000, 1.1);
		var rows = late.Radii;
		var start = late.T[0] / 1.1 * 1000;
		var peak = 0;
		var k;

		/* Round its knuckle (0.47), from 0.38 to 0.56 of it: no ring (a finger's bump there is 11 thousandths over its neighbours). */
		for (k = 1; k < rows.length - 1; k++) {
			var t = start + (1000 - start) * k / (rows.length - 1);
			if (t > 380 && t < 560)
				peak = Math.max(peak, rows[k][0] - (rows[k - 1][0] + rows[k + 1][0]) / 2);
		}

		expect(peak).toBeLessThan(2);
		expect(rows[0][0]).toBeLessThan(rows[Math.round(rows.length * 0.45)][0]);

		/*
		 * Its side wider round 0.3 of it than where it is measured (its metacarpal in the ball of the thumb). Regression: the
		 * hand there 2 to 4 mm narrow on the side of the thumb.
		 */
		var side = rows[0].length / 4;
		var ball = Math.round((300 - start) / (1000 - start) * (rows.length - 1));
		var measured = Math.round((470 - start) / (1000 - start) * (rows.length - 1));

		expect(rows[ball][side]).toBeGreaterThan(rows[measured][side] * 1.08);
	});

	it('starts the upper arm of a real body round within the trunk', function () {
		[{}, {Sex: 1}].forEach(function (options) {
			var o = mannequin.Options(options);
			var bones = mannequin.Skeleton(o);
			var arm = mannequin.Lofts(mannequin.BodyData(o), o, bones).filter(function (loft) {
				return loft.Bone === mannequin.Find(bones, 'LeftArm') && loft.Kind === 'loft';
			})[0];

			expect(arm.Dome).toBe(true);
		});
	});

	/*
	 * The generator of fingers: one profile a finger, no step along it (no bead at its joints), thinner to its tip, its tip a
	 * round cap (regression: held as thick to its end, a finger was a stump), its knuckles a little higher, its back and pad apart.
	 */
	/*
	 * Regression: its pad at its root made fuller (a third) over the pads measured there, the roots of the fingers stood out
	 * under the palm. Of stations measured back of its knuckle, its pad is as measured.
	 */
	it('takes the pad at the root of a finger as measured when its stations go back of its knuckle', function () {
		var stations = [[200, 100, 90, 90], [1000, 0, 0, 0]];
		var plain = mannequin.FingerProfile(stations, 1000, 1.1);
		var measured = mannequin.FingerProfile([[-200, 100, 90, 90]].concat(stations), 1000, 1.1);

		/* Its pad (angle 180 of 24: index 12) at its root. */
		expect(measured.Radii[4][12]).toBeLessThan(plain.Radii[4][12] * 0.85);
		/*
		 * Regression: its flat start 0.04 back of its knuckle stood out of the back and the side of the palm (round, a knob
		 * by the little finger): of measured stations it starts 0.15 back, within the palm, narrower (angle 90: index 6) there.
		 */
		expect(measured.T[0]).toBeCloseTo(-0.15 * 1.1, 6);
		expect(plain.T[0]).toBeCloseTo(-0.04 * 1.1, 6);
		expect(measured.Radii[0][6]).toBeLessThan(measured.Radii[20][6] * 0.7);
	});

	it('makes a finger of one smooth profile of its shape along it', function () {
		var stations = [[200, 100, 100, 85], [500, 90, 95, 80], [800, 80, 80, 70], [960, 60, 45, 50], [1000, 0, 0, 0]];
		var profile = mannequin.FingerProfile(stations, 1000, 1.05);
		var rows = profile.Radii;
		var count = rows.length;
		var row = function (t) {
			return rows[Math.round((t + 40) / 1040 * (count - 1))];
		};
		var k;

		expect(profile.T).toEqual([-0.04 * 1.05, 1.05]);
		expect(rows[0].length).toBe(24);

		/* Smooth to its cap (the cap rounds steeply to its end, as a round does). */
		for (k = 1; k < Math.round((820 + 40) / 1040 * (count - 1)); k++)
			expect(Math.abs(rows[k][0] - rows[k - 1][0])).toBeLessThan(15);

		/* Its cap: from 0.85 down to its end, smaller at each row, at its end less than a third of its middle. */
		for (k = Math.round(count * 0.88); k < count; k++)
			expect(rows[k][0]).toBeLessThanOrEqual(rows[k - 1][0]);

		expect(rows[count - 1][0]).toBeLessThan(row(500)[0] / 3);
		/* Thinner to its tip; higher at its middle knuckle than between it and the next. */
		expect(row(750)[6]).toBeLessThan(row(250)[6]);
		expect(row(470)[0]).toBeGreaterThan(row(620)[0]);
		/* Its back (angle 0) higher than its pad (half a turn). */
		expect(row(500)[0]).toBeGreaterThan(row(500)[12]);

		var bones = mannequin.Skeleton({});
		var shapes = mannequin.Shapes({}, bones);
		var index = shapes.filter(function (shape) {
			return shape.Hand === 'Left' && shape.Kind === 'loft' && /HandIndex[123]$/.test(bones[shape.Bone].Name);
		});

		/* The index finger three pieces of one profile, its last round at its tip. */
		expect(index.length).toBe(3);
		expect(index[0].Radii).toBe(index[2].Radii);
		expect(index[2].Dome).toBe(true);
	});

	it('keeps a gap between the thighs, each limb of its own, the pupils round', function () {
		var bones = mannequin.Skeleton({});
		var shapes = mannequin.Shapes({}, bones);
		var hip = bones[mannequin.Find(bones, 'LeftUpLeg')].At;
		var knee = bones[mannequin.Find(bones, 'LeftLeg')].At;
		var eye = mannequin.Ball([0, 0, 0], 1, 24);

		shapes.forEach(function (shape) {
			shape.Bounds = mannequin.ShapeBounds(shape);
		});

		/* Under the crotch (they meet just under it, as a person's do). */
		[0.5, 0.6, 0.75].forEach(function (t) {
			expect(mannequin.Distance(shapes, [0, hip[1] + (knee[1] - hip[1]) * t, 0.01])).toBeGreaterThan(0.008);
		});
		expect(shapes.filter(function (shape) {
			return shape.Limb === 'LeftLeg';
		}).length).toBeGreaterThan(3);
		expect(shapes.filter(function (shape) {
			return shape.Bone === mannequin.Find(bones, 'Spine2');
		}).every(function (shape) {
			return !shape.Limb;
		})).toBe(true);

		/* A corner on the inside of the left thigh is weighted by no bone of the right leg. */
		var inside = mannequin.Weights(shapes, [0.03, hip[1] + (knee[1] - hip[1]) * 0.4, 0.01], 1.78);
		var right = ['RightUpLeg', 'RightLeg', 'RightFoot'].map(function (name) {
			return mannequin.Find(bones, name);
		});

		inside.Joints.forEach(function (joint, k) {
			if (inside.Weights[k] > 0)
				expect(right).not.toContain(joint);
		});

		expect(Math.abs(eye.Normals[0]) + Math.abs(eye.Normals[1])).toBeLessThan(1e-9);
		expect(eye.Normals[2]).toBe(1);
	});

	/*
	 * Contract: the body of the profiles of a real one (BodyData: lofts measured of the MakeHuman body, CC0, a man and a
	 * woman mixed by Sex): the trunk cut at the joints of the spine, the head a skin of its own, the limbs along their
	 * bones, the feet over their soles, the palm and each finger of its hand (a piece a phalanx), the
	 * ears plates; of a Build and a Muscle the factors of the bodies measured round them. Regression: the head of its own skin was dropped (its shapes spread into the list of the parts).
	 */
	it('makes its body of the profiles of a real one, its head and its trunk as wide as it', function () {
		var profiles = mannequin.BodyData({});
		var bones = mannequin.Skeleton({});
		var shapes = mannequin.Shapes({}, bones);
		var positions = asset.Meshes[0][0].Geometry.Positions;
		var top = 0;
		var low = Infinity;
		var high = -Infinity;
		var i;

		expect(profiles.Marks.Hip).toBeGreaterThan(0.5);
		expect(profiles.Trunk.Radii[0].length).toBe(48);
		/* 65: with the end of each forearm within its hand (the hand goes into the forearm as the forearm, not a cone). */
		expect(shapes.filter(function (shape) {
			return shape.Kind === 'loft';
		}).length).toBe(65);

		/* Each foot a skin of its own, its five toes apart (of the bone of the toes). */
		expect(shapes.filter(function (shape) {
			return shape.Foot === 'Left' && shape.Kind === 'loft' && shape.Bone === mannequin.Find(bones, 'LeftToeBase');
		}).length).toBe(6);

		/*
		 * Its hair a shell of its own and cards of strands over it: their picture cut by its alpha, seen from both sides; a
		 * man's short, a woman's a bob.
		 */
		expect(asset.Meshes.length).toBe(4);
		expect(asset.Materials[4].Name).toBe('Hair');
		expect(asset.Materials[5].Alpha).toBe('MASK');
		expect(asset.Materials[5].DoubleSided).toBe(true);
		expect(asset.Images[0].Picture.Width).toBe(256);
		expect(mannequin.Options({}).Hair).toBe('short');
		expect(mannequin.Options({Sex: 1}).Hair).toBe('bob');
		expect(mannequin.Hair({Hair: 'none'}, bones, shapes)).toBe(null);
		expect(mannequin.HairCards({Hair: 'none'}, bones, shapes)).toBe(null);

		/* The cards over the head, none over the eyes; a bob longer, down past the chin. */
		var cards = mannequin.HairCards({}, bones, shapes);
		var bob = mannequin.HairCards({Hair: 'bob'}, bones, shapes);
		var eye = bones[mannequin.Find(bones, 'LeftEye')].At;
		var lowest = function (geometry) {
			var least = Infinity;
			var k;

			for (k = 1; k < geometry.Positions.length; k += 3)
				least = Math.min(least, geometry.Positions[k]);

			return least;
		};
		var overEyes = 0;

		for (i = 0; i < cards.Positions.length; i += 3) {
			if (cards.Positions[i + 2] > eye[2] - 0.01 && cards.Positions[i + 1] < eye[1] + 0.02)
				overEyes++;
		}

		expect(cards.Indices.length / 3).toBeGreaterThan(3000);
		expect(overEyes).toBe(0);
		expect(lowest(bob)).toBeLessThan(lowest(cards));
		/* The lofts of a hand: its palm and fingers, and the end of its forearm within it (17). */
		expect(shapes.filter(function (shape) {
			return shape.Kind === 'loft' && shape.Hand === 'Left';
		}).length).toBe(17);
		/* The head and its two ears, plates of the outline measured. */
		expect(shapes.filter(function (shape) {
			return shape.Face;
		}).length).toBe(3);
		expect(shapes.filter(function (shape) {
			return shape.Kind === 'plate';
		}).length).toBe(2);

		/* Of a build and a muscle: a heavy body wider round its belly than the average, a thin one narrower. */
		expect(mannequin.BodyData({Build: 1}).Trunk.Radii[30][12]).toBeGreaterThan(profiles.Trunk.Radii[30][12]);
		expect(mannequin.BodyData({Build: 0}).Trunk.Radii[30][12]).toBeLessThan(profiles.Trunk.Radii[30][12]);
		expect(mannequin.BodyData({Sex: 1, Build: 1}).Thigh.Radii[10][6]).toBeGreaterThan(mannequin.BodyData({Sex: 1}).Thigh.Radii[10][6]);

		for (i = 0; i < positions.length; i += 3) {
			top = Math.max(top, positions[i + 1]);

			if (Math.abs(positions[i + 1] - 1.15) < 0.01 && Math.abs(positions[i]) < 0.2) {
				low = Math.min(low, positions[i]);
				high = Math.max(high, positions[i]);
			}
		}

		/* Its skin closed: each edge of two triangles (regression: holes where the grid took the skin for far). */
		var indices = asset.Meshes[0][0].Geometry.Indices;
		var edges = {};

		for (i = 0; i < indices.length; i += 3) {
			[[indices[i], indices[i + 1]], [indices[i + 1], indices[i + 2]], [indices[i + 2], indices[i]]].forEach(function (edge) {
				var key = Math.min(edge[0], edge[1]) + '_' + Math.max(edge[0], edge[1]);

				edges[key] = (edges[key] || 0) + 1;
			});
		}

		expect(Object.keys(edges).filter(function (key) {
			return edges[key] === 1;
		}).length).toBe(0);

		/* Its head as tall as it is; its waist some 29 cm wide, as the one measured. */
		expect(top).toBeGreaterThan(1.74);
		expect(high - low).toBeGreaterThan(0.26);
		expect(high - low).toBeLessThan(0.32);
		expect(mannequin.BodyData({Sex: 1}).Trunk.Radii[30][12]).not.toBe(profiles.Trunk.Radii[30][12]);
	});
});
