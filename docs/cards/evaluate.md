# Evaluating marked flashcards

The user presses **?** on a card they do not understand at all. That sets
`need_evaluate`, and the card stays hidden until it has been dealt with. Read
`common.md` first; its rules for writing cards hold here too.

1. List what is waiting:

```sql
select id, deck, front, back, extra from public.anki_cards
where need_evaluate and removed_at is null order by deck, id;
```

2. For each card, explain it in plain words and suggest one of the options below. The
   user decides, because these change or hide cards they already have.

| Option | What to do |
|---|---|
| **Split** | Insert two or more simpler cards, each with one idea and no unexplained terms. Then set `removed_at = now()` and `need_evaluate = false` on the old one. |
| **Simplify** | Update `front`, `back` or `extra`, then make it a new card again (below). Keep the user's own text in `extra`. |
| **Clear now** | The explanation was enough: set `need_evaluate = false`. |
| **Remove** | Set `removed_at = now()` and `need_evaluate = false`. Never delete the row. |

To make a simplified card new again:

```sql
update public.anki_cards
set need_evaluate = false, state = 'new', step = 0, due_at = null,
    interval_days = 0, ease = 2.5, introduced_at = null
where id = 123;
```
