<!-- generated -->
# GameWheel

Колесо выбора внутри Scene (оружие, заклинания). Открыто, пока зажата кнопка геймпада (Button, по умолчанию lb) или клавиша (Key, по умолчанию KeyQ); всё это время игра идёт медленнее — TimeScale сцены становится Slow (0,15; 0 — пауза, 1 — без замедления). Items — внутреннее кольцо ([{Value, Label, Icon, Color}]), Outer — внешнее (например, заклинания). Правый стик указывает на сектор внутреннего кольца, левый — внешнего; мышь (захваченная или нет) указывает на любой: ближе к центру — внутреннее кольцо, дальше — внешнее. Отпустили кнопку или клавишу, или нажали мышью — выбран сектор, на который указывали (событие choose: {Value, Ring: inner или outer, Item}); если не указывали ни на что — ничего. Value отмечает выбранное сейчас.

Пока колесо открыто, сцена не получает того, что оно забрало: кнопку, стики, правый курок и мышь (PadTaken сцены). Open/Close вручную: Show() открывает, Close(choose) закрывает (choose false — без выбора), Shown() — открыто ли. События: open, close, choose.

В демо Combat and magic: LB (или Q) — внутреннее кольцо из 10 видов оружия, внешнее — 6 заклинаний.

## Свойства

| Свойство | По умолчанию |
| --- | --- |
| `Items` | `[]` |
| `Outer` | `[]` |
| `Value` | `''` |
| `Button` | `'lb'` |
| `Key` | `'KeyQ'` |
| `Slow` | `0.15` |
| `Label` | `''` |

## События

- `open`
- `close`
- `choose`

## Методы

- `Shown()`
- `Close(choose)`

## Пример

```example
<div class="elemenx-text small muted">A GameWheel lives inside a Scene: hold LB on a pad (or Q) to open it, the time of the game slows; the right stick points at a weapon of the inner ring, the left one at a spell of the outer ring, the mouse at either; let go to choose.</div>
<pre class="elemenx-code">&lt;Scene ...&gt;
	&lt;GameWheel [items]="Weapons" [outer]="Spells" [value]="Weapon" (choose)="Chosen" /&gt;
&lt;/Scene&gt;</pre>
```

## Тесты

- [opens while LB is held, the time slowed and the pad taken from the scene; a stick points, letting go chooses](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js#L93) — `libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js`
- [opens while its key is held and the mouse points: nearer the middle the inner ring, farther the outer; a press chooses](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js#L148) — `libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js`
- [goes as fast as TimeScale says: half the time at 0.5, none at 0](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js#L198) — `libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js`
- [takes the pads from the page while a hero is under them, and keeps its layers within it](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js#L232) — `libraries/ElemenxGaming/components/GameWheel/GameWheel.test.js`
