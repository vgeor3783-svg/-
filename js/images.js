/* images.js: фото и картинки. Лежат только в этом браузере (IndexedDB), в файл с данными не попадают.
   Перед сохранением картинка уменьшается (обычно до 1280 пикселей по длинной стороне) и пережимается в JPEG,
   поэтому одно фото занимает 100–300 КБ. Задачи хранят только короткие номера картинок. */
(function (global) {
  'use strict';
  var NP = global.NP = global.NP || {};
  var DB_NAME = 'neopozdai-img', STORE = 'img', MAX_SIDE = 1280, MAX_FILE = 15 * 1024 * 1024;
  var dbp = null, urls = Object.create(null), pending=Object.create(null);

  var IMG = NP.img = {
    supported: !!global.indexedDB,
    /* false, если база не открылась: тогда «картинки нет» нельзя считать правдой */
    ok: true
  };
  function fail(code) { var e = new Error(code); e.code = code; return e; }

  function open() {
    if (dbp) return dbp;
    dbp = new Promise(function (resolve, reject) {
      if (!IMG.supported) { reject(fail('unsupported')); return; }
      var req;
      try { req = global.indexedDB.open(DB_NAME, 1); } catch (e) { reject(fail('unsupported')); return; }
      req.onupgradeneeded = function () { req.result.createObjectStore(STORE); };
      req.onsuccess = function () { resolve(req.result); };
      req.onerror = function () { reject(fail('unsupported')); };
      req.onblocked = function () { reject(fail('unsupported')); };
    }).catch(function (e) { IMG.ok = false; dbp = null; throw e; });
    return dbp;
  }
  function tx(mode, fn) {
    return open().then(function (db) {
      return new Promise(function (resolve, reject) {
        var t = db.transaction(STORE, mode), out;
        try { out = fn(t.objectStore(STORE)); } catch (e) { reject(fail('store')); return; }
        t.oncomplete = function () { resolve(out && 'result' in out ? out.result : undefined); };
        t.onerror = t.onabort = function () { reject(fail('store')); };
      });
    });
  }

  /* картинка -> уменьшенный JPEG (Blob) */
  function shrink(file, side) {
    return new Promise(function (resolve, reject) {
      function draw(src, w, h, done) {
        if(!w||!h||w*h>40000000){if(done)done();reject(fail('big'));return;}
        var k = Math.min(1, side / Math.max(w, h));
        var cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
        var c = document.createElement('canvas'); c.width = cw; c.height = ch;
        var ctx = c.getContext('2d');
        ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, cw, ch);   /* прозрачные PNG не должны стать чёрными */
        ctx.drawImage(src, 0, 0, cw, ch);
        c.toBlob(function (b) { c.width=0;c.height=0;if (done) done(); b ? resolve(b) : reject(fail('read')); }, 'image/jpeg', 0.8);
      }
      if (global.createImageBitmap) {
        global.createImageBitmap(file).then(function (bmp) {
          draw(bmp, bmp.width, bmp.height, function () { if (bmp.close) bmp.close(); });
        }).catch(function () { reject(fail('read')); });
        return;
      }
      var url = URL.createObjectURL(file), im = new Image();
      im.onload = function () { draw(im, im.naturalWidth, im.naturalHeight, function () { URL.revokeObjectURL(url); }); };
      im.onerror = function () { URL.revokeObjectURL(url); reject(fail('read')); };
      im.src = url;
    });
  }

  /* добавить картинку из файла; вернёт её номер. side: длинная сторона (для аватарки хватит 400).
     Ошибки: type, big, read, store, unsupported */
  IMG.add = function (file, side) {
    if (!file || !/^image\/(jpeg|png|webp|gif|bmp|heic|heif|avif)$/i.test(file.type || '')) return Promise.reject(fail('type'));
    if (file.size <= 0 || file.size > MAX_FILE) return Promise.reject(fail('big'));
    return shrink(file, side || MAX_SIDE).then(function (blob) {
      var id = NP.newId('i');
      return tx('readwrite', function (s) { return s.put(blob, id); }).then(function () { return id; });
    });
  };
  /* адрес для <img>: resolve(null), если такой картинки нет */
  IMG.url = function (id) {
    if (urls[id]) return Promise.resolve(urls[id]);
    if(pending[id])return pending[id];
    var request=tx('readonly',function(s){return s.get(id);}).then(function(blob){
      if(pending[id]!==request)return null;
      delete pending[id];
      if(!blob)return null;
      urls[id]=URL.createObjectURL(blob);return urls[id];
    }).catch(function(e){if(pending[id]===request)delete pending[id];throw e;});
    pending[id]=request;return request;
  };
  IMG.remove = function (id) {
    delete pending[id];
    if (urls[id]) { URL.revokeObjectURL(urls[id]); delete urls[id]; }
    return tx('readwrite', function (s) { return s.delete(id); }).catch(function () {});
  };
  /* оставить только нужные картинки, остальные удалить (задачи прошлых дней уже не показываются) */
  IMG.gc = function (keep) {
    if (!IMG.supported) return Promise.resolve();
    var keepMap = {};
    keep.forEach(function (k) { keepMap[k] = 1; });
    return tx('readonly', function (s) { return s.getAllKeys(); }).then(function (keys) {
      var drop = (keys || []).filter(function (k) { return !keepMap[k]; });
      if (!drop.length) return;
      drop.forEach(function (k) { delete pending[k];if (urls[k]) { URL.revokeObjectURL(urls[k]); delete urls[k]; } });
      return tx('readwrite', function (s) { drop.forEach(function (k) { s.delete(k); }); });
    }).catch(function () {});
  };
})(window);
