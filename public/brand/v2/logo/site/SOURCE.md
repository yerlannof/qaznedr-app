# Логотип сайта — единственный логотип QazNedr (кнопка Ерлана 12.12 ~01:2x «Как на сайте»)

Копии БАЙТ В БАЙТ из репозитория сайта qaznedr-app, master `31217df` (проверено 12.12):

| файл                                                                               | откуда                                    | sha256 (12)     |
| ---------------------------------------------------------------------------------- | ----------------------------------------- | --------------- |
| logo-horizontal.svg                                                                | public/brand/ (шапка сайта, светлая тема) | f4d9e41d079d    |
| logo-horizontal-inverse.svg                                                        | public/brand/ (шапка сайта, тёмная тема)  | 70c85dd4e00d    |
| favicon.svg                                                                        | public/brand/                             | 31b5b383f58c    |
| logo-stacked*.svg, mark*.svg, favicon-16/32.svg, apple-touch-icon.svg, \*-mono.svg | docs/design/brand/candidate-v1/           | см. `sha256sum` |

Правила: не перерисовывать и не править эти файлы. Кит v2 берёт отсюда группы путей (знак · QAZNEDR · HOLDING) и меняет
только цвет и добавляет керн-штрих под HOLDING (`elements/build_elements.py`, раздел 2). Новая версия логотипа на сайте → скопировать
сюда заново с новым sha и пересобрать (`build_elements.py`, деки `deck_v2.py`).
