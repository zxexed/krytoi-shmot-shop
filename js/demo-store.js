// Общая модель данных третьей недели. Только демонстрация, не настоящая авторизация.
window.DemoStore = (() => {
  const ORDERS = 'krytoi-shmot-orders';
  const PRODUCTS = 'krytoi-shmot-demo-products';
  const USERS = 'krytoi-shmot-demo-users';
  const SESSION = 'krytoi-shmot-demo-session';
  const NEXT_ID = 'krytoi-shmot-demo-next-product-id';
  const demoUser = {id: 1, name: 'Тестовый покупатель', email: 'demo@example.test'};
  function read(key, fallback) {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw);
  }
  function write(key, data) { localStorage.setItem(key, JSON.stringify(data)); }
  function session() {
    try { return JSON.parse(sessionStorage.getItem(SESSION) || 'null'); }
    catch { return null; }
  }
  function users() { return read(USERS, [demoUser]); }
  function login(login, password) {
    const name = login.trim().toLowerCase();
    let result;
    if (name === 'admin' && password === 'demo-admin') result = {role:'admin', id: 1, name:'Администратор'};
    else {
      const user = users().find(u => u.email === name);
      if (!user || password !== 'demo1234') throw new Error('Неверные тестовые данные для входа.');
      result = {...user, role:'user'};
    }
    sessionStorage.setItem(SESSION, JSON.stringify(result));
    return result;
  }
  function register(name, email, password, confirm) {
    name = name.trim(); email = email.trim().toLowerCase();
    if (!name || !/^[^\s@]+@example\.test$/.test(email)) throw new Error('Введите имя и вымышленный email вида name@example.test.');
    if (password !== 'demo1234' || password !== confirm) throw new Error('Введите и повторите тестовый пароль demo1234.');
    const list = users();
    if (list.some(u => u.email === email)) throw new Error('Этот тестовый аккаунт уже существует.');
    const id = Math.max(0, ...list.map(u => u.id)) + 1;
    write(USERS, [...list, {id,name:'Тестовый покупатель ' + id,email}]);
  }
  function logout() { sessionStorage.removeItem(SESSION); }
  function requireAdmin() {
    if (session()?.role !== 'admin') throw new Error('Войдите как тестовый администратор.');
  }
  function orders() { return read(ORDERS, []); }
  function myOrders() {
    const user = session();
    if (user?.role !== 'user') return [];
    return orders().filter(o => o.user_id === user.id);
  }
  function reserved(id) {
    return orders().filter(o => o.status !== 'cancelled')
      .flatMap(o => o.items || []).filter(i => i.product_id === id)
      .reduce((sum,i) => sum + Number(i.quantity),0);
  }
  async function load() {
    const response = await fetch('data/products.json');
    if (!response.ok) throw new Error('HTTP ' + response.status);
    const original = await response.json();
    if (!Array.isArray(original.products) || !Array.isArray(original.categories)) throw new Error('Некорректный JSON.');
    const raw = read(PRODUCTS, original.products);
    return {categories:original.categories, products:raw.map(p => ({
      ...p, stock:Math.max(0, Number(p.stock)-reserved(p.id))
    }))};
  }
  // Значение stock в сохранённом каталоге включает уже зарезервированные единицы.
  async function rawCatalog() {
    const data = await load();
    return {categories:data.categories, products:data.products.map(p => ({...p,stock:Number(p.stock)+reserved(p.id)}))};
  }
  async function saveProduct(fields) {
    requireAdmin();
    const data = await rawCatalog();
    const name=String(fields.name||'').trim();
    const description=String(fields.description||'').trim();
    const price=Number(fields.price), stock=Number(fields.stock), category_id=Number(fields.category_id);
    if (!name || !description || fields.price === '' || fields.stock === '' || !Number.isFinite(price) || price <= 0 ||
        !Number.isSafeInteger(stock) || stock < 0 ||
        !data.categories.some(c=>c.id===category_id)) throw new Error('Проверьте название, описание, цену, категорию и остаток.');
    let id=Number(fields.id);
    if (id) {
      if (!data.products.some(p=>p.id===id)) throw new Error('Товар не найден.');
    } else {
      id=Math.max(Number(read(NEXT_ID,0)), ...data.products.map(p=>p.id), ...orders().flatMap(o=>(o.items||[]).map(i=>Number(i.product_id)||0)),0)+1;
      write(NEXT_ID,id);
    }
    const item={id,name,description,price:price.toFixed(2),category_id,
      image:String(fields.image||'').trim(),stock:stock+reserved(id)};
    write(PRODUCTS,[...data.products.filter(p=>p.id!==id),item]);
    return id;
  }
  async function deleteProduct(id) {
    requireAdmin();
    const data=await rawCatalog();
    write(NEXT_ID,Math.max(Number(read(NEXT_ID,0)),...data.products.map(p=>p.id),0));
    write(PRODUCTS,data.products.filter(p=>p.id!==id));
  }
  function updateStatus(id,status) {
    requireAdmin();
    const list=orders();
    const order=list.find(o=>o.id===id);
    if (!order) throw new Error('Заказ не найден.');
    const allowed = {new:['processed','cancelled'],processed:['cancelled'],cancelled:[]};
    if (!(allowed[order.status]||[]).includes(status)) throw new Error('Недопустимый переход статуса.');
    order.status=status;
    write(ORDERS,list);
  }
  return {login,register,logout,session,load,saveProduct,deleteProduct,orders,myOrders,updateStatus};
})();
