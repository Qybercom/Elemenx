<!-- generated -->
# SceneFill

Наполнение области земли, заданное вручную: Fill модели, вставленной в локацию (Scene: Fills, Refill). Трава — густота, высота и цвет, затем количество кустов и деревьев; 1 значит столько же, сколько по умолчанию. Value — Fill, как растёт сейчас ({Grass {Density, Height, Color}, Bushes {Density}, Trees {Density}}, из Fills). Given — у области есть свой Fill, и кнопка «По умолчанию» от него отказывается. Событие change ({Fill}) приходит, когда значение отпущено: это весь Fill целиком, а после «По умолчанию» — null. Vertical ставит поля одно под другим (боковая панель), иначе они идут в ряд (группа Ribbon). Label называет панель для экранных дикторов. Есть на Ribbon демо Game (вкладка «Наполнение», появляется в такой локации) и в WorldEditor.

## Свойства

| Свойство | По умолчанию |
| --- | --- |
| `Value` | `null` |
| `Given` | `false` |
| `Vertical` | `false` |
| `Disabled` | `false` |
| `Label` | `''` |

## События

- `change`

## Тесты

- [shows the Fill as it grows and tells the whole Fill with a value let go of; Back, of a Fill of its own, tells null](https://github.com/Qybercom/Elemenx/blob/main/libraries/ElemenxGraphics/components/SceneFill/SceneFill.test.js#L44) — `libraries/ElemenxGraphics/components/SceneFill/SceneFill.test.js`
