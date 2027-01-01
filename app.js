const $ = s => document.querySelector(s);
const pref = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch {} return v; };
let lang = pref('lang') || 'ar';
const T = {
 enter:['دخول','Enter'], password:['كلمة المرور السرية','Secret password'], code2:['رمز المصادقة الثنائية','Two-factor code'], setup:['إعداد الخزنة لأول مرة','First-time setup'], setupCode:['رمز الإعداد (يظهر في سجل الخادم)','Setup code (printed in server log)'], newPass:['كلمة مرور جديدة (8 أحرف على الأقل)','New password (8+ characters)'], create:['إنشاء','Create'],
 home:['الرئيسية','Home'], search:['بحث شامل...','Search everything...'], searchT:['البحث','Search'], add:['إضافة','Add'], sections:['الأقسام','Sections'], trash:['سلة المحذوفات','Trash'], owner:['لوحة المالك','Owner panel'], activity:['السجل والإشعارات','Activity'], logout:['خروج','Log out'], folders:['المجلدات','My folders'],
 files:['الملفات المحفوظة','Files'], images:['الصور','Images'], videos:['الفيديوهات','Videos'], apps:['التطبيقات','Apps'], nfolders:['المجلدات','Folders'], used:['المساحة المستخدمة','Storage used'], avail:['المتاح','available'], recent:['آخر الملفات المضافة','Recently added'], favs:['المفضلة','Favorites'], popular:['الأكثر استخداماً','Most used'], lastAct:['آخر النشاطات','Latest activity'], shortcuts:['اختصارات الأقسام','All sections'],
 empty:['لا يوجد شيء هنا بعد','Nothing here yet'], more:['عرض المزيد','Load more'], grid:['شبكة/قائمة','Grid / list'], select:['تحديد','Select'], selectAll:['تحديد الكل','Select all'], newFolder:['مجلد جديد','New folder'], sDate:['التاريخ','Date'], sName:['الاسم','Name'], sSize:['الحجم','Size'], sType:['النوع','Type'], sUsed:['الاستخدام','Usage'], results:['النتائج','Results'], allTypes:['كل الأنواع','All types'], allFolders:['كل المجلدات','All folders'], tag:['وسم','Tag'], from:['من تاريخ','From'], to:['إلى تاريخ','To'],
 upload:['رفع ملفات','Upload files'], note:['ملاحظة / نص','Note / text'], link:['رابط','Link'], codeK:['كود','Code'], secret:['كلمة مرور / مفتاح','Password / key'], contact:['جهة اتصال','Contact'], name:['الاسم أو العنوان','Name / title'], desc:['الوصف','Description'], tags:['الوسوم (افصل بفاصلة)','Tags (comma separated)'], content:['المحتوى','Content'], url:['الرابط','URL'], lang_:['لغة البرمجة','Language'], user:['اسم المستخدم','Username'], pass:['كلمة المرور / المفتاح','Password / key'], notes:['ملاحظات','Notes'], phone:['الهاتف والبريد','Phone & email'], save:['حفظ','Save'], cancel:['إلغاء','Cancel'], ok:['تأكيد','OK'], section:['القسم','Section'], none:['بدون','None'],
 download:['تنزيل','Download'], open:['فتح','Open'], edit:['تعديل / إعادة تسمية','Edit / rename'], move:['نقل','Move'], share:['مشاركة مؤقتة','Temporary share'], archive:['أرشفة','Archive'], unarchive:['إلغاء الأرشفة','Unarchive'], del:['حذف','Delete'], fav:['مفضلة','Favorite'], copy:['نسخ','Copy'], copied:['تم النسخ','Copied'], reveal:['إظهار البيانات','Reveal'], gen:['توليد كلمة قوية','Generate'], noPreview:['لا توجد معاينة لهذا النوع، يمكنك تنزيله','No preview for this type'], size:['الحجم','Size'], added:['أضيف','Added'], type:['النوع','Type'],
 confirmPass:['أكد هويتك: أدخل كلمة مرور الخزنة','Confirm it is you: vault password'], toTrash:['نقل إلى سلة المحذوفات؟','Move to trash?'], purge:['حذف نهائي','Delete forever'], purgeQ:['حذف نهائي لا يمكن التراجع عنه. متابعة؟','This cannot be undone. Continue?'], restore:['استعادة','Restore'], emptyTrash:['إفراغ السلة','Empty trash'], root:['الرئيسي (بدون مجلد)','Root'], addTag:['إضافة وسم','Add tag'],
 hours:['صالح لمدة (ساعات)','Valid for (hours)'], maxUses:['أقصى عدد مرات (0 = بلا حد)','Max opens (0 = unlimited)'], allowDl:['السماح بالتنزيل','Allow download'], createLink:['إنشاء الرابط','Create link'], shares:['روابط المشاركة الفعالة','Active share links'], revoke:['إلغاء','Revoke'],
 changePass:['تغيير كلمة المرور','Change password'], curPass:['الحالية','Current'], twofa:['المصادقة الثنائية','Two-factor authentication'], enable:['تفعيل','Enable'], disable:['إيقاف','Disable'], twofaHelp:['أضف هذا المفتاح في تطبيق المصادقة ثم أدخل الرمز','Add this key to your authenticator app, then enter the code'], openAuth:['فتح في تطبيق المصادقة','Open in authenticator'], sessions:['الأجهزة المتصلة','Signed-in devices'], thisDev:['هذا الجهاز','this device'], logoutAll:['تسجيل الخروج من جميع الأجهزة','Log out everywhere'], attempts:['محاولات الدخول','Login attempts'], success:['ناجحة','success'], failed:['فاشلة','failed'],
 backups:['النسخ الاحتياطية','Backups'], backupNow:['نسخة الآن','Back up now'], backupHelp:['النسخة تحفظ البيانات والتنظيم. الملفات المحذوفة نهائياً لا تعود إلا من تصدير ZIP.','Snapshots keep data and organisation. Permanently deleted files return only from a ZIP export.'], exportZ:['تصدير الكل ZIP','Export all (ZIP)'], importZ:['استيراد ZIP','Import ZIP'], manage:['التحكم بالأقسام','Manage sections'], shown:['ظاهر','Shown'], newSection:['قسم جديد','New section'], storage:['التخزين','Storage'], theme:['الألوان','Colours'], blue:['أزرق','Blue'], olive:['زيتي','Olive'], gray:['رمادي','Gray'], done:['تم بنجاح','Done'], uploaded:['تم الرفع','Uploaded'], allContent:['إدارة كل المحتوى','Manage all content'],
 e_bad_credentials:['بيانات الدخول غير صحيحة','Wrong credentials'], e_locked:['محاولات كثيرة. انتظر','Too many attempts. Wait'], e_bad_password:['كلمة المرور غير صحيحة','Wrong password'], e_weak_password:['كلمة المرور 8 أحرف على الأقل','At least 8 characters'], e_bad_code:['الرمز غير صحيح','Wrong code'], e_bad_url:['الرابط يجب أن يبدأ بـ http','URL must start with http'], e_name_required:['الاسم مطلوب','Name required'], e_too_large:['الملف أكبر من المسموح أو المساحة ممتلئة','Too large or storage full'], e_folder_cycle:['لا يمكن نقل مجلد داخل نفسه','Cannot move a folder into itself'], e_bad_zip:['ملف ZIP غير صالح','Invalid ZIP'], e_network:['تعذر الاتصال','Connection failed'], e_other:['فشلت العملية','Operation failed']
};
const t = k => T[k]?.[lang === 'ar' ? 0 : 1] ?? k;
const ACT = { login:['تسجيل دخول','Login'], login_failed:['محاولة دخول فاشلة','Failed login'], logout_all:['خروج من كل الأجهزة','Logout all'], upload:['رفع','Upload'], create:['إضافة','Added'], edit:['تعديل','Edit'], trash:['حذف','Trashed'], restore:['استعادة','Restored'], purge:['حذف نهائي','Purged'], move:['نقل','Moved'], favorite:['مفضلة','Favorite'], archive:['أرشفة','Archive'], tag:['وسم','Tag'], folder:['مجلد جديد','New folder'], rename:['إعادة تسمية','Rename'], share:['مشاركة','Shared'], share_access:['فُتح رابط مشاركة','Share opened'], unshare:['إلغاء مشاركة','Unshared'], reveal:['عرض بيانات سرية','Revealed secret'], password_changed:['تغيير كلمة المرور','Password changed'], backup:['نسخة احتياطية','Backup'], backup_restore:['استعادة نسخة','Backup restored'], export:['تصدير','Export'], import:['استيراد','Import'], setup:['إعداد الخزنة','Setup'], empty_trash:['إفراغ السلة','Emptied trash'], '2fa_on':['تفعيل المصادقة الثنائية','2FA on'], '2fa_off':['إيقاف المصادقة الثنائية','2FA off'], section_add:['قسم جديد','New section'] };

const P = { files:'M8 3h8l4 4v11H8zM4 7v14h11', image:'M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 6M15 9h.01', video:'M3 6h13v12H3zM16 10l5-3v10l-5-3', audio:'M9 18V5l11-2v13M9 18a3 3 0 1 1-3-3 3 3 0 0 1 3 3M20 16a3 3 0 1 1-3-3 3 3 0 0 1 3 3', doc:'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7', archive:'M4 7h16v13H4zM3 3h18v4H3zM10 11h4', note:'M5 3h14v18H5zM8 8h8M8 12h8M8 16h5', db:'M4 6c0-4 16-4 16 0s-16 4-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0', box:'M12 3l9 5v8l-9 5-9-5V8zM3 8l9 5 9-5M12 13v8', phone:'M7 2h10v20H7zM11 18h2', monitor:'M3 4h18v12H3zM8 21h8M12 16v5', game:'M6 8h12a4 4 0 0 1 4 5l-1 5c-1 2-3 1-5-2H8c-2 3-4 4-5 2l-1-5a4 4 0 0 1 4-5M7 11v4M5 13h4M16 12h.01M18 14h.01', tool:'M14 7a5 5 0 0 1 6-3l-3 3 1 2 2 1 3-3a5 5 0 0 1-7 6l-8 8-3-3 8-8', code:'M8 7l-5 5 5 5M16 7l5 5-5 5M14 4l-4 16', folder:'M3 6h6l2 2h10v11H3z', terminal:'M3 4h18v16H3zM7 9l3 3-3 3M13 15h4', shield:'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', bot:'M5 8h14v11H5zM12 8V4M9 13h.01M15 13h.01M9 16h6', key:'M8 15a5 5 0 1 1 4-3l9 9M17 17l3-3', link:'M9 15l6-6M10 6l2-2a5 5 0 0 1 7 7l-2 2M14 18l-2 2a5 5 0 0 1-7-7l2-2', lock:'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0v4', user:'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c1-8 15-8 16 0', bulb:'M9 18h6M10 21h4M8 14a6 6 0 1 1 8 0l-1 4H9z', star:'M12 3l3 6 6 1-4 4 1 7-6-3-6 3 1-7-4-4 6-1z', spark:'M12 3l2 7 7 2-7 2-2 7-2-7-7-2 7-2z', home:'M3 11l9-8 9 8M5 10v11h14V10', plus:'M12 5v14M5 12h14', search:'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14M16 16l5 5', menu:'M4 6h16M4 12h16M4 18h16', bell:'M6 17V10a6 6 0 0 1 12 0v7M4 17h16M10 21h4', trash:'M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14', x:'M6 6l12 12M18 6L6 18', list:'M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01', gear:'M4 7h10M18 7h2M4 17h2M10 17h10M14 4v6M6 14v6', out:'M10 4H4v16h6M15 8l5 4-5 4M8 12h12', move:'M3 6h6l2 2h10v11H3zM9 14h7M13 11l3 3-3 3' };
function icon(n, cls = '') { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ic ' + cls); const p = document.createElementNS(s.namespaceURI, 'path'); p.setAttribute('d', P[n] || P.folder); s.append(p); return s; }

// DOM builder: user data only ever becomes text nodes or attributes, never HTML.
function h(tag, props, ...kids) {
  const [name, ...cls] = tag.split('.'), e = document.createElement(name || 'div');
  if (cls.length) e.className = cls.join(' ');
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k.startsWith('on')) e[k] = v; else if (k === 'class') e.className += ' ' + v;
    else if (k in e && typeof v !== 'string') e[k] = v; else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.flat(9).filter(k => k != null && k !== false));
  return e;
}
const btn = (label, on, cls = '', ic) => h('button.btn', { type: 'button', class: cls, onclick: on }, ic && icon(ic), label);
const ibtn = (ic, title, on, cls = '') => h('button.btn.icon', { type: 'button', class: cls, title, 'aria-label': title, onclick: on }, icon(ic));

function toast(msg, err) { const e = h('div.toast', { class: err ? 'err' : '' }, msg); $('#toasts').append(e); setTimeout(() => e.remove(), err ? 4500 : 2200); }
const errText = e => (T['e_' + e.code] ? t('e_' + e.code) : t('e_other')) + (e.retry ? ` ${Math.ceil(e.retry / 60)} min` : '');
const fail = e => { if (e.code !== 'cancel') toast(errText(e), true); };
const safe = fn => async (...a) => { try { await fn(...a); } catch (e) { fail(e); } };

async function api(method, url, body, retried) {
  let r;
  try { r = await fetch(url, { method, headers: { 'X-Vault': '1', ...(body && !(body instanceof Blob) ? { 'Content-Type': 'application/json' } : {}) }, body: body instanceof Blob ? body : body && JSON.stringify(body) }); }
  catch { throw { code: 'network' }; }
  const data = await r.json().catch(() => ({}));
  if (r.ok) return data;
  if (data.error === 'unauthorized') { boot(); throw { code: 'cancel' }; }
  if (data.error === 'elevate' && !retried) { await elevate(); return api(method, url, body, true); }
  throw { code: data.error, retry: data.retry };
}
const fmtSize = n => { if (n == null) return '—'; const u = ['B', 'KB', 'MB', 'GB', 'TB']; let i = 0; while (n >= 1024 && i < 4) { n /= 1024; i++; } return '\u2066' + (i ? n.toFixed(1) : n) + ' ' + u[i] + '\u2069'; };
const fmtDate = ts => new Intl.DateTimeFormat(lang === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }).format(ts);
async function copy(text) { try { await navigator.clipboard.writeText(text); toast(t('copied')); } catch { fail({ code: 'other' }); } }

// ---------- dialogs ----------
function dialog(title, ...body) {
  const d = h('dialog', {}, h('div.head', {}, h('h2', {}, title), ibtn('x', t('cancel'), () => d.close())), ...body);
  d.addEventListener('close', () => { d.remove(); d.onclosed?.(); });
  document.body.append(d); d.showModal(); return d;
}
const closeAll = () => document.querySelectorAll('dialog').forEach(d => d.close());
function field(f) {
  if (f.type === 'checkbox') { const i = h('input', { type: 'checkbox', name: f.name, checked: !!f.value }); return h('label.check', {}, i, f.label); }
  let i;
  if (f.options) { i = h('select', { name: f.name }, f.options.map(([v, l]) => h('option', { value: v }, l))); i.value = f.value ?? ''; }
  else if (f.type === 'textarea') { i = h('textarea', { name: f.name, class: f.code ? 'code' : '', dir: f.code ? 'ltr' : 'auto' }); i.value = f.value ?? ''; }
  else { i = h('input', { name: f.name, type: f.type || 'text', dir: 'auto', autocomplete: f.type === 'password' ? 'new-password' : 'off' }); i.value = f.value ?? ''; }
  return h('div', {}, h('label', {}, f.label), i);
}
function form(title, fields, onSubmit, { submit = t('save'), extra } = {}) {
  return new Promise((resolve, reject) => {
    const go = h('button.btn.primary', {}, submit);
    const f = h('form', {}, fields.map(field), h('div.row', {}, go, extra));
    const d = dialog(title, f); let ok = false;
    d.onclosed = () => ok || reject({ code: 'cancel' });
    f.onsubmit = async ev => {
      ev.preventDefault(); go.disabled = true;
      const v = Object.fromEntries(fields.map(x => [x.name, x.type === 'checkbox' ? f.elements[x.name].checked : f.elements[x.name].value]));
      try { const r = await onSubmit(v); ok = true; d.close(); resolve(r); } catch (e) { go.disabled = false; fail(e); }
    };
  });
}
const confirmBox = msg => form(msg, [], async () => true, { submit: t('ok') });
const elevate = () => form(t('confirmPass'), [{ name: 'password', type: 'password', label: t('password') }], v => api('POST', '/api/elevate', v, true), { submit: t('ok') });

// ---------- login ----------
let S, custom = [], hidden = [], folders = [];
const allSections = () => [...S.sections, ...custom];
const sec = id => allSections().find(s => s.id === id);
const sname = s => lang === 'ar' ? s.ar : s.en;
function applyLang() { document.documentElement.lang = lang; document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr'; }
function setTheme(n) { document.documentElement.dataset.theme = n; pref('theme', n); $('meta[name=theme-color]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(); }

function gate(status) {
  closeAll();
  const inputs = status.setup
    ? [h('input', { name: 'code', placeholder: t('setupCode'), required: true, dir: 'auto' }), h('input', { name: 'password', type: 'password', placeholder: t('newPass'), minlength: 8, required: true })]
    : [h('input', { name: 'password', type: 'password', placeholder: t('password'), required: true, autocomplete: 'current-password' }), status.totp && h('input', { name: 'code', inputmode: 'numeric', placeholder: t('code2'), required: true })];
  const go = h('button.btn.primary', {}, status.setup ? t('create') : t('enter'));
  const card = h('form.glass.gate', { onsubmit: async ev => {
    ev.preventDefault(); go.disabled = true;
    try { await api('POST', status.setup ? '/api/setup' : '/api/login', Object.fromEntries(new FormData(card))); await boot(); }
    catch (e) { fail(e); go.disabled = false; card.classList.remove('shake'); void card.offsetWidth; card.classList.add('shake'); }
  } }, h('img.logo', { src: '/icon.svg', alt: '' }), h('h1.brand', {}, 'MY VAULT'), h('p.muted', {}, status.setup ? t('setup') : ''), inputs, go,
    h('div.row', { style: 'justify-content:center' }, btn(lang === 'ar' ? 'English' : 'العربية', () => { lang = pref('lang', lang === 'ar' ? 'en' : 'ar'); applyLang(); gate(status); })));
  $('#app').replaceChildren(h('div.center', {}, card));
}
async function boot() {
  applyLang(); setTheme(pref('theme') || 'blue');
  const status = await api('GET', '/api/status');
  if (!status.authed) return gate(status);
  S ||= await (await fetch('/sections.json')).json();
  await loadMeta(); shell(); route();
}
async function loadMeta() {
  const [s, f] = await Promise.all([api('GET', '/api/sections'), api('GET', '/api/folders')]);
  custom = s.custom; hidden = s.hidden; folders = f.folders;
}

// ---------- layout ----------
let main, view = { selecting: false, sel: new Set(), fsel: new Set() }, searchTimer;
const nav = hash => { if (location.hash === hash) route(); else location.hash = hash; };
function shell() {
  const link = (href, ic, label) => h('a', { href, onclick: () => $('.shell').classList.remove('open') }, icon(ic), label);
  const side = h('aside', {}, h('h1.brand', { style: 'font-size:21px;text-align:center' }, 'MY VAULT'),
    link('#/', 'home', t('home')),
    link('#/folder/root', 'folder', t('folders')),
    S.groups.map(([g, ar, en]) => [h('h3', {}, lang === 'ar' ? ar : en), allSections().filter(s => s.g === g && !hidden.includes(s.id)).map(s => link('#/s/' + s.id, s.i, sname(s)))]),
    h('h3', {}, ' '), link('#/activity', 'bell', t('activity')), link('#/trash', 'trash', t('trash')), link('#/owner', 'gear', t('owner')));
  const q = h('input', { type: 'search', id: 'q', placeholder: t('search'), 'aria-label': t('searchT'), oninput: () => {
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { if (location.hash === '#/search') route(); else location.hash = '#/search'; }, 250);
  } });
  main = h('div', { id: 'view' });
  $('#app').replaceChildren(h('div.shell', {}, side, h('div.scrim', { onclick: () => $('.shell').classList.remove('open') }),
    h('main.main', {}, h('header', {},
      h('button.btn.icon', { type: 'button', id: 'menu', 'aria-label': t('sections'), onclick: () => $('.shell').classList.add('open') }, icon('menu')),
      q,
      h('span.badge', { id: 'bell' }, ibtn('bell', t('activity'), () => nav('#/activity'))),
      btn(t('add'), () => addMenu(), 'primary wide', 'plus'),
      ibtn('out', t('logout'), safe(async () => { await api('POST', '/api/logout'); boot(); }))),
      main),
    h('nav.tabs', {}, ibtn('home', t('home'), () => nav('#/')), ibtn('folder', t('folders'), () => nav('#/folder/root')), ibtn('plus', t('add'), () => addMenu(), 'primary'), ibtn('search', t('searchT'), () => { nav('#/search'); q.focus(); }), ibtn('gear', t('owner'), () => nav('#/owner')))));
  bell();
}
const bell = safe(async () => { const { n } = await api('GET', '/api/notifications/count'); const b = $('#bell'); b?.querySelector('i')?.remove(); if (n && b) b.append(h('i', { style: 'font-style:normal;text-align:center' }, n > 99 ? '99+' : n)); });

let routeId = 0, current = {};
const route = safe(async () => {
  if (!main) return;
  const id = ++routeId, [, page = '', arg = ''] = location.hash.split('/');
  if (current.page !== page || current.arg !== arg) view = { selecting: false, sel: new Set(), fsel: new Set() };
  current = { page, arg };
  if (page !== 'search') $('#q').value = '';
  document.querySelectorAll('aside a').forEach(a => a.classList.toggle('on', a.getAttribute('href') === (location.hash || '#/')));
  const render = { '': dashboardView, s: listView, folder: listView, search: listView, trash: trashView, owner: ownerView, activity: activityView }[page] || dashboardView;
  const nodes = await render(arg);
  if (id === routeId) main.replaceChildren(...[nodes].flat().filter(Boolean));
});
window.onhashchange = () => { closeAll(); route(); };
const refresh = async () => { await loadMeta(); route(); };

// ---------- cards ----------
const kindIcon = i => i.kind === 'file' ? (allSections().find(s => s.id !== 'all' && s.ext?.includes(i.ext))?.i || 'doc') : { note: 'note', link: 'link', code: 'code', secret: 'lock', contact: 'user' }[i.kind];
const isImg = i => /^image\/(jpeg|png|gif|webp|avif|bmp)/.test(i.mime);
function card(i, onclick) {
  return h('div.card.glass', { tabindex: 0, class: view.sel.has(i.id) ? 'sel' : '', onclick: onclick || (e => openCard(i, e.currentTarget)), onkeydown: e => e.key === 'Enter' && e.currentTarget.click() },
    h('div.thumb', {}, isImg(i) && i.size < 8e6 ? h('img', { src: `/api/items/${i.id}/raw`, loading: 'lazy', alt: '' }) : icon(kindIcon(i))),
    i.favorite ? icon('star', 'star') : null,
    h('div', {}, h('div.name', { dir: 'auto', title: i.name }, i.name), h('div.muted', {}, [i.ext?.toUpperCase(), i.kind === 'file' ? fmtSize(i.size) : null].filter(Boolean).join(' · ') || ' '), h('div.muted', {}, new Date(i.created_at).toLocaleDateString('en-GB'))));
}
function openCard(i, el) {
  if (!view.selecting) return openItem(i.id);
  view.sel.has(i.id) ? view.sel.delete(i.id) : view.sel.add(i.id);
  el.classList.toggle('sel'); const c = $('#selcount'); if (c) c.textContent = view.sel.size + view.fsel.size;
}
const gridOf = kids => h('div.grid', { class: pref('layout') === 'list' ? 'list' : '' }, kids);
const empty = () => h('div.empty.glass', {}, h('p', {}, t('empty')), h('div.row', { style: 'justify-content:center' }, btn(t('add'), () => addMenu(), 'primary', 'plus')));

// ---------- dashboard ----------
async function dashboardView() {
  const d = await api('GET', '/api/dashboard');
  const stat = (label, v, href) => h('a.stat.glass', { href: href || '#/' }, h('b', {}, v), h('span.muted', {}, label));
  const pct = d.available == null ? 0 : d.used / (d.used + d.available || 1) * 100;
  const block = (title, items) => items.length ? h('section.block', {}, h('h3', {}, title), gridOf(items.map(i => card(i, () => openItem(i.id))))) : null;
  return [
    h('div.stats', {}, stat(t('files'), d.files, '#/s/all'), stat(t('images'), d.images, '#/s/images'), stat(t('videos'), d.videos, '#/s/videos'), stat(t('apps'), d.apps, '#/s/android'), stat(t('nfolders'), d.folders, '#/folder/root'), stat(t('favs'), d.sections.favorites, '#/s/favorites')),
    h('div.panel.glass', { style: 'margin-top:12px' }, h('b', {}, `${t('used')}: ${fmtSize(d.used)}`), h('div.bar', {}, h('i', { style: `width:${Math.max(pct, d.used ? 1 : 0)}%` })), h('span.muted', {}, `${t('avail')}: ${d.available == null ? '—' : fmtSize(d.available)} · ${d.driver === 's3' ? 'Cloud (S3)' : 'Local disk'}`)),
    d.items || d.folders ? null : h('section.block', {}, empty()),
    block(t('recent'), d.recent), block(t('favs'), d.favorites), block(t('popular'), d.popular),
    h('section.block', {}, h('h3', {}, t('shortcuts')), S.groups.map(([g, ar, en]) => [h('p.muted', { style: 'margin:10px 0 6px' }, lang === 'ar' ? ar : en), h('div.chips', {}, allSections().filter(s => s.g === g && !hidden.includes(s.id)).map(s => h('a.btn', { href: '#/s/' + s.id }, icon(s.i), sname(s), h('small', {}, d.sections[s.id] ?? 0))))])),
    d.activity.length ? h('section.block', {}, h('h3', {}, t('lastAct')), h('div.panel.glass', {}, d.activity.map(actLine))) : null];
}
const actLine = a => h('div.line', {}, h('div', {}, h('b', {}, ACT[a.action]?.[lang === 'ar' ? 0 : 1] || a.action), ' ', h('span.muted', { dir: 'auto' }, a.detail)), h('span.muted', {}, fmtDate(a.ts)));

// ---------- lists & search ----------
let filters = {};
const folderPath = f => { const parts = []; for (let x = f, n = 0; x && n < 50; x = folders.find(y => y.id === x.parent_id), n++) parts.unshift(x.name); return parts.join(' / '); };
const folderOptions = (first) => [['', first], ...folders.map(f => [f.id, folderPath(f)]).sort((a, b) => a[1].localeCompare(b[1]))];
async function listView(arg) {
  const page = current.page, query = new URLSearchParams({ sort: pref('sort') || 'date', order: pref('order') || 'desc' });
  if (page === 's') query.set('section', arg);
  if (page === 'folder') arg === 'root' || !arg ? query.set('root', 1) : query.set('folder', arg);
  if (page === 'search') {
    for (const [k, v] of Object.entries({ q: $('#q').value, ...filters })) if (v) query.set(k, v);
    query.set('tz', -new Date().getTimezoneOffset());
  }
  const data = await api('GET', '/api/items?' + query);
  const section = page === 's' ? sec(arg) : null, here = page === 'folder' && arg !== 'root' ? arg : '';
  const title = section ? sname(section) : page === 'search' ? `${t('results')} (${data.total})` : data.crumbs.at(-1)?.name || t('folders');
  const pick = (key, options) => { const e = h('select', { 'aria-label': t(key), onchange: () => { pref(key, e.value); route(); } }, options.map(([v, l]) => h('option', { value: v }, l))); e.value = pref(key) || options[0][0]; return e; };
  const bar = h('div.title', {}, h('h2', { dir: 'auto' }, title),
    pick('sort', [['date', t('sDate')], ['name', t('sName')], ['size', t('sSize')], ['type', t('sType')], ['used', t('sUsed')]]),
    pick('order', [['desc', '↓'], ['asc', '↑']]),
    ibtn('list', t('grid'), () => { pref('layout', pref('layout') === 'list' ? 'grid' : 'list'); route(); }),
    btn(t('select'), () => { view.selecting = !view.selecting; view.sel.clear(); view.fsel.clear(); route(); }, view.selecting ? 'on' : ''),
    page === 'folder' && btn(t('newFolder'), () => newFolder(here), '', 'plus'),
    here && ibtn('gear', t('edit'), () => renameFolder(here, title)),
    here && ibtn('move', t('move'), () => moveDialog([], [here])),
    here && ibtn('trash', t('del'), safe(async () => { await confirmBox(t('toTrash')); await api('POST', '/api/bulk', { op: 'trash', folderIds: [here] }); await loadMeta(); nav('#/folder/root'); })));
  const out = [bar];
  if (page === 'search') {
    const f = (key, el) => { el.value = filters[key] || ''; el.onchange = () => { filters[key] = el.value; route(); }; return h('div', {}, h('label', {}, t({ kind: 'type', in: 'nfolders' }[key] || key)), el); };
    const sel = opts => h('select', {}, opts.map(([v, l]) => h('option', { value: v }, l)));
    out.push(h('div.stats.panel.glass', {},
      f('kind', sel([['', t('allTypes')], ['file', t('upload')], ['note', t('note')], ['link', t('link')], ['code', t('codeK')], ['secret', t('secret')], ['contact', t('contact')], ['images', t('images')], ['videos', t('videos')], ['audio', sname(sec('audio'))], ['pdf', 'PDF']])),
      f('in', sel(folderOptions(t('allFolders')))), f('tag', h('input', { type: 'text' })), f('from', h('input', { type: 'date' })), f('to', h('input', { type: 'date' }))));
  }
  if (data.crumbs.length) out.push(h('p', { style: 'margin-bottom:10px' }, h('a', { href: '#/folder/root' }, t('folders')), data.crumbs.map(c => [' / ', h('a', { href: '#/folder/' + c.id, dir: 'auto' }, c.name)])));
  const grid = gridOf([]), ids = [];
  const addCards = items => { grid.append(...items.map(i => card(i))); ids.push(...items.map(i => i.id)); };
  const folderCards = data.folders.map(f => h('div.card.glass', { tabindex: 0, onclick: e => { if (!view.selecting) return nav('#/folder/' + f.id); view.fsel.has(f.id) ? view.fsel.delete(f.id) : view.fsel.add(f.id); e.currentTarget.classList.toggle('sel'); $('#selcount').textContent = view.sel.size + view.fsel.size; } },
    h('div.thumb', {}, icon('folder')), h('div', {}, h('div.name', { dir: 'auto' }, f.name))));
  grid.append(...folderCards); addCards(data.items);
  if (view.selecting) {
    const need = fn => safe(async () => { if (!view.sel.size && !view.fsel.size) return; await fn([...view.sel], [...view.fsel]); });
    const op = (op, extra) => need(async (ids, folderIds) => { await api('POST', '/api/bulk', { op, ids, folderIds, ...extra }); view.sel.clear(); view.fsel.clear(); toast(t('done')); await refresh(); });
    out.push(h('div.bulk.glass.chips', {}, h('b', { id: 'selcount' }, view.sel.size + view.fsel.size),
      btn(t('selectAll'), () => { ids.forEach(i => view.sel.add(i)); data.folders.forEach(f => view.fsel.add(f.id)); route(); }),
      btn(t('move'), need((i, f) => moveDialog(i, f))), btn(t('fav'), op('favorite', { value: true })), btn(t('archive'), op('archive', { value: arg !== 'archive' })),
      btn(t('addTag'), need(async () => { const v = await form(t('addTag'), [{ name: 'tag', label: t('tag') }], async v => v); await op('tag', { value: v.tag })(); })),
      btn(t('download'), need(async items => { for (const id of items) { const a = h('a', { href: `/api/items/${id}/raw?dl=1`, download: '' }); const c = data.items.find(x => x.id === id); if (c && c.kind !== 'file') continue; document.body.append(a); a.click(); a.remove(); await new Promise(r => setTimeout(r, 400)); } })),
      btn(t('del'), need(async () => { await confirmBox(t('toTrash')); await op('trash')(); }), 'danger', 'trash')));
  }
  out.push(data.items.length || data.folders.length ? grid : empty());
  let offset = data.items.length;
  if (offset < data.total) {
    const more = btn(t('more'), safe(async () => { query.set('offset', offset); const d = await api('GET', '/api/items?' + query); offset += d.items.length; addCards(d.items); if (!d.items.length || offset >= d.total) more.remove(); }));
    out.push(h('div.row', { style: 'justify-content:center' }, more));
  }
  return out;
}
const newFolder = safe(async parent => { await form(t('newFolder'), [{ name: 'name', label: t('name') }], v => api('POST', '/api/folders', { ...v, parent_id: parent })); toast(t('done')); await refresh(); });
const renameFolder = safe(async (id, name) => { await form(t('edit'), [{ name: 'name', label: t('name'), value: name }], v => api('PATCH', '/api/folders/' + id, v)); await refresh(); });
const moveDialog = safe(async (ids, folderIds) => { await form(t('move'), [{ name: 'folder_id', label: t('nfolders'), options: folderOptions(t('root')) }], v => api('POST', '/api/bulk', { op: 'move', ids, folderIds, ...v })); closeAll(); toast(t('done')); await refresh(); });

// ---------- add ----------
const ctx = () => ({ section: current.page === 's' && sec(current.arg)?.add !== 'none' && current.arg !== 'all' ? current.arg : '', folder: current.page === 'folder' && current.arg !== 'root' ? current.arg : '' });
function addMenu() {
  const c = ctx(), s = sec(c.section);
  const opt = (label, ic, fn, main) => btn(label, () => { d.close(); fn(); }, main ? 'primary' : '', ic);
  const picker = h('input', { type: 'file', multiple: true, hidden: true, id: 'picker', onchange: () => { uploadFiles([...picker.files], c); d.close(); } });
  const types = [['file', t('upload'), 'files'], ['note', t('note'), 'note'], ['link', t('link'), 'link'], ['code', t('codeK'), 'code'], ['secret', t('secret'), 'lock'], ['contact', t('contact'), 'user']];
  const d = dialog(t('add') + (s ? ' · ' + sname(s) : ''), picker, h('div.stats', {},
    types.map(([k, label, ic]) => k === 'file' ? btn(label, () => picker.click(), (s?.add || 'file') === 'file' ? 'primary' : '', ic) : opt(label, ic, () => editor(k, null, c), s?.add === k)),
    opt(t('newFolder'), 'folder', () => newFolder(c.folder))));
}
const editor = safe(async (kind, item, c = {}, secretData) => {
  const v = item || {}, s = sec(c.section);
  const fields = [{ name: 'name', label: t('name'), value: v.name }];
  if (kind === 'link' || kind === 'secret') fields.push({ name: 'url', label: t('url'), value: v.url, type: 'url' });
  if (kind === 'code') fields.push({ name: 'lang', label: t('lang_'), value: v.lang || s?.lang || '' });
  if (['note', 'code', 'contact'].includes(kind)) fields.push({ name: 'content', label: t(kind === 'contact' ? 'phone' : 'content'), type: 'textarea', code: kind === 'code', value: v.content });
  if (kind === 'secret') fields.push({ name: 'username', label: t('user'), value: secretData?.username }, { name: 'password', label: t('pass'), type: 'password', value: secretData?.password }, { name: 'notes', label: t('notes'), type: 'textarea', value: secretData?.notes });
  fields.push({ name: 'description', label: t('desc'), value: v.description }, { name: 'tags', label: t('tags'), value: v.tags?.join(', ') },
    { name: 'section', label: t('section'), value: item ? v.section || '' : c.section, options: [['', t('none')], ...allSections().filter(x => x.add !== 'none' && x.id !== 'all').map(x => [x.id, sname(x)])] });
  const extra = kind === 'secret' && btn(t('gen'), e => { const chars = 'abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789!@#$%^&*-_', max = 256 - 256 % chars.length; let pw = ''; while (pw.length < 20) for (const b of crypto.getRandomValues(new Uint8Array(32))) if (b < max && pw.length < 20) pw += chars[b % chars.length]; const i = e.currentTarget.closest('form').elements.password; i.value = pw; i.type = 'text'; });
  await form(t(kind === 'code' ? 'codeK' : kind), fields, val => item ? api('PATCH', '/api/items/' + item.id, val) : api('POST', '/api/items', { ...val, kind, folder_id: c.folder }), { extra });
  toast(t('done')); closeAll(); await refresh();
});
const fileEditor = safe(async i => {
  await form(t('edit'), [{ name: 'name', label: t('name'), value: i.name }, { name: 'description', label: t('desc'), value: i.description }, { name: 'tags', label: t('tags'), value: i.tags.join(', ') },
    { name: 'section', label: t('section'), value: i.section || '', options: [['', t('none')], ...allSections().filter(x => x.add !== 'none' && x.id !== 'all').map(x => [x.id, sname(x)])] }], v => api('PATCH', '/api/items/' + i.id, v));
  toast(t('done')); closeAll(); await refresh();
});

// ---------- upload with progress ----------
let uploadQueue = Promise.resolve();
function uploadFiles(files, c) {
  for (const file of files) {
    const bar = h('i', { style: 'width:0%' }), info = h('span.muted', {}, '0%');
    const row = h('div.glass', {}, h('div.name', { dir: 'auto' }, file.name), h('div.bar', {}, bar), info);
    $('#uploads').append(row);
    uploadQueue = uploadQueue.then(() => new Promise(done => {
      const x = new XMLHttpRequest();
      x.open('PUT', '/api/upload?' + new URLSearchParams({ name: file.name, folder: c.folder || '', section: c.section || '' }));
      x.setRequestHeader('X-Vault', '1');
      x.upload.onprogress = e => { const p = Math.round(e.loaded / e.total * 100); bar.style.width = p + '%'; info.textContent = `${p}% · ${fmtSize(e.loaded)} / ${fmtSize(e.total)}`; };
      x.onloadend = () => {
        if (x.status === 200) { row.remove(); toast(`${t('uploaded')}: ${file.name}`); }
        else { let code = 'network'; try { code = JSON.parse(x.responseText).error; } catch {} info.textContent = errText({ code }); row.append(btn(t('ok'), () => row.remove())); fail({ code }); }
        done(); route();
      };
      x.send(file);
    }));
  }
}
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => { e.preventDefault(); if (main && e.dataTransfer.files.length) uploadFiles([...e.dataTransfer.files], ctx()); });

// ---------- item ----------
const openItem = safe(async id => {
  const i = await api('GET', '/api/items/' + id), raw = `/api/items/${id}/raw`, body = h('div', {});
  if (i.kind === 'file') {
    if (isImg(i)) body.append(h('img.preview', { src: raw, alt: i.name }));
    else if (i.mime.startsWith('video/')) body.append(h('video.preview', { src: raw, controls: true, playsinline: true, preload: 'metadata' }));
    else if (i.mime.startsWith('audio/')) body.append(h('audio', { src: raw, controls: true }));
    else if (i.mime === 'application/pdf') body.append(h('iframe.preview', { src: raw, title: i.name }), h('p', {}, h('a', { href: raw, target: '_blank' }, t('open'))));
    else if (i.mime === 'text/plain') { const r = await fetch(raw, { headers: i.size ? { Range: 'bytes=0-200000' } : {} }); body.append(h('pre', { dir: 'auto' }, await r.text())); }
    else body.append(h('p.muted', {}, t('noPreview')));
  }
  if (i.url) body.append(h('p', { style: 'overflow-wrap:anywhere', dir: 'ltr' }, h('a', { href: /^https?:/i.test(i.url) ? i.url : '#', target: '_blank', rel: 'noopener noreferrer' }, i.url)));
  if (i.content) body.append(h('pre', { dir: i.kind === 'code' ? 'ltr' : 'auto' }, i.content));
  if (i.kind === 'secret') {
    const box = h('div', {});
    const show = safe(async () => {
      const s = await api('POST', `/api/items/${id}/reveal`);
      box.replaceChildren(...['username', 'password', 'notes'].filter(k => s[k]).map(k => h('div.line', {}, h('div', {}, h('div.muted', {}, t({ password: 'pass', username: 'user' }[k] || k)), h('span', { dir: 'auto', style: 'white-space:pre-wrap' }, s[k])), btn(t('copy'), () => copy(s[k])))));
      setTimeout(() => box.replaceChildren(btn(t('reveal'), show, 'primary', 'lock')), 60000);
    });
    box.append(btn(t('reveal'), show, 'primary', 'lock')); body.append(box);
  }
  const patch = (data) => safe(async () => { await api('PATCH', '/api/items/' + id, data); d.close(); toast(t('done')); await refresh(); });
  const actions = h('div.row', {},
    i.kind === 'file' && h('a.btn.primary', { href: raw + '?dl=1', download: i.name }, t('download')),
    (i.content || i.url) && btn(t('copy'), () => copy(i.content || i.url), 'primary'),
    btn(t('fav'), patch({ favorite: !i.favorite }), i.favorite ? 'on' : '', 'star'),
    btn(t('edit'), safe(async () => { if (i.kind === 'file') return fileEditor(i); const s = i.kind === 'secret' ? await api('POST', `/api/items/${id}/reveal`) : null; await editor(i.kind, i, {}, s); })),
    btn(t('move'), () => moveDialog([id], [])),
    i.kind !== 'secret' && btn(t('share'), () => shareDialog(i)),
    btn(t(i.archived ? 'unarchive' : 'archive'), patch({ archived: !i.archived })),
    btn(t('del'), safe(async () => { await confirmBox(t('toTrash')); await api('POST', '/api/bulk', { op: 'trash', ids: [id] }); d.close(); toast(t('done')); await refresh(); }), 'danger', 'trash'));
  const d = dialog(i.name, body, i.description ? h('p', { dir: 'auto' }, i.description) : '', h('p.muted', {}, i.tags.map(x => '#' + x + ' ')),
    h('p.muted', {}, [i.kind === 'file' ? `${t('type')}: ${i.ext.toUpperCase() || '—'} · ${t('size')}: ${fmtSize(i.size)}` : null, `${t('added')}: ${fmtDate(i.created_at)}`, i.folder_id ? folderPath(folders.find(f => f.id === i.folder_id)) : null].filter(Boolean).join(' · ')), actions);
});
const shareDialog = safe(async i => {
  const r = await form(t('share'), [{ name: 'hours', label: t('hours'), type: 'number', value: 24 }, { name: 'max_uses', label: t('maxUses'), type: 'number', value: 0 }, { name: 'allow_download', label: t('allowDl'), type: 'checkbox', value: true }],
    v => api('POST', '/api/shares', { ...v, item_id: i.id }), { submit: t('createLink') });
  const url = location.origin + r.url;
  dialog(t('share'), h('pre', {}, url), h('div.row', {}, btn(t('copy'), () => copy(url), 'primary')));
});

// ---------- trash, activity ----------
async function trashView() {
  const d = await api('GET', '/api/trash');
  const act = (op, body) => safe(async () => { if (op === 'purge') await confirmBox(t('purgeQ')); await api('POST', '/api/bulk', { op, ...body }); toast(t('done')); await refresh(); });
  const line = (name, at, body) => h('div.line', {}, h('div', {}, h('div', { dir: 'auto' }, name), h('span.muted', {}, fmtDate(at))), h('div.row', { style: 'margin:0' }, btn(t('restore'), act('restore', body)), ibtn('x', t('purge'), act('purge', body))));
  return [h('div.title', {}, h('h2', {}, t('trash')), btn(t('emptyTrash'), safe(async () => { await confirmBox(t('purgeQ')); await api('POST', '/api/trash/empty'); route(); }), 'danger', 'trash')),
    d.items.length || d.folders.length ? h('div.panel.glass', {}, d.folders.map(f => line('📁 ' + f.name, f.deleted_at, { folderIds: [f.id] })), d.items.map(i => line(i.name, i.deleted_at, { ids: [i.id] }))) : h('div.empty.glass', {}, t('empty'))];
}
async function activityView() {
  const d = await api('GET', '/api/activity');
  await api('POST', '/api/activity/seen'); bell();
  const panel = h('div.panel.glass', {}, d.activity.length ? d.activity.map(actLine) : t('empty'));
  let last = d.activity.at(-1)?.id;
  const more = d.activity.length === 100 && btn(t('more'), safe(async () => { const n = await api('GET', '/api/activity?before=' + last); panel.append(...n.activity.map(actLine)); last = n.activity.at(-1)?.id; if (n.activity.length < 100) more.remove(); }));
  return [h('div.title', {}, h('h2', {}, t('activity'))), panel, more || null];
}

// ---------- owner panel ----------
async function ownerView() {
  const [sc, bk, sh, dash] = await Promise.all(['/api/security', '/api/backups', '/api/shares', '/api/dashboard'].map(u => api('GET', u)));
  const panel = (title, ...kids) => h('div.panel.glass', {}, h('h3', {}, title), ...kids);
  const act = fn => safe(async () => { await fn(); toast(t('done')); await refresh(); });
  const zip = h('input', { type: 'file', accept: '.zip', hidden: true, id: 'zip', onchange: safe(async () => { await elevate(); const r = await api('POST', '/api/import', zip.files[0]); toast(`${t('done')} (+${r.added} / ${r.skipped})`); await refresh(); }) });
  return [h('div.title', {}, h('h2', {}, t('owner'))),
    panel(t('storage'), h('p', {}, `${fmtSize(dash.used)} · ${dash.files} ${t('files')} · ${t('avail')}: ${fmtSize(dash.available)}`), h('div.row', {}, h('a.btn', { href: '#/s/all' }, t('allContent')), h('a.btn', { href: '#/trash' }, t('trash')), h('a.btn', { href: '#/activity' }, t('activity')))),
    panel(t('theme'), h('div.row', {}, ['blue', 'olive', 'gray'].map(n => btn(t(n), () => { setTheme(n); route(); }, document.documentElement.dataset.theme === n ? 'on' : '')), btn(lang === 'ar' ? 'English' : 'العربية', () => { lang = pref('lang', lang === 'ar' ? 'en' : 'ar'); applyLang(); filters = {}; shell(); route(); }))),
    panel(t('changePass'), h('div.row', {}, btn(t('changePass'), safe(async () => { await form(t('changePass'), [{ name: 'current', label: t('curPass'), type: 'password' }, { name: 'next', label: t('newPass'), type: 'password' }], v => api('POST', '/api/password', v)); toast(t('done')); route(); }), 'primary', 'lock'))),
    panel(t('twofa'), h('div.row', {}, sc.totp ? btn(t('disable'), act(() => api('POST', '/api/2fa/disable'))) : btn(t('enable'), safe(async () => {
      const r = await api('POST', '/api/2fa/start');
      await form(t('twofa'), [{ name: 'code', label: t('code2') }], v => api('POST', '/api/2fa/enable', v), { extra: h('div', { style: 'width:100%' }, h('p.muted', {}, t('twofaHelp')), h('pre', {}, r.secret), h('a', { href: r.uri }, t('openAuth'))) });
      toast(t('done')); route(); }), '', 'shield'))),
    panel(t('sessions'), sc.sessions.map(s => h('div.line', {}, h('div', {}, h('div', { dir: 'ltr' }, s.ua.slice(0, 70)), h('span.muted', {}, `${s.ip} · ${fmtDate(s.last_at)}${s.current ? ' · ' + t('thisDev') : ''}`)), !s.current && ibtn('x', t('revoke'), act(() => api('DELETE', '/api/sessions/' + s.id))))), h('div.row', {}, btn(t('logoutAll'), safe(async () => { await api('POST', '/api/logout-all'); boot(); }), 'danger', 'out'))),
    panel(t('attempts'), h('div', { style: 'max-height:260px;overflow:auto' }, sc.attempts.map(a => h('div.line', {}, h('span', {}, a.ok ? '✓ ' + t('success') : '✕ ' + t('failed')), h('span.muted', {}, `${a.ip} · ${fmtDate(a.ts)}`))))),
    panel(t('shares'), sh.shares.length ? sh.shares.map(s => h('div.line', {}, h('div', {}, h('div', { dir: 'auto' }, s.name), h('span.muted', {}, `${fmtDate(s.expires_at)} · ${s.uses}/${s.max_uses || '∞'}`)), btn(t('revoke'), act(() => api('DELETE', '/api/shares/' + s.id))))) : h('p.muted', {}, t('empty'))),
    panel(t('backups'), h('p.muted', {}, t('backupHelp')), zip, h('div.row', {}, btn(t('backupNow'), act(() => api('POST', '/api/backups')), 'primary', 'db'), btn(t('exportZ'), safe(async () => { await elevate(); location.href = '/api/export'; })), btn(t('importZ'), () => zip.click())),
      bk.backups.map(b => h('div.line', {}, h('div', {}, h('div', {}, fmtDate(b.at)), h('span.muted', {}, fmtSize(b.size) + (b.auto ? ' · auto' : ''))), h('div.row', { style: 'margin:0' }, btn(t('restore'), act(async () => { await elevate(); await api('POST', `/api/backups/${b.name}/restore`); })), btn(t('download'), safe(async () => { await elevate(); location.href = '/api/backups/' + b.name; })), ibtn('x', t('del'), act(async () => { await confirmBox(t('purgeQ')); await api('DELETE', '/api/backups/' + b.name); })))))),
    panel(t('manage'), h('div.row', {}, btn(t('newSection'), safe(async () => { await form(t('newSection'), [{ name: 'name', label: t('name') }, { name: 'g', label: t('sections'), value: 'data', options: S.groups.map(([g, ar, en]) => [g, lang === 'ar' ? ar : en]) }, { name: 'add', label: t('type'), value: 'file', options: [['file', t('upload')], ['note', t('note')], ['link', t('link')], ['code', t('codeK')]] }], v => api('POST', '/api/sections', v)); await loadMeta(); shell(); route(); }), 'primary', 'plus')),
      allSections().map(s => h('div.line', {}, h('label.check', { style: 'margin:0' }, h('input', { type: 'checkbox', checked: !hidden.includes(s.id), onchange: safe(async e => { hidden = e.target.checked ? hidden.filter(x => x !== s.id) : [...hidden, s.id]; await api('PUT', '/api/sections/hidden', { hidden }); shell(); route(); }) }), sname(s)), s.id.startsWith('c_') && ibtn('x', t('del'), safe(async () => { await confirmBox(t('toTrash').replace(/.*/, t('del') + ': ' + sname(s))); await api('DELETE', '/api/sections/' + s.id); await loadMeta(); shell(); route(); })))))];
}
boot().catch(fail);
