# Faysal Day Plan

React + Tailwind CSS (Vite) + Vercel Functions. Lplan kaml (lmakla, ljym, shifts) f fichiers JSON f `src/data/`.
Ssijel dyalk (✓ o lkilo/tikrarat) kaytsajjel f tilifoun (localStorage) o f **database** (Upstash Redis f Vercel) **f nfs lwe9t**, bla tsna.
Kolchi f had ddossier: Vercel kaykhdem lfront o l API (`api/`). Ma khassek la Render la server akhor.

## Lfichiers

```
src/data/meals.json     ← lmakla: ftour, snack, bwatat X (roz + dejaj) / Y (roz + thon), tyab kol 4 iyam, l'objectifs (kcal / protein)
src/data/shifts.json    ← Dienstplan: F1, S, SCH, U… (from / to / code)
src/data/gym.json       ← tamarin: smiyat EN/DE, sets, reps, ghaltat, l3adalat (3arbiya / EN / DE)
src/data/calendar.json  ← smiyat liyam o chhor, ayam ljym
src/lib/schedule.js     ← l7sab dyal sway3: fi9, makla, bus, ljym, n3as 3la 7sab shift
src/App.jsx             ← saf7at + lbar lte7t (ssijel, tanbihat o lparamètres khddamin f kol saf7a)
src/pages/Home.jsx      ← الرئيسية: simana, ljadwal, +, d2ira
src/pages/Dashboard.jsx ← التطور: l'graphiques
src/components/Settings.jsx ← الإعدادات
src/components/charts.jsx   ← graphiques sghar b SVG (bla library)
src/components/TaskForm.jsx ← lformulaire dyal + (zid / bddel 7aja dyalk)
src/lib/route.js        ← liens dyal saf7at: / · /dashboard · /settings
src/lib/stats.js        ← l7sab dyal التطور (mn ✓, lkalimat o lkilo)
src/lib/store.js        ← ssijel: localStorage + autosave direct l /api/days
src/lib/settings.js     ← ⚙: thème, 7jam lktaba, tanbihat (kayb9aw f tilifoun)
src/lib/clock.js        ← sa3a dyal daba (lkhat l7mer o lyoum), katjeded mnin katrje3 l l'app
src/lib/notify.js       ← kaydir lista dyal tanbihat l 14 youm jayin mn lplan
src/themes.css          ← lalwan dyal kol thème
public/sw.js            ← service worker: kayban tanbih o kay7el nhar ila brekti 3lih
api/days.js             ← Vercel Function: GET / PUT dyal lyam
api/push.js             ← Vercel Function: tchghil/tfi tanbihat, tanbih tajriba, lista dyal tanbihat
api/remind.js           ← Vercel Function: kaysift tanbihat li wsel wa9thom
api/_store.js           ← database: Upstash Redis (Vercel) wla .data/redis.json (f pc)
```

Bach tbddel lplan (mtalan shift jdid wla gram dyal roz), bddel ghir f `src/data/*.json`.

## Kifach kaytsajjel

- Kol click (✓, kilo, tikrarat) kaytsajjel f tilifoun f nfs lwe9t.
- O kaymchi l database **direct**. Ila bddelti chi haja w request ba9i ma salach, kaymchi f request li mora menno nichan.
- Ila ma kanch internet, kayb9a f tilifoun o kay3awd y7awl kol 5 tawani 7ta ytsajjel.
- Ila tbddel nfs nhar f jouj appareils, kayb9a li tbddel lakhar (`updated`).
- F **الإعدادات** (lte7t) kayban wach tsajjel: *غادي يتسجل…* → *كيتسجل…* → *متسجل ف الداتابيز*.

## Chno kayban f nhar

Ghir 3 7wayej b ✓: **الحفظ** (2 sway3, kol nhar), **الجيم** (f nhar ljym, b tamarin kamlin) o **ترتيب الراس والبيت** (9bel n3as). Zid 3lihom 7ajatk b **+** ila brit.
Lkhdma o tobis kaybano b rmadi (bla ✓). Lfi9, lmakla, ttyab o n3as ma kaybanouch: ba9yin mt7sbin f `src/lib/schedule.js`, o bach trjje3 chi wa7d zid type dyalo f `SHOWN` (b7al `'meal'`, `'cook'`, `'wake'`, `'sleep'`).

Lkhat l7mer f ljadwal = lwe9t dyal daba. Kaytjeded kol d9i9a, o direct mnin katrje3 l l'app mn lkhalfiya (tilifoun kaywe99ef l'app f lkhalfiya, dakchi 3lach kan kayb9a f lwe9t l9dim). Ila bda nhar jdid o nta kont 3la lyoum, kaydouz l lyoum jdid (o simana jdida ila bdat); ila kont 3la nhar akhor, kayb9a fih.

## Bdit mn 0 (16 dejanbir 2026)

Kolchi kayt7seb mn `START_DAY` (`src/lib/schedule.js`, daba `2026-12-16`): التطور, lkalimat o "akhir mra" f ljym. Liyam 9bel ba9yin f database, ghir ma kayt7sbouch. Bach t3awd mn 0, bddel had tarikh.

## Saf7at

Lbar lte7t fih 3 saf7at (kol wa7da 3ndha lien dyalha, o bouton "rjou3" dyal navigateur khddam):

- **الرئيسية** (`/`): simana, ljadwal dyal nhar, **+** o d2ira.
- **التطور** (`/dashboard`): chno dert, mn data dyalk.
- **الإعدادات** (`/settings`): thème, 7jam lktaba, tanbihat, o wach tsajjel.

## التطور (dashboard)

Khtar lmodda lfo9 (7 / 30 / 90 youm); kolchi ta7tha kayt7seb 3liha:

- **Ar9am:** lyoum (%), lmo3addal (o ch7al tzad wla n9es 3la lmodda li 9bel), ssilsila dyal liyam lmzyanin (80% wla ktar), o 7isas ljym.
- **شحال درتي كل نهار:** column l kol nhar. Lkhatt lghame9 = 80%. Brek wla 7ett souris 3la nhar bach tchouf ar9amo.
- **الكلمات اللي ضبطتي 100%:** l3adad li ktbti f l7fed kol nhar, m3a lhadaf (10), lmajmou3 f lmodda o lmajmou3 mn 16 dejanbir 2026 (`START_DAY`).
- **كل حاجة بوحدها:** l fi9, lmakla, ljym, l7fed… ch7al mn mra dertiha, mn l7sen l ldh3if.
- **البروتين اللي كليتي:** mn lmakla li 3allamti ✓, m3a lhadaf (170 g). Kayban ghir ila kanet lmakla f nhar (`SHOWN`).
- **الجيم: الكيلو:** l kol tamrin, at9al série f kol 7issa, o ch7al tzad.
- **كل الأرقام:** tableau b kolchi.

Lwe9t f l'graphiques kaymchi mn limin l lisr, bhal simana lfo9: nhar l9dim 3la limin, lyoum 3la lisr.

## Bddel lblasa dyal chi haja (drag)

- **PC:** chedd lbloc b souris o jerrou lfo9 wla lte7t.
- **Tilifoun:** 7ett sb3ek 3la lbloc ~0.3 tanya (kayrjef chwiya), o mn b3d jerrou. Ila mssa7ti dghya, ghir kat-scrolli.
- Ila 7ttitih fo9 chi bloc akhor, kaydkhol **9bel** wla **mn b3d** (3la 7sab nass dyal lbloc). Li mora menno kaynzlo lte7t bach ma ytrakbouch.
- Mlli katjerr, kayban lwe9t ljdid (`17:45 – 18:05`) o kifach ghadi ywelli kolchi.
- Lkhdma o tobis tabtin, ma kaytjerrouch.
- Mor kol tbdila kayban **رجع** ta7t 6 tawani. Lfo9 kayban **رجع الأصل** bach trj3 nhar kaml.
- F lbloc (click 3lih): **15 د قبل** / **15 د من بعد**, o **رجعها ل …** ila kanet mbddla.
- Lwe9t ljdid kaytsajjel l dak nhar bou7do (`moves` f database), o tanbihat kaytb3ouh.

## Lte7t: d2ira o +

- **D2ira** 7da + katbayen ch7al dert mn lyoum (✓ / kolchi), o kat3mer kol ma 3allamti 7aja.
- **+** bach tzid 7aja dyalk (chouf ta7t).

## الحفظ (kol nhar, 2 sway3)

- Kayn kol nhar, 7ta f Urlaub o weekend. Wa9to kaytb3 shift (F1 mn b3d lghda, S f sba7, SCH f l3chiya, nhar ra7a 09:00–11:00).
- 10 kelmat jdad b kolchi dyalhom, o mn b3d tjerreb rassek m3a AI (katwesf lkelma o howa kaykhmmen).
- F lbloc: **شحال من كلمة ضبطتي 100% اليوم؟** b + / − wla ktbha. Katban f lbloc (`7/10 كلمة`) o f **التطور**.
- Kaytsajjel f nhar (`words`). L3add kaybda b 0 nhar 16 dejanbir 2026 (`START_DAY` f `src/lib/schedule.js`).

## الطياب (kol 4 iyam)

*Daba ma kaybanch f nhar (machi f `SHOWN`). Hadchi kaykhdem mlli trjj3o.*

- 8 bwatat dyal roz: **1 → 4 b dejaj** (lyoumayn lwlin), **5 → 8 b thon** (thon kat7ellou nhar li katakl).
- Nhar ttyab katakl bwatat 7 o 8 dyal ttyab li fat.
- Bddel nhar: f **الإعدادات** (*الطياب الجاي*) wla f lbloc dyal ttyab (**نهار قبل** / **نهار من بعد**). Mn nhar jdid kaykmmel kol 4 iyam.
- Liyam dyal ttyab kaybano f simana b icône 🔥. Kaytsajjel f database f entrée `cook` (`{ dates: [...] }`); bla biha kaybda mn `cook.from` f `meals.json`.

## الجيم

- Lbloc dyal ljym: **2 sway3** (F1 17:30–19:30 · S 07:00–09:00 · SCH 17:45–19:45 · VTF o nhar ra7a 18:00–20:00).
- Kol tamrin: smiya b English (lfo9) o Deutsch (ta7tha). L3adalat (*حس ف* / *كيعاون* / *ماشي ف*) b 3arbiya + English + Deutsch.
- Lkhanat dyal kg o tikrarat katbiyen **b zre9 khfif** chno dert akhir mra f dak tamrin (ghir placeholder). Ila ma kanch, katban `kg` o `6–10`.
- **Stichpunkte:** f kol tamrin zid notes dyalk (kol str no9ta). Katbano dima lfo9 mlli t7ell tamrin, f kol 7issa. Kaytsajjlo f entrée `gymnotes`.

## ترتيب الراس والبيت (kol nhar)

Kol nhar, 20 d9i9a 9bel n3as (kaytb3 wa9t n3as dyal dak nhar), kayn bloc **ترتيب الراس والبيت**: rtteb lbit, wjjed 7wayej ghedda, ktb 3 7wayej mohimin dyal ghedda. Ila chi 7aja katsala m3etel, kaybda mn b3dha (b 10 d9aye9 3la l9ell). Fih ✓, kayt-jerr, o kayfekrek bih (*الترتيب* f الإعدادات). Kayt7seb f `src/lib/schedule.js` (`tidy`).

## Zid 7ajat dyalk (+)

- Brek 3la **+** (lte7t 3la lisr): ktb chno ghadi dir, lwe9t, ch7al ghadi takhd.
- **غير هاد النهار**: katban ghir f nhar li kont katchouf (mo2a9ata).
- **ديما**: katban kol simana f liyam li khtariti (default kol nhar), mn dak nhar o lfo9.
- Kayban f ljadwal b lon dyalo, fih ✓, kayt7seb f lprogress, kayt-jerr bhal lkhrin, o tanbihat kayfekrouk bih (*حوايجي* f الإعدادات).
- Click 3lih: **بدل** · **حيدها** (dyal nhar wa7d) · **حيدها غير اليوم** / **حيدها ديما** (dyal ديما). Mor kol tbdila kayban **رجع**.
- Kolchi f database f entrée wa7da `tasks` (7ajat dyal nhar wa7d kaytmse7o mor chhar).

## ⚙ Lparamètres

F saf7at **الإعدادات** (lbar lte7t):

- **الطياب:** nhar ttyab jay (o mn b3d kol 4 iyam). Kayban ghir ila kan ttyab f nhar.
- **Thème:** تلقائي (bhal tilifoun), أبيض, رملي, بحر, وردي, موڤ, كحل, ليل, مغرب. Tbddel f nfs lwe9t.
- **7jam lktaba:** صغير / عادي / كبير / كبير بزاف.
- **Tanbihat:** 9bel b 9addach yfekrek (default: sa3a), 3awd kol 9addach ila ma 3allamtihach ✓ (default: 15 d), 7ta l 9addach (default: 2 sway3), o 3la ach yfekrek (jym, 7fed, tobis, tartib, 7ajatk).

Ma kaywslk walo bin n3as o lfi9: tanbih "9bel" ila ja f n3as kaytzad l 10 d mor lfi9 (wla kaytsdd). N3as kayfekrek mra wa7da bla t3awd.
Ila 3allamti ✓, ma kay3awdch yfekrek.

## Tanbihat f iPhone

1. 7el site f Safari → **Share** → **Add to Home Screen**.
2. 7el app mn l'icône jdida (machi mn Safari).
3. الإعدادات → **شعل التنبيهات** → Allow → **جرب تنبيه**.

## Vercel (mra wa7da)

1. 7ott lprojet f GitHub.
2. F Vercel: **New Project** → khtar repo → Framework: **Vite** → Deploy.
3. F projet → **Storage** → **Create Database** → **Upstash for Redis** (free) → **Connect** l had projet.
   Vercel kayzid `KV_REST_API_URL` o `KV_REST_API_TOKEN` b rasso.
4. **Deployments** → **Redeploy** (bach lfunction tchouf lkeys jdad).

Ila ma connectitich database, saf7a katkhdem 3adi o kat9ol *ما كايناش داتابيز* (ssijel f tilifoun ghir).

### Tanbihat mlli tkon app msdouda (mra wa7da)

`/api/remind` khasso chi 7aja t3iyet 3lih kol chwiya. Mlli app m7loula, hiya li kat3iyet 3lih kol d9i9a.
Bach ywslok tanbihat 7ta w app msdouda, khass schedule. Vercel Cron f plan free kaykhdem ghir mra f nhar, donc:

1. Dkhol l **console.upstash.com** (nfs compte dyal Redis li dar Vercel — f Vercel: Storage → database → **Open in Upstash**).
2. **QStash** → **Schedules** → **Create Schedule**.
3. Destination: `https://SMIYA-DYAL-SITE.vercel.app/api/remind` · Cron: `*/5 * * * *` (kol 5 d9aye9) → Create.

Free: 288 message f nhar, w QStash free kay3ti ktar mn hakka. F الإعدادات kaytsalla l'avertissement *دابا التنبيهات كيوصلو غير ملي تكون الصفحة محلولة* mlli schedule ybda ykhdem.
(Wla: **cron-job.org** free, kol d9i9a, nfs l'URL.)

Lkeys dyal push (VAPID) kaytsaybo b rashom f database l mra lwla. Ma khassek tzid walo.

## Khddem f pc

```bash
npm install
npm run dev          # http://localhost:5173 — /api/* khddamin, ssijel f .data/redis.json
```

Bach tkhddem b nfs database dyal Vercel f pc:

```bash
npx vercel link
npx vercel env pull .env.local
npm run dev
```

## API

| Method | Route | |
|---|---|---|
| GET | `/api/days` | `{ days: { "2026-12-10": {...} } }` |
| PUT | `/api/days` | `{ days: { "2026-12-10": { checks, gym, gk, moves, words, updated } } }` (`moves` = `{ dinner: 1050 }`, dqay9 mn 00:00 · `words` = lkalimat) — kayrj3 lnouskha li f database (ljdida kat-rb7) |
| PUT | `/api/days` | `{ days: { tasks: { list: [{ id: "t-…", title, s, len, date }` wla `{ …, days: [0..6], from, skip }], updated } } }` — 7ajatk (0 = tnin) |
| PUT | `/api/days` | `{ days: { cook: { dates: ["2026-12-05", …], updated } } }` — liyam dyal ttyab · `{ days: { gymnotes: { notes: { "lat-pulldown": "…" }, updated } } }` — notes dyal tamarin |
| GET | `/api/push` | `{ key, devices, cron }` |
| POST | `/api/push` | `{ sub, origin }` zid appareil · `{ test }` tanbih tajriba |
| DELETE | `/api/push` | `{ endpoint }` 7iyed appareil |
| PUT | `/api/push` | `{ plan }` lista dyal tanbihat |
| GET/POST | `/api/remind` | kaysift li wsel wa9to; t9der t3iyet 3lih ch7al mabghiti, kol tanbih kaymchi mra wa7da |

`server/` (Express l9dim dyal Render) ma b9ach khddam: t9der tmse7o.
