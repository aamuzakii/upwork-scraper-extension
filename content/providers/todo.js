// To-do list served from Supabase (public.todo, created by sql/todo.sql).
//
// Shows every open to-do as one list with tick boxes, as a reminder of what is
// waiting while you scroll. Ticking sets done_at; unticking clears it again, and
// a ticked one is gone the next time the list loads. To-dos are added in the
// Supabase table editor, not here.
//
// Like the Anki provider, next() never throws: a failure becomes a card that
// says what is wrong.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  const MAX_OPEN = 100; // plenty for one list, and it bounds the download

  // Ticks still being saved. Loading the list waits for them, or it would show a
  // to-do that was just ticked off.
  let pendingWrites = Promise.resolve();

  async function request(options) {
    const response = await globalThis.productivityOverlaySupabase.request("todo", options);
    if (!response.ok) {
      // 404 = PostgREST's "no such table": the SQL has not been run yet.
      throw new Error(
        response.status === 404
          ? "Table public.todo is missing — run sql/todo.sql in Supabase"
          : `Supabase returned ${response.status}`
      );
    }
    return response.data;
  }

  async function nextTodo() {
    await pendingWrites;
    let open;
    try {
      open = await request({
        params: {
          select: "id,title,notes",
          done_at: "is.null",
          order: "id.asc",
          limit: String(MAX_OPEN),
        },
      });
    } catch (error) {
      console.warn("[todo] list unavailable:", error.message);
      return {
        prompt: "To-do list unavailable",
        detail: error.message,
        meta: "To-do · error",
        empty: true,
        upfront: true,
      };
    }

    if (open.length === 0) {
      return {
        prompt: "Nothing to do",
        detail: "Add rows to the todo table in Supabase.",
        meta: "To-do · all done",
        empty: true,
        upfront: true,
      };
    }

    return {
      items: open.map(({ id, title, notes }) => ({ id, label: title, note: notes })),
      meta: "To-do",
    };
  }

  // Throws if the tick could not be saved, so the overlay can put the box back.
  async function toggle(id, done) {
    const write = request({
      method: "PATCH",
      params: { id: `eq.${id}` },
      body: { done_at: done ? new Date().toISOString() : null },
    });
    pendingWrites = Promise.allSettled([pendingWrites, write]);
    await write;
  }

  overlay.registerProvider({
    id: "todo",
    title: "To-do",
    next: nextTodo,
    toggle,
  });
})();
