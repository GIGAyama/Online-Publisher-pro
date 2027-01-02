/* オンライン出版社 Pro（GAS なし版）- Service Worker */
/*
 * 【最重要】activate では自アプリ以外のキャッシュを削除しない。
 *   CACHE_PREFIX で始まるものだけを掃除する。同じ場所（オリジン）には GAS 版の入口
 *   （pwa/sw.js、キャッシュの名前は opp-shell-）も居るので、名前を分けてある。
 *
 * この Service Worker は、児童の作品にも、さし絵（IndexedDB）にも、いっさい触れない。
 */
const CACHE_PREFIX = 'shuppan-pro-';
// APP_VERSION は手で上げない。npm run build:next が、先読みするファイルの中身から自動で決める
const APP_VERSION = 'v0d41e326'; /* __APP_VERSION__ */
const CACHE_NAME = CACHE_PREFIX + APP_VERSION;

const APP_SHELL = [
  './',
  './index.html',
  './offline.html',
  './manifest.webmanifest',
  './favicon.png',
  // 自己ホストにしたライブラリ・アイコン・書体（生成物）。
  // ⚠️ ここから漏れると「オフラインでは素の HTML が半分だけ動く」になり、
  //    しかも画面は出るので気づけない。
  './vendor/libs.js',
  './vendor/icons.css',
  './css/app.css',
  './css/fonts.css',
  './js/app.js',
  // 「見なおす」が使う、字のまちがいの手がかり（決まりと、ことばの表）。AI は入っていない
  './ai/rules.js',
  './ai/words.json',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/maskable-192.png',
  './icons/maskable-512.png',
  './icons/apple-touch-icon.png'
];

// 書体（fonts/*.woff2）は、先読みには入れない（重くなって、オフラインのじゅんびが おそくなる）。
// 画面と本でよく使う面だけ、そのあとで控える。ほかの面（めずらしい漢字など）は、使ったときに実行時の控えに入る。
const FONTS = ['./fonts/zen-maru-gothic-500-1.woff2', './fonts/zen-maru-gothic-500-2.woff2', './fonts/shippori-mincho-400-1.woff2', './fonts/shippori-mincho-400-2.woff2'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    // cache.addAll は1本でも失敗すると全体が巻き戻り、
    // オフライン起動そのものができなくなる。1本ずつ入れて取りこぼしを許容する。
    await Promise.all(APP_SHELL.map((url) =>
      cache.add(new Request(url, { cache: 'reload' }))
           .catch((err) => console.warn('[sw] precache skipped', url, err))
    ));
    // ここで skipWaiting() は呼ばない。
    // 新しい版はいったん待機させ、画面側のトーストで
    // 「さいしんに する」を児童が押したときに初めて入れ替える。
    // 黙って入れ替えると、作文を書いている最中に中身が変わって驚かせてしまう。
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        // ← 自アプリ接頭辞のものだけを削除する。ここを外すと
        //    同一オリジンの他アプリを巻き添えにする。
        .filter((k) => k.startsWith(CACHE_PREFIX) && k !== CACHE_NAME)
        .map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
      .then(async () => {
        // はじめて開いたときの書体は、この番人が働きはじめる前に読まれるので、下の実行時の控えに入らない。
        // そのまま 2 回目を圏外で開くと、書体だけが変わってしまう。よく使う面だけ、ここで控える
        // （いま読んだばかりなので、ふつうはブラウザの手もとから取れて、通信はふえない）。
        const cache = await caches.open(CACHE_NAME);
        await Promise.all(FONTS.map(async (url) => { if (!await cache.match(url)) await cache.add(url); }).map((p) => p.catch(() => {})));
      })
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // PeerJSシグナリングなどの動的通信はキャッシュしない
  if (url.origin !== self.location.origin) return;

  // ページ本体はネットワーク優先（更新を確実に取得）、オフライン時はキャッシュへフォールバック
  if (request.mode === 'navigate') {
    // アプリ本体のページは './index.html' の名前で控える。ほかのページ（プライバシー・利用規約）は、
    // そのページの名前で控える。同じ名前にすると、あとから開いたページが
    // アプリ本体の控えを上書きして、圏外で開いたときにアプリが出なくなる。
    const home = new URL('./', self.location.href).pathname;
    const page = url.pathname === home || url.pathname === home + 'index.html' ? './index.html' : url.origin + url.pathname;
    event.respondWith(
      fetch(request)
        .then((response) => {
          // エラーページ(404/5xx)をオフライン用に焼き込まないようokのときだけ保存する
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(page, copy));
          }
          return response;
        })
        // index.html すら入っていない（初回起動が圏外だった等）ときに
        // ブラウザ既定の白い恐竜画面を見せないよう offline.html を出す。
        .catch(async () =>
          (await caches.match(page)) || (await caches.match('./offline.html'))
        )
    );
    return;
  }

  // 静的アセットはキャッシュ優先 + バックグラウンド更新（stale-while-revalidate）
  event.respondWith(
    caches.match(request).then((cached) => {
      const networkFetch = fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});

// 画面側で「さいしんに する」が押されたときだけ待機を解除する
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});
