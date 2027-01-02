(function (root) {
  'use strict';

  function createSupport(plugin, view) {
    let price = null;
    let busy = false;
    let unresolved = false;
    function render(message) {
      view.render({ message, label: price ? 'Send a coffee · ' + price : 'Try again', disabled: busy || unresolved });
    }
    async function load() {
      busy = true;
      render('Checking the price with Google Play…');
      try {
        const product = await plugin.getCoffee();
        price = product.price;
        if (!price) throw new Error('Missing price');
        busy = false;
        if (!unresolved) render('Optional support. Google Play confirms the price before you pay.');
      } catch (_) {
        busy = false;
        price = null;
        render('Coffee support is unavailable right now. All games still work for free.');
      }
    }
    async function buy() {
      if (busy || unresolved) return;
      if (!price) { await load(); return; }
      busy = true;
      render('Opening Google Play checkout…');
      try {
        await plugin.buyCoffee();
        // Checkout opening is not a completed payment. Wait for Play's callback.
      } catch (_) {
        busy = false;
        render('Checkout could not open. If a payment is processing, wait before trying again.');
      }
    }
    function status(event) {
      busy = false;
      unresolved = event.state === 'pending' || event.state === 'processing';
      const messages = {
        purchased: 'Thank you for the coffee! All games remain free for everyone.',
        pending: 'Payment is pending with Google Play. Please do not pay again. Keep playing while it completes.',
        processing: 'Google Play is finishing your payment. Please do not pay again. You can keep playing.',
        cancelled: 'No problem. You can keep playing for free.',
        error: 'Google Play could not confirm a payment. Check your Play purchase history before trying again.'
      };
      render(messages[event.state] || 'All games remain free.');
    }
    return { load, buy, status };
  }

  if (typeof module !== 'undefined') module.exports = { createSupport };
  if (!root.document) return;
  const cap = root.Capacitor;
  if (!cap || !cap.isNativePlatform() || cap.getPlatform() !== 'android') return;
  const plugin = cap.registerPlugin('CoffeeSupport');
  const dialog = document.getElementById('coffeeDialog');
  const button = document.getElementById('coffeeBuy');
  const controller = createSupport(plugin, {
    render(state) {
      document.getElementById('coffeeStatus').textContent = state.message;
      button.textContent = state.label;
      button.disabled = state.disabled;
    }
  });
  // Register before any query so recovered pending/completed purchases are visible.
  plugin.addListener('coffeeStatus', controller.status).then(() => {
    document.getElementById('coffeeOpen').hidden = false;
    document.getElementById('coffeeOpen').addEventListener('click', () => {
      dialog.showModal();
      controller.load();
    });
    document.getElementById('coffeeClose').addEventListener('click', () => dialog.close());
    button.addEventListener('click', controller.buy);
    // Recover unfinished contributions at startup, without opening a dialog.
    controller.load();
  }).catch(() => { /* Payment support must never block playing. */ });
}(typeof window === 'undefined' ? globalThis : window));
