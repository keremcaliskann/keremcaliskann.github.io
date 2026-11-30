import { initThemeAndNav, getSavedTheme, applyTheme } from './theme.js';
import {
  STORAGE_KEY,
  LEGACY_STORAGE_KEY,
  DEFAULT_TITLE,
  COLUMNS,
  DEFAULT_COLUMN_TITLES,
  generateId,
  buildExportFilename,
  buildExportPayload,
  parseSaveData,
  mergeTodos,
  moveTodoToColumn,
  getColumnTodos
} from './todo-core.js';

const state = {
  title: DEFAULT_TITLE,
  theme: 'dark',
  columnTitles: { ...DEFAULT_COLUMN_TITLES },
  searchQuery: '',
  todos: []
};

let editingTodoId = null;
let isEditingTitle = false;
let isCancellingTitle = false;
let editingColKey = null;
const isCancellingCol = { todo: false, in_progress: false, completed: false };
let pendingImport = null;
let storageAvailable = true;
let dragDepth = 0;
let activeDrag = null;

const els = {
  titleDisplayBtn: document.getElementById('titleDisplayBtn'),
  listTitleText: document.getElementById('listTitleText'),
  titleInput: document.getElementById('titleInput'),
  searchInput: document.getElementById('searchInput'),
  clearSearchBtn: document.getElementById('clearSearchBtn'),
  exportBtn: document.getElementById('exportBtn'),
  importBtn: document.getElementById('importBtn'),
  fileInput: document.getElementById('fileInput'),
  addForm: document.getElementById('addForm'),
  newTodoInput: document.getElementById('newTodoInput'),
  kanbanBoard: document.getElementById('kanbanBoard'),
  cols: {
    todo: document.getElementById('colTodo'),
    in_progress: document.getElementById('colInProgress'),
    completed: document.getElementById('colCompleted')
  },
  colTitleBtns: {
    todo: document.getElementById('colTitleBtnTodo'),
    in_progress: document.getElementById('colTitleBtnInProgress'),
    completed: document.getElementById('colTitleBtnCompleted')
  },
  colTitleTexts: {
    todo: document.getElementById('colTitleTextTodo'),
    in_progress: document.getElementById('colTitleTextInProgress'),
    completed: document.getElementById('colTitleTextCompleted')
  },
  colTitleInputs: {
    todo: document.getElementById('colTitleInputTodo'),
    in_progress: document.getElementById('colTitleInputInProgress'),
    completed: document.getElementById('colTitleInputCompleted')
  },
  colCounts: {
    todo: document.getElementById('colCountTodo'),
    in_progress: document.getElementById('colCountInProgress'),
    completed: document.getElementById('colCountCompleted')
  },
  cardContainers: {
    todo: document.getElementById('cardsTodo'),
    in_progress: document.getElementById('cardsInProgress'),
    completed: document.getElementById('cardsCompleted')
  },
  clearCompletedBtn: document.getElementById('clearCompletedBtn'),
  summaryCountText: document.getElementById('summaryCountText'),
  saveDot: document.getElementById('saveDot'),
  saveStatusText: document.getElementById('saveStatusText'),
  dropOverlay: document.getElementById('dropOverlay'),
  importModal: document.getElementById('importModal'),
  importModalDesc: document.getElementById('importModalDesc'),
  importModalMeta: document.getElementById('importModalMeta'),
  modalCancelBtn: document.getElementById('modalCancelBtn'),
  modalMergeBtn: document.getElementById('modalMergeBtn'),
  modalOverwriteBtn: document.getElementById('modalOverwriteBtn'),
  toastRegion: document.getElementById('toastRegion')
};

function syncThemeToStorage(theme) {
  const next = applyTheme(theme);
  state.theme = next;
  try {
    localStorage.setItem('workshop_theme', next);
  } catch (_) {
    // Ignore storage errors
  }
}

function saveToStorage() {
  state.theme = getSavedTheme();
  try {
    const payload = {
      title: state.title,
      theme: state.theme,
      columnTitles: state.columnTitles,
      todos: state.todos
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    storageAvailable = true;
  } catch (_) {
    storageAvailable = false;
  }
  updateStorageStatus();
}

function loadFromStorage() {
  let migratedFromLegacy = false;
  try {
    let rawStr = localStorage.getItem(STORAGE_KEY);
    if (!rawStr) {
      rawStr = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (rawStr) {
        migratedFromLegacy = true;
      }
    }
    if (rawStr) {
      const parsed = JSON.parse(rawStr);
      const validated = parseSaveData(parsed);
      if (validated.ok) {
        if (validated.data.title) {
          state.title = validated.data.title;
        }
        if (validated.data.columnTitles) {
          state.columnTitles = validated.data.columnTitles;
        }
        state.todos = validated.data.todos;
      }
    }
  } catch (_) {
    storageAvailable = false;
  }
  state.theme = getSavedTheme();
  if (migratedFromLegacy) {
    saveToStorage();
  } else {
    updateStorageStatus();
  }
}

function updateStorageStatus() {
  if (!els.saveDot || !els.saveStatusText) return;
  if (storageAvailable) {
    els.saveDot.classList.remove('is-offline');
    els.saveStatusText.textContent = 'Lokal hafıza aktif';
  } else {
    els.saveDot.classList.add('is-offline');
    els.saveStatusText.textContent = 'Tarayıcı kaydı kullanılamıyor';
  }
}

function showToast(message, type) {
  const toast = document.createElement('div');
  toast.className = type === 'error' ? 'todo-toast is-error' : 'todo-toast';
  toast.textContent = message;
  els.toastRegion.appendChild(toast);

  setTimeout(() => {
    toast.remove();
  }, 3200);
}

function createSvgIcon(paths, width = 14, height = 14) {
  const svgNS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(svgNS, 'svg');
  svg.setAttribute('width', String(width));
  svg.setAttribute('height', String(height));
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '2');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');

  for (const item of paths) {
    const node = document.createElementNS(svgNS, item.tag);
    for (const [key, val] of Object.entries(item.attrs)) {
      node.setAttribute(key, String(val));
    }
    svg.appendChild(node);
  }
  return svg;
}

function createEditIcon() {
  return createSvgIcon([
    { tag: 'path', attrs: { d: 'M12 20h9' } },
    { tag: 'path', attrs: { d: 'M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4Z' } }
  ]);
}

function createDeleteIcon() {
  return createSvgIcon([
    { tag: 'path', attrs: { d: 'M3 6h18' } },
    { tag: 'path', attrs: { d: 'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6' } },
    { tag: 'path', attrs: { d: 'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2' } }
  ]);
}

function renderHeaderAndFooter() {
  els.listTitleText.textContent = state.title;
  document.title = `${state.title} | Kanban Todo`;
  els.clearSearchBtn.hidden = state.searchQuery.length === 0;

  const counts = { todo: 0, in_progress: 0, completed: 0 };
  for (const t of state.todos) {
    if (counts[t.status] !== undefined) {
      counts[t.status] += 1;
    }
  }

  els.summaryCountText.textContent =
    `${counts.todo} yapılacak • ${counts.in_progress} devam ediyor • ${counts.completed} tamamlandı`;

  els.clearCompletedBtn.hidden = counts.completed === 0;
  els.clearCompletedBtn.disabled = counts.completed === 0;
}

function renderColumns() {
  const hasSearch = state.searchQuery.trim().length > 0;
  let focusEditInput = null;

  for (const col of COLUMNS) {
    els.colTitleTexts[col].textContent = state.columnTitles[col];

    const allInCol = state.todos.filter((t) => t.status === col);
    const visibleInCol = getColumnTodos(state.todos, col, state.searchQuery);
    els.colCounts[col].textContent = hasSearch
      ? `${visibleInCol.length}/${allInCol.length}`
      : String(allInCol.length);

    const container = els.cardContainers[col];
    container.textContent = '';

    if (visibleInCol.length === 0) {
      const emptyDiv = document.createElement('div');
      emptyDiv.className = 'col-empty';
      emptyDiv.textContent = hasSearch
        ? 'Eşleşen kart yok'
        : 'Kartları buraya sürükleyin';
      container.appendChild(emptyDiv);
      continue;
    }

    const fragment = document.createDocumentFragment();
    for (const todo of visibleInCol) {
      const card = document.createElement('div');
      card.className = 'kanban-card' + (todo.status === 'completed' ? ' is-completed' : '');
      card.dataset.id = todo.id;
      card.dataset.status = todo.status;

      card.addEventListener('pointerdown', (e) => startCardDrag(e, card, todo));

      const body = document.createElement('div');
      body.className = 'card-body';

      if (editingTodoId === todo.id) {
        const editInput = document.createElement('input');
        editInput.type = 'text';
        editInput.className = 'card-edit-input';
        editInput.value = todo.text;
        editInput.setAttribute('aria-label', 'Görevi düzenle');

        let isCancelling = false;
        let settled = false;

        const commit = () => {
          if (settled) return;
          settled = true;
          const trimmed = editInput.value.trim();
          if (trimmed) {
            updateTodoText(todo.id, trimmed);
          } else {
            editingTodoId = null;
            render();
          }
        };

        const cancel = () => {
          if (settled) return;
          settled = true;
          isCancelling = true;
          editingTodoId = null;
          render();
        };

        editInput.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          } else if (e.key === 'Escape') {
            e.preventDefault();
            cancel();
          }
        });

        editInput.addEventListener('blur', () => {
          if (isCancelling) return;
          commit();
        });

        body.appendChild(editInput);
        focusEditInput = editInput;
      } else {
        const textSpan = document.createElement('span');
        textSpan.className = 'card-text';
        textSpan.textContent = todo.text;
        textSpan.title = 'Düzenlemek için çift tıklayın';
        textSpan.addEventListener('dblclick', () => startTodoEdit(todo.id));
        body.appendChild(textSpan);
      }

      const actions = document.createElement('div');
      actions.className = 'card-actions';

      const editBtn = document.createElement('button');
      editBtn.type = 'button';
      editBtn.className = 'todo-icon-btn edit-btn';
      editBtn.setAttribute('aria-label', 'Görevi düzenle');
      editBtn.setAttribute('title', 'Düzenle');
      editBtn.appendChild(createEditIcon());
      editBtn.addEventListener('click', () => startTodoEdit(todo.id));

      const deleteBtn = document.createElement('button');
      deleteBtn.type = 'button';
      deleteBtn.className = 'todo-icon-btn delete-btn';
      deleteBtn.setAttribute('aria-label', 'Görevi sil');
      deleteBtn.setAttribute('title', 'Sil');
      deleteBtn.appendChild(createDeleteIcon());
      deleteBtn.addEventListener('click', () => deleteTodo(todo.id));

      actions.appendChild(editBtn);
      actions.appendChild(deleteBtn);

      card.appendChild(body);
      card.appendChild(actions);
      fragment.appendChild(card);
    }

    container.appendChild(fragment);
  }

  if (focusEditInput) {
    focusEditInput.focus();
    focusEditInput.setSelectionRange(focusEditInput.value.length, focusEditInput.value.length);
  }
}

function render() {
  renderHeaderAndFooter();
  renderColumns();
}

function addTodo(rawText) {
  const text = String(rawText || '').trim();
  if (!text) return false;
  state.todos.unshift({
    id: generateId(),
    text,
    status: 'todo'
  });
  saveToStorage();
  render();
  return true;
}

function startTodoEdit(id) {
  editingTodoId = id;
  render();
}

function updateTodoText(id, newText) {
  const trimmed = String(newText || '').trim();
  const target = state.todos.find((t) => t.id === id);
  editingTodoId = null;
  if (target && trimmed) {
    target.text = trimmed;
    saveToStorage();
  }
  render();
}

function deleteTodo(id) {
  const next = state.todos.filter((t) => t.id !== id);
  if (next.length === state.todos.length) return;
  state.todos = next;
  if (editingTodoId === id) {
    editingTodoId = null;
  }
  saveToStorage();
  render();
}

function clearCompleted() {
  const before = state.todos.length;
  state.todos = state.todos.filter((t) => t.status !== 'completed');
  if (state.todos.length === before) return;
  saveToStorage();
  render();
}

function openTitleEditor() {
  if (isEditingTitle) return;
  isEditingTitle = true;
  isCancellingTitle = false;
  els.titleInput.value = state.title;
  els.titleDisplayBtn.hidden = true;
  els.titleInput.hidden = false;
  els.titleInput.focus();
  els.titleInput.select();
}

function closeTitleEditor(commit) {
  if (!isEditingTitle) return;
  isEditingTitle = false;
  if (commit) {
    state.title = els.titleInput.value.trim().slice(0, 80) || DEFAULT_TITLE;
    saveToStorage();
    renderHeaderAndFooter();
  }
  els.titleInput.hidden = true;
  els.titleDisplayBtn.hidden = false;
}

function openColumnTitleEditor(col) {
  if (editingColKey && editingColKey !== col) {
    closeColumnTitleEditor(editingColKey, true);
  }
  editingColKey = col;
  isCancellingCol[col] = false;
  const input = els.colTitleInputs[col];
  const btn = els.colTitleBtns[col];
  input.value = state.columnTitles[col];
  btn.hidden = true;
  input.hidden = false;
  input.focus();
  input.select();
}

function closeColumnTitleEditor(col, commit) {
  if (editingColKey !== col) return;
  editingColKey = null;
  const input = els.colTitleInputs[col];
  const btn = els.colTitleBtns[col];
  if (commit) {
    const next = input.value.trim().slice(0, 40) || DEFAULT_COLUMN_TITLES[col];
    state.columnTitles[col] = next;
    els.colTitleTexts[col].textContent = next;
    saveToStorage();
  }
  input.hidden = true;
  btn.hidden = false;
}

function exportToJsonFile() {
  state.theme = getSavedTheme();
  const payload = buildExportPayload(state);
  const jsonText = JSON.stringify(payload, null, 2);
  const filename = buildExportFilename(state.title);

  const blob = new Blob([jsonText], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);

  showToast(`Kayıt indirildi: ${filename}`);
}

function applyOverwriteImport(imported) {
  state.todos = imported.todos.map((t) => ({ ...t }));
  if (imported.title) {
    state.title = imported.title;
  }
  if (imported.theme) {
    syncThemeToStorage(imported.theme);
  }
  if (imported.columnTitles) {
    state.columnTitles = { ...imported.columnTitles };
  }
  state.searchQuery = '';
  els.searchInput.value = '';
  editingTodoId = null;
  saveToStorage();
  render();
}

function applyMergeImport(imported) {
  const { merged, addedCount, updatedCount } = mergeTodos(state.todos, imported.todos);
  state.todos = merged;
  editingTodoId = null;
  saveToStorage();
  render();
  return { addedCount, updatedCount };
}

function openImportModal(imported) {
  pendingImport = imported;
  els.importModalDesc.textContent =
    `Mevcut panonuzda ${state.todos.length} görev var. ` +
    `Yüklenen dosyada ${imported.todos.length} görev bulunuyor.`;

  if (imported.title) {
    els.importModalMeta.textContent = `Dosya pano başlığı: ${imported.title}`;
    els.importModalMeta.hidden = false;
  } else {
    els.importModalMeta.hidden = true;
  }

  els.importModal.hidden = false;
  els.modalOverwriteBtn.focus();
}

function closeImportModal() {
  pendingImport = null;
  els.importModal.hidden = true;
}

function processImportedObject(raw) {
  const parsed = parseSaveData(raw);
  if (!parsed.ok) {
    showToast(parsed.error, 'error');
    return;
  }

  const imported = parsed.data;
  if (state.todos.length === 0) {
    applyOverwriteImport(imported);
    showToast(`${imported.todos.length} görev yüklendi.`);
  } else {
    openImportModal(imported);
  }
}

function readFileAsText(file) {
  if (typeof file.text === 'function') {
    return file.text();
  }
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Dosya okunamadı'));
    reader.readAsText(file, 'utf-8');
  });
}

async function handleFileUpload(file) {
  if (!file) return;
  if (file.size > 10 * 1024 * 1024) {
    showToast('Dosya boyutu çok büyük (maksimum 10 MB).', 'error');
    return;
  }
  try {
    const text = await readFileAsText(file);
    const raw = JSON.parse(text);
    processImportedObject(raw);
  } catch (_) {
    showToast('Geçersiz JSON dosyası. Kayıt okunamadı.', 'error');
  }
}

function findTargetColumn(clientX) {
  let bestCol = null;
  let bestDist = Infinity;
  for (const status of COLUMNS) {
    const colEl = els.cols[status];
    const rect = colEl.getBoundingClientRect();
    if (clientX >= rect.left && clientX <= rect.right) {
      return status;
    }
    const center = rect.left + rect.width / 2;
    const dist = Math.abs(clientX - center);
    if (dist < bestDist) {
      bestDist = dist;
      bestCol = status;
    }
  }
  return bestCol || 'todo';
}

function clearColumnHighlights() {
  for (const status of COLUMNS) {
    els.cols[status].classList.remove('is-drop-target');
  }
}

function startCardDrag(e, cardEl, todo) {
  if (editingTodoId === todo.id) return;
  if (e.target && e.target.closest && e.target.closest('button, input')) return;
  if (e.pointerType === 'mouse' && e.button !== 0) return;

  const drag = {
    pointerId: e.pointerId,
    todoId: todo.id,
    todoText: todo.text,
    cardEl,
    startX: e.clientX,
    startY: e.clientY,
    hasMoved: false,
    offsetX: 0,
    offsetY: 0,
    ghostEl: null,
    placeholderEl: null,
    targetStatus: todo.status,
    beforeId: null
  };
  activeDrag = drag;

  const updateDropPosition = (clientX, clientY) => {
    if (drag.ghostEl) {
      drag.ghostEl.style.left = `${clientX - drag.offsetX}px`;
      drag.ghostEl.style.top = `${clientY - drag.offsetY}px`;
    }

    if (els.kanbanBoard.scrollWidth > els.kanbanBoard.clientWidth) {
      const boardRect = els.kanbanBoard.getBoundingClientRect();
      if (clientX < boardRect.left + 40) {
        els.kanbanBoard.scrollLeft -= 14;
      } else if (clientX > boardRect.right - 40) {
        els.kanbanBoard.scrollLeft += 14;
      }
    }

    const targetStatus = findTargetColumn(clientX);
    clearColumnHighlights();
    els.cols[targetStatus].classList.add('is-drop-target');

    for (const colStatus of COLUMNS) {
      const hints = els.cardContainers[colStatus].querySelectorAll('.col-empty');
      for (const hint of hints) {
        hint.hidden = colStatus === targetStatus;
      }
    }

    const container = els.cardContainers[targetStatus];
    const visibleCards = Array.from(container.querySelectorAll('.kanban-card'))
      .filter((el) => el !== drag.cardEl && !el.classList.contains('drag-ghost'));

    let beforeEl = null;
    for (const candidate of visibleCards) {
      const rect = candidate.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      if (clientY < midY) {
        beforeEl = candidate;
        break;
      }
    }

    drag.targetStatus = targetStatus;
    drag.beforeId = beforeEl ? beforeEl.dataset.id : null;

    if (beforeEl) {
      container.insertBefore(drag.placeholderEl, beforeEl);
    } else {
      container.appendChild(drag.placeholderEl);
    }
  };

  const onPointerMove = (moveEvent) => {
    if (!activeDrag || activeDrag !== drag) return;
    if (moveEvent.pointerId !== undefined && moveEvent.pointerId !== drag.pointerId) return;

    const dx = moveEvent.clientX - drag.startX;
    const dy = moveEvent.clientY - drag.startY;

    if (!drag.hasMoved) {
      if (Math.hypot(dx, dy) < 5) return;
      drag.hasMoved = true;

      try {
        cardEl.setPointerCapture(drag.pointerId);
      } catch (_) {
        // Ignore synthetic events
      }

      const rect = cardEl.getBoundingClientRect();
      drag.offsetX = drag.startX - rect.left;
      drag.offsetY = drag.startY - rect.top;

      const ghost = document.createElement('div');
      ghost.className = 'kanban-card drag-ghost' + (todo.status === 'completed' ? ' is-completed' : '');
      ghost.style.width = `${rect.width}px`;
      ghost.style.height = `${rect.height}px`;
      const ghostBody = document.createElement('div');
      ghostBody.className = 'card-body';
      const ghostText = document.createElement('span');
      ghostText.className = 'card-text';
      ghostText.textContent = drag.todoText;
      ghostBody.appendChild(ghostText);
      ghost.appendChild(ghostBody);
      document.body.appendChild(ghost);
      drag.ghostEl = ghost;

      const placeholder = document.createElement('div');
      placeholder.className = 'card-drop-placeholder';
      placeholder.style.height = `${rect.height}px`;
      drag.placeholderEl = placeholder;

      if (cardEl.parentNode) {
        cardEl.parentNode.insertBefore(placeholder, cardEl);
      }
      cardEl.style.display = 'none';
      cardEl.classList.add('is-drag-source');
      document.body.classList.add('is-reordering');
    }

    updateDropPosition(moveEvent.clientX, moveEvent.clientY);
  };

  const finishDrag = (endEvent, shouldCommit) => {
    if (!activeDrag || activeDrag !== drag) return;
    if (endEvent && endEvent.pointerId !== undefined && endEvent.pointerId !== drag.pointerId) {
      return;
    }

    document.removeEventListener('pointermove', onPointerMove);
    document.removeEventListener('pointerup', onPointerUp);
    document.removeEventListener('pointercancel', onPointerCancel);
    window.removeEventListener('blur', onWindowBlur);

    try {
      cardEl.releasePointerCapture(drag.pointerId);
    } catch (_) {
      // Ignore release errors
    }

    if (drag.hasMoved) {
      if (drag.ghostEl) drag.ghostEl.remove();
      if (drag.placeholderEl) drag.placeholderEl.remove();
      cardEl.style.display = '';
      cardEl.classList.remove('is-drag-source');
      document.body.classList.remove('is-reordering');
      clearColumnHighlights();

      const nextTodos = shouldCommit
        ? moveTodoToColumn(state.todos, drag.todoId, drag.targetStatus, drag.beforeId)
        : state.todos;

      activeDrag = null;
      if (shouldCommit) {
        const changed =
          nextTodos.length !== state.todos.length ||
          nextTodos.some((item, idx) =>
            item.id !== state.todos[idx].id || item.status !== state.todos[idx].status
          );
        if (changed) {
          state.todos = nextTodos;
          saveToStorage();
        }
      }
      render();
    } else {
      activeDrag = null;
    }
  };

  const onPointerUp = (upEvent) => finishDrag(upEvent, true);
  const onPointerCancel = (cancelEvent) => finishDrag(cancelEvent, false);
  const onWindowBlur = () => finishDrag(null, false);

  document.addEventListener('pointermove', onPointerMove);
  document.addEventListener('pointerup', onPointerUp);
  document.addEventListener('pointercancel', onPointerCancel);
  window.addEventListener('blur', onWindowBlur);
}

function hasDraggedFiles(e) {
  const types = e.dataTransfer && e.dataTransfer.types;
  return types ? Array.from(types).includes('Files') : false;
}

function hideDropOverlay() {
  dragDepth = 0;
  els.dropOverlay.hidden = true;
  els.dropOverlay.setAttribute('aria-hidden', 'true');
}

function bindEvents() {
  els.titleDisplayBtn.addEventListener('click', openTitleEditor);
  els.titleInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      closeTitleEditor(true);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      isCancellingTitle = true;
      closeTitleEditor(false);
    }
  });
  els.titleInput.addEventListener('blur', () => {
    if (isCancellingTitle) {
      isCancellingTitle = false;
      return;
    }
    closeTitleEditor(true);
  });

  for (const col of COLUMNS) {
    const btn = els.colTitleBtns[col];
    const input = els.colTitleInputs[col];

    btn.addEventListener('click', () => openColumnTitleEditor(col));
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        closeColumnTitleEditor(col, true);
      } else if (e.key === 'Escape') {
        e.preventDefault();
        isCancellingCol[col] = true;
        closeColumnTitleEditor(col, false);
      }
    });
    input.addEventListener('blur', () => {
      if (isCancellingCol[col]) {
        isCancellingCol[col] = false;
        return;
      }
      closeColumnTitleEditor(col, true);
    });
  }

  els.exportBtn.addEventListener('click', exportToJsonFile);
  els.importBtn.addEventListener('click', () => els.fileInput.click());
  els.fileInput.addEventListener('change', () => {
    const file = els.fileInput.files && els.fileInput.files[0];
    els.fileInput.value = '';
    if (file) {
      handleFileUpload(file);
    }
  });

  els.addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (addTodo(els.newTodoInput.value)) {
      els.newTodoInput.value = '';
    }
    els.newTodoInput.focus();
  });

  els.searchInput.addEventListener('input', () => {
    state.searchQuery = els.searchInput.value;
    render();
  });
  els.clearSearchBtn.addEventListener('click', () => {
    state.searchQuery = '';
    els.searchInput.value = '';
    render();
    els.searchInput.focus();
  });

  els.clearCompletedBtn.addEventListener('click', clearCompleted);

  els.modalCancelBtn.addEventListener('click', closeImportModal);
  els.modalOverwriteBtn.addEventListener('click', () => {
    if (!pendingImport) return;
    const count = pendingImport.todos.length;
    applyOverwriteImport(pendingImport);
    closeImportModal();
    showToast(`Pano dosyadaki ${count} görevle değiştirildi.`);
  });
  els.modalMergeBtn.addEventListener('click', () => {
    if (!pendingImport) return;
    const { addedCount, updatedCount } = applyMergeImport(pendingImport);
    closeImportModal();
    showToast(`Birleştirildi: ${addedCount} yeni eklendi, ${updatedCount} güncellendi.`);
  });
  els.importModal.addEventListener('click', (e) => {
    if (e.target === els.importModal) {
      closeImportModal();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && !els.importModal.hidden) {
      closeImportModal();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      exportToJsonFile();
    }
  });

  window.addEventListener('dragenter', (e) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    dragDepth += 1;
    els.dropOverlay.hidden = false;
    els.dropOverlay.setAttribute('aria-hidden', 'false');
  });
  window.addEventListener('dragover', (e) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    if (e.dataTransfer) {
      e.dataTransfer.dropEffect = 'copy';
    }
    els.dropOverlay.hidden = false;
    els.dropOverlay.setAttribute('aria-hidden', 'false');
  });
  window.addEventListener('dragleave', (e) => {
    if (!hasDraggedFiles(e)) return;
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) {
      hideDropOverlay();
    }
  });
  window.addEventListener('drop', (e) => {
    if (!hasDraggedFiles(e)) return;
    e.preventDefault();
    hideDropOverlay();
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) {
      handleFileUpload(file);
    }
  });
  window.addEventListener('dragend', hideDropOverlay);
  window.addEventListener('blur', hideDropOverlay);
}

document.addEventListener('DOMContentLoaded', () => {
  initThemeAndNav();
  loadFromStorage();
  bindEvents();
  render();
});
