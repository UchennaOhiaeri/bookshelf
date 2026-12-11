// ---------- Config and state ----------
const API = 'https://openlibrary.org';
const STATUS = { want: 'Want to Read', reading: 'Currently Reading', done: 'Completed' };
const $ = (sel) => document.querySelector(sel);

const load = (key) => {
  try { return JSON.parse(localStorage.getItem(key)) || {}; } catch { return {}; }
};
const store = { favs: load('bs-favs'), list: load('bs-list') }; // keyed by Open Library work key
let results = [];        // current search results
let lastSearch = null;   // [query, field] for retry
let filter = 'all';      // reading list filter
let current = null;      // book shown in the details dialog

function save() {
  try {
    localStorage.setItem('bs-favs', JSON.stringify(store.favs));
    localStorage.setItem('bs-list', JSON.stringify(store.list));
  } catch { alert('Could not save. Your browser storage may be full or disabled.'); }
}

// ---------- Helpers ----------
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Turn a raw API doc into a clean book object, filling gaps
const normalize = (d) => ({
  key: d.key,
  title: d.title || 'Untitled',
  author: d.author_name?.length ? d.author_name.slice(0, 3).join(', ') : 'Unknown author',
  year: d.first_publish_year || null,
  cover: d.cover_i ? `https://covers.openlibrary.org/b/id/${d.cover_i}-M.jpg` : ''
});

// Keep only the fields worth saving
const strip = ({ key, title, author, year, cover }) => ({ key, title, author, year, cover });

const findBook = (key) =>
  store.list[key] || store.favs[key] || results.find((b) => b.key === key) || (current?.key === key ? current : null);

function setStatus(sel, html, type = '') {
  const el = $(sel);
  el.innerHTML = html;
  el.className = `state ${type}`;
}

// ---------- API ----------
async function search(query, field) {
  lastSearch = [query, field];
  results = [];
  $('#results').innerHTML = '';
  setStatus('#searchStatus', '<span class="spinner" aria-hidden="true"></span>Searching Open Library…');

  try {
    const fields = 'key,title,author_name,first_publish_year,cover_i';
    const res = await fetch(`${API}/search.json?${field}=${encodeURIComponent(query)}&fields=${fields}&limit=24`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    results = (data.docs || []).filter((d) => d.key).map(normalize);
    renderGrid('#results', '#searchStatus', results, `No books found for “${esc(query)}”. Check the spelling or try an author’s surname.`);
  } catch (err) {
    console.error(err);
    setStatus('#searchStatus', 'Open Library could not be reached. Check your connection, then <button class="link" data-action="retry">try again</button>.', 'error');
  }
}

async function openDetails(book) {
  current = { ...book, extra: null };
  renderDetails();
  if (!$('#details').open) $('#details').showModal();

  try {
    const res = await fetch(`${API}${book.key}.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const work = await res.json();
    const d = work.description; // may be a string, an object { value }, or missing
    const extra = {
      desc: (typeof d === 'string' ? d : d?.value) || 'No description is available for this book.',
      subjects: (work.subjects || []).slice(0, 8)
    };
    if (current?.key === book.key) { current.extra = extra; renderDetails(); }
  } catch (err) {
    console.error(err);
    if (current?.key === book.key) { current.extra = { error: true }; renderDetails(); }
  }
}

// ---------- Rendering ----------
function coverHTML(b, size = 'M', tag = 'div', attrs = '') {
  const src = b.cover ? b.cover.replace('-M.jpg', `-${size}.jpg`) : '';
  return `<${tag} class="cover" ${attrs}><span class="ph">${esc(b.title)}</span>${src ? `<img src="${src}" alt="" loading="lazy">` : ''}</${tag}>`;
}

function actionsHTML(b) {
  const fav = Boolean(store.favs[b.key]);
  const item = store.list[b.key];
  const listControls = item
    ? `<select data-action="status" aria-label="Reading status for ${esc(b.title)}">
         ${Object.entries(STATUS).map(([v, t]) => `<option value="${v}" ${v === item.status ? 'selected' : ''}>${t}</option>`).join('')}
       </select>
       <button class="icon" data-action="remove" aria-label="Remove ${esc(b.title)} from reading list">✕</button>`
    : `<button class="btn sm" data-action="add">Add to list</button>`;
  return `<button class="icon ${fav ? 'on' : ''}" data-action="fav" aria-pressed="${fav}"
            aria-label="${fav ? 'Remove from' : 'Add to'} favourites">♥</button>${listControls}`;
}

function card(b) {
  const byline = esc(b.author) + (b.year ? `, ${b.year}` : '');
  return `<article class="card" data-key="${esc(b.key)}">
    ${coverHTML(b, 'M', 'button', `data-action="details" aria-label="View details for ${esc(b.title)}"`)}
    <div class="meta"><h3>${esc(b.title)}</h3><p>${byline}</p></div>
    <div class="actions">${actionsHTML(b)}</div>
  </article>`;
}

function renderGrid(gridSel, statusSel, books, emptyMsg) {
  $(gridSel).innerHTML = books.map(card).join('');
  books.length ? setStatus(statusSel, '') : setStatus(statusSel, emptyMsg, 'empty');
}

function renderFavs() {
  renderGrid('#favGrid', '#favStatus', Object.values(store.favs), 'No favourites yet. Tap ♥ on any book to save it here.');
}

function renderList() {
  document.querySelectorAll('[data-filter]').forEach((chip) => {
    const on = chip.dataset.filter === filter;
    chip.classList.toggle('active', on);
    chip.setAttribute('aria-pressed', on);
  });
  const all = Object.values(store.list);
  const shown = filter === 'all' ? all : all.filter((b) => b.status === filter);
  const msg = all.length ? `No books marked “${STATUS[filter]}” yet.` : 'Your reading list is empty. Search for books and add them here.';
  renderGrid('#listGrid', '#listStatus', shown, msg);
}

function renderDetails() {
  const b = current, x = b.extra;
  const body = !x
    ? '<p class="by"><span class="spinner" aria-hidden="true"></span>Loading details…</p>'
    : x.error
      ? '<p class="state error">Details could not be loaded right now.</p>'
      : `<div class="desc">${esc(x.desc)}</div>
         ${x.subjects.length ? `<ul class="tags">${x.subjects.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>` : ''}`;

  $('#dBody').innerHTML = `
    ${coverHTML(b, 'L')}
    <div data-key="${esc(b.key)}">
      <h2 id="dTitle">${esc(b.title)}</h2>
      <p class="by">${esc(b.author)}${b.year ? `, first published ${b.year}` : ''}</p>
      ${body}
      <div class="actions">${actionsHTML(b)}</div>
      <a class="ext" href="${API}${esc(b.key)}" target="_blank" rel="noopener">View on Open Library</a>
    </div>`;
}

function updateCounts() {
  $('#favCount').textContent = Object.keys(store.favs).length;
  $('#listCount').textContent = Object.keys(store.list).length;
}

// Re-render everything that shows favourite or list state
function refresh() {
  save();
  updateCounts();
  if (results.length) $('#results').innerHTML = results.map(card).join('');
  renderFavs();
  renderList();
  if ($('#details').open && current) renderDetails();
}

function showView(name) {
  document.querySelectorAll('.view').forEach((v) => (v.hidden = v.id !== `view-${name}`));
  document.querySelectorAll('.tab').forEach((t) => {
    const on = t.dataset.view === name;
    t.classList.toggle('active', on);
    on ? t.setAttribute('aria-current', 'page') : t.removeAttribute('aria-current');
  });
  if (name === 'favourites') renderFavs();
  if (name === 'list') renderList();
}

// ---------- Events (delegated) ----------
$('#searchForm').addEventListener('submit', (e) => {
  e.preventDefault();
  const q = $('#q').value.trim();
  if (q) search(q, $('#field').value);
});

document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-view], [data-filter], [data-action]');
  if (!el) return;
  if (el.dataset.view) { e.preventDefault(); return showView(el.dataset.view); }
  if (el.dataset.filter) { filter = el.dataset.filter; return renderList(); }

  const key = el.closest('[data-key]')?.dataset.key;
  const book = key && findBook(key);

  switch (el.dataset.action) {
    case 'retry': return lastSearch && search(...lastSearch);
    case 'close': return $('#details').close();
    case 'details': return book && openDetails(book);
    case 'fav':
      if (store.favs[key]) delete store.favs[key];
      else store.favs[key] = strip(book);
      return refresh();
    case 'add':
      store.list[key] = { ...strip(book), status: 'want' };
      return refresh();
    case 'remove':
      delete store.list[key];
      return refresh();
  }
});

document.addEventListener('change', (e) => {
  if (e.target.dataset.action !== 'status') return;
  const key = e.target.closest('[data-key]').dataset.key;
  if (store.list[key]) { store.list[key].status = e.target.value; refresh(); }
});

// Broken cover URL: remove the image so the styled placeholder shows
document.addEventListener('error', (e) => { if (e.target.tagName === 'IMG') e.target.remove(); }, true);

// Close dialog on backdrop click; clear state when closed
$('#details').addEventListener('click', (e) => {
  const r = e.currentTarget.getBoundingClientRect();
  const outside = e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
  if (outside) e.currentTarget.close();
});
$('#details').addEventListener('close', () => { current = null; });

// ---------- Init ----------
updateCounts();