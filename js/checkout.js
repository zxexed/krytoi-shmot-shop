// Неделя 3. Оформление заказа с тестовыми данными, без настоящего платежа и API.
(() => {
  const CART_KEY = 'krytoi-shmot-cart';
  const ORDER_KEY = 'krytoi-shmot-orders';
  const $ = id => document.getElementById(id);
  const form = $('checkout-form');
  const message = $('checkout-message');
  const submit = $('checkout-submit');
  const address = $('address');
  let fixture;
  let completed = false;
  const money = n => new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: 'RUB'
  }).format(n / 100);

  function readList(key) {
    const data = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(data)) throw new Error('Некорректные данные в браузере.');
    return data;
  }

  // Поля совпадают с текущим checkout.php: ID и целое количество.
  function prepareItems(cart, products) {
    if (!cart.length) throw new Error('Корзина пуста.');
    const merged = new Map();
    for (const item of cart) {
      if (!item || !Number.isSafeInteger(item.product_id) || item.product_id <= 0 ||
          !Number.isSafeInteger(item.quantity) || item.quantity <= 0) {
        throw new Error('Некорректное количество товара.');
      }
      const quantity = (merged.get(item.product_id) || 0) + item.quantity;
      if (!Number.isSafeInteger(quantity)) throw new Error('Некорректное количество товара.');
      merged.set(item.product_id, quantity);
    }
    const items = [];
    let total = 0;
    for (const [id, quantity] of merged) {
      const product = products.find(p => p.id === id);
      if (!product) throw new Error('Товар больше недоступен. Проверь корзину.');
      if (quantity > Number(product.stock)) throw new Error('Недостаточно товара: ' + product.name);
      const price = Math.round(Number(product.price) * 100);
      if (!Number.isSafeInteger(price) || price < 0) throw new Error('Некорректная цена товара.');
      total += price * quantity;
      items.push({product_id: id, quantity, price: (price / 100).toFixed(2), product_name: product.name});
    }
    return {items, total};
  }

  // При самовывозе поле скрывается и перестаёт быть обязательным.
  function updateDelivery() {
    const courier = form.elements.delivery.value === 'courier';
    const block = $('address-block');
    block.hidden = !courier;
    block.style.display = courier ? 'block' : 'none';
    address.disabled = !courier;
    address.required = courier;
    $('delivery-cost').textContent = courier ? 'Уточняется при получении' : 'Бесплатно';
  }

  function renderSummary() {
    const list = $('checkout-items');
    list.replaceChildren();
    $('checkout-subtotal').textContent = $('checkout-total').textContent = money(0);
    const summary = prepareItems(readList(CART_KEY), fixture.products);
    for (const item of summary.items) {
      const row = document.createElement('div');
      row.className = 'checkout-item';
      const name = document.createElement('span');
      name.className = 'checkout-item__name';
      name.textContent = item.product_name + ' × ' + item.quantity;
      const price = document.createElement('span');
      price.className = 'checkout-item__price';
      price.textContent = money(Math.round(Number(item.price) * 100) * item.quantity);
      row.append(name, price);
      list.append(row);
    }
    $('checkout-subtotal').textContent = $('checkout-total').textContent = money(summary.total);
    return summary;
  }

  function validateFields(data) {
    if (!data.name.trim()) throw new Error('Введите имя.');
    if (!/^[+\d\s()\-]+$/.test(data.phone) || data.phone.replace(/\D/g,'').length < 10 ||
        data.phone.replace(/\D/g,'').length > 15) throw new Error('Введите корректный тестовый телефон.');
    if (!['pickup', 'courier'].includes(data.delivery)) throw new Error('Выберите способ получения.');
    if (data.delivery === 'courier' && !data.address.trim()) throw new Error('Введите адрес доставки.');
  }

  function mockCheckout(data) {
    validateFields(data);
    const summary = prepareItems(readList(CART_KEY), fixture.products);
    const orders = readList(ORDER_KEY);
    const largest = orders.reduce((max, o) => Math.max(max, Number.isSafeInteger(o?.id) ? o.id : 0), 0);
    const id = largest + 1;
    // Для учебной версии не сохраняем никакие введённые личные данные.
    const order = {
      id,
      customer_name: 'Тестовый покупатель',
      phone: '+70000000000',
      email: data.email ? 'demo@example.test' : '',
      delivery_method: data.delivery,
      address: data.delivery === 'courier' ? 'Тестовый адрес' : '',
      total_price: (summary.total / 100).toFixed(2),
      status: 'new',
      created_at: new Date().toISOString(),
      user_id: DemoStore.session()?.role === 'user' ? DemoStore.session().id : null,
      items: summary.items.map((item, index) => ({...item, id: index + 1, order_id: id}))
    };
    localStorage.setItem(ORDER_KEY, JSON.stringify([...orders, order]));
    // Отдельно очищаем корзину только после успешного сохранения.
    let cartCleared = true;
    try { localStorage.removeItem(CART_KEY); }
    catch { cartCleared = false; }
    return {success: true, order_id: id, total: summary.total / 100, cartCleared};
  }

  form.addEventListener('change', updateDelivery);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (completed || !fixture || submit.disabled) return;
    if (!form.reportValidity()) return;
    submit.disabled = true;
    message.textContent = 'Оформление тестового заказа…';
    try {
      const fields = new FormData(form);
      const data = {
        name: String(fields.get('name') || ''),
        phone: String(fields.get('phone') || ''),
        email: String(fields.get('email') || ''),
        delivery: String(fields.get('delivery') || ''),
        address: String(fields.get('address') || '')
      };
      fixture = await DemoStore.load();
      const result = mockCheckout(data);
      completed = true;
      $('checkout-receipt').textContent = 'Заказ №' + result.order_id +
        '. Сумма: ' + money(Math.round(result.total * 100)) + '.';
      form.reset();
      form.hidden = true;
      form.style.display = 'none';
      $('checkout-success').hidden = false;
      message.textContent = result.cartCleared
        ? 'Заказ сохранён в браузере. На сервер ничего не отправлено.'
        : 'Заказ сохранён, но очистить корзину не удалось. Не оформляйте его повторно.';
      document.querySelectorAll('.cart-count').forEach(el => {
        if (result.cartCleared) el.textContent = '0';
      });
    } catch (error) {
      message.textContent = error.message || 'Ошибка оформления.';
      submit.disabled = false;
    }
  });

  // Блокируем оформление при пустой или недоступной корзине.
  function refresh() {
    if (!fixture || completed) return;
    try { renderSummary(); message.textContent = ''; submit.disabled = false; }
    catch (error) { submit.disabled = true; message.textContent = error.message; }
  }

  updateDelivery();
  window.addEventListener('storage', refresh);
  (async () => {
    try {
      fixture = await DemoStore.load();
      if (!Array.isArray(fixture.products)) throw new Error('Некорректный JSON.');
      refresh();
    } catch {
      message.textContent = 'Не удалось загрузить товары. Проверь data/products.json.';
      submit.disabled = true;
    }
  })();
})();
