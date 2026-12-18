// Неделя 3: тестовый каталог. На 4-й неделе заменим источник данных на PHP API.
const form = document.querySelector('#catalog-filters');
const sort = document.querySelector('#catalog-sort');
const grid = document.querySelector('#products-grid');
const count = document.querySelector('#catalog-count');
const message = document.querySelector('#catalog-message');
const pagination = document.querySelector('#catalog-pagination');
const categories = document.querySelector('#catalog-categories');
const PAGE_SIZE = 10;
const money = new Intl.NumberFormat('ru-RU', {style: 'currency', currency: 'RUB', maximumFractionDigits: 2});
let fixture;
let filters = {};
let page = 1;

function element(tag, className = '', value = '') {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = value;
  return node;
}

// Имитируем формат ответа products.php. Это временная логика только для тестов.
function mockProducts(query, requestedPage) {
  const search = (query.search || '').trim().toLowerCase();
  const products = fixture.products.filter(p => {
    return (!query.category || Number(query.category) === p.category_id)
      && (query.min_price === '' || query.min_price == null || Number(p.price) >= Number(query.min_price))
      && (query.max_price === '' || query.max_price == null || Number(p.price) <= Number(query.max_price))
      && (!search || (p.name + ' ' + p.description).toLowerCase().includes(search));
  });
  products.sort((a,b) => {
    if (query.sort === 'price_asc') return Number(a.price)-Number(b.price) || a.id-b.id;
    if (query.sort === 'price_desc') return Number(b.price)-Number(a.price) || a.id-b.id;
    if (query.sort === 'new') return b.id-a.id;
    return a.id-b.id;
  });
  const total = products.length;
  const total_pages = Math.ceil(total / PAGE_SIZE);
  const current = Math.max(1, Math.min(requestedPage, total_pages || 1));
  return {page:current, limit:PAGE_SIZE, total, total_pages,
    products:products.slice((current-1)*PAGE_SIZE,current*PAGE_SIZE)};
}

function renderCategories() {
  categories.replaceChildren();
  [{id:'', name:'Все категории'}, ...fixture.categories].forEach(c => {
    const label = element('label','filter-label');
    const radio = element('input');
    radio.type='radio'; radio.name='category'; radio.value=c.id;
    radio.checked=String(c.id)===String(filters.category || '');
    label.append(radio, document.createTextNode(' '+c.name));
    categories.append(label);
  });
}

function renderCard(p) {
  const card = element('article','card fade-in');
  const media = element('a','card__media',p.image || 'Фото');
  media.href='product.html?id='+encodeURIComponent(p.id);
  const body = element('div','card__body');
  const cat = fixture.categories.find(c => c.id===p.category_id);
  const title = element('h3','card__title');
  const link = element('a','',p.name);
  link.href=media.href;
  title.append(link);
  body.append(element('span','card__cat',cat?.name || 'Без категории'),title,
    element('span','card__price',money.format(Number(p.price))),
    element('span','',Number(p.stock)>0?'В наличии: '+p.stock:'Нет в наличии'));
  card.append(media,body);
  return card;
}

function readFilters() {
  const values = Object.fromEntries(new FormData(form));
  return {...values,sort:sort.value};
}

function render(requestedPage) {
  const response = mockProducts(filters,requestedPage);
  page=response.page;
  count.textContent='Найдено: '+response.total+' товаров';
  grid.replaceChildren(...response.products.map(renderCard));
  message.textContent=response.total?'':'Товары не найдены. Попробуй изменить фильтры.';
  pagination.replaceChildren();
  function pageLink(label,target,disabled=false,active=false) {
    const link=element('a',disabled?'is-disabled':active?'is-active':'',label);
    if(disabled) { link.setAttribute('aria-disabled','true'); }
    else {
      link.href='#';
      if(active)link.setAttribute('aria-current','page');
      link.addEventListener('click',e=>{e.preventDefault();render(target);});
    }
    pagination.append(link);
  }
  if(response.total_pages>1) {
    pageLink('Назад',page-1,page===1);
    for(let i=1;i<=response.total_pages;i++)pageLink(String(i),i,false,i===page);
    pageLink('Вперед',page+1,page===response.total_pages);
  }
  const params=new URLSearchParams();
  for(const [key,value] of Object.entries(filters)) if(value!=='')params.set(key,value);
  if(page!==1)params.set('page',page);
  history.replaceState(null,'',location.pathname+(params.size?'?'+params:''));
}

function applyFilters() {
  const next=readFilters();
  if(next.min_price!==''&&next.max_price!==''&&Number(next.min_price)>Number(next.max_price)){
    message.textContent='Минимальная цена не может быть больше максимальной.';
    return;
  }
  if(!form.reportValidity())return;
  filters=next;
  render(1);
}

async function init() {
  try {
    form.querySelector('button').disabled=true;
    sort.disabled=true;
    message.textContent='Загрузка каталога…';
    fixture=await DemoStore.load();
    if(!Array.isArray(fixture.products)||!Array.isArray(fixture.categories))throw new Error('Некорректные данные');
    const params=new URLSearchParams(location.search);
    for(const key of ['category','search','min_price','max_price','sort'])filters[key]=params.get(key)||'';
    ['search','min_price','max_price'].forEach(key=>form.elements.namedItem(key).value=filters[key]);
    sort.value=filters.sort;
    filters.sort=sort.value;
    if(!fixture.categories.some(c=>String(c.id)===filters.category))filters.category='';
    renderCategories();
    if(filters.min_price!==''&&filters.max_price!==''&&Number(filters.min_price)>Number(filters.max_price)){
      filters.min_price='';filters.max_price='';
      form.elements.namedItem('min_price').value='';form.elements.namedItem('max_price').value='';
    }
    render(Math.max(1,parseInt(params.get('page'),10)||1));
    form.querySelector('button').disabled=false;
    sort.disabled=false;
    form.addEventListener('submit',e=>{e.preventDefault();applyFilters();});
    sort.addEventListener('change',applyFilters);
  } catch(error) {
    count.textContent='Ошибка';
    message.textContent='Не удалось загрузить каталог. Проверь файл data/products.json и обнови страницу.';
    console.error(error);
  }
}
init();
