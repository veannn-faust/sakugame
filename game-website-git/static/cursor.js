// SakuGame Custom Cursor - Click Burst Effect
(function () {
  if (window.matchMedia('(pointer: coarse)').matches) return; // lewati di HP/layar sentuh
  document.addEventListener('pointerdown', function (e) {
    var s = document.createElement('div');
    s.className = 'click-burst';
    s.style.left = e.clientX + 'px';
    s.style.top = e.clientY + 'px';
    document.body.appendChild(s);
    s.addEventListener('animationend', function () { s.remove(); });
  });
})();
