// To-do list served from Supabase (public.todo, created by sql/todo.sql).
//
// Shows every open to-do as one list with tick boxes, as a reminder of what is
// waiting while you scroll. Ticking sets done_at; unticking clears it again, and
// a ticked one is gone the next time the list loads. The overlay's "+ To-do"
// button adds one through add() (needs sql/todo-add.sql).
//
// Like the Anki provider, next() never throws: a failure becomes a card that
// says what is wrong.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  const MAX_LENGTH = { title: 200, notes: 2000 }; // as in sql/todo-add.sql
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
        detail: "Add something with the + To-do button.",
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

  // Throws an Error whose message can be shown.
  async function add({ title, notes }) {
    // Refuse rather than cut, so the end of a paste is not lost unnoticed.
    for (const [name, text] of Object.entries({ title, notes })) {
      if (text.length > MAX_LENGTH[name]) {
        throw new Error(
          `The ${name} is too long: ${text.length} of ${MAX_LENGTH[name]} characters.`
        );
      }
    }
    const response = await globalThis.productivityOverlaySupabase.request("todo", {
      method: "POST",
      body: { title, notes: notes || null },
    });
    if (response.ok) return;
    console.warn("[todo] add failed:", response.status, response.data);
    throw new Error(
      response.status === 401 || response.status === 403
        ? "Supabase does not allow adding to-dos yet — run sql/todo-add.sql."
        : `Could not save the to-do (Supabase returned ${response.status}).`
    );
  }

  overlay.registerProvider({
    id: "todo",
    title: "To-do",
    next: nextTodo,
    toggle,
    add: {
      label: "+ To-do",
      heading: "Add a to-do",
      fields: [
        { name: "title", label: "To-do", required: true },
        { name: "notes", label: "Notes or link (optional)", multiline: true },
      ],
      save: add,
    },
  });
})();
