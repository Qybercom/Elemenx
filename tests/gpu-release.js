import { afterAll, afterEach } from 'vitest';

/*
 * After each file of tests: the scenes it left on the page destroyed, every context of WebGL it made given back to the card
 * at once (lost), and the heap swept where the browser lets it (--expose-gc). A file that left a scene or a context let go
 * waiting for its programs held all the card had of it while the next files ran. After each test: the contexts of the
 * canvases of what it took off the page (a canvas in an element no longer on it; not one made apart, that a file keeps for
 * all its tests). Regression: the 230 tests of one file each left a scene, the card past 1.7 GB.
 */
var contexts = [];
var made = HTMLCanvasElement.prototype.getContext;

HTMLCanvasElement.prototype.getContext = function (type) {
	var context = made.apply(this, arguments);
	if (context && (type === 'webgl2' || type === 'webgl') && contexts.indexOf(context) === -1)
		contexts.push(context);

	return context;
};

/* The components over a canvas taken off the page (its scene and those round it) destroyed: their loops, workers and lists let go. */
function destroyOver (canvas) {
	var element = canvas.parentNode;
	var instance;

	while (element && window.Elemenx && Elemenx.Instance) {
		instance = Elemenx.Instance(element);

		if (instance && instance.$Destroy) {
			try {
				instance.$Destroy();
			}
			catch (error) {
				/* Already gone with its parent. */
			}
		}

		element = element.parentNode;
	}
}

afterEach(function () {
	var swept = false;

	contexts = contexts.filter(function (context) {
		var canvas = context.canvas;
		var lose;

		if (context.isContextLost()) return false;

		if (canvas.isConnected || !canvas.parentNode) return true;

		destroyOver(canvas);

		lose = context.getExtension('WEBGL_lose_context');

		if (lose && !context.isContextLost())
			lose.loseContext();

		swept = true;

		return false;
	});

	if (swept && typeof window.gc === 'function')
		window.gc();
});

afterAll(function () {
	var lose;

	if (window.Elemenx && document.body) {
		Array.prototype.forEach.call(document.body.querySelectorAll('*'), function (element) {
			var instance = Elemenx.Instance ? Elemenx.Instance(element) : null;

			if (instance && instance.$Destroy && !instance.$Destroyed) {
				try {
					instance.$Destroy();
				}
				catch (error) {
					/* Already gone with its parent. */
				}
			}
		});
	}

	contexts.forEach(function (context) {
		if (context.isContextLost()) return;

		lose = context.getExtension('WEBGL_lose_context');

		if (lose)
			lose.loseContext();
	});

	contexts = [];

	if (typeof window.gc === 'function')
		window.gc();
});
