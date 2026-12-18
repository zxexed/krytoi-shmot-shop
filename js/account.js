// Контроллеры демонстрационного входа, личного кабинета и админ-панели.
(() => {
  const $ = id => document.getElementById(id);
  const store = DemoStore;
  const money = n => new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB'}).format(Number(n));
  const statusText = {new:'Новый',processed:'Обработан',cancelled:'Отменён'};
  const node = (tag, cls='',text='') => { const e=document.createElement(tag);e.className=cls;e.textContent=text;return e; };
  const button = (text,handler) => {const e=node('button','table-btn',text);e.type='button';e.addEventListener('click',handler);return e;};
  const cell = text => node('td','',text);
  const redirect = role => location.replace(role==='admin'?'admin.html':'account.html');

  document.querySelectorAll('[data-logout]').forEach(el=>el.addEventListener('click',()=>{
    store.logout();
  }));

  if ($('login-form')) {
    if (store.session()) redirect(store.session().role);
    $('login-form').addEventListener('submit',e=>{
      e.preventDefault();
      try {redirect(store.login($('login').value,$('password').value).role);}
      catch(error){$('auth-message').textContent=error.message;}
    });
  }
  if ($('register-form')) {
    $('register-form').addEventListener('submit',e=>{
      e.preventDefault();
      try {
        store.register($('name').value,$('email').value,$('password').value,$('password-confirm').value);
        store.login($('email').value,$('password').value);
        redirect('user');
      } catch(error){$('auth-message').textContent=error.message;}
    });
  }

  function orderDetails(order) {
    const details=node('td');
    for (const item of order.items||[]) {
      details.append(node('p','',item.product_name+' × '+item.quantity));
    }
    return details;
  }
  function renderOrders(target,orders,admin=false,onChange) {
    target.replaceChildren();
    if(!orders.length) {
      const row=node('tr'),empty=cell('Заказов пока нет.');
      empty.colSpan=admin?5:4;row.append(empty);target.append(row);
    }
    for (const order of [...orders].sort((a,b)=>b.id-a.id)) {
      const row=node('tr');
      const detail=orderDetails(order);
      if(admin) detail.prepend(node('strong','',order.customer_name+' / '+(order.delivery_method==='courier'?'Доставка':'Самовывоз')));
      const status=node('td');
      status.append(node('span','badge '+(order.status==='new'?'badge-new':'badge-done'),statusText[order.status]||order.status));
      row.append(cell('#'+order.id),detail,cell(money(order.total_price)),status);
      if(admin) {
        const actions=node('td');
        if(order.status==='new')actions.append(button('Обработать',()=>onChange(order.id,'processed')));
        if(order.status!=='cancelled')actions.append(button('Отменить',()=>{
          if(confirm('Отменить тестовый заказ №'+order.id+'?'))onChange(order.id,'cancelled');
        }));
        row.append(actions);
      }
      target.append(row);
    }
  }

  if($('account-panel')) {
    const session=store.session();
    if(session?.role!=='user') {location.replace('login.html');return;}
    $('account-name').textContent=session.name+' · '+session.email;
    $('account-panel').hidden=false;
    $('account-panel').style.removeProperty('display');
    try {renderOrders($('my-order-list'),store.myOrders());}
    catch(error){$('account-message').textContent=error.message;}
  }

  if($('admin-panel')) {
    if(store.session()?.role!=='admin') {location.replace('login.html');return;}
    const panel=$('admin-panel'),form=$('product-form'),message=$('admin-message'),editorMessage=$('editor-message');
    let data;
    function closeEditor(){form.hidden=true;form.style.display='none';editorMessage.textContent='';}
    function openEditor(product) {
      form.reset();
      form.elements.id.value=product?.id||'';
      $('editor-title').textContent=product?'Изменить товар':'Добавить товар';
      for(const field of ['name','description','price','stock','image'])form.elements[field].value=product?.[field]??'';
      form.elements.category_id.value=product?.category_id||data.categories[0]?.id||'';
      editorMessage.textContent='';
      form.hidden=false;form.style.removeProperty('display');
      $('p-name').focus();
    }
    async function render() {
      data=await store.load();
      const cat=$('p-category');
      cat.replaceChildren(...data.categories.map(c=>{
        const option=node('option','',c.name);option.value=c.id;return option;
      }));
      const tbody=$('admin-products');tbody.replaceChildren();
      for(const product of [...data.products].sort((a,b)=>a.id-b.id)) {
        const row=node('tr'),actions=node('td');
        actions.append(button('Изменить',()=>openEditor(product)),button('Удалить',async()=>{
          if(!confirm('Удалить тестовый товар «'+product.name+'»?'))return;
          try {await store.deleteProduct(product.id);await render();message.textContent='Товар удалён. История заказов сохранена.';}
          catch(error){message.textContent=error.message;}
        }));
        row.append(cell(product.id),cell(product.name),
          cell(data.categories.find(c=>c.id===product.category_id)?.name||'—'),
          cell(money(product.price)),cell(product.stock),actions);
        tbody.append(row);
      }
      renderOrders($('admin-order-list'),store.orders(),true,async(id,status)=>{
        try {store.updateStatus(id,status);await render();message.textContent='Статус заказа изменён.';}
        catch(error){message.textContent=error.message;}
      });
    }
    $('new-product').addEventListener('click',()=>openEditor(null));
    $('cancel-edit').addEventListener('click',closeEditor);
    form.addEventListener('submit',async e=>{
      e.preventDefault();
      const submit=form.querySelector('button[type="submit"]');submit.disabled=true;
      try {
        await store.saveProduct(Object.fromEntries(new FormData(form)));
        closeEditor();await render();message.textContent='Товар сохранён.';
      } catch(error){editorMessage.textContent=error.message;}
      finally{submit.disabled=false;}
    });
    render().then(()=>{
      panel.hidden=false;panel.style.removeProperty('display');
    }).catch(error=>{
      panel.hidden=false;panel.style.removeProperty('display');message.textContent=error.message;
      $('new-product').disabled=true;
    });
  }
})();
