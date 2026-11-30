<!-- generated -->
# InputDevices

InputDevices: what the player and the user press, lean and move, from every device at once, as a game or a page reads it.

- Keys: Down(code) whether a key is held now (its code: KeyW, Space, ShiftLeft...), Keys() the codes held. A window that loses the focus lets every key go.
- The pointer: Pointer() {X, Y (in the window), Buttons (a bit for each held: 1 the main one), Locked}; Moved() how far it went since the last call {X, Y} (with the pointer locked too); Lock(element) takes the pointer to an element (the browser asks for it within a press), Unlock() gives it back. Touches(): [{ID, X, Y}] of the fingers.
- Pads (the Gamepad API, standard mapping): Pads() lists [{Index, ID, Kind}]; Kind() is the kind of the pad used last (xbox, playstation, nintendo, generic, virtual, or '' when there is none); Label(button, kind) the name of a button on that kind of pad (A, ✕, B...). Axes() is the sticks and the triggers of all pads at once, {LeftX, LeftY, RightX, RightY, LeftTrigger, RightTrigger} (-1 to 1, up -1, as the Gamepad API has them; a small lean is 0). The buttons are a, b, x, y, lb, rb, lt, rt, select, start, ls, rs, up, down, left, right, home (the left stick leans as up, down, left and right too); a stick within its dead zone (round, Dead 0.24 of the left one, DeadRight 0.27 of the right one, as XInput has them; a pad of the page DeadVirtual 0.12 on each axis) is 0, the rest of the way past it 0 to 1; Leaned(x, y, dead) a lean past a round dead zone; on a pad without the standard mapping b0, b1... A pad reported twice (XInput and HID, Steam) presses once. Virtual(name, options) makes a pad of the page (a VirtualGamepad on the screen, the tilt of a phone): Press(button), Release(button), Stick('left' or 'right', x, y), Trigger('left' or 'right', value), Destroy(); it is a pad as any other, Kind virtual; options Navigate (false: the Gamepad Service of ElemenxUI moves no focus by it). Browsers report a pad once a button of it is pressed on the page.
- The motion of the device, its accelerometer and gyroscope (devicemotion) and its turn (deviceorientation): MotionSupported(), RequestMotion(callback(error, state)) (iOS asks, only within a press: granted, denied or unsupported), StartMotion(), StopMotion(); Motion() the last of it {Orientation {Alpha, Beta, Gamma, Absolute} (degrees), Acceleration and Gravity [x, y, z] m/s² (null where the device has none), Rotation {Alpha, Beta, Gamma} degrees a second}. Tilt(): the lean of the device as a controller, the way the screen is turned taken into account: Steer (-1 to 1: turned as a wheel, right +), Pitch (-1 to 1: its top leaned away +, from where Center() was), X and Y (-1 to 1: a device held flat, its right and its top down +), Up (the up of the world in the frame of the screen); Range degrees make 1 (35), TiltDead degrees make 0 (2). Center() makes the lean of now the middle.
- Actions: Bind(action, sources, {Context}) names what does an action: a key code (KeyW), a button of a pad (a, rb), a half of an axis (LeftX+, LeftY-, RightTrigger), a button of the mouse (Mouse0), a half of the tilt (Steer+, Pitch-); Unbind(action, context). Value(name) is how far an action is pressed, 0 to 1 (a key 1, an axis as far as it leans), Held(name) whether it is over a half; name may be a source as well (Held('a'), Value('LeftX+')). Axis(negative, positive) is Value(positive) - Value(negative). Context(name) sets the context of the actions (a game, a car, a menu: a binding of another context does nothing; one without a context always works); Context() gives it. Actions() lists [{Action, Sources, Context}].
- Capture(owner, on): a game takes the pads (on false gives them back), Captured() whether one holds them: the page is not moved by them meanwhile (the Gamepad Service of ElemenxUI); a Scene takes them while it has a hero.
- On(name, callback) / Off(callback): connect and disconnect ({Pad}), change ({Kind}: another kind of pad pressed), button ({Button, Pad, Quiet}: a button of a pad went down; a held direction repeats after Delay, every Repeat ms), orientation and motion (as Motion() has them).

The same functions run where there is no page (Node, a worker): nothing is held, nothing moves.

## Methods

- `Down(code)`
- `Keys()`
- `Pointer()`
- `Moved()`
- `Lock(element)`
- `Unlock()`
- `Touches()`
- `Virtual(name, options)`
- `Axes()`
- `Leaned(x, y, dead)`
- `Capture(owner, on)`
- `Captured()`
- `Pads()`
- `Kind()`
- `Label(button, kind)`
- `Press(name, pad)`
- `MotionSupported()`
- `RequestMotion(callback)`
- `StartMotion()`
- `StopMotion()`
- `Motion()`
- `Tilt()`
- `Center()`
- `Bind(action, sources, options)`
- `Unbind(action, context)`
- `Context(name)`
- `Actions()`
- `Value(name)`
- `Held(name)`
- `Axis(negative, positive)`
- `On(name, callback)`
- `Off(callback)`

## Example

```example
<div class="elemenx-container wrappable" style="gap: 8px;">
	<GameKey Button="a" [pad]="Kind || 'xbox'" />
	<GameKey Button="b" [pad]="Kind || 'xbox'" />
	<GameKey Button="x" [pad]="Kind || 'xbox'" />
	<GameKey Button="y" [pad]="Kind || 'xbox'" />
</div>
<p class="elemenx-text">{{Kind ? 'A ' + Kind + ' pad is connected.' : 'Connect a gamepad and press a button.'}} Last button: <strong>{{Last}}</strong></p>
<p class="elemenx-text small muted">The pad works the page as the keys do: the d-pad moves the focus, A presses.</p>
<script>
({
	Kind: '',
	Last: '—',

	$OnCreate: function () {
		var self = this;
		var gamepad = this.$Service('InputDevices');

		this.Kind = gamepad.Kind();

		this.Pressed = function (event) {
			self.Last = gamepad.Label(event.Button, gamepad.Kind()) + ' (' + event.Button + ')';
		};

		this.Changed = function () {
			self.Kind = gamepad.Kind();
		};

		gamepad.On('button', this.Pressed);
		gamepad.On('change', this.Changed);
		gamepad.On('connect', this.Changed);
	},

	$OnDestroy: function () {
		var gamepad = this.$Service('InputDevices');

		gamepad.Off(this.Pressed);
		gamepad.Off(this.Changed);
	}
})
</script>
```

## Tests

- [InputDevices: names the buttons of each kind of pad, and lists no pad while none is pressed](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-services.test.js#L283) — `tests/regression/library-services.test.js`
- [InputDevices: the sticks of a pad of the browser within a round dead zone are still, past it the rest of the way](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/virtual-gamepad.test.js#L75) — `tests/regression/virtual-gamepad.test.js`
- [InputDevices: a pad of the page is a pad as any other: its events, its sticks and triggers, its buttons held; quiet by choice](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/virtual-gamepad.test.js#L113) — `tests/regression/virtual-gamepad.test.js`
- [InputDevices: the keys held, the pointer and how far it went, the fingers; a window left lets every key go](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/virtual-gamepad.test.js#L212) — `tests/regression/virtual-gamepad.test.js`
- [InputDevices: actions bound to keys, buttons, halves of the sticks and the mouse; their contexts](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/virtual-gamepad.test.js#L248) — `tests/regression/virtual-gamepad.test.js`
- [InputDevices: the lean of a device as a wheel, its top away, and flat; the way the screen is turned; its middle](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/virtual-gamepad.test.js#L315) — `tests/regression/virtual-gamepad.test.js`
- [VirtualGamepad: its stick leans the pad as far as the finger, its buttons hold, and it goes with its pad](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/virtual-gamepad.test.js#L389) — `tests/regression/virtual-gamepad.test.js`
- [VirtualGamepad: puts the shoulders of the left on the left and those of the right on the right](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/virtual-gamepad.test.js#L461) — `tests/regression/virtual-gamepad.test.js`
- [VirtualGamepad: shows a cross of up, down, left and right (dpad for all four) whose buttons hold the pad](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/virtual-gamepad.test.js#L479) — `tests/regression/virtual-gamepad.test.js`
- [VirtualGamepad: gives nothing within its dead zone, the right stick by its curve, lets go of a finger taken away, and floats](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/virtual-gamepad.test.js#L521) — `tests/regression/virtual-gamepad.test.js`
- [loads every Service of ElemenxCommon through its entry for Node: a loop runs on timers, FPS waits in silence](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/headless.test.js#L130) — `tests/regression/headless.test.js`
- [flies a ship by a pad as it leans and turns the view by its right stick, up looking up](https://github.com/Qybercom/Elemenx/blob/main/tests/regression/library-scene-landing.test.js#L2148) — `tests/regression/library-scene-landing.test.js`

+4 more in the same files
