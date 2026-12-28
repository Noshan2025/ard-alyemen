# دليل الأسلوب البصري — مقبرة الغزاة
# Visual Style Guide — "Maqbarat al-Ghuzat"

**المرجع / Reference:** صورة الواجهة التي أرسلها صاحب المشروع (1280×720). / The UI mock-up supplied by the project owner (1280×720).

**كيف استُخرجت الألوان / How the colours were measured:**
- الألوان مقاسة آلياً من بكسلات الصورة. أُخذ اللون الغالب في كل منطقة، ولعناصر الذهبي أُخذ متوسط ألمع 2% من البكسلات. / Colours were sampled programmatically from the image pixels: the dominant colour of each region, and the mean of the brightest 2% of pixels for the gold elements.
- الصورة JPEG مضغوطة، فاعتبر هامش خطأ ±1–2 في كل قناة لونية. / The image is a compressed JPEG, so allow about ±1–2 per channel.

**الخطوط / Fonts:**
- الخطوط تقدير بصري، وليست مستخرجة من ملف تصميم. / The fonts below are a visual judgement, not taken from a design file.
- لا يمكن الجزم باسم خط العنوان من الصورة. / The exact title typeface cannot be confirmed from a raster image.

---

## 1. لوحة الألوان — Color Palette

### 1.1 الخلفيات / Backgrounds (navy-black)
| Token | Hex | الاستخدام / Use |
|---|---|---|
| `--bg-page` | `#04101A` | خلفية الصفحة الأساسية تحت كل شيء / page base |
| `--bg-panel` | `#0C141C` | جسم اللوحات (المهمة، السلاح، الملف الشخصي) / panel body |
| `--bg-panel-2` | `#0C1424` | تدرّج خفيف داخل اللوحة والقائمة المنسدلة / subtle inner gradient, dropdown |
| `--bg-raised` | `#141C24` | أزرار الشريط السفلي غير المحددة / bottom-nav buttons (idle) |
| `--bg-topbar` | `#0A1018` | الشريط العلوي / top bar |
| `--bg-overlay` | `rgba(4,12,20,.72)` | تعتيم فوق صورة الخلفية خلف اللوحات / scrim over hero art |

### 1.2 الذهبي / Gold (اللون المميِّز / signature accent)
| Token | Hex | الاستخدام / Use |
|---|---|---|
| `--gold-100` | `#F3E3B7` | نص فاتح على الأزرار الذهبية/الزيتونية / light text on olive & gold buttons |
| `--gold-200` | `#F3CE7C` | لمعة العنوان، أعلى شريط التقدم / title highlight, progress top |
| `--gold-300` | `#EBBF77` | الذهبي الأساسي: العنوان، الأيقونات، الأرقام المهمة / primary gold |
| `--gold-400` | `#D9AD71` | الأيقونات الخطية والإحصاءات / line icons, stat icons |
| `--gold-500` | `#D19E4E` | العملة، الظل السفلي للعنوان / coin, lower bevel of title |
| `--gold-700` | `#5F4D38` | حدّ الزر المحدد، الفواصل الذهبية الداكنة / active border, dark gold dividers |
| `--gold-900` | `#2C2414` | خلفية الشريط الوسمي «مهمة في أرض الشدة…» / ribbon tag fill |

### 1.3 الزيتوني العسكري / Military Olive (الحالة والإجراء / status & action)
| Token | Hex | الاستخدام / Use |
|---|---|---|
| `--olive-500` | `#3C3C1C` | شارة «متاح» / "available" badge |
| `--olive-600` | `#34341C` | زر «حفظ التجهيز» / primary action button |
| `--olive-700` | `#2C341C` | حواف زر الإجراء ونصف التدرّج السفلي / action button edge & lower gradient |
| `--olive-text` | `#EEE7BF` | نص الشارات الزيتونية / text on olive badges |

### 1.4 الرمادي والأسود / Neutrals
| Token | Hex | الاستخدام / Use |
|---|---|---|
| `--text-100` | `#EFECE9` | العناوين والنص الأساسي (أبيض دافئ وليس ناصعاً) / headings, primary text |
| `--text-300` | `#C9C6C4` | النص الثانوي (الرتبة، اسم المحافظة) / secondary text |
| `--text-500` | `#8A8E92` | النص الخافت والتلميحات وحقوق النشر / hints, footer |
| `--line` | `#1C2630` | حدود اللوحات الداخلية والفواصل / panel borders, separators |
| `--line-soft` | `rgba(235,191,119,.18)` | خط ذهبي شفاف حول اللوحات / translucent gold hairline |
| `--disabled` | `#1C1C24` | شارة «قريباً» والعناصر المقفلة / "coming soon", locked |
| `--black` | `#040404` | الظلال وخلفية صورة الجندي / shadows, portrait backdrop |

### 1.5 لون التنبيه / Alert
| Token | Hex | الاستخدام / Use |
|---|---|---|
| `--alert` | `#E26210` | نقطة الإشعار على أيقونة البريد فقط / notification dot only |

> **قاعدة النسبة / Ratio rule:** تقريباً 80% أزرق-أسود، و12% رمادي ونص، و6% ذهبي، و2% زيتوني وبرتقالي. الذهبي للتمييز فقط، فلا تستخدمه كخلفية كبيرة. / ≈80% navy-black, 12% neutrals/text, 6% gold, 2% olive + orange. Gold is an accent, never a large fill.

---

## 2. الخطوط — Typography

| الدور / Role | الخط المقترح / Suggested font | الحجم عند 1280×720 / Size | الوزن / Weight | ملاحظات / Notes |
|---|---|---|---|---|
| عنوان اللعبة / Game title | **Lalezar** أو **El Messiri** (أقرب خطوط Google للصورة) | 72–84px | 700–900 | تدرّج ذهبي مع بروز (انظر 6.1) / gold gradient + bevel (see 6.1) |
| العنوان الفرعي / Tagline | Tajawal | 22px | 500 | `--text-300`، يحيط به خطان رفيعان / flanked by hairlines |
| عنوان اللوحة / Panel header | Tajawal | 16–17px | 700 | `--text-100` + أيقونة ذهبية / + gold icon |
| زر الشريط السفلي / Nav button | Tajawal | 20px | 700 | `--text-100` |
| اسم البطاقة / Card title | Tajawal | 15px | 700 | `--text-100` |
| نص البطاقة الثانوي / Card subtitle | Tajawal | 12px | 500 | `--text-300` |
| الشارة / Badge | Tajawal | 12px | 700 | `--olive-text` |
| الأرقام الكبيرة / Big numbers (K/D, 68%) | Tajawal | 20px | 700 | `font-variant-numeric: tabular-nums` |
| التلميح والحقوق / Hint, footer | Tajawal | 12px | 400 | `--text-500` |

- **الاتجاه / Direction:** `dir="rtl"`. الأرقام اللاتينية تبقى من اليسار لليمين (`direction:ltr` داخل `<bdi>` أو span). / Latin digits stay LTR.
- **ارتفاع السطر / Line height:** 1.25 للعناوين و1.45 للنص. / 1.25 headings, 1.45 body.
- اللعبة تستخدم Tajawal حالياً، فلا حاجة لإضافة خط ثانٍ إلا للعنوان. / The game already loads Tajawal; only the title needs an extra font.

---

## 3. الأزرار — Button Styles

### 3.1 زر الإجراء الأساسي (زيتوني) / Primary action (olive) — «حفظ التجهيز» / «ابدأ المهمة»
- **الخلفية / Background:** `linear-gradient(180deg, #3C3E22 0%, var(--olive-600) 50%, var(--olive-700) 100%)`
- **الحد / Border:** `1px solid #5A5A32`، ولمعة علوية `inset 0 1px 0 rgba(255,240,190,.12)` / top inner highlight.
- **النص / Text:** `--gold-100`، بحجم 18px ووزن 700، وأيقونة ✓ على يمين النص في RTL. / 18px/700, check icon at the start (right).
- **الشكل / Shape:** ارتفاع 40–44px، وحواف `border-radius: 4px` (زوايا شبه حادة، أسلوب عسكري). / height 40–44px, radius 4px (near-square, military).
- **Hover:** `filter: brightness(1.12)` و`box-shadow: 0 0 12px rgba(235,191,119,.25)`.
- **Pressed:** `transform: translateY(1px)` وإلغاء اللمعة العلوية. / remove the top highlight.

### 3.2 زر الشريط السفلي (عادي) / Nav button (idle)
- **الخلفية / Background:** `--bg-raised` مع تدرّج خفيف `linear-gradient(180deg,#18212A,#10171F)`.
- **الحد / Border:** `1px solid var(--line)`.
- **الشكل / Shape:** ارتفاع 52px، و`border-radius: 6px`، وأيقونة ذهبية خطية بقياس 32px بجانب النص. / height 52px, radius 6px, 32px gold line icon beside the label.

### 3.3 زر الشريط السفلي (محدد) / Nav button (active) — «المهام»
- **الخلفية / Background:** `linear-gradient(180deg,#26251D,#1C1C18)`، وهي أدفأ وأقرب للبني من العادي. / warmer, slightly brown.
- **الحد / Border:** `1px solid var(--gold-700)`.
- **التوهج / Glow:** `0 0 0 1px rgba(235,191,119,.15), inset 0 0 18px rgba(235,191,119,.08)`.

### 3.4 زر الأيقونة في الشريط العلوي / Top-bar icon button (settings, mail, power)
- **المقاس / Size:** 46×46، و`border-radius: 6px`، وخلفية `--bg-panel` مع حد `--line`، والأيقونة `--text-100` بقياس 24px.
- **نقطة الإشعار / Notification dot:** دائرة 8px بلون `--alert` في الزاوية العليا. / 8px `--alert` circle, top corner.

### 3.5 الشارات / Badges
| الحالة / State | الخلفية / Background | الحد / Border | النص / Text |
|---|---|---|---|
| متاح / Available | `--olive-500` | `#55552C` | `--olive-text` |
| قريباً / Coming soon | `--disabled` | `#2A2E36` | `--text-500` |

- **الشكل / Shape:** بعرض 70–85% من البطاقة، وارتفاع 18px، و`border-radius: 3px`. / 70–85% of card width, 18px tall, radius 3px.

### 3.6 الشريط الوسمي / Ribbon tag — «مهمة في أرض الشدة والصمود»
- **الشكل / Shape:** شكل سداسي ممدود، أطرافه مقصوصة بزاوية (`clip-path: polygon(14px 0, calc(100% - 14px) 0, 100% 50%, calc(100% - 14px) 100%, 14px 100%, 0 50%)`). / an elongated hexagon with angled ends.
- **الألوان / Colours:** الخلفية `--gold-900`، والحد `--gold-700`، والنص `--gold-100` بحجم 16px ووزن 700، وأيقونة جبل ذهبية. / gold mountain icon.

---

## 4. اللوحات والبطاقات — Panel & Card Styles

### 4.1 اللوحة الرئيسية / Main panel (المهمة، السلاح، الملف / mission, weapon, profile)
```css
background: linear-gradient(180deg, rgba(14,22,32,.94), rgba(8,14,22,.96));
border: 1px solid var(--line);
box-shadow: 0 0 0 1px rgba(235,191,119,.10) inset, 0 8px 24px rgba(0,0,0,.55);
border-radius: 8px;
padding: 12px;
```
- **رأس اللوحة / Header:** ارتفاع 32px، وفيه أيقونة ذهبية بقياس 18px، ثم العنوان، ثم خط ذهبي رفيع يمتد ويتلاشى (`linear-gradient(90deg, transparent, var(--gold-700))`, ارتفاع 1px). / 32px tall: 18px gold icon, title, then a fading 1px gold hairline.
- **التلميح أسفل اللوحة / Footer hint:** نص 12px بلون `--text-500` مع أيقونة درع صغيرة، في المنتصف، وفوقه فاصل `--line`. / centred, with a small shield icon and a separator above.

### 4.2 بطاقة الموقع / Location card
- **الشكل / Shape:** بنسبة 16:11 تقريباً (155×110 داخل شبكة 3×2)، و`border-radius: 6px`، وحد `1px solid #2D291E` (بني ذهبي داكن). / about 16:11, dark gold-brown border.
- **الصورة / Image:** تملأ البطاقة كلها، وفوقها تدرّج أسود من الأسفل `linear-gradient(0deg, rgba(4,8,12,.92) 0%, rgba(4,8,12,.55) 45%, transparent 70%)`. / full-bleed photo with a black gradient from the bottom.
- **ترتيب النص / Text stack (bottom, centred):** الاسم بحجم 15px ووزن 700، ثم «المحافظة - اليمن» بحجم 12px، ثم الشارة. / name, then "governorate – Yemen", then the badge.
- **المحددة / Selected:** حد `1.5px solid var(--gold-300)` + `box-shadow: 0 0 14px rgba(235,191,119,.35)` + تكبير بسيط `scale(1.02)` / slight scale-up.
- **المقفلة / Locked:** `filter: grayscale(.55) brightness(.75)`، مع شارة «قريباً». / with the "coming soon" badge.
- **Hover:** `brightness(1.1)` مع إظهار الحد الذهبي بنسبة 50%. / gold border at 50%.

### 4.3 خانة السلاح / Weapon slot (الأساسي، الثانوي، المهاجم، المعدات / primary, secondary, charges, equipment)
- **الشبكة / Grid:** أربع خانات متساوية تفصل بينها خطوط `--line` رأسية، والكل داخل إطار واحد. / four equal cells, vertical separators, one shared frame.
- **محتوى الخانة / Cell content:** أيقونة ذهبية خطية بقياس 30px، ثم اسم الفئة (13px، `--text-100`)، ثم السلاح المختار (11px، `--text-300`). / 30px gold icon, category, selected item.
- **المحددة / Selected:** خلفية `rgba(235,191,119,.07)` وخط ذهبي سفلي بارتفاع 2px. / tint plus a 2px gold underline.

### 4.4 عرض السلاح / Weapon showcase
- صورة السلاح على خلفية اللوحة مباشرة، بدون إطار، مع ظل أرضي ناعم (`drop-shadow(0 10px 14px rgba(0,0,0,.6))`). / weapon render directly on the panel, no frame, soft ground shadow.

### 4.5 بطاقة الملف والإحصاءات / Profile & stats
- **الصورة / Portrait:** 100×105، و`border-radius: 6px`، وحد `--line`.
- **شريط المستوى / Level bar:** ارتفاع 8px، والمسار `--bg-page`، والتعبئة `linear-gradient(90deg, var(--gold-500), var(--gold-200))`. / track `--bg-page`, gold gradient fill.
- **الإحصاءات / Stats:** ثلاثة أعمدة تفصل بينها خطوط `--line`، كل عمود فيه أيقونة ذهبية 28px ثم التسمية 13px ثم الرقم 20px بوزن 700. / three columns: icon, label, number.

### 4.6 الشريط العلوي / Top bar
- **الأبعاد / Size:** ارتفاع 62px، وخلفيته `--bg-topbar` مع حد سفلي `--line`.
- **الكتل / Blocks:** كل كتلة (الرتبة، التقدم، العملة، اللاعبون) داخل إطار مستدير `border-radius: 6px` بنفس أسلوب اللوحات. / each block is framed like a panel.
- **شريط التقدم / Progress bar:** ارتفاع 10px، والتعبئة ذهبية، ونسبة التقدم (62%) مكتوبة بـ `--gold-300`. / percentage in `--gold-300`.

---

## 5. التخطيط — Layout Structure (1280×720, RTL)

```
┌───────────────────────────── Top bar (h 62) ──────────────────────────────┐
│ [⏻][✉][⚙]   [👤 124][🪙 18,750][التقدم ▓▓▓░ الرائد][🛡 الرتبة]   [Logo+Unit] │
├────────────────────────────────────────────────────────────────────────────┤
│ Hero art (full-bleed)           عنوان ذهبي كبير  (right, top 80)            │
│                                 ─── الشعار الفرعي ───   ◆                   │
│                                 [ribbon tag]                                │
│ ┌Weapon panel 380┐ ┌──────── Mission panel 520 ────────┐ ┌Profile 290┐      │
│ │ header          │ │ header                           │ │ portrait   │      │
│ │ weapon render   │ │ 3×2 location cards (gap 10)      │ │ level bar  │      │
│ │ 4 slots         │ │ footer hint                      │ │ 3 stats    │      │
│ │ [حفظ التجهيز]  │ └──────────────────────────────────┘ └────────────┘      │
│ └─────────────────┘                                                         │
│ [الإعدادات] [اللوجستيات] [المهام●] [الخريطة]   ← nav h 52, gap 14            │
│ [الوضع: واقعي ▾]                              © footer                      │
└────────────────────────────────────────────────────────────────────────────┘
```
(Arrow/positions shown left-to-right; on screen RTL puts the profile on the left and the weapon on the right exactly as in the reference.)

- **الهوامش الخارجية / Outer margin:** 20–22px.
- **المسافة بين اللوحات / Panel gap:** 12–16px.
- **الحشو الداخلي / Panel inner padding:** 10–12px.
- **مسافات شبكة البطاقات / Card grid gap:** 10px أفقي و12px رأسي. / 10px horizontal, 12px vertical.
- **وحدة الشبكة / Spacing unit:** 4px، وكل المسافات من مضاعفاتها (4، 8، 12، 16، 20، 24). / everything is a multiple of 4.
- **أعلى اللوحات / Panel top:** عند y≈280، فالنصف العلوي من الشاشة للصورة والعنوان. / the upper half is for the hero art and title.

---

## 6. التأثيرات — Effects

### 6.1 عنوان ذهبي بارز / Embossed gold title
```css
.title {
  font: 900 80px/1 'Lalezar', 'El Messiri', Tajawal, sans-serif;
  background: linear-gradient(180deg, #FFF0C8 0%, #F3CE7C 35%, #D19E4E 62%, #8A6A3A 100%);
  -webkit-background-clip: text; background-clip: text; color: transparent;
  filter: drop-shadow(0 2px 0 #3A2A14) drop-shadow(0 6px 14px rgba(0,0,0,.7));
}
```
### 6.2 الخط الفاصل بالمعيّن / Diamond divider (under the tagline)
خطّان بارتفاع 1px من `transparent` إلى `--gold-700`، وفي المنتصف معيّن 8px بحدّ ذهبي (`transform: rotate(45deg)`). / two 1px hairlines fading into `--gold-700`, with an 8px outlined gold diamond in the centre.

### 6.3 الظلال / Shadows
| Token | القيمة / Value | الاستخدام / Use |
|---|---|---|
| `--shadow-panel` | `0 8px 24px rgba(0,0,0,.55)` | اللوحات / panels |
| `--shadow-card` | `0 4px 10px rgba(0,0,0,.5)` | البطاقات / cards |
| `--glow-gold` | `0 0 14px rgba(235,191,119,.35)` | المحدد والـ Hover / selected & hover |
| `--inner-gold` | `inset 0 0 0 1px rgba(235,191,119,.10)` | إطار ذهبي داخلي خفيف / inner gold hairline |

### 6.4 الحركة / Motion
- مدة الانتقال 160ms مع `ease-out` للـ Hover، و220ms عند تحديد بطاقة. / 160ms ease-out hover, 220ms card select.
- لا وميض ولا ارتداد، فالأسلوب هادئ وعسكري. / no flashing or bounce.
- على الجوال أوقف الـ Hover واعتمد حالة الضغط `:active`. / on mobile, drop hover and rely on `:active`.

### 6.5 الأيقونات / Icons
- **الأسلوب / Style:** خطية (outline)، بسماكة خط 1.75–2px، وزوايا مستديرة قليلاً، ولون موحد ذهبي `--gold-400`. استثناء: أيقونات الشريط العلوي بالأبيض `--text-100`. / outline, 1.75–2px stroke, slightly rounded, single gold colour; top-bar icons are white.
- **المقاسات / Sizes:** 18px في الرؤوس، و28–32px في الإحصاءات وخانات السلاح وأزرار الشريط.
- **مكتبات مناسبة مجانية / Free sets that match:** Lucide (ISC) أو Tabler Icons (MIT): `crosshair`, `target`, `map`, `settings`, `map-pin`, `shield`, `mail`, `power`, `star`, `package`. / Lucide (ISC) or Tabler Icons (MIT).

---

## 7. متغيرات CSS جاهزة — Ready CSS tokens
```css
:root{
  --bg-page:#04101A; --bg-panel:#0C141C; --bg-panel-2:#0C1424; --bg-raised:#141C24; --bg-topbar:#0A1018;
  --gold-100:#F3E3B7; --gold-200:#F3CE7C; --gold-300:#EBBF77; --gold-400:#D9AD71; --gold-500:#D19E4E; --gold-700:#5F4D38; --gold-900:#2C2414;
  --olive-500:#3C3C1C; --olive-600:#34341C; --olive-700:#2C341C; --olive-text:#EEE7BF;
  --text-100:#EFECE9; --text-300:#C9C6C4; --text-500:#8A8E92;
  --line:#1C2630; --line-soft:rgba(235,191,119,.18); --disabled:#1C1C24; --alert:#E26210;
  --r-sm:3px; --r-md:6px; --r-lg:8px; --u:4px;
  --shadow-panel:0 8px 24px rgba(0,0,0,.55); --glow-gold:0 0 14px rgba(235,191,119,.35);
}
.panel{background:linear-gradient(180deg,rgba(14,22,32,.94),rgba(8,14,22,.96));border:1px solid var(--line);border-radius:var(--r-lg);box-shadow:inset 0 0 0 1px rgba(235,191,119,.10),var(--shadow-panel);padding:12px}
.panel-h{display:flex;align-items:center;gap:8px;height:32px;font:700 16px Tajawal;color:var(--text-100)}
.panel-h::after{content:"";flex:1;height:1px;background:linear-gradient(90deg,var(--gold-700),transparent)}
.btn-primary{height:44px;border-radius:4px;border:1px solid #5A5A32;background:linear-gradient(180deg,#3C3E22,var(--olive-600) 50%,var(--olive-700));color:var(--gold-100);font:700 18px Tajawal;box-shadow:inset 0 1px 0 rgba(255,240,190,.12)}
.btn-primary:hover{filter:brightness(1.12);box-shadow:inset 0 1px 0 rgba(255,240,190,.12),var(--glow-gold)}
.card{position:relative;border-radius:var(--r-md);border:1px solid #2D291E;overflow:hidden;aspect-ratio:16/11;background:#0A0F14 center/cover}
.card::after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,rgba(4,8,12,.92),rgba(4,8,12,.55) 45%,transparent 70%)}
.card.sel{border:1.5px solid var(--gold-300);box-shadow:var(--glow-gold);transform:scale(1.02)}
.card.locked{filter:grayscale(.55) brightness(.75)}
.badge{height:18px;border-radius:var(--r-sm);font:700 12px Tajawal;padding:0 10px}
.badge.ok{background:var(--olive-500);border:1px solid #55552C;color:var(--olive-text)}
.badge.soon{background:var(--disabled);border:1px solid #2A2E36;color:var(--text-500)}
```

---

## 8. التطبيق على قائمة المهام — Applying it to the mission menu

القائمة الحالية في اللعبة فيها ثلاثة أشياء: اختيار الموقع، واختيار السلاح، وزر «ابدأ». هذه خطوات تحويلها:

1. **الخلفية / Background**
   - صورة من مراحل اللعبة الحقيقية (لقطة من شبام أو صنعاء) بعرض الشاشة كامل.
   - فوقها تعتيم `--bg-overlay` على الثلث السفلي فقط، حتى تبقى الصورة واضحة خلف العنوان.

2. **العنوان / Title**
   - «مقبرة الغزاة» بأسلوب 6.1، في أعلى يمين الشاشة.
   - تحته الشعار الفرعي، ثم الفاصل بالمعيّن (6.2).
   - **على الجوال بالعرض:** صغّر العنوان إلى 44–52px.

3. **لوحة «اختيار المهمة» / Mission panel**
   - تكون في الوسط بأسلوب `.panel`، ورأسها فيه أيقونة دبوس موقع ذهبية.
   - المراحل العشر تظهر كبطاقات `.card` في شبكة: 5×2 على الكمبيوتر، أو 3 أعمدة مع تمرير أفقي على الجوال.
   - كل بطاقة تعرض: لقطة من المرحلة نفسها، واسمها، والمحافظة، وشارة الحالة.
   - شارة «متاح» للمراحل المفتوحة، و«قريباً» للمقفلة إذا عندك مراحل مقفلة.
   - البطاقة المختارة تأخذ `.sel`.

4. **لوحة «تجهيز السلاح» / Loadout panel**
   - تكون على اليمين، وفي أعلاها صورة السلاح الأساسي المختار.
   - تحتها شبكة الخانات الأربع (4.3).
   - الضغط على خانة يفتح قائمة منسدلة بأسلوب `.panel` فيها الأسلحة المتاحة لهذه الفئة.
   - الخانة المختارة تأخذ خطاً ذهبياً سفلياً.

5. **زر «ابدأ المهمة» / Start button**
   - استخدم `.btn-primary` بعرض اللوحة كاملة تحت لوحة السلاح، مع أيقونة ✓ أو استهداف.
   - هذا هو العنصر الوحيد بالزيتوني الكبير في الشاشة، حتى تتجه العين إليه.
   - على الجوال يكون ارتفاعه 52px على الأقل.

6. **الشريط السفلي / Bottom nav (اختياري / optional)**
   - إذا ما عندك صفحات خريطة أو لوجستيات حقيقية، لا تضف أزراراً لا تعمل.
   - يكفي «المهام» و«الإعدادات».

7. **الجوال / Mobile**
   - كل عنصر قابل للضغط لا يقل عن 44×44px.
   - اللوحات تتكدس: المهمة فوق، والسلاح تحت، والزر ثابت في الأسفل (`position: sticky; bottom: 0`).

8. **عناصر في الصورة غير موجودة في اللعبة / Things in the reference the game doesn't have**
   - عملة 18,750، وعدد لاعبين 124، والرتبة، وK/D، والبريد.
   - لا تعرضها بأرقام وهمية. أضفها فقط إذا أضفت لها نظاماً حقيقياً، وإلا احذف الشريط العلوي أو اكتفِ بالشعار.
   - أسماء المواقع في الصورة (المخا، وادي الحصية…) تختلف عن مراحل اللعبة الحالية، فاستخدم أسماء مراحلك العشر الحقيقية.
