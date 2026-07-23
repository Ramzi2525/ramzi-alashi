(function () {
  'use strict';

  document.querySelectorAll('[data-gift-guide-grid]').forEach(function (grid) {
    grid.addEventListener('click', function (event) {
      var trigger = event.target.closest('[data-quick-view-trigger]');

      if (!trigger) return;

      var handle = trigger.getAttribute('data-product-handle');

      document.dispatchEvent(
        new CustomEvent('quick-view:open', {
          detail: { handle: handle, trigger: trigger }
        })
      );
    });
  });
})();
