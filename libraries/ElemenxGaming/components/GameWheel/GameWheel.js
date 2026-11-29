/*
 * A wheel to choose from, inside a Scene (a wheel of weapons): held open by a button of the pad (Button, lb) or a key
 * (Key, KeyQ), the time of the game slowed meanwhile (Slow: the TimeScale of the scene, 0.15). Items are the inner ring
 * ([{Value, Label, Icon, Color}]), Outer the outer one (spells, as many). The right stick leans to a sector of the inner
 * ring, the left one to one of the outer ring; the mouse (the pointer taken or not) points at one, nearer the middle the
 * inner ring, farther the outer. Let go of the button or the key, or a press: the one pointed at is chosen (choose
 * {Value, Ring: inner or outer, Item}); none pointed at, nothing. While it is open the scene has none of what it takes:
 * the button, the sticks, the right trigger, the mouse (PadTaken of the scene). Value marks the item chosen now.
 * Open() and Close(choose) by hand, Shown() whether it is open. Events: open, close, choose.
 */
Elemenx.Component('GameWheel', {
	$TemplateURL: 'GameWheel.html',
	$StyleURL: 'GameWheel.css',
	$Traits: ['SceneBehaviour'],
	$Meta: {
		Group: 'game',
		Icon: 'crosshair',
		Description: 'A wheel to choose from inside a Scene (weapons, spells): held open by a button of the pad or a key, the time slowed, a stick or the mouse points.',
		Events: {
			choose: 'An item was chosen: {Value, Ring (inner or outer), Item}.',
			open: 'The wheel opened.',
			close: 'The wheel closed.'
		},
		Props: {
			Items: 'The items of the inner ring: [{Value, Label, Icon, Color}]; the right stick points at them.',
			Outer: 'The items of the outer ring, as Items; the left stick points at them.',
			Value: 'The value of the item chosen now: marked on the wheel.',
			Button: 'The button of the pad held to open it: lb, rb, y...',
			Key: 'The key held to open it (its code: KeyQ, Tab).',
			Slow: 'The TimeScale of the scene while it is open: 0.15, 0 stops the game, 1 does not slow it.',
			Label: 'The name of it for screen readers.'
		},
		Sample: {Items: [{Value: 'rifle', Label: 'Rifle', Icon: 'crosshair'}, {Value: 'laser', Label: 'Laser', Icon: 'zap'}, {Value: 'bow', Label: 'Bow', Icon: 'target'}]}
	},
	Items: [],
	Outer: [],
	Value: '',
	Button: 'lb',
	Key: 'KeyQ',
	Slow: 0.15,
	Label: '',

	/* The radii of the rings, in the units of its picture (420 across). */
	Rings: {Inner: [62, 128], Outer: [136, 200]},

	$OnCreate: function () {
		this.Open = false;
		this.Hover = null;
		this.Cursor = [0, 0];
		this.By = '';
	},

	SceneStart: function (scene) {
		var element = this.$Element();

		/* Over the canvas of the scene, in its middle; the presses go to the scene, which gives them to it. */
		scene.$Element().appendChild(element);
	},

	SceneStop: function () {
		if (this.Open)
			this.Close(false);
	},

	Shown: function () {
		return !!this.Open;
	},

	/* The sectors of the rings as drawn: {Key, Ring, Index, Item, Path, Style (of its icon and name), Active, Chosen}. */
	Sectors: function () {
		var self = this;
		var made = [];

		[['inner', this.List(this.Items), this.Rings.Inner], ['outer', this.List(this.Outer), this.Rings.Outer]].forEach(function (ring) {
			var count = ring[1].length;
			var step = Math.PI * 2 / Math.max(1, count);

			ring[1].forEach(function (item, index) {
				var middle = index * step;
				var radius = (ring[2][0] + ring[2][1]) / 2;
				var active = !!self.Hover && self.Hover.Ring === ring[0] && self.Hover.Index === index;

				made.push({
					Key: ring[0] + ':' + index,
					Ring: ring[0],
					Index: index,
					Item: item,
					Path: self.Arc(ring[2][0], ring[2][1], middle - step / 2 + 0.02, middle + step / 2 - 0.02),
					Style: 'left: ' + (50 + Math.sin(middle) * radius / 4.2).toFixed(3) + '%; top: ' + (50 - Math.cos(middle) * radius / 4.2).toFixed(3) + '%;' + (item.Color ? ' --elemenx-game-wheel-color: ' + item.Color + ';' : ''),
					Active: active,
					Chosen: item.Value !== undefined && String(item.Value) === String(self.Value)
				});
			});
		});

		return made;
	},

	/* The name of the item pointed at, in the middle of the wheel. */
	HoverLabel: function () {
		var item = this.Hover ? this.List(this.Hover.Ring === 'inner' ? this.Items : this.Outer)[this.Hover.Index] : null;

		return item ? item.Label || String(item.Value) : '';
	},

	List: function (value) {
		var list = value;

		if (typeof list === 'string') {
			try {
				list = JSON.parse(list);
			}
			catch (error) {
				list = [];
			}
		}

		return Array.isArray(list) ? list : [];
	},

	/* A sector of a ring between two angles (0 up, clockwise), as the path of SVG. */
	Arc: function (inner, outer, from, to) {
		function at (radius, angle) {
			return (Math.sin(angle) * radius).toFixed(2) + ' ' + (-Math.cos(angle) * radius).toFixed(2);
		}

		var large = to - from > Math.PI ? 1 : 0;

		return 'M ' + at(outer, from) + ' A ' + outer + ' ' + outer + ' 0 ' + large + ' 1 ' + at(outer, to) + ' L ' + at(inner, to) + ' A ' + inner + ' ' + inner + ' 0 ' + large + ' 0 ' + at(inner, from) + ' Z';
	},

	/* The item pointed at: {Ring, Index} of a lean [x, y] (y down) on a ring; none within a small lean. */
	Pointed: function (ring, x, y) {
		var items = this.List(ring === 'inner' ? this.Items : this.Outer);
		var step;
		var angle;

		if (!items.length || Math.sqrt(x * x + y * y) < 0.5) return null;

		step = Math.PI * 2 / items.length;
		angle = Math.atan2(x, -y);

		if (angle < 0)
			angle += Math.PI * 2;

		return {Ring: ring, Index: Math.floor((angle + step / 2) / step) % items.length};
	},

	Opened: function (by) {
		var scene = this.ParentScene();

		if (this.Open) return;

		this.Open = true;
		this.By = by || '';
		this.Hover = null;
		this.Cursor = [0, 0];

		if (scene) {
			this.Was = scene.TimeScale;
			scene.TimeScale = Math.max(0, Number(this.Slow));
			scene.Scene().PadTaken = {look: true, move: true, rt: true};
			scene.Scene().PadTaken[this.Button] = true;
		}

		this.$Emit('open', {});
	},

	/* Closes it; choose (true by default) chooses the item pointed at. */
	Close: function (choose) {
		var scene = this.ParentScene();
		var hover = this.Hover;
		var item;

		if (!this.Open) return this;

		this.Open = false;
		this.By = '';
		this.Hover = null;

		if (scene) {
			scene.TimeScale = this.Was === undefined ? 1 : this.Was;
			scene.Scene().PadTaken = null;
		}

		this.$Emit('close', {});

		if (choose !== false && hover) {
			item = this.List(hover.Ring === 'inner' ? this.Items : this.Outer)[hover.Index];

			if (item) {
				this.Value = item.Value;

				this.$Emit('choose', {Value: item.Value, Ring: hover.Ring, Item: item});
			}
		}

		return this;
	},

	/* Opens it by hand (a button of a page); it closes by a press or Close. */
	Show: function () {
		this.Opened('hand');

		return this;
	},

	SceneStep: function () {
		var input = this.$Service('InputDevices');
		var held = input.Button(this.Button);
		var pads;
		var axes;
		var pointed;

		if (held && !this.Open) this.Opened('pad');
		else if (!held && this.Open && this.By === 'pad') this.Close();

		if (!this.Open) return;

		/* The sticks: the right one the inner ring, the left one the outer; the last pointed stays as they come back. */
		pads = input.Read().filter(function (pad) {
			return pad.mapping === 'standard';
		});

		axes = {RightX: 0, RightY: 0, LeftX: 0, LeftY: 0};

		pads.forEach(function (pad) {
			var list = pad.axes || [];

			['LeftX', 'LeftY', 'RightX', 'RightY'].forEach(function (name, index) {
				var value = Number(list[index]) || 0;
				if (Math.abs(value) > Math.abs(axes[name]))
					axes[name] = value;
			});
		});

		pointed = this.Pointed('inner', axes.RightX, axes.RightY) || this.Pointed('outer', axes.LeftX, axes.LeftY);

		if (pointed)
			this.Hover = pointed;
	},

	/* The mouse points at a sector: nearer the middle the inner ring, farther the outer; a press chooses. */
	ScenePointer: function (kind, event) {
		var box;
		var x;
		var y;
		var far;
		var ring;

		if (!this.Open) return false;

		if (kind === 'move') {
			/* The face of the wheel: its picture is 420 across. */
			box = (this.$Element().querySelector('.elemenx-game-wheel-face') || this.$Element()).getBoundingClientRect();
			far = Math.max(box.width, 1) / 420;

			if (event.movementX !== undefined && typeof document !== 'undefined' && document.pointerLockElement) this.Cursor = [this.Cursor[0] + (event.movementX || 0), this.Cursor[1] + (event.movementY || 0)];
			else this.Cursor = [event.clientX - box.left - box.width / 2, event.clientY - box.top - box.height / 2];

			x = this.Cursor[0] / far;
			y = this.Cursor[1] / far;

			/* The pointer taken: kept within the wheel. */
			if (Math.sqrt(x * x + y * y) > this.Rings.Outer[1]) {
				this.Cursor = [this.Cursor[0] * this.Rings.Outer[1] / Math.sqrt(x * x + y * y), this.Cursor[1] * this.Rings.Outer[1] / Math.sqrt(x * x + y * y)];
			}

			ring = Math.sqrt(x * x + y * y) < this.Rings.Inner[1] + 4 ? 'inner' : 'outer';

			if (Math.sqrt(x * x + y * y) >= this.Rings.Inner[0] * 0.6)
				this.Hover = this.Pointed(ring, x, y) || this.Pointed(ring === 'inner' ? 'outer' : 'inner', x, y) || this.Hover;

			return true;
		}

		if (kind === 'down') {
			this.Close();

			return true;
		}

		return true;
	},

	SceneKey: function (event) {
		if (event.code !== this.Key) return false;

		if (!event.repeat && !this.Open)
			this.Opened('key');

		return true;
	},

	SceneKeyUp: function (event) {
		if (event.code !== this.Key || !this.Open) return false;

		if (this.By === 'key')
			this.Close();

		return true;
	}
});
