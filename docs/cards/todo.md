# To-dos

"Add to-do …" goes in the table `public.todo`, not in the flashcards.

```sql
insert into public.todo (title, notes) values ('Cooking', null) returning id, title;
```

`notes` is optional, and a full `https://` link in it is clickable in the overlay.
Anyone with the extension's public key can read this table, so nothing private.

The Supabase rules in `common.md` (data entry only, what to do if the tools are
missing) apply here too.
