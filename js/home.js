// Главная использует тот же тестовый источник, что каталог и админка.
(async () => {
  const grid = document.getElementById('home-products');
  const message = document.getElementById('home-message');
  const money = new Intl.NumberFormat('ru-RU', {
    style: 'currency', currency: 'RUB'
  });
  function node(tag, className = '', text = '') {
    const el = document.createElement(tag);
    el.className = className;
    el.textContent = text;
    return el;
  }
  try {
    const data = await DemoStore.load();
    const latest = [...data.products].sort((a,b) => b.id-a.id).slice(0,4);
    for (const product of latest) {
      const card = node('article','card fade-in');
      const href='product.html?id='+encodeURIComponent(product.id);
      const media=node('a','card__media',product.image||'Фото');
      media.href=href;
      const body=node('div','card__body');
      const title=node('h3','card__title');
      const link=node('a','',product.name);
      link.href=href;
      title.append(link);
      const category=data.categories.find(c=>c.id===product.category_id);
      body.append(node('span','card__cat',category?.name||'Без категории'),
        title,node('span','card__price',money.format(Number(product.price))),
        node('span','',Number(product.stock)>0?'В наличии: '+product.stock:'Нет в наличии'));
      card.append(media,body);
      grid.append(card);
    }
    message.textContent=latest.length?'':'Новинок пока нет.';
  } catch {
    message.textContent='Не удалось загрузить новинки. Попробуйте открыть каталог.';
  }
})();
