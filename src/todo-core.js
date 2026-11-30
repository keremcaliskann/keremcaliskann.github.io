export const STORAGE_KEY = 'todo_app_save_v2';
export const LEGACY_STORAGE_KEY = 'todo_app_save_v1';
export const DEFAULT_TITLE = 'Yapılacaklar';
export const SAVE_FORMAT = 'todo-save-v2';
export const SAVE_VERSION = 2;
export const COLUMNS = ['todo', 'in_progress', 'completed'];
export const DEFAULT_COLUMN_TITLES = {
  todo: 'Todo',
  in_progress: 'In Progress',
  completed: 'Completed'
};

export function generateId() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 't_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 9);
}

export function slugifyTitle(title) {
  const trMap = {
    'ç': 'c', 'Ç': 'c',
    'ğ': 'g', 'Ğ': 'g',
    'ı': 'i', 'I': 'i',
    'İ': 'i', 'i': 'i',
    'ö': 'o', 'Ö': 'o',
    'ş': 's', 'Ş': 's',
    'ü': 'u', 'Ü': 'u'
  };
  const slug = String(title || '')
    .replace(/[çÇğĞıIİiöÖşŞüÜ]/g, (ch) => trMap[ch] || ch)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return slug || 'yapilacaklar';
}

export function formatLocalDate(date) {
  const d = date instanceof Date ? date : new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function buildExportFilename(title, date) {
  return `${slugifyTitle(title)}-${formatLocalDate(date)}.json`;
}

export function normalizeStatus(item) {
  if (item && COLUMNS.includes(item.status)) {
    return item.status;
  }
  if (item && Boolean(item.completed)) {
    return 'completed';
  }
  return 'todo';
}

export function normalizeColumnTitles(rawTitles) {
  const result = { ...DEFAULT_COLUMN_TITLES };
  if (!rawTitles || typeof rawTitles !== 'object') {
    return result;
  }
  for (const col of COLUMNS) {
    if (typeof rawTitles[col] === 'string' && rawTitles[col].trim()) {
      result[col] = rawTitles[col].trim().slice(0, 40);
    }
  }
  return result;
}

export function normalizeTodoList(rawTodos) {
  const seenIds = new Set();
  const result = [];
  for (const item of rawTodos) {
    if (!item || typeof item !== 'object') continue;
    if (typeof item.text !== 'string') continue;
    const trimmedText = item.text.trim();
    if (!trimmedText) continue;

    let id = typeof item.id === 'string' && item.id.trim().length > 0
      ? item.id.trim()
      : generateId();
    while (seenIds.has(id)) {
      id = generateId();
    }
    seenIds.add(id);

    result.push({
      id,
      text: trimmedText,
      status: normalizeStatus(item)
    });
  }
  return result;
}

export function buildExportPayload(currentState, exportedAt) {
  return {
    format: SAVE_FORMAT,
    version: SAVE_VERSION,
    exportedAt: exportedAt || new Date().toISOString(),
    title: currentState.title || DEFAULT_TITLE,
    theme: currentState.theme === 'light' ? 'light' : 'dark',
    columnTitles: normalizeColumnTitles(currentState.columnTitles),
    todos: currentState.todos.map((t) => ({
      id: t.id,
      text: t.text,
      status: normalizeStatus(t)
    }))
  };
}

export function parseSaveData(raw) {
  let rawTodos = null;
  let title = null;
  let theme = null;
  let columnTitles = null;

  if (Array.isArray(raw)) {
    rawTodos = raw;
  } else if (raw && typeof raw === 'object' && Array.isArray(raw.todos)) {
    rawTodos = raw.todos;
    if (typeof raw.title === 'string' && raw.title.trim()) {
      title = raw.title.trim().slice(0, 80);
    }
    if (raw.theme === 'light' || raw.theme === 'dark') {
      theme = raw.theme;
    }
    if (raw.columnTitles && typeof raw.columnTitles === 'object') {
      columnTitles = normalizeColumnTitles(raw.columnTitles);
    }
  } else {
    return {
      ok: false,
      error: 'Geçersiz kayıt formatı. Görev listesi bulunamadı.'
    };
  }

  const todos = normalizeTodoList(rawTodos);
  if (rawTodos.length > 0 && todos.length === 0) {
    return {
      ok: false,
      error: 'Dosyada geçerli bir görev kaydı bulunamadı.'
    };
  }

  return {
    ok: true,
    data: { title, theme, columnTitles, todos }
  };
}

export function mergeTodos(existingTodos, importedTodos) {
  const existingIds = new Set(existingTodos.map((t) => t.id));
  const incomingNew = [];
  const updatesById = new Map();

  for (const item of importedTodos) {
    const normalized = {
      id: item.id,
      text: item.text,
      status: normalizeStatus(item)
    };
    if (existingIds.has(item.id)) {
      updatesById.set(item.id, normalized);
    } else {
      incomingNew.push(normalized);
    }
  }

  let updatedCount = 0;
  const updatedExisting = existingTodos.map((todo) => {
    if (updatesById.has(todo.id)) {
      updatedCount += 1;
      return updatesById.get(todo.id);
    }
    return todo;
  });

  return {
    merged: [...incomingNew, ...updatedExisting],
    addedCount: incomingNew.length,
    updatedCount
  };
}

export function moveTodoToColumn(todos, draggedId, targetStatus, beforeId) {
  if (!draggedId || !COLUMNS.includes(targetStatus)) return todos;
  if (beforeId === draggedId) return todos;

  const draggedIndex = todos.findIndex((t) => t.id === draggedId);
  if (draggedIndex === -1) return todos;

  const next = todos.slice();
  const [draggedItem] = next.splice(draggedIndex, 1);
  const updatedItem = { ...draggedItem, status: targetStatus };

  if (beforeId) {
    const beforeIndex = next.findIndex((t) => t.id === beforeId);
    if (beforeIndex !== -1) {
      next.splice(beforeIndex, 0, updatedItem);
      return next;
    }
  }

  let lastTargetIdx = -1;
  for (let i = 0; i < next.length; i += 1) {
    if (next[i].status === targetStatus) {
      lastTargetIdx = i;
    }
  }
  if (lastTargetIdx !== -1) {
    next.splice(lastTargetIdx + 1, 0, updatedItem);
  } else {
    next.push(updatedItem);
  }
  return next;
}

export function getColumnTodos(todos, status, searchQuery) {
  const query = String(searchQuery || '').trim().toLocaleLowerCase('tr-TR');
  return todos.filter((todo) => {
    if (todo.status !== status) return false;
    if (!query) return true;
    return todo.text.toLocaleLowerCase('tr-TR').includes(query);
  });
}
