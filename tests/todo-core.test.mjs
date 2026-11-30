import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_COLUMN_TITLES,
  slugifyTitle,
  buildExportFilename,
  buildExportPayload,
  parseSaveData,
  mergeTodos,
  moveTodoToColumn,
  getColumnTodos
} from '../src/todo-core.js';

describe('todo-core domain logic', () => {
  it('slugifies Turkish titles and formats export filenames', () => {
    const date = new Date(2026, 10, 30);
    assert.equal(slugifyTitle('İş & Özel!'), 'is-ozel');
    assert.equal(buildExportFilename('İş & Özel!', date), 'is-ozel-2026-11-30.json');
    assert.equal(buildExportFilename('   !!!   ', date), 'yapilacaklar-2026-11-30.json');
  });

  it('migrates v1 completed boolean items and parses v2 save payloads', () => {
    const v1 = parseSaveData({
      title: 'Eski Liste',
      theme: 'dark',
      todos: [
        { id: '1', text: 'Aktif iş', completed: false },
        { id: '2', text: 'Biten iş', completed: true }
      ]
    });
    assert.equal(v1.ok, true);
    assert.deepEqual(v1.data.todos, [
      { id: '1', text: 'Aktif iş', status: 'todo' },
      { id: '2', text: 'Biten iş', status: 'completed' }
    ]);

    const v2 = parseSaveData({
      format: 'todo-save-v2',
      version: 2,
      title: 'Sprint',
      columnTitles: { todo: 'Backlog', in_progress: 'Doing', completed: 'Done' },
      todos: [{ id: 'a', text: 'Kart', status: 'in_progress' }]
    });
    assert.equal(v2.ok, true);
    assert.deepEqual(v2.data.columnTitles, {
      todo: 'Backlog',
      in_progress: 'Doing',
      completed: 'Done'
    });
    assert.equal(v2.data.todos[0].status, 'in_progress');
  });

  it('rejects invalid payloads and filters blank items', () => {
    assert.equal(parseSaveData({ foo: 'bar' }).ok, false);
    assert.equal(parseSaveData([{ foo: 1 }]).ok, false);

    const rawArray = parseSaveData([
      { text: '   ', completed: true },
      { text: 'Geçerli görev', completed: true }
    ]);
    assert.equal(rawArray.ok, true);
    assert.equal(rawArray.data.todos.length, 1);
    assert.equal(rawArray.data.todos[0].status, 'completed');
  });

  it('moves cards across columns and preserves hidden items when filtered', () => {
    const todos = [
      { id: '1', text: 'Todo A', status: 'todo' },
      { id: '2', text: 'Hidden B', status: 'in_progress' },
      { id: '3', text: 'InProg C', status: 'in_progress' },
      { id: '4', text: 'Done D', status: 'completed' }
    ];

    const movedBefore = moveTodoToColumn(todos, '1', 'in_progress', '3');
    assert.deepEqual(
      movedBefore.map((t) => ({ id: t.id, status: t.status })),
      [
        { id: '2', status: 'in_progress' },
        { id: '1', status: 'in_progress' },
        { id: '3', status: 'in_progress' },
        { id: '4', status: 'completed' }
      ]
    );

    const movedEnd = moveTodoToColumn(movedBefore, '2', 'in_progress', null);
    assert.deepEqual(movedEnd.map((t) => t.id), ['1', '3', '2', '4']);
  });

  it('merges imported todos without duplicating matching IDs', () => {
    const existing = [
      { id: '1', text: 'Eski 1', status: 'todo' },
      { id: '2', text: 'Eski 2', status: 'completed' }
    ];
    const imported = [
      { id: '3', text: 'Yeni 3', status: 'in_progress' },
      { id: '1', text: 'Güncel 1', status: 'in_progress' }
    ];

    const { merged, addedCount, updatedCount } = mergeTodos(existing, imported);
    assert.equal(addedCount, 1);
    assert.equal(updatedCount, 1);
    assert.deepEqual(merged, [
      { id: '3', text: 'Yeni 3', status: 'in_progress' },
      { id: '1', text: 'Güncel 1', status: 'in_progress' },
      { id: '2', text: 'Eski 2', status: 'completed' }
    ]);
  });

  it('filters column todos using Turkish case-insensitive search', () => {
    const todos = [
      { id: '1', text: 'İlaç al', status: 'todo' },
      { id: '2', text: 'Işık kapat', status: 'todo' },
      { id: '3', text: 'Kod yaz', status: 'in_progress' }
    ];

    assert.deepEqual(getColumnTodos(todos, 'todo', 'ilaç').map((t) => t.id), ['1']);
    assert.deepEqual(getColumnTodos(todos, 'todo', 'ışık').map((t) => t.id), ['2']);
  });

  it('builds valid v2 export payload', () => {
    const payload = buildExportPayload({
      title: 'Test Pano',
      theme: 'light',
      columnTitles: DEFAULT_COLUMN_TITLES,
      todos: [{ id: 'x', text: 'İş', status: 'in_progress' }]
    }, '2026-11-30T10:00:00.000Z');

    assert.equal(payload.format, 'todo-save-v2');
    assert.equal(payload.version, 2);
    assert.equal(payload.theme, 'light');
    assert.equal(payload.todos[0].status, 'in_progress');
  });
});
