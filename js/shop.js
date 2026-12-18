// Общая логика корзины и карточки товара. Неделя 3: тестовый JSON.
(() => {
  const KEY = 'krytoi-shmot-cart';
  const $ = id => document.getElementById(id);
  const money = n => new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: 'RUB'
  }).format(n);

  function node(tag, className = '', text = '') {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  }

  // Храним только ID товара и количество, не цену.
  function readCart() {
    try {
      const data = JSON.parse(localStorage.getItem(KEY) || '[]');
      if (!Array.isArray(data)) return [];
      const merged = new Map();
      for (const item of data) {
        if (!item || !Number.isSafeInteger(item.product_id) || item.product_id <= 0 ||
            !Number.isSafeInteger(item.quantity) || item.quantity <= 0) continue;
        const quantity = (merged.get(item.product_id) || 0) + item.quantity;
        if (Number.isSafeInteger(quantity)) merged.set(item.product_id, quantity);
      }
      return [...merged].map(([product_id, quantity]) => ({product_id, quantity}));
    } catch {
      return [];
    }
  }

  function updateBadge() {
    const total = readCart().reduce((sum, item) => sum + item.quantity, 0);
    document.querySelectorAll('.cart-count').forEach(el => el.textContent = total);
  }

  function saveCart(cart) {
    localStorage.setItem(KEY, JSON.stringify(cart));
    updateBadge();
  }

  function changeQuantity(product, delta) {
    const cart = readCart();
    const item = cart.find(i => i.product_id === product.id);
    const current = item?.quantity || 0;
    const next = current + delta;
    if (delta > 0 && next > Number(product.stock)) return false;
    if (next <= 0) {
      saveCart(cart.filter(i => i.product_id !== product.id));
    } else {
      if (item) item.quantity = next;
      else cart.push({product_id: product.id, quantity: next});
      saveCart(cart);
    }
    return true;
  }

  async function loadData() {
    const data = await DemoStore.load();
    if (!Array.isArray(data.products) || !Array.isArray(data.categories)) {
      throw new Error('Некорректный JSON');
    }
    return data;
  }

  function productCard(product, data) {
    const article = node('article', 'card fade-in');
    const href = 'product.html?id=' + encodeURIComponent(product.id);
    const media = node('a', 'card__media', product.image || 'Фото');
    media.href = href;
    const body = node('div', 'card__body');
    const title = node('h3', 'card__title');
    const link = node('a', '', product.name);
    link.href = href;
    title.append(link);
    const cat = data.categories.find(c => c.id === product.category_id);
    body.append(node('span', 'card__cat', cat?.name || 'Без категории'),
      title, node('span', 'card__price', money(Number(product.price))));
    article.append(media, body);
    return article;
  }

  async function initProduct() {
    const message = $('product-message');
    try {
      const data = await loadData();
      const id = Number(new URLSearchParams(location.search).get('id'));
      const product = data.products.find(p => p.id === id);
      if (!product) {
        message.textContent = 'Товар не найден. Выбери товар из каталога.';
        return;
      }
      document.title = product.name + ' — Крутой шмот';
      $('product-crumb').textContent = product.name;
      $('product-name').textContent = product.name;
      $('product-image').textContent = product.image || 'Фото';
      $('product-price').textContent = money(Number(product.price));
      $('product-description').textContent = product.description || '';
      $('product-id').textContent = product.id;
      const cat = data.categories.find(c => c.id === product.category_id);
      $('product-category').textContent = cat?.name || 'Без категории';
      $('product-stock').textContent = Number(product.stock) > 0
        ? 'В наличии: ' + product.stock : 'Нет в наличии';

      const button = $('add-to-cart');
      function refreshButton() {
        const quantity = readCart().find(i => i.product_id === product.id)?.quantity || 0;
        button.disabled = Number(product.stock) <= quantity;
        button.textContent = Number(product.stock) === 0 ? 'Нет в наличии' :
          button.disabled ? 'Достигнут доступный остаток' : 'Добавить в корзину';
      }
      button.addEventListener('click', () => {
        try {
          message.textContent = changeQuantity(product, 1)
            ? 'Товар добавлен в корзину!' : 'Недостаточно товара на складе.';
          refreshButton();
        } catch { message.textContent = 'Не удалось сохранить корзину.'; }
      });
      refreshButton();
      $('product-layout').hidden = false;
      $('product-layout').style.removeProperty('display');
      const related = data.products.filter(p => p.id !== product.id)
        .sort((a,b) => Number(b.category_id === product.category_id) - Number(a.category_id === product.category_id))
        .slice(0,4);
      $('related-products').replaceChildren(...related.map(p => productCard(p,data)));
      $('related-section').hidden = !related.length;
      message.textContent = '';
    } catch {
      message.textContent = 'Не удалось загрузить товар. Проверь data/products.json.';
    }
  }

  async function initCart() {
    const message = $('cart-message');
    try {
      const data = await loadData();
      function render() {
        const cart = readCart();
        const items = $('cart-items');
        items.replaceChildren();
        let total = 0;
        let quantity = 0;
        let unavailable = false;
        for (const item of cart) {
          const product = data.products.find(p => p.id === item.product_id);
          const row = node('div', 'cart-item');
          const info = node('div', 'cart-item__info');
          const title = node('h3', '', product?.name || 'Товар недоступен');
          info.append(title);
          const actions = node('div', 'cart-item__actions');
          const remove = node('button', 'cart-item__remove', 'Удалить');
          remove.type = 'button';
          remove.addEventListener('click', () => {
            try { saveCart(readCart().filter(i => i.product_id !== item.product_id)); render(); }
            catch { message.textContent = 'Не удалось сохранить корзину.'; }
          });
          if (product) {
            const price = Math.round(Number(product.price) * 100);
            total += price * item.quantity;
            quantity += item.quantity;
            const stock = Number(product.stock);
            if (item.quantity > stock) unavailable = true;
            info.append(node('span', 'cart-item__meta', 'В наличии: ' + stock),
              node('span', 'cart-item__price', money(price * item.quantity / 100)));
            const qty = node('div', 'qty');
            const minus = node('button', '', '−');
            const plus = node('button', '', '+');
            const input = node('input');
            minus.type = plus.type = 'button';
            minus.setAttribute('aria-label','Уменьшить количество');
            plus.setAttribute('aria-label','Увеличить количество');
            input.type = 'number';
            input.value = item.quantity;
            input.readOnly = true;
            input.setAttribute('aria-label','Количество');
            plus.disabled = item.quantity >= stock;
            minus.addEventListener('click', () => adjust(-1));
            plus.addEventListener('click', () => adjust(1));
            function adjust(delta) {
              try {
                if (changeQuantity(product,delta)) render();
                else message.textContent = 'Недостаточно товара на складе.';
              } catch { message.textContent = 'Не удалось сохранить корзину.'; }
            }
            qty.append(minus,input,plus);
            actions.append(qty);
          } else {
            unavailable = true;
            info.append(node('span','cart-item__meta','Удалите недоступный товар.'));
          }
          actions.append(remove);
          row.append(node('div','cart-item__media',product?.image || '—'),info,actions);
          items.append(row);
        }
        $('cart-quantity').textContent = 'Товары (' + quantity + ')';
        $('cart-subtotal').textContent = $('cart-total').textContent = money(total / 100);
        const checkout = $('cart-checkout');
        if (quantity > 0 && !unavailable) {
          checkout.href = 'checkout.html';
          checkout.removeAttribute('aria-disabled');
        } else {
          checkout.removeAttribute('href');
          checkout.setAttribute('aria-disabled','true');
        }
        message.textContent = !cart.length ? 'Корзина пуста.' :
          unavailable ? 'Проверь доступность товаров перед оформлением.' : '';
      }
      render();
      window.addEventListener('pageshow', event => { if (event.persisted) render(); });
      window.addEventListener('storage', event => {
        if (event.key === KEY || event.key === null) render();
      });
    } catch {
      message.textContent = 'Не удалось загрузить корзину. Проверь data/products.json.';
    }
  }

  // Обновляем обе версии шапки и при возврате через историю браузера.
  function refreshHeader() {
    updateBadge();
    const role = DemoStore.session()?.role;
    document.querySelectorAll('[data-account-link]').forEach(link => {
      if (role === 'user') {
        link.href = 'account.html';
        link.textContent = 'Профиль';
      } else if (role === 'admin') {
        link.href = 'admin.html';
        link.textContent = 'Админка';
      } else {
        link.href = 'login.html';
        link.textContent = link.classList.contains('login-mobile') ? 'Войти в аккаунт' : 'Войти';
      }
    });
  }

  refreshHeader();
  window.addEventListener('pageshow', refreshHeader);
  if ($('product-layout')) initProduct();
  if ($('cart-items')) initCart();
  window.addEventListener('storage', refreshHeader);
})();
