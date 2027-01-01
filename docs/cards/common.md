# Adding flashcards: rules for every deck

Read this first, then the file for the deck (see the table in `CLAUDE.md`).

This is **data entry, not a code change.** Do not edit files, build, release or commit.
The extension reads new rows by itself. Do not ask before adding: the message is the
request.

## Table `public.anki_cards`

Set only `deck`, `front`, `back` and `extra`. The defaults make the card new and due.
`deck` must be spelled exactly as in the deck's file (`Chinese`, `English`, `SaaS`,
`Quranic`, `SWE`, `Cybersecurity`, `Electrical`), or the card never shows.

## Rules

1. Split the message into cards. If the meaning is missing, write it yourself, to fit
   the sentence it came from.
2. Keep `back` to one short line, because the overlay is small. **Put everything else
   the user wrote in `extra`, in full, with its line breaks.** Never summarize it or
   drop any of it.
   Put code, commands and error messages in backticks, and the overlay draws a box
   around them: `` `git stash` `` in a sentence, or a block between two lines of
   ```` ``` ```` (mostly in `extra`), which keeps its indentation.
3. Replace names of colleagues, clients and companies with "a colleague" and so on.
   Anyone with the extension's public key can read this table. Say that you did.
4. Insert with the Supabase MCP tool `execute_sql`. Dollar quotes avoid trouble with
   apostrophes:

```sql
insert into public.anki_cards (deck, front, back, extra)
select 'English', v.front, v.back, v.extra
from (values
  ($t$wholesale$t$, $t$completely; entirely$t$, $t$“We pick neither side wholesale.”$t$),
  ($t$synonym of immediately$t$, $t$instantly$t$, null)
) as v(front, back, extra)
where not exists (
  select 1 from public.anki_cards a
  where a.deck = 'English' and lower(a.front) = lower(v.front)
)
returning id, front, back, extra;
```

5. A card missing from the result already exists. Look it up. If the message brings
   new notes or a new sentence, add them to its `extra` and leave the scheduling
   columns alone, so that review progress is kept. If `removed_at` is set, the user
   removed it before; ask whether to bring it back.
6. Reply with a short table of what was added, and anything changed or skipped.

## If the Supabase tools are missing

The server is in `.mcp.json`. Ask the user to type `/mcp`, choose **supabase** and log
in. A database call may also wait for the user to approve it and cancel itself after
about two minutes; if so, nothing was saved, so send it again. Do not work around this
with the publishable key.
