const SB_URL = 'https://ufwqjvvhbbvajqitkttq.supabase.co';
const SB_KEY = 'sb_publishable_uK0atuLrYfLnFuNoJI2Vjw_c9oTNMh8'; // нийтийн түлхүүр, браузерт байж болно
const THEME_BTN = '<button class="icon-btn" data-theme-toggle aria-label="Гэрэл / харанхуй горим" title="Горим солих"><svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>';
const pwf = (id, name, ac, extra = '') => `<div class="pw"><input id="${id}" type="password" name="${name}" required ${extra} autocomplete="${ac}"><button type="button" class="pw-t" data-pw>Харах</button></div>`;
const MAIN_ADMIN = 'octo.nothing77@gmail.com', PER = 9;
const sb = supabase.createClient(SB_URL, SB_KEY);
const L = { lost: 'Алдсан', found: 'Олсон' };
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const img = n => sb.storage.from('uploads').getPublicUrl(n).data.publicUrl;
const dt = v => { try { return new Date(v).toLocaleString('sv', { timeZone: 'Asia/Ulaanbaatar' }).slice(0, 16); } catch { return ''; } };
const COLS = 'id,user_id,kind,title,place,event_date,description,image,status,hidden,created_at,profiles(name)';
let me = null, flash = null;

// ---------- UI helpers ----------
const badge = p => p.status === 'resolved' ? '<span class="badge badge-done">Шийдэгдсэн</span>' : `<span class="badge badge-${p.kind}">${L[p.kind]}</span>`;
const thumb = p => `<div class="thumb">${p.image ? `<img src="${img(p.image)}" alt="${esc(p.title)}" loading="lazy">` : '<div class="thumb-ph"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="3"/><circle cx="9" cy="10" r="1.6"/><path d="m4 18 5-5 4 4 3-3 4 4"/></svg>Зураггүй</div>'}</div>`;
const card = (p, d) => `<a class="card card-${p.kind}" href="post.html?id=${p.id}">${thumb(p)}${badge(p)}<h3>${esc(p.title)}</h3>` +
  (d ? `<p class="muted">${esc((p.description || L[p.kind] + ' газар: ' + p.place).slice(0, 95))}</p>`
     : `<p class="muted">${L[p.kind]} газар: ${esc(p.place)}</p><p class="muted">Огноо: ${esc(p.event_date)}</p>`) + '</a>';
const pager = (pg, pages, base) => {
  if (pages < 2) return '';
  const sep = base.includes('?') ? '&' : '?', a = (n, t) => `<a href="${base}${sep}p=${n}">${t}</a>`;
  let h = '<nav class="pager">' + (pg > 1 ? a(pg - 1, '&laquo;') : '');
  for (let n = 1; n <= pages; n++) {
    if (n === pg) h += `<span class="cur">${n}</span>`;
    else if (n === 1 || n === pages || Math.abs(n - pg) <= 2) h += a(n, n);
    else if (Math.abs(n - pg) === 3) h += '<span>…</span>';
  }
  return h + (pg < pages ? a(pg + 1, '&raquo;') : '') + '</nav>';
};
const err = (code, title, text) => `<div class="container error-page"><div class="code">${code}</div><h1 style="color:var(--navy)">${title}</h1><p class="muted">${text}</p><a class="btn" href="index.html">Нүүр хуудас руу</a></div>`;
const page = h => `<div class="page"><div class="container">${h}</div></div>`;
const empty = t => `<div class="empty"><p>${t}</p></div>`;
const msg = (cat, text) => { $('#fl').innerHTML = `<div class="flash ${cat}" role="alert">${esc(text)}</div>`; window.scrollTo(0, 0); };
// <base href="../"> ашигласан admin/ хавтсанд ч замууд root-оос тооцогдоно
const cur = () => location.href.split('#')[0].slice(document.baseURI.split(/[?#]/)[0].replace(/[^/]*$/, '').length) || 'index.html';
const go = (path, f) => {
  try { if (f) sessionStorage.setItem('fl', JSON.stringify(f)); } catch {}
  if (path === cur()) location.reload(); else location.href = path;
};
const need = () => { if (!me) { go('login.html?next=' + encodeURIComponent(cur()), ['error', 'Эхлээд нэвтэрнэ үү.']); return false; } return true; };

// ---------- Data ----------
async function loadMe() {
  me = null;
  const { data: { session } } = await sb.auth.getSession();
  if (!session) return;
  const { data } = await sb.from('profiles').select('id,name,role,is_blocked').eq('id', session.user.id).maybeSingle();
  if (data && !data.is_blocked) me = { ...data, email: session.user.email };
  else { await sb.auth.signOut(); flash = ['error', 'Таны эрх хаагдсан байна.']; }
}
async function listPosts({ kind, q, status, hidden, uid, page = 1, per = PER }) {
  let b = sb.from('posts').select(me ? COLS + ',contact' : COLS, { count: 'exact' });
  if (kind) b = b.eq('kind', kind);
  if (status) b = b.eq('status', status);
  if (hidden !== undefined) b = b.eq('hidden', hidden);
  if (uid) b = b.eq('user_id', uid);
  q = (q || '').replace(/[,()*%_"\\&#]/g, ' ').trim().slice(0, 80);
  if (q) b = b.or(`title.ilike.*${q}*,place.ilike.*${q}*,description.ilike.*${q}*`);
  const from = (page - 1) * per;
  const { data, count } = await b.order('id', { ascending: false }).range(from, from + per - 1);
  return { rows: data || [], total: count || 0, pages: Math.max(1, Math.ceil((count || 0) / per)) };
}
const cnt = async f => (await f(sb.from('posts').select('id', { count: 'exact', head: true }))).count || 0;
const shrink = f => new Promise((ok, no) => {
  const i = new Image();
  i.onload = () => {
    const s = Math.min(1, 1280 / Math.max(i.width, i.height)), c = document.createElement('canvas');
    c.width = Math.round(i.width * s); c.height = Math.round(i.height * s);
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
    c.toBlob(b => b ? ok(b) : no(), 'image/jpeg', .85);
  };
  i.onerror = no; i.src = URL.createObjectURL(f);
});

// ---------- Routes ----------
const R = {
  async '' () {
    const { rows } = await listPosts({ status: 'active', hidden: false, per: 6 });
    return `<section class="hero"><div class="container"><div><h1>Алдсан зүйлээ ол, олсон зүйлээ буцаа</h1>
      <p>Сургуулийн алдсан болон олсон зүйлсийн мэдээллийг нэгтгэсэн вэб сайт.</p>
      <div class="actions"><a class="btn" href="lost.html">Алдсан зүйл харах</a><a class="btn btn-yellow" href="found.html">Олсон зүйл харах</a></div></div><img class="hero-logo" src="assets/logo.png" alt="Lost &amp; Found лого" width="260" height="260"></div></section>
      <section class="section"><div class="container"><h2 class="section-title">Сүүлийн мэдээнүүд</h2>
      ${rows.length ? `<div class="grid">${rows.map(p => card(p, true)).join('')}</div>` : `<div class="empty"><p>Одоогоор мэдээлэл алга байна. Эхний мэдээллийг та оруулаарай!</p><a class="btn" href="report.html">Мэдээлэх</a></div>`}
      </div></section>`;
  },
  async lost (_, qs) { return list('lost', qs); },
  async found (_, qs) { return list('found', qs); },
  async post ([, id]) {
    const { data: p } = await sb.from('posts').select(me ? COLS + ',contact' : COLS).eq('id', +id || 0).maybeSingle();
    if (!p) return err(404, 'Хуудас олдсонгүй', 'Хайсан хуудас байхгүй эсвэл устгагдсан байна.');
    const n = L[p.kind], own = me && (me.id === p.user_id || me.role === 'admin'), ad = me && me.role === 'admin';
    return page(`<p><a href="${p.kind}.html">&larr; ${n} зүйлс рүү буцах</a></p><div class="detail">
      <div class="photo">${p.image ? `<img src="${img(p.image)}" alt="${esc(p.title)}">` : thumb(p)}</div><div>
      ${badge(p)}${p.hidden ? ' <span class="badge badge-hidden">Нуугдсан</span>' : ''}<h1>${esc(p.title)}</h1>
      <ul class="info"><li><b>${n} газар</b><span>${esc(p.place)}</span></li><li><b>Огноо</b><span>${esc(p.event_date)}</span></li>
      <li><b>Оруулсан</b><span>${esc(p.profiles?.name)} · ${dt(p.created_at)}</span></li></ul>
      ${p.description ? `<p class="desc">${esc(p.description)}</p>` : ''}
      <div class="contact-box">${me ? `<span class="muted">Холбогдох:</span><strong>${esc(p.contact)}</strong>`
        : `Холбогдох мэдээллийг харахын тулд <a href="login.html?next=${encodeURIComponent('post.html?id=' + p.id)}">нэвтэрнэ үү</a> эсвэл <a href="register.html">бүртгүүлнэ үү</a>.`}</div>
      ${own ? `<div class="owner-actions"><a class="btn btn-outline btn-sm" href="edit.html?id=${p.id}">Засах</a>
        <button class="btn btn-green btn-sm" data-act="resolve" data-id="${p.id}" data-v="${p.status === 'resolved' ? 'active' : 'resolved'}">${p.status === 'resolved' ? 'Дахин идэвхжүүлэх' : 'Шийдэгдсэн гэж тэмдэглэх'}</button>
        ${ad ? `<button class="btn btn-outline btn-sm" data-act="hide" data-id="${p.id}" data-v="${p.hidden ? '0' : '1'}">${p.hidden ? 'Нийтэд харуулах' : 'Нуух'}</button>` : ''}
        <button class="btn btn-danger btn-sm" data-act="del" data-id="${p.id}" data-img="${esc(p.image || '')}" data-go="my.html" data-confirm="Энэ мэдээллийг бүр мөсөн устгах уу?">Устгах</button></div>` : ''}
      </div></div>`);
  },
  async report (_, qs) { if (!need()) return ''; return postForm(null, qs.get('kind')); },
  async edit ([, id]) {
    if (!need()) return '';
    const { data: p } = await sb.from('posts').select('*').eq('id', +id || 0).maybeSingle();
    if (!p || (p.user_id !== me.id && me.role !== 'admin')) return err(404, 'Хуудас олдсонгүй', 'Хайсан хуудас байхгүй эсвэл эрх хүрэхгүй байна.');
    return postForm(p);
  },
  async my () {
    if (!need()) return '';
    const { rows } = await listPosts({ uid: me.id, per: 100 });
    return page(`<div class="title-row"><h1 class="section-title">Миний оруулсан мэдээлэл</h1><a class="btn" href="report.html">+ Шинээр мэдээлэх</a></div>` +
      (rows.length ? `<div class="table-wrap"><table class="stack"><thead><tr><th>Төлөв</th><th>Зүйл</th><th>Газар</th><th>Огноо</th><th></th></tr></thead><tbody>${rows.map(p => `<tr>
        <td data-label="Төлөв">${badge(p)}${p.hidden ? ' <span class="badge badge-hidden">Нуугдсан</span>' : ''}</td>
        <td data-label="Зүйл"><a class="title" href="post.html?id=${p.id}">${esc(p.title)}</a></td><td data-label="Газар">${esc(p.place)}</td><td data-label="Огноо">${esc(p.event_date)}</td>
        <td class="no-label"><div class="actions"><a class="btn btn-outline btn-sm" href="edit.html?id=${p.id}">Засах</a>
        <button class="btn btn-green btn-sm" data-act="resolve" data-id="${p.id}" data-v="${p.status === 'resolved' ? 'active' : 'resolved'}">${p.status === 'resolved' ? 'Идэвхжүүлэх' : 'Шийдэгдсэн'}</button>
        <button class="btn btn-danger btn-sm" data-act="del" data-id="${p.id}" data-img="${esc(p.image || '')}" data-confirm="Энэ мэдээллийг устгах уу?">Устгах</button></div></td></tr>`).join('')}</tbody></table></div>`
        : `<div class="empty"><p>Та одоогоор мэдээлэл оруулаагүй байна.</p><a class="btn" href="report.html">Мэдээлэх</a></div>`));
  },
  async profile () {
    if (!need()) return '';
    return page(`<h1 class="section-title">Профайл</h1><div class="grid grid-2">
      <form class="form-card" data-f="name"><p class="muted">Имэйл: <strong>${esc(me.email)}</strong> ${me.role === 'admin' ? '<span class="badge badge-admin">Админ</span>' : ''}</p>
      <label for="name">Нэр</label><input id="name" type="text" name="name" maxlength="50" required value="${esc(me.name)}"><button class="btn" type="submit">Хадгалах</button></form>
      <form class="form-card" data-f="pw"><label for="cur">Одоогийн нууц үг</label><input id="cur" type="password" name="cur" required autocomplete="current-password">
      <label for="pw">Шинэ нууц үг</label><input id="pw" type="password" name="pw" required minlength="6" autocomplete="new-password">
      <label for="pw2">Шинэ нууц үг давтах</label><input id="pw2" type="password" name="pw2" required minlength="6" autocomplete="new-password">
      <button class="btn btn-blue" type="submit">Нууц үг солих</button></form></div>`);
  },
  async login (_, qs) {
    return page(`<div class="auth"><aside class="auth-side"><div><h2>Дахин тавтай морил</h2><p>Алдсан, олсон зүйлсийн мэдээлэл нэг дор.</p></div>
      <ul><li>Зар оруулж, зураг хавсаргана</li><li>Холбоо барих мэдээллийг харна</li><li>Зүйлээ олдвол зараа хаана</li></ul></aside>
      <div class="auth-main"><h1>Нэвтрэх</h1><p class="muted">Бүртгэлийнхээ мэдээллийг оруулна уу.</p>
      <form data-f="login"><input type="hidden" name="next" value="${esc(qs.get('next') || '')}">
      <label for="email">Имэйл</label><input id="email" type="email" name="email" required autocomplete="email" placeholder="name@example.com">
      <label for="password">Нууц үг</label>${pwf('password', 'password', 'current-password')}
      <button class="btn" type="submit">Нэвтрэх</button></form><p class="form-foot">Бүртгэлгүй юу? <a href="register.html">Бүртгүүлэх</a></p></div></div>`);
  },
  async register () {
    return page(`<div class="auth"><aside class="auth-side"><div><h2>Нэг минутын бүртгэл</h2><p>Бүртгүүлээд алдсан эсвэл олсон зүйлээ мэдээлээрэй.</p></div>
      <ul><li>Үнэгүй, хэдхэн талбар</li><li>Холбоо барих мэдээллийг зөвхөн нэвтэрсэн хүн харна</li><li>Өөрийн зарыг хэдийд ч засна, устгана</li></ul></aside>
      <div class="auth-main"><h1>Бүртгүүлэх</h1><p class="muted">Шинэ бүртгэл үүсгэнэ үү.</p>
      <form data-f="register"><label for="name">Нэр</label><input id="name" type="text" name="name" required maxlength="50" autocomplete="name" placeholder="Таны нэр">
      <label for="email">Имэйл</label><input id="email" type="email" name="email" required autocomplete="email" placeholder="name@example.com">
      <label for="password">Нууц үг</label>${pwf('password', 'password', 'new-password', 'minlength="6"')}
      <div class="meter" id="meter" data-s="0"><i></i><i></i><i></i><i></i></div><div class="hint">Дор хаяж 6 тэмдэгт. Урт, холимог тэмдэгт илүү найдвартай.</div>
      <label for="password2">Нууц үг давтах</label>${pwf('password2', 'password2', 'new-password', 'minlength="6"')}
      <button class="btn" type="submit">Бүртгүүлэх</button></form><p class="form-foot">Бүртгэлтэй юу? <a href="login.html">Нэвтрэх</a></p></div></div>`);
  },
  async about () {
    const [a, r] = await Promise.all([cnt(b => b.eq('status', 'active').eq('hidden', false)), cnt(b => b.eq('status', 'resolved').eq('hidden', false))]);
    return page(`<h1 class="section-title">Бидний тухай</h1><div class="grid grid-2">
      <div class="card step"><h3>Зорилго</h3><p class="muted">Lost &amp; Found нь сургуулийн дотор алдагдсан зүйлийг эзэнд нь хурдан буцаах зорилготой. Алдсан хүн мэдээлэл оруулж, олсон хүн олсноо мэдээлснээр хоёр тал хоорондоо холбогдоно.</p></div>
      <div class="card step"><h3>Одоогийн байдал</h3><p class="muted">Идэвхтэй мэдээлэл: <strong>${a}</strong><br>Эзэнтэй нь холбогдсон: <strong>${r}</strong></p></div>
      <div class="card step"><h3>Анхаарах зүйл</h3><p class="muted">Зүйлээ олж авсан бол мэдээллээ «Шийдэгдсэн» гэж тэмдэглэнэ үү. Үнэт эдлэл, баримт бичиг олсон бол сургуулийн хүлээн авагчид хүлээлгэн өгөхийг зөвлөж байна.</p></div>
      <div class="card step"><h3>Холбоо барих</h3><p class="muted">Санал, гомдол: <a href="mailto:${MAIN_ADMIN}">${MAIN_ADMIN}</a></p></div></div>`);
  },
  async admin ([, , ], qs) {
    if (!need()) return '';
    if (me.role !== 'admin') return err(403, 'Хандах эрхгүй', 'Танд энэ хуудсыг үзэх эрх байхгүй байна.');
    const t = qs.get('t') === 'users' ? 'users' : 'posts', q = qs.get('q') || '', pg = +qs.get('p') || 1;
    const [users, posts, lost, found, res, hid] = await Promise.all([
      sb.from('profiles').select('id', { count: 'exact', head: true }).then(r => r.count || 0),
      cnt(b => b), cnt(b => b.eq('status', 'active').eq('hidden', false).eq('kind', 'lost')),
      cnt(b => b.eq('status', 'active').eq('hidden', false).eq('kind', 'found')), cnt(b => b.eq('status', 'resolved')), cnt(b => b.eq('hidden', true))]);
    const st = [['Хэрэглэгч', users, ''], ['Нийт зар', posts, 'o'], ['Алдсан (идэвхтэй)', lost, 'y'], ['Олсон (идэвхтэй)', found, ''], ['Шийдэгдсэн', res, 'g'], ['Нуугдсан', hid, 'o']];
    let body;
    if (t === 'posts') {
      const r = await listPosts({ q, page: pg, per: 15 });
      body = `<form class="filters" data-f="search" data-to="admin/?t=posts"><input type="search" name="q" value="${esc(q)}" placeholder="Зар хайх…"><button class="btn btn-blue" type="submit">Хайх</button></form>
        <div class="table-wrap"><table class="stack"><thead><tr><th>Төлөв</th><th>Зүйл</th><th>Оруулсан</th><th></th></tr></thead><tbody>${r.rows.map(p => `<tr>
        <td data-label="Төлөв">${badge(p)}${p.hidden ? ' <span class="badge badge-hidden">Нуугдсан</span>' : ''}</td>
        <td data-label="Зүйл"><a class="title" href="post.html?id=${p.id}">${esc(p.title)}</a></td><td data-label="Оруулсан">${esc(p.profiles?.name)}</td>
        <td class="no-label"><div class="actions"><button class="btn btn-outline btn-sm" data-act="hide" data-id="${p.id}" data-v="${p.hidden ? '0' : '1'}">${p.hidden ? 'Харуулах' : 'Нуух'}</button>
        <button class="btn btn-danger btn-sm" data-act="del" data-id="${p.id}" data-img="${esc(p.image || '')}" data-confirm="Энэ зарыг устгах уу?">Устгах</button></div></td></tr>`).join('')}</tbody></table></div>
        ${pager(pg, r.pages, 'admin/?t=posts' + (q ? '&q=' + encodeURIComponent(q) : ''))}`;
    } else {
      const { data } = await sb.rpc('admin_list_users');
      const us = (data || []).filter(u => !q || (u.name + u.email).toLowerCase().includes(q.toLowerCase()));
      body = `<form class="filters" data-f="addadmin"><input type="email" name="email" placeholder="Админ болгох имэйл" required><button class="btn btn-blue" type="submit">Админ болгох</button></form>
        <form class="filters" data-f="search" data-to="admin/?t=users"><input type="search" name="q" value="${esc(q)}" placeholder="Нэр, имэйлээр хайх…"><button class="btn btn-outline" type="submit">Хайх</button></form>
        <div class="table-wrap"><table class="stack"><thead><tr><th>Нэр</th><th>Имэйл</th><th>Зар</th><th>Төлөв</th><th></th></tr></thead><tbody>${us.map(u => {
          const lock = u.id === me.id || u.email === MAIN_ADMIN;
          return `<tr><td data-label="Нэр">${esc(u.name)}</td><td data-label="Имэйл">${esc(u.email)}</td><td data-label="Зар">${u.post_count}</td>
          <td data-label="Төлөв">${u.role === 'admin' ? '<span class="badge badge-admin">Админ</span>' : 'Хэрэглэгч'}${u.is_blocked ? ' <span class="badge badge-blocked">Хаалттай</span>' : ''}</td>
          <td class="no-label">${lock ? '' : `<div class="actions"><button class="btn btn-outline btn-sm" data-act="role" data-id="${u.id}" data-v="${u.role === 'admin' ? 'user' : 'admin'}">${u.role === 'admin' ? 'Админ хасах' : 'Админ болгох'}</button>
          <button class="btn btn-outline btn-sm" data-act="blk" data-id="${u.id}" data-v="${u.is_blocked ? '0' : '1'}">${u.is_blocked ? 'Нээх' : 'Хаах'}</button>
          <button class="btn btn-danger btn-sm" data-act="deluser" data-id="${u.id}" data-confirm="Хэрэглэгч болон түүний бүх зарыг устгах уу?">Устгах</button></div>`}</td></tr>`;
        }).join('')}</tbody></table></div>`;
    }
    return page(`<h1 class="section-title" style="margin-bottom:20px">Админ</h1><div class="stats">${st.map(s => `<div class="stat ${s[2]}"><b>${s[1]}</b>${s[0]}</div>`).join('')}</div>
      <div class="subnav"><a href="admin/?t=posts" class="${t === 'posts' ? 'active' : ''}">Зарууд</a><a href="admin/?t=users" class="${t === 'users' ? 'active' : ''}">Хэрэглэгчид</a></div>${body}`);
  }
};
async function list(kind, qs) {
  const q = qs.get('q') || '', p = +qs.get('p') || 1, r = await listPosts({ kind, q, status: 'active', hidden: false, page: p });
  return page(`<div class="title-row"><h1 class="section-title">${L[kind]} зүйлс</h1><a class="btn" href="report.html?kind=${kind}">+ ${L[kind].toLowerCase()} зүйл мэдээлэх</a></div>
    <form class="search" data-f="search" data-to="${kind}.html"><input type="search" name="q" value="${esc(q)}" placeholder="Нэр, газар, тайлбараар хайх…"><button class="btn btn-blue" type="submit">Хайх</button>${q ? `<a class="btn btn-outline" href="${kind}.html">Цэвэрлэх</a>` : ''}</form>` +
    (r.rows.length ? `<div class="grid">${r.rows.map(x => card(x)).join('')}</div>${pager(Math.min(p, r.pages), r.pages, `${kind}.html` + (q ? '?q=' + encodeURIComponent(q) : ''))}`
      : empty(q ? `«${esc(q)}» гэсэн хайлтад тохирох мэдээлэл олдсонгүй.` : `Одоогоор ${L[kind].toLowerCase()} зүйлийн мэдээлэл алга.`)));
}
function postForm(p, kind) {
  const v = p || { kind: kind === 'found' ? 'found' : 'lost', event_date: new Date().toISOString().slice(0, 10) };
  return page(`<h1 class="section-title">${p ? 'Мэдээлэл засах' : 'Мэдээлэл оруулах'}</h1><form class="form-card" data-f="post">
    <input type="hidden" name="pid" value="${p ? p.id : ''}"><input type="hidden" name="old_image" value="${esc(p?.image || '')}">
    <label for="kind">Төрөл</label><select id="kind" name="kind"><option value="lost" ${v.kind === 'lost' ? 'selected' : ''}>Алдсан</option><option value="found" ${v.kind === 'found' ? 'selected' : ''}>Олсон</option></select>
    <label for="title">Зүйлийн нэр</label><input id="title" type="text" name="title" maxlength="80" required placeholder="жишээ: Хар гар утас" value="${esc(v.title)}">
    <label for="place">Газар</label><input id="place" type="text" name="place" maxlength="120" required placeholder="жишээ: Хоолны газрын 2-р давхар" value="${esc(v.place)}">
    <label for="event_date">Огноо</label><input id="event_date" type="date" name="event_date" required value="${esc(v.event_date)}">
    <label for="description">Тайлбар</label><textarea id="description" name="description" maxlength="1000" placeholder="Өнгө, хэмжээ, онцгой тэмдэглэл…">${esc(v.description)}</textarea>
    <label for="image">Зураг (заавал биш)</label><div class="upload-box"><input id="image" type="file" name="image" accept="image/*">
    <div class="hint">Утаснаас камераар шууд зураг авч болно. JPG, PNG, WEBP · 12MB хүртэл.</div><img id="preview" alt="Урьдчилан харах" hidden>
    ${p?.image ? `<img src="${img(p.image)}" alt="Одоогийн зураг"><label class="check"><input type="checkbox" name="remove_image" value="1"> Одоогийн зургийг устгах</label>` : ''}</div>
    <label for="contact">Холбогдох утас / имэйл</label><input id="contact" type="text" name="contact" maxlength="100" required value="${esc(v.contact)}" placeholder="жишээ: 9911 2233"><div class="hint">Зөвхөн нэвтэрсэн хэрэглэгчид харна.</div>
    <div class="form-actions"><button class="btn" type="submit">${p ? 'Хадгалах' : 'Илгээх'}</button>${p ? `<a class="btn btn-outline" href="post.html?id=${p.id}">Болих</a>` : ''}</div></form>`);
}

// ---------- Form handlers ----------
const H = {
  search: (f, d) => go(f.dataset.to + (f.dataset.to.includes('?') ? '&' : '?') + 'q=' + encodeURIComponent((d.q || '').trim())),
  async login (f, d) {
    const { error } = await sb.auth.signInWithPassword({ email: d.email.trim(), password: d.password });
    if (error) return msg('error', 'Имэйл эсвэл нууц үг буруу байна.');
    await loadMe();
    if (!me) return render();
    const n = /^([a-z]+\.html|admin\/)(\?[\w=&%.\-]*)?$/i.test(d.next || '') ? d.next : 'index.html';
    go(n, ['success', 'Тавтай морил, ' + me.name + '!']);
  },
  async register (f, d) {
    const name = d.name.trim(), email = d.email.trim().toLowerCase();
    if (name.length < 2) return msg('error', 'Нэр 2–50 тэмдэгт байна.');
    if (d.password.length < 6) return msg('error', 'Нууц үг дор хаяж 6 тэмдэгт байна.');
    if (d.password !== d.password2) return msg('error', 'Нууц үг хоёр таарахгүй байна.');
    const { data, error } = await sb.auth.signUp({ email, password: d.password, options: { data: { name } } });
    if (error) return msg('error', /registered|exists/i.test(error.message) ? 'Энэ имэйл бүртгэлтэй байна.' : error.message);
    if (!data.session) return go('login.html', ['success', 'Бүртгэл үүслээ. Имэйлээ шалгаж баталгаажуулаад нэвтэрнэ үү.']);
    await loadMe(); go('index.html', ['success', 'Бүртгэл амжилттай.']);
  },
  async name (f, d) {
    const n = d.name.trim(); if (n.length < 2) return msg('error', 'Нэр 2–50 тэмдэгт байна.');
    const { error } = await sb.from('profiles').update({ name: n }).eq('id', me.id);
    if (error) return msg('error', error.message);
    me.name = n; go('profile.html', ['success', 'Нэр хадгалагдлаа.']);
  },
  async pw (f, d) {
    if (d.pw.length < 6) return msg('error', 'Шинэ нууц үг дор хаяж 6 тэмдэгт байна.');
    if (d.pw !== d.pw2) return msg('error', 'Шинэ нууц үг хоёр таарахгүй байна.');
    const c = await sb.auth.signInWithPassword({ email: me.email, password: d.cur });
    if (c.error) return msg('error', 'Одоогийн нууц үг буруу байна.');
    const { error } = await sb.auth.updateUser({ password: d.pw });
    if (error) return msg('error', error.message);
    go('profile.html', ['success', 'Нууц үг солигдлоо.']);
  },
  async post (f, d) {
    const row = { kind: d.kind, title: d.title.trim(), place: d.place.trim(), event_date: d.event_date, description: (d.description || '').trim(), contact: d.contact.trim() };
    if (row.title.length < 2 || row.place.length < 2 || row.contact.length < 3) return msg('error', 'Талбаруудыг зөв бөглөнө үү.');
    const file = f.image.files[0]; let name = null;
    if (file) {
      if (file.size > 12 * 1048576) return msg('error', 'Зургийн хэмжээ 12MB-аас бага байх ёстой.');
      let blob; try { blob = await shrink(file); } catch { return msg('error', 'Зургийг уншиж чадсангүй. JPG, PNG эсвэл WEBP оруулна уу.'); }
      name = crypto.randomUUID().replace(/-/g, '') + '.jpg';
      const up = await sb.storage.from('uploads').upload(name, blob, { contentType: 'image/jpeg' });
      if (up.error) return msg('error', 'Зургийг хадгалж чадсангүй. Дахин оролдоно уу.');
    }
    if (name) row.image = name; else if (d.remove_image) row.image = null;
    let id = d.pid;
    if (id) {
      const { error } = await sb.from('posts').update(row).eq('id', id);
      if (error) return msg('error', error.message);
      if (d.old_image && (name || d.remove_image)) await sb.storage.from('uploads').remove([d.old_image]);
    } else {
      const { data, error } = await sb.from('posts').insert({ ...row, user_id: me.id }).select('id').single();
      if (error) return msg('error', error.message);
      id = data.id;
    }
    go('post.html?id=' + id, ['success', 'Хадгалагдлаа.']);
  },
  async addadmin (f, d) {
    const { data } = await sb.rpc('admin_list_users'), u = (data || []).find(x => x.email === d.email.trim().toLowerCase());
    if (!u) return msg('error', 'Энэ имэйлээр бүртгэлтэй хэрэглэгч олдсонгүй.');
    const { error } = await sb.from('profiles').update({ role: 'admin', is_blocked: false }).eq('id', u.id);
    go('admin/?t=users', error ? ['error', error.message] : ['success', u.name + ' админ боллоо.']);
  }
};

// ---------- Click actions ----------
const A = {
  resolve: (id, v) => sb.from('posts').update({ status: v }).eq('id', id),
  hide: (id, v) => sb.from('posts').update({ hidden: v === '1' }).eq('id', id),
  blk: (id, v) => sb.from('profiles').update({ is_blocked: v === '1' }).eq('id', id),
  role: (id, v) => sb.from('profiles').update({ role: v }).eq('id', id),
  async del (id, v, el) {
    const r = await sb.from('posts').delete().eq('id', id);
    if (!r.error && el.dataset.img) await sb.storage.from('uploads').remove([el.dataset.img]);
    return r;
  },
  async deluser (id) {
    const { data } = await sb.from('posts').select('image').eq('user_id', id).not('image', 'is', null);
    const r = await sb.rpc('admin_delete_user', { uid: id });
    if (!r.error && data?.length) await sb.storage.from('uploads').remove(data.map(x => x.image));
    return r;
  }
};
document.addEventListener('click', async e => {
  const pt = e.target.closest('[data-pw]');
  if (pt) { const i = pt.previousElementSibling, show = i.type === 'password'; i.type = show ? 'text' : 'password'; pt.textContent = show ? 'Нуух' : 'Харах'; return; }
  const el = e.target.closest('[data-act]');
  if (el) {
    if (el.dataset.confirm && !confirm(el.dataset.confirm)) return;
    el.disabled = true;
    const r = await A[el.dataset.act](el.dataset.id, el.dataset.v, el);
    if (r?.error) { el.disabled = false; return msg('error', r.error.message); }
    return go(el.dataset.go || cur(), ['success', 'Амжилттай.']);
  }
  if (e.target.closest('.nav-toggle')) { const o = $('#nav').classList.toggle('open'); $('.nav-toggle').setAttribute('aria-expanded', o); }
  else if (e.target.closest('#nav a')) $('#nav').classList.remove('open');
  if (e.target.closest('[data-logout]')) { await sb.auth.signOut(); me = null; go('index.html', ['success', 'Гарлаа.']); }
});
document.addEventListener('submit', async e => {
  const f = e.target, h = f.dataset.f; if (!h) return;
  e.preventDefault();
  const b = f.querySelector('button[type=submit]'); if (b) b.disabled = true;
  try { await H[h](f, Object.fromEntries(new FormData(f))); } catch (x) { console.error(x); msg('error', 'Алдаа гарлаа. Дахин оролдоно уу.'); }
  if (b) b.disabled = false;
});
document.addEventListener('change', e => {
  if (e.target.id !== 'image') return;
  const f = e.target.files[0], pv = $('#preview');
  if (!f) { pv.hidden = true; return; }
  if (f.size > 12 * 1048576) { alert('Зургийн хэмжээ 12MB-аас бага байх ёстой.'); e.target.value = ''; pv.hidden = true; return; }
  pv.src = URL.createObjectURL(f); pv.hidden = false;
});

// ---------- Render ----------
function nav() {
  const pg = document.body.dataset.page, a = k => pg === k ? 'active' : '';
  $('#nav').innerHTML = `<a href="index.html" class="${a('index')}">Нүүр</a><a href="lost.html" class="${a('lost')}">Алдсан</a><a href="found.html" class="${a('found')}">Олсон</a>
    <a href="report.html" class="${a('report')}">Мэдээлэх</a><a href="about.html" class="${a('about')}">Бидний тухай</a><span class="spacer"></span><div class="nav-right">${THEME_BTN}` +
    (me ? `${me.role === 'admin' ? `<a href="admin/" class="${a('admin')}">Админ</a>` : ''}<a href="my.html" class="${a('my')}">Миний зар</a><a href="profile.html" class="${a('profile')}">${esc(me.name)}</a><button class="linkbtn" data-logout>Гарах</button>`
      : `<a href="login.html" class="${a('login')}">Нэвтрэх</a><a href="register.html" class="btn-nav">Бүртгүүлэх</a>`) + '</div>';
}
async function render() {
  const pg = document.body.dataset.page, qs = new URLSearchParams(location.search);
  try { const f = JSON.parse(sessionStorage.getItem('fl')); sessionStorage.removeItem('fl'); if (f) flash = f; } catch {}
  nav();
  let h;
  try { h = await (R[pg === 'index' ? '' : pg] || (() => err(404, 'Хуудас олдсонгүй', 'Хайсан хуудас байхгүй.')))([pg, qs.get('id')], qs); }
  catch (x) { console.error(x); h = err(500, 'Алдаа гарлаа', 'supabase.sql-ийг ажиллуулсан эсэхээ шалгаад дахин оролдоно уу.'); }
  $('#fl').innerHTML = flash ? `<div class="flash ${flash[0]}" role="alert">${esc(flash[1])}</div>` : ''; flash = null;
  $('#app').innerHTML = h; nav();
}
$('#yr').textContent = new Date().getFullYear();
loadMe().then(render);

document.addEventListener('input', e => {
  const m = $('#meter'); if (!m || e.target.id !== 'password') return;
  const v = e.target.value; let n = 0;
  if (v.length >= 6) n++; if (v.length >= 10) n++; if (/[a-z]/.test(v) && /[A-Z]/.test(v)) n++; if (/\d/.test(v) && /[^\w\s]/.test(v)) n++;
  m.dataset.s = v ? Math.max(1, n) : 0;
});
