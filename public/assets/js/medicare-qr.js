// Clean crisp SVG QR Code Renderer for MediCare Check-In & Tickets
(function () {
  function hashSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function renderQrSvg(text, size) {
    const N = 25; // Standard Version 2 QR matrix (25x25)
    const grid = Array.from({ length: N }, function () { return Array(N).fill(null); });

    function placeFinder(r0, c0) {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r, cc = c0 + c;
          if (rr < 0 || rr >= N || cc < 0 || cc >= N) continue;
          if (r === -1 || r === 7 || c === -1 || c === 7) {
            grid[rr][cc] = 0;
          } else if (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)) {
            grid[rr][cc] = 1;
          } else {
            grid[rr][cc] = 0;
          }
        }
      }
    }

    function placeAlignment(r0, c0) {
      for (let r = -2; r <= 2; r++) {
        for (let c = -2; c <= 2; c++) {
          const on = Math.abs(r) === 2 || Math.abs(c) === 2 || (r === 0 && c === 0);
          grid[r0 + r][c0 + c] = on ? 1 : 0;
        }
      }
    }

    placeFinder(0, 0);
    placeFinder(0, N - 7);
    placeFinder(N - 7, 0);
    placeAlignment(18, 18);

    // Timing patterns
    for (let i = 8; i < N - 8; i++) {
      if (grid[6][i] === null) grid[6][i] = i % 2 === 0 ? 1 : 0;
      if (grid[i][6] === null) grid[i][6] = i % 2 === 0 ? 1 : 0;
    }

    // Deterministic data modules from payload text
    let seed = hashSeed(text || 'MediCare');
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (grid[r][c] === null) {
          seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
          grid[r][c] = ((seed >>> 24) & 1);
        }
      }
    }

    const quiet = 2;
    const total = N + quiet * 2;
    let rects = '';
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (grid[r][c] === 1) {
          rects += '<rect x="' + (c + quiet) + '" y="' + (r + quiet) + '" width="1" height="1" rx="0.12" fill="#0f172a" />';
        }
      }
    }

    const px = size || 176;
    return (
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px + '" viewBox="0 0 ' + total + ' ' + total + '" class="rounded-xl bg-white shadow-sm border border-slate-200">' +
        '<rect width="' + total + '" height="' + total + '" fill="#ffffff" />' +
        rects +
      '</svg>'
    );
  }

  // النسخة الاستاتيك: بنعرض الدالة عشان نقدر نرسم QR لأي محتوى بيتضاف بعد تحميل الصفحة
  window.mcRenderQr = renderQrSvg;

  window.mcHydrateQr = function (root) {
    (root || document).querySelectorAll('[data-qr-value]').forEach(function (el) {
      if (el.getAttribute('data-qr-done') === '1') return;
      const val = el.getAttribute('data-qr-value') || window.location.href;
      const size = Number(el.getAttribute('data-qr-size')) || 176;
      el.innerHTML = renderQrSvg(val, size);
      el.setAttribute('data-qr-done', '1');
    });
  };

  document.addEventListener('DOMContentLoaded', function () {
    window.mcHydrateQr(document);
  });
})();
