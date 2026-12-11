# Атрибуція та ліцензії

## SheetJS Community Edition 0.20.3

- Ліцензія: Apache-2.0; повний текст `vendor/SHEETJS-LICENSE`, включений у PWA та ZIP.
- У PWA незмінена копія розповсюджується як `assets/sheetjs.js`, кешується для офлайн й виконується за потреби експорту.
- Локальний незмінений `vendor/sheetjs.cjs` — `xlsx.full.min.js`, 951904 байти, SHA-256 `cc015130aa8521e7f088f88898eba949ccdcbfb38df0bd129b44b7273c3a6f41`.
- Авторське джерело: https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js ; документація: https://docs.sheetjs.com/docs/getting-started/installation/standalone/ .
- Отримано через неофіційну npm-перепублікацію `@e965/xlsx@0.20.3`; integrity tarball перевірено. Бандл побайтово збігається з незалежною перепублікацією `xlsx-republish@0.20.3`; це не оголошується перевіркою підпису автора. Офіційний CDN не входить до мережевого allowlist цього середовища. Повні джерела й контрольні суми: `vendor/SHEETJS.json`.
- Підключається локально; мережевих CDN-запитів у продукті немає. Використовується для експорту власних типізованих даних. Імпорту користувацьких таблиць немає. ODS перепаковується з першим нестисненим `mimetype`; XLS вмикає SST та явно відхиляє текст понад 4000 символів у клітинці.
- Незалежні читачі openpyxl/odfpy/xlrd — лише інструменти перевірки, до браузерного runtime не входять.

## SEUIF97 / RustSEUIF97

- Автор: Cheng Maohua, © 2023.
- Ліцензія: MIT. Повний текст: `vendor/SEUIF97-LICENSE`.
- Репозиторій: https://github.com/thermalogic/RustSEUIF97
- Локально включено npm `seuif97@2.3.8`: незмінені `seuif97.js`, `seuif97_bg.wasm`, `seuif97.d.ts`.
- Пакет: https://registry.npmjs.org/seuif97/-/seuif97-2.3.8.tgz
- SHA-512 npm tarball (base64): `t4BjRHAr8OZK/vFzEeyIjbwmib/O4DRl6L6sht1pn1zb+14/g2sXNoNlQ51NGxvFgV7Wih1vcyJGL2QCniLaMA==`.
- Джерело коефіцієнтів: commit `aa0e15c242d24d078ea1a71f49185a697c163b18`; файли `src/r1/region1_gfe.rs`, `src/r2/region2_gfe.rs`, `src/r3/region3_hfe.rs`, `src/r5/region5_gfe.rs`, `src/common/transport_further.rs`.
- Ліцензію перевірено в `LICENSE` цього commit. npm metadata також вказує MIT; сам tarball не містив LICENSE, тому повний текст додано з upstream.
- `src/coefficients.js` — транскрипція таблиць коефіцієнтів з атрибуцією. Власний JS-код обчислює основні рівняння та похідні. WASM використовується для початкових наближень густини області 3, T(p,h), T(p,s) та тиску h–s, після чого перевіряються й уточнюються корені основних рівнянь.
- Під час локального пакування ES module exports/imports перетворюються на одну замкнену область видимості; WASM включається як base64. Згенерований HTML містить повні MIT license notices.

MIT дозволяє використання, модифікацію та розповсюдження, зокрема комерційне, за умови збереження повідомлення про авторські права і тексту дозволу. Окремий Python-пакет також містить Pyodide під MPL-2.0; його ліцензію й повідомлення наведено нижче та включено до пакета.

## IAPWS

Формуляції та контрольні таблиці: **International Association for the Properties of Water and Steam (IAPWS)**.

- [R7-97(2012), Revised Release on the IAPWS Industrial Formulation 1997](https://iapws.org/technical-guidance/release/IF97-Rev), © 2007 IAPWS (редакційні зміни 2012).
- [R12-08, Viscosity of Ordinary Water Substance](https://iapws.org/technical-guidance/release/viscosity), © 2008 IAPWS.
- [R15-11, Thermal Conductivity of Ordinary Water Substance](https://iapws.org/technical-guidance/release/ThCond), © 2011 IAPWS.

- [R1-76(2014), Revised Release on Surface Tension of Ordinary Water Substance](https://iapws.org/technical-guidance/release/Surf-H2O), © 2014 IAPWS.

На титульних сторінках Releases дозволено публікацію повністю або частково із зазначенням IAPWS. Формуляції не є MIT-програмним кодом; їхня атрибуція зберігається окремо. Сайт і тести містять посилання та атрибуцію. Назва IAPWS не означає сертифікацію або схвалення цього калькулятора.

Системні шрифти; зовнішні зображення, іконкові пакети й бібліотеки UI не використовуються.

- [IAPWS R8-97, Static Dielectric Constant](https://iapws.org/technical-guidance/release/Dielec), © 1997 IAPWS. Власна транскрипція рівнянь (3)–(5), (7) і таблиць 1–2; офіційні константи цієї редакції збережені. Дозвіл на публікацію з атрибуцією перевірено на сторінці 1 release.
- [IAPWS R10-06(2009), Revised Release on the Equation of State 2006 for H2O Ice Ih](https://iapws.org/public/documents/S1atB/Ice-Rev2009.pdf), © 2009 IAPWS. Власна транскрипція рівняння (1) і коефіцієнтів Table 2; звірено з усіма 16 контрольними величинами Table 6 у трьох точках (потрійна точка, точка плавлення при p₀, 100 K/100 МПа), відхилення в межах 1×10⁻⁶ відносно. Дозвіл на публікацію з атрибуцією на титульній сторінці release.
- [IAPWS R16-17(2018), Revised Release on the IAPWS Formulation 2017 for the Thermodynamic Properties of Heavy Water](https://iapws.org/relguide/Heavy.pdf), © 2018 IAPWS. Власна транскрипція рівнянь (6)-(7) і коефіцієнтів Tables 1-2; звірено з контрольними величинами офіційних Tables 6-8 (похідні енергії Гельмгольца, однофазні p/cv/w/s та насичення p/ρ/h/s через критерій Максвелла) — 44 значення в 6 точках від 280 K до 643,8 K, відхилення в межах 1×10⁻⁶ відносно. Дозвіл на публікацію з атрибуцією на титульній сторінці release.
- [IAPWS R13-08(2008), Release on the IAPWS Formulation 2008 for the Thermodynamic Properties of Seawater](https://iapws.org/documents/release/Seawater.download), © 2008 IAPWS. Власна транскрипція Eq. (3)-(4) і всіх 64 коефіцієнтів Table 2, рівнянь похідних Table 6; прісноводна частина gW — повторне використання вже верифікованого власного ядра IAPWS-95, без запозичень. Звірено з контрольними величинами офіційної Table 8 у трьох точках (включно з точкою обмеженої дійсності S=0,1 кг/кг, T=353 K) — сольова частина окремо (39 значень) і повна колонка «Property of seawater» (27 значень), відхилення в межах 1×10⁻⁶ відносно. Дозвіл на публікацію з атрибуцією на титульній сторінці release.

## Незалежний інструмент перевірки

Python iapws 1.5.5 (Juan José Gómez Romera, GPL-3.0, https://github.com/jjgomera/iapws) використано лише в окремому тимчасовому Python-середовищі для числової звірки. Його GPL-код не включено до застосунку. Окремі NumPy/SciPy тепер входять до Python-пакета ht/fluids за власними ліцензіями. tests/fixtures/independent-iapws.json містить згенеровані числові результати з метаданими; scripts/reference-iapws.py — власна обгортка. Звичайна збірка та тести не потребують цього інструменту.

## Власне ядро IAPWS-95

[IAPWS R6-95(2018)](https://iapws.org/technical-guidance/release/IAPWS-95), © 2018 IAPWS: власна транскрипція рівнянь (4)–(6) та таблиць 1–3. Дозвіл на публікацію з атрибуцією зазначений на першій сторінці release. Нових runtime-бібліотек немає. [SR1-86(1992)](https://iapws.org/technical-guidance/supplementary-release/SatProp) — початкові наближення густин насичення, не кінцеві результати. [R14-08(2011)](https://iapws.org/technical-guidance/release/MeltSub) — перевірка межі плавлення за рівняннями (3)–(4).

Python iapws 1.5.5 / IAPWS95 використано лише для зовнішньої числової звірки 21 стану; код бібліотеки не скопійовано та не включено.


## NASA7 / Cantera data

12 наборів коефіцієнтів з `data/nasa_gas.yaml` Cantera, commit **e906c2f9341413412ab4d455d1e3977a5d2f3102**:
https://raw.githubusercontent.com/Cantera/cantera/e906c2f9341413412ab4d455d1e3977a5d2f3102/data/nasa_gas.yaml

SHA-256 джерела: `4de6199d65d2d3db782e30573720c723130953707336add59713b02d8667e4db`. Header посилається на McBride, Gordon, Reno, NASA TM-4513 (1993), https://ntrs.nasa.gov/citations/19940013151. Відібрано лише погоджені 11 компонентів; значення коефіцієнтів збережені. Молярні маси — Cantera 3.2.0. Алгоритм NASA7: https://cantera.org/stable/reference/thermo/species-thermo.html.

Cantera: BSD-3-Clause; повний notice `vendor/CANTERA-LICENSE` включено також у готовий HTML. Авторські права Caltech, Sandia National Laboratories, Cantera Developers. Власна реалізація рівнянь у `src/gases.js`; Cantera та PyYAML у runtime не входять; NumPy використовується лише окремим Python-пакетом ht/fluids. Відтворення даних/контролів — власний `scripts/reference-cantera.py`, який перевіряє SHA-256 перед читанням зовнішнього YAML. Дані описують ідеальні гази, не рівняння стану реальних газів.

## CoolProp audit

CoolProp 8.0.0, MIT (https://github.com/CoolProp/CoolProp/blob/master/LICENSE), використовується як зовнішній оракул водяних моделей і локальний JS/WASM runtime для психрометрії, реальних речовин та пілота Water HEOS. `scripts/reference-coolprop.py` — власна обгортка; `tests/fixtures/coolprop.json` — отримані числові значення. Чинні основні водяні моделі залишаються власними; окремий адаптер `src/water-heos.js` виконує IAPWS-95 через CoolProp без перенесення upstream-формул.

Наукові транспортні поправки: власна транскрипція R12-08 Eqs. (14)–(21), R15-11 Eqs. (18)–(23), з опорною похідною IAPWS-95. Офіційні контрольні значення таблиць 5 обох Releases використано з атрибуцією IAPWS.

### Фазові межі

[IAPWS R14-08(2011)](https://iapws.org/technical-guidance/release/MeltSub.download), © 2011 IAPWS: власна транскрипція Eqs. (1)–(6), перевірка Table 3. [R16-17(2018)](https://iapws.org/technical-guidance/release/Heavy.download), © 2018 IAPWS: власна транскрипція допоміжних кореляцій Eqs. (9)–(13), перевірка всіх наведених у §6 контрольних тисків. Криві D₂O не є окремою офіційною рекомендацією IAPWS. [R13-08](https://iapws.org/technical-guidance/release/Seawater.download), © 2008 IAPWS: власне чисельне розв’язання Eq. (30)/(32) на основі наявних рівнянь Гіббса. Дозволене відтворення з атрибуцією зазначене на титульних сторінках цих releases. Python iapws 1.5.5 використаний лише як зовнішній оракул для чисел; його реалізацію не скопійовано й не включено до застосунку.

## Новий числовий набір перевірки води

`tests/fixtures/water-conformance.json` згенеровано зовнішніми CoolProp 8.0.0 (MIT) та Python iapws 1.5.5 (GPL-3.0) як числовими оракулами. Код Python iapws не включено й не перенесено до застосунку. Генератор scripts/reference-water-conformance.py потребує цих пакетів тільки під час створення контрольних даних; runtime та звичайні тести залишаються автономними. Метадані та початкові результати CoolProp P–T збережено у наборі.

## CoolProp runtime

Офіційні файли CoolProp 8.0.0: https://sourceforge.net/projects/coolprop/files/CoolProp/8.0.0/Javascript/ . MIT, повний текст у vendor/COOLPROP-LICENSE. JS і WASM закріплені SHA256. scripts/coolprop-static-bindings.mjs перетворює фабрики bindings на статичні функції під час збірки; математичний WASM не змінюється. WASM постачається окремим локальним ресурсом PWA та її ZIP; сторінка й Worker завантажують його за потреби з того самого origin або підготовленого офлайн-кешу. Розробники CoolProp зберігають авторство власного коду.

## Еталони Ренкіна

Python iapws 1.5.5 (GPL-3.0, Juan José Gómez Romera) використано лише для генерації числових еталонів `tests/fixtures/rankine-library-reference.json` власною обгорткою `scripts/generate-rankine-reference.py`. Код iapws, NumPy і SciPy не входить до застосунку; звичайні тести використовують збережені числа.

Числові еталони реальних циклів `tests/fixtures/rankine-actual-reference.json` отримано тим самим зовнішнім Python iapws 1.5.5 (GPL-3.0), через власний генератор з аргументом `--actual`. Код iapws, SciPy і NumPy до runtime не включено.

Еталони регенерації `tests/fixtures/rankine-regeneration-reference.json` згенеровані власною обгорткою `scripts/generate-regeneration-reference.py` через зовнішній Python iapws 1.5.5 (GPL-3.0). Код iapws, SciPy і NumPy не включений до застосунку.

Еталонна сітка тиску відбору `tests/fixtures/rankine-sweep-reference.json` отримана тією самою власною обгорткою з аргументом `--sweep` через окремий Python iapws 1.5.5 (GPL-3.0). Застосунок не використовується для генерації; iapws, SciPy та NumPy до runtime не входять.

## BSW2003 technical ideal-gas correlation data

The eight-species decimal parameters in `src/gas-bsw2003-data.js` and `docs/steam97-p03/coefficients.json` are factual correlation data transcribed from Afonso (UFJF, 2021), Tables 2/5/6 and Appendix B, attributed there to Buecker, Span and Wagner (2003), DOI 10.1115/1.1520154. The numerical algorithm and mixture implementation were independently written; no third-party program code or publication prose is included. Source access limitations, conflicting data and the exact-zero reference convention are documented in [the source register](docs/steam97-p03/sources.json). This attribution does not imply endorsement or completed verification against the primary paper or Steam97Web.

## P04 · VDI4670 reaction coefficients / Modelica reference

Modelica Association and contributors, BSD-3-Clause; notice `vendor/MODELICA-LICENSE` is embedded in the HTML distributions. Coefficient reference: Modelica/Media/Air/ReferenceMoistAir.mo at commit `64d9bd4a625cc6f28c18c0398bbf4082ef460625`, https://github.com/modelica/ModelicaStandardLibrary/blob/64d9bd4a625cc6f28c18c0398bbf4082ef460625/Modelica/Media/Air/ReferenceMoistAir.mo. `src/gas-dissociation.js` independently implements the empirical caloric equations; Modelica runtime and its helper derivatives are not embedded. The CO/CO2 branch is derived from mass action with separately attributed empirical constants. This experimental extension is not verified as identical to Steam97Web. Source/version limitations: docs/steam97-p04. Cantera 3.2.0 / GRI30 is used separately for equilibrium diagnostics only; no new runtime dependency.


## 2006 CHF look-up table (Groeneveld et al.)

Дані таблиці КТП у `src/chf-lut-2006.js` — фактичні табличні дані зі статті Groeneveld D.C., Shan J.Q., Vasić A.Z., Leung L.K.H., Durmayaz A., Yang J., Cheng S.C., Tanase A., «The 2006 CHF look-up table», *Nuclear Engineering and Design* 237 (2007) 1909–1922, doi:10.1016/j.nucengdes.2007.02.014. Електронну форму (24 × 21 × 23 значення, кВт/м²) транскрибовано з файлу `simulators/SubchannelLaboratory/2006LUTdata.txt` репозиторію https://github.com/open-nuclear-suite/OpenNuclearSuite (MIT License, Copyright (c) 2026 maxisnote20). Ліцензія MIT дозволяє використання, зміну й поширення за умови збереження цього повідомлення про авторські права й дозволу. 15 надрукованих у статті площин тиску звірено з `chfTables` GeN-Foam (EPFL, GPL-3.0, https://gitlab.com/foam-for-nuclear/GeN-Foam, коміт 652b3da) лише як інструментом перевірки; код і файли GeN-Foam до продукту не входять. Алгоритм інтерполяції та поправок написано незалежно.

## Додатковий Python-пакет ht / fluids (1.38.0)

Пакети включено без модифікації upstream-коду. Версії, URL походження,
SHA-256 та розміри всіх файлів: `vendor/python/manifest.json`.
Відтворення комплекту: `python scripts/sync-python-libraries.py`.

- **ht 1.2.0**, Copyright Caleb Bell and contributors, **MIT**.
  https://github.com/CalebBell/ht — `vendor/python/licenses/ht-LICENSE.txt`.
- **fluids 1.3.1**, Copyright Caleb Bell and contributors, **MIT**.
  https://github.com/CalebBell/fluids — `vendor/python/licenses/fluids-LICENSE.txt`.
- **Pyodide 314.0.7**, **MPL-2.0**, окремий незмінений runtime.
  Текст: `vendor/python/licenses/pyodide-LICENSE.txt`. Відповідний вихідний код:
  https://github.com/pyodide/pyodide/tree/314.0.7 ; архів джерел:
  https://github.com/pyodide/pyodide/archive/refs/tags/314.0.7.tar.gz .
  Цей runtime не перелiцензовується під MIT застосунку.
- **CPython 3.14.2**, **PSF-2.0 та вкладені повідомлення**:
  `vendor/python/licenses/cpython-LICENSE.txt`, https://github.com/python/cpython/tree/v3.14.2 .
- **Emscripten 5.0.3**, **MIT / LLVM exceptions та вкладені повідомлення**:
  `vendor/python/licenses/emscripten-LICENSE.txt`, https://github.com/emscripten-core/emscripten/tree/5.0.3 .
- **NumPy 2.4.6** та **SciPy 1.18.0** — BSD-3-Clause і повідомлення вкладених
  компонентів у незмінених Pyodide wheels. Повні license-файли збережені всередині
  wheels (`*.dist-info/licenses/`), які розповсюджуються разом із пакетом і ZIP.
  Джерела: https://github.com/numpy/numpy/tree/v2.4.6 та
  https://github.com/scipy/scipy/tree/v1.18.0 ; параметри WASM-збірок:
  https://github.com/pyodide/pyodide/tree/314.0.7/packages .

Під час розрахунку всі ці файли завантажуються лише з локального походження
застосунку. Їхня наявність і ліцензія не означають перевірки застосовності кожної
кореляції або повної числової відповідності іншому калькулятору.


## Документація реєстру ht / fluids

Згенеровані сигнатури й docstring у `docs/library-registry/` походять із
зафіксованих wheels. Окремі вкладені повідомлення fluids.optional.pychebfun
(BSD-3-Clause, Olivier Verdier) та fluids.nrlmsise00 (MIT, Joshua Milas)
збережено в [реєстрі ліцензій](docs/library-registry/UPSTREAM_NOTICES.md).
