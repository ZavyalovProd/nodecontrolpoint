// views/index.js
// Клиентский JS: работа с REST API + фильтры, inline-редактирование, анимации

const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => document.querySelectorAll(sel);

const form      = $('#todo-form');
const input     = $('#todo-title');
const list      = $('#todo-list');
const errorEl   = $('#error-message');
const counterEl = $('#counter');
const remainEl  = $('#remaining');
const footerEl  = $('#footer');
const clearBtn  = $('#clear-done');

let todos = window.__INITIAL_TODOS__ || [];
let currentFilter = 'all';

// ── API ──

async function api(url, opts = {}) {
  try {
    const res = await fetch(url, {
      ...opts,
      headers: { 'Content-Type': 'application/json', ...opts.headers },
    });
    return await res.json();
  } catch (err) {
    showError('Ошибка сети');
    return null;
  }
}

const apiGet    = ()         => api('/todos');
const apiCreate = (title)    => api('/todos', { method: 'POST', body: JSON.stringify({ title }) });
const apiUpdate = (id, data) => api(`/todos/${id}`, { method: 'PUT', body: JSON.stringify(data) });
const apiDelete = (id)       => api(`/todos/${id}`, { method: 'DELETE' });

// ── Helpers ──

function showError(msg) {
  errorEl.textContent = msg;
  setTimeout(() => { errorEl.textContent = ''; }, 3000);
}

function pluralize(n) {
  const mod = n % 10;
  const mod100 = n % 100;
  if (mod === 1 && mod100 !== 11) return 'задача';
  if (mod >= 2 && mod <= 4 && (mod100 < 12 || mod100 > 14)) return 'задачи';
  return 'задач';
}

function updateCounts() {
  const total = todos.length;
  const active = todos.filter(t => !t.completed).length;
  const done = total - active;

  counterEl.textContent = `${total} ${pluralize(total)}`;
  remainEl.textContent = `${active} ${active === 1 ? 'осталась' : 'осталось'}`;
  footerEl.style.display = total > 0 ? 'flex' : 'none';
  clearBtn.style.display = done > 0 ? 'inline-flex' : 'none';
}

// ── Filters ──

$$('.filter').forEach(btn => {
  btn.addEventListener('click', () => {
    $$('.filter').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    currentFilter = btn.dataset.filter;
    renderTodos();
  });
});

function getFiltered() {
  if (currentFilter === 'active') return todos.filter(t => !t.completed);
  if (currentFilter === 'done')   return todos.filter(t => t.completed);
  return todos;
}

// ── Icons ──

const iconEdit = `<svg viewBox="0 0 16 16" fill="none"><path d="M11.5 2.5l2 2M2 14l1-4L11.5 1.5l2 2L5 12l-4 1z" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const iconTrash = `<svg viewBox="0 0 16 16" fill="none"><path d="M3 4h10M6 4V3a1 1 0 011-1h2a1 1 0 011 1v1M5 4v9a1 1 0 001 1h4a1 1 0 001-1V4" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

// ── Render ──

function renderTodos() {
  list.innerHTML = '';
  const filtered = getFiltered();

  filtered.forEach((todo, i) => {
    const li = document.createElement('li');
    li.className = `todo-item${todo.completed ? ' completed' : ''}`;
    li.style.animationDelay = `${i * 0.04}s`;

    // Checkbox
    const checkbox = document.createElement('input');
    checkbox.type = 'checkbox';
    checkbox.checked = todo.completed;
    checkbox.className = 'todo-checkbox';
    checkbox.addEventListener('change', async () => {
      const result = await apiUpdate(todo.id, { completed: checkbox.checked });
      if (result) {
        todo.completed = result.completed;
        renderTodos();
      }
    });

    // Title
    const title = document.createElement('span');
    title.textContent = todo.title;
    title.className = 'todo-title';

    // Actions container
    const actions = document.createElement('div');
    actions.className = 'actions';

    // Edit
    const editBtn = document.createElement('button');
    editBtn.className = 'todo-edit';
    editBtn.innerHTML = iconEdit;
    editBtn.title = 'Редактировать';
    editBtn.addEventListener('click', () => startInlineEdit(li, todo));

    // Delete
    const delBtn = document.createElement('button');
    delBtn.className = 'todo-delete';
    delBtn.innerHTML = iconTrash;
    delBtn.title = 'Удалить';
    delBtn.addEventListener('click', async () => {
      li.classList.add('removing');
      li.addEventListener('animationend', async () => {
        await apiDelete(todo.id);
        todos = todos.filter(t => t.id !== todo.id);
        renderTodos();
      }, { once: true });
    });

    actions.appendChild(editBtn);
    actions.appendChild(delBtn);

    li.appendChild(checkbox);
    li.appendChild(title);
    li.appendChild(actions);
    list.appendChild(li);
  });

  updateCounts();
}

// ── Inline Edit ──

function startInlineEdit(li, todo) {
  const titleEl = li.querySelector('.todo-title');
  if (!titleEl || li.querySelector('.todo-title-input')) return;

  const inp = document.createElement('input');
  inp.type = 'text';
  inp.className = 'todo-title-input';
  inp.value = todo.title;

  titleEl.replaceWith(inp);
  inp.focus();
  inp.select();

  async function save() {
    const newTitle = inp.value.trim();
    if (newTitle && newTitle !== todo.title) {
      const result = await apiUpdate(todo.id, { title: newTitle });
      if (result) todo.title = result.title;
    }
    renderTodos();
  }

  inp.addEventListener('blur', save, { once: true });
  inp.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') { e.preventDefault(); inp.blur(); }
    if (e.key === 'Escape') { inp.value = todo.title; inp.blur(); }
  });
}

// ── Add Todo ──

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const title = input.value.trim();
  if (!title) return;

  const result = await apiCreate(title);
  if (!result) return;

  if (result.error) {
    showError(result.error);
    return;
  }

  errorEl.textContent = '';
  todos.push(result);
  input.value = '';

  // Переключаемся на «все» если были на «готовые»
  if (currentFilter === 'done') {
    currentFilter = 'all';
    $$('.filter').forEach(b => b.classList.remove('active'));
    $('.filter[data-filter="all"]').classList.add('active');
  }

  renderTodos();
});

// ── Clear Done ──

clearBtn.addEventListener('click', async () => {
  const done = todos.filter(t => t.completed);
  await Promise.all(done.map(t => apiDelete(t.id)));
  todos = todos.filter(t => !t.completed);
  renderTodos();
});

// ── Init ──

renderTodos();