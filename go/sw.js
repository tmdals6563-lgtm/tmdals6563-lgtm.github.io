/* 쿠팡 바로가기(/go/) 전용 Service Worker
 * - /go/ 스코프의 기본 셸만 가볍게 캐시한다.
 * - 네트워크 우선(network-first): 온라인이면 항상 최신 파일을 받고, 캐시는 오프라인일 때만 쓴다.
 */
var CACHE_NAME = "coupang-go-v2";
var SHELL = [
  "/go/",
  "/go/index.html",
  "/go/manifest.json?v=2",
  "/go/icon-192.png?v=2",
  "/go/icon-512.png?v=2"
];

self.addEventListener("install", function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(function (cache) { return cache.addAll(SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function (event) {
  event.waitUntil(
    caches.keys()
      .then(function (keys) {
        return Promise.all(keys.map(function (key) {
          if (key.indexOf("coupang-go-") === 0 && key !== CACHE_NAME) {
            return caches.delete(key);
          }
          return null;
        }));
      })
      .then(function () { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function (event) {
  var request = event.request;
  if (request.method !== "GET") { return; }

  var url = new URL(request.url);
  // 같은 출처의 /go/ 경로만 다룬다. 쿠팡 링크 등 외부 주소는 Service Worker가 건드리지 않는다.
  if (url.origin !== self.location.origin || url.pathname.indexOf("/go/") !== 0) { return; }

  event.respondWith(
    fetch(request)
      .then(function (response) {
        if (response && response.ok) {
          var copy = response.clone();
          caches.open(CACHE_NAME).then(function (cache) { cache.put(request, copy); });
        }
        return response;
      })
      .catch(function () {
        return caches.match(request).then(function (hit) {
          if (hit) { return hit; }
          if (request.mode === "navigate") {
            return caches.match("/go/index.html").then(function (shell) {
              if (shell) { return shell; }
              return caches.match("/go/");
            });
          }
          return undefined;
        });
      })
  );
});
