// To-do list served from Supabase (public.todo, created by sql/todo.sql).
//
// Shows one open to-do at a time, as a reminder of what is waiting while you
// scroll. "Done" ticks it off in the table; "Later" only moves on to another.
// To-dos are added in the Supabase table editor, not here.
//
// Like the Anki provider, next() never throws: a failure becomes a card that
// says what is wrong.

(() => {
  const overlay = globalThis.productivityOverlay;
  if (!overlay) return;

  // Keep in sync with config/supabase.js; content scripts load as classics and
  // cannot import.
  const SUPABASE_URL = "https://gxilidqhjdtnsnvuxjse.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_brZJLfUERmGBgXyyrL_tzQ_XqBbtnMj";

  const MAX_OPEN = 100; // plenty for one list, and it bounds the download

  let lastShownId = null;
  // Ticked off on this page. The overlay asks for the next card before the write
  // has landed, so the table may still list these as open.
  const doneIds = new Set();

  async function request(params, options = {}) {
    const url = new URL("/rest/v1/todo", SUPABASE_URL);
    for (const [key, value] of Object.entries(params)) {
      url.searchParams.set(key, value);
    }
    const response = await fetch(url, {
      ...options,
      headers: {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: `Bearer ${SUPABASE_PUBLISHABLE_KEY}`,
        ...options.headers,
      },
    });
    if (!response.ok) {
      // 404 = PostgREST's "no such table": the SQL has not been run yet.
      throw new Error(
        response.status === 404
          ? "Table public.todo is missing — run sql/todo.sql in Supabase"
          : `Supabase returned ${response.status}`
      );
    }
    return response;
  }

  async function nextTodo() {
    let open;
    try {
      const response = await request({
        select: "id,title,notes",
        done_at: "is.null",
        order: "id.asc",
        limit: String(MAX_OPEN),
      });
      open = (await response.json()).filter((todo) => !doneIds.has(todo.id));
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

    // Random, so every page load does not nag about the same one; and never the
    // one just shown, unless it is the only one left.
    const others = open.filter((todo) => todo.id !== lastShownId);
    const pool = others.length > 0 ? others : open;
    const todo = pool[Math.floor(Math.random() * pool.length)];
    lastShownId = todo.id;

    return {
      prompt: todo.title,
      detail: todo.notes ?? "",
      meta: `To-do · ${open.length} open`,
      upfront: true,
      grades: [
        { id: "later", label: "Later", tone: "ok" },
        { id: "done", label: "Done", tone: "good" },
      ],
      todoId: todo.id,
    };
  }

  async function grade(gradeId, card) {
    if (gradeId !== "done" || card?.todoId == null) return;
    doneIds.add(card.todoId);
    try {
      await request(
        { id: `eq.${card.todoId}` },
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Prefer: "return=minimal",
          },
          body: JSON.stringify({ done_at: new Date().toISOString() }),
        }
      );
    } catch (error) {
      doneIds.delete(card.todoId); // still open, so let it come up again
      console.warn("[todo] could not tick off:", error.message);
    }
  }

  overlay.registerProvider({
    id: "todo",
    title: "To-do",
    next: nextTodo,
    grade,
  });
})();
