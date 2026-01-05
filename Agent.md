# Obsidian Kanban (custom fork)

- Fork of mgmeyers/obsidian-kanban with custom status, lane, and tag workflows. Manifest: `manifest.json` (`id` obsidian-kanban, version 2.10.51).
- Entry: `src/main.ts` registers `KanbanView`, settings tab, ribbon icon, commands, hover source, and monkey-patches `WorkspaceLeaf.setViewState` to auto-open kanban files. Tracks per-window view registry and per-file `StateManager`.

## Architecture
- `KanbanView` (`src/KanbanView.tsx`): Preact-powered view wrapping a markdown file. Manages header buttons, pane menu, hotkey relays (daily note prev/next), and preview cache. `setView` writes preferred view (`board`/`table`/`list`) into frontmatter.
- `StateManager` (`src/StateManager.ts`): Parses markdown via `ListFormat`, hydrates board state, merges global plugin settings with board/frontmatter overrides, and pushes updates to all views. Handles save-to-disk, debounced refresh on vault/metadata changes, and archiving completed cards.
- DnD shell: `src/DragDropApp.tsx` renders portals for all kanban views in a window and wires `DndContext` drop handling. Moves across boards supported; lane order tracked in view state (`list-collapse`).
- UI: `src/components/Kanban.tsx` renders board/table/list views, search, lane form, and side features (tag rename modal, epic sidebar, search bar). `helpers/boardModifiers.ts` exposes mutators used across UI/actions.

## Data model
- Frontmatter key `kanban-plugin` identifies boards; default frontmatter scaffold in `parsers/common.basicFrontmatter`.
- Types (`src/components/types.ts`): Board → Lanes → Items. Items store `titleRaw`, `checked` + `checkChar`, inline/file metadata (date/time/tags/file links). Lanes have title, `shouldMarkItemsComplete`, optional sort/maxItems.
- Settings come from global plugin storage (`this.settings`) plus per-board frontmatter. `StateManager.compileSettings` merges keys like date/time formats, triggers (`@` / `@@`), tag colors/sort, metadata keys, display toggles.

## Key behaviors
- Commands (`main.ts`): create new board, archive completed cards, toggle kanban/markdown view, convert empty note, add list, switch views, open board settings.
- Menu actions (`KanbanView` + `ItemMenu.ts`): open as markdown, board settings, archive, add lane, etc. Item context menu has fixed status set: ToDo (` `), In Progress (`~`), Done (`X`), Cancelled (`-`). Selecting status `>` routes item to “later” lane; `<` to “wishlist”.
- Drag/drop: `maybeCompleteForMove` (`components/helpers.ts`) auto-adjusts tasks when moved: lane names map to dates/status (Mon–Fri set that weekday date; Later = next Monday with status `>`; Wishlist = first day three months out with status `<`; Today/This week reset to open; Tomorrow sets `>`; Done lane forces completion). Also ensures `shouldMarkItemsComplete` lanes toggle checkboxes.
- Date handling: date/time triggers embed `{YYYY-MM-DD}` or daily note link; date/time pickers in editor suggest (`components/Editor/suggest.ts`) and item menu. `applyDateToItem` keeps metadata in sync.
- Tag features: `getTagColorFn` supports longest-prefix match so parent tag colors apply to children. `Kanban.tsx` exposes “Rename tag” modal that normalizes hashes and renames across all cards + archive with hierarchical awareness.
- Epic sidebar (`Kanban.tsx` + `styles.less`): hover-to-open side panel with filters (All/This week/Later/Wishlist) and tag tree grouped by top-level roots (`work`, `aidug`, `personal`, `household`). Clicking sets search query; default filter is “This week”.
- Search: toggle via header button/hotkey (`editor:open-search`), filters lanes/items using `titleSearch` plus metadata. Tag search auto-prefixes `#`; debounced input.
- Archiving: `StateManager.archiveCompletedCards`/board modifiers move completed items (or lanes) into archive; optional date stamping with separator/ordering. `max-archive-size` prunes oldest.
- Templates/notes: Item menu can split/duplicate/insert/new-note-from-card (applies Obsidian Templates or Templater if installed). New cards respect insertion method (prepend/prepend-compact/append).

## Files of interest
- `src/components/Item/ItemMenu.ts`: status menu, new-note creation, date/time add/remove, move-to-lane options.
- `src/components/helpers.ts`: lane-driven date/status automation, tag color resolver, template integration helpers.
- `src/styles.less`: main styling plus epic sidebar classes and rename-tag modal.
- `docs/`, `release-notes.md`: upstream docs; README contains custom fork changelog summary.

## Gotchas
- Moving items between boards/windows relies on `scopeId` `<viewId>:::<filePath>`; keep `view.id` stable when modifying DragDropApp.
- `StateManager` skips saving if parse errors exist; errors are surfaced in the view. Reparse triggered by metadata changes (including Dataview events).
- `list-collapse` stored in view state and board settings; update both when manipulating lanes programmatically.
