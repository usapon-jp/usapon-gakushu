"use strict";
// うさぽん学習アプリの保存場所。どのページでも、いちばん先に読む。
// うさぽんルームと同じ住所（usapon-jp.github.io）に置くので、そのままだと記録を書き合ってしまう。
// 本体のプログラムは変えずに、保存する名前の前に「usapon-gakushu:」を付けて、ぜんぶ別の場所に分ける。
// もとのうさぽんルームの保存は、gakushuHokan.moto から「読むだけ」。書く口は作らない。
(() => {
  const P = "usapon-gakushu:";
  // たびするドリルが書く「けさの40分」の記録。ドリルは共通なので、もとの名前のまま読む（書くのは自分の場所だけ）
  const SHARED = new Set(["kesa-log-v1"]);
  const S = Storage.prototype, raw = { get: S.getItem, set: S.setItem, remove: S.removeItem, key: S.key };
  const size = Object.getOwnPropertyDescriptor(S, "length").get;
  const all = s => Array.from({ length: size.call(s) }, (_, i) => raw.key.call(s, i));
  const mine = s => all(s).filter(k => k.startsWith(P)).map(k => k.slice(P.length));
  let frozen = false;      // 引き継ぎのあと読みこみ直すまで、古い画面に上書きさせない
  S.getItem = function (k) {
    k = String(k);
    return (SHARED.has(k) ? raw.get.call(this, k) : null) ?? raw.get.call(this, P + k);
  };
  S.setItem = function (k, v) { if (!frozen) raw.set.call(this, P + k, v); };
  S.removeItem = function (k) { if (!frozen) raw.remove.call(this, P + k); };
  S.clear = function () { if (!frozen) for (const k of mine(this)) raw.remove.call(this, P + k); };
  S.key = function (i) { return mine(this)[i] ?? null; };
  Object.defineProperty(S, "length", { configurable: true, enumerable: true, get() { return mine(this).length; } });

  // ほかの画面で保存されたお知らせ。うさぽんルームの分は、自分のことだと思わないよう名前を変えて渡す
  const eventKey = Object.getOwnPropertyDescriptor(StorageEvent.prototype, "key").get;
  Object.defineProperty(StorageEvent.prototype, "key", { configurable: true, enumerable: true, get() {
    const k = eventKey.call(this);
    return k === null || SHARED.has(k) ? k : k.startsWith(P) ? k.slice(P.length) : "moto:" + k;
  } });

  // 動画・BGM・マイキャラの保管庫
  const open = IDBFactory.prototype.open, drop = IDBFactory.prototype.deleteDatabase;
  IDBFactory.prototype.open = function (name, ...version) { return open.call(this, P + name, ...version); };
  IDBFactory.prototype.deleteDatabase = function (name) { return drop.call(this, P + name); };

  /** もとの保管庫の中身を [id, 値] で読む。ないときは作らずに空を返す */
  const motoRows = (name, store) => new Promise((ok, no) => {
    const request = open.call(indexedDB, name);
    let missing = false;
    request.onupgradeneeded = () => { missing = true; request.transaction.abort(); };      // 中止すると、空の保管庫も残らない
    request.onerror = event => { event.preventDefault(); missing ? ok([]) : no(request.error); };
    request.onsuccess = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(store)) { db.close(); ok([]); return; }
      const tx = db.transaction(store, "readonly"), ids = tx.objectStore(store).getAllKeys(), values = tx.objectStore(store).getAll();
      tx.oncomplete = () => { db.close(); ok(ids.result.map((id, i) => [id, values.result[i]])); };
      tx.onabort = () => { db.close(); no(tx.error); };
    };
  });
  window.gakushuHokan = Object.freeze({
    moto: Object.freeze({ get: k => raw.get.call(localStorage, k), rows: motoRows }),
    freeze() { frozen = true; }, thaw() { frozen = false; },
  });
})();
