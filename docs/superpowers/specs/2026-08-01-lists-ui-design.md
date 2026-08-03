# Lists UI — Design

**Date:** 2026-08-01  
**Status:** Approved for implementation  
**Stack:** Payload CMS 3.87, Next.js App Router, SQLite  
**Depends on:** HomeShell (Calendar | Tasks | Rewards)  
**Approach:** Custom Lists master–detail UI + server actions (mirrors tasks/events patterns)

## Roadmap (this endeavor)

| Phase | Spec | Scope |
| --- | --- | --- |
| 1 | This doc | Lists tab + checklist CRUD + lazy default grocery |
| 2 | Separate | Meals week grid + Recipe Box CRUD |
| 3 | Separate | “Add to Grocery List” from recipes / planned meals |

## Problem

`lists` and `list-items` exist in Payload with household access, but there is no product UI. Meal planning later needs a real grocery list to receive ingredients.

## Goals

- HomeShell tab: Calendar | Tasks | **Lists** | Rewards
- Master–detail: rail of lists + selected list checklist
- CRUD for lists: name, type (`grocery` | `todo` | `custom`), color
- CRUD for items: text, checked toggle, edit text, delete
- Lazy-create default “Grocery” list (`type: grocery`) on first Lists visit if household has none
- “Clear checked” deletes checked items on the selected list
- Household-scoped write helpers + thin server actions + DTOs

## Non-goals

- Instacart
- AnyList / export
- Sidekick import
- Meals / Recipe Box / grocery bridge (phases 2–3)
- Drag-and-drop reorder
- Multi-household
- Showing `sourceRecipe` / `sourceMeal` provenance in the Lists UI (fields remain on schema for phase 3)

## Decisions

| Topic | Choice |
| --- | --- |
| Navigation | Top-level **Lists** tab in HomeShell |
| Layout | Master–detail (rail + checklist) |
| Default grocery | Lazy on first Lists visit if no `type: grocery` list exists |
| Clear checked | **Delete** checked items (not uncheck) |
| Item edit | Inline text edit preferred; slide-over for list create/edit |
| Delete list | Confirm; delete all items for that list then the list |
| Initial selection | Prefer grocery list; else first list by name |

## Architecture

```text
/ page loads profiles + events + tasks + completions + rewards + lists + list-items
  → HomeShell mode: calendar | tasks | lists | rewards
       → ListsApp
            ├─ ListsRail (select / + create / edit selected)
            ├─ ListChecklist (items, toggle, add, clear checked)
            └─ ListEditor (slide-over for list name/type/color)
       → ensureDefaultGroceryListAction on first Lists mount if needed
```

## Data model (existing)

**lists:** `household`, `name`, `color`, `type` (`grocery` | `todo` | `custom`)  
**list-items:** `household`, `list`, `text`, `checked`, optional `sourceRecipe`, `sourceMeal`

## Data actions

| Action | Behavior |
| --- | --- |
| `ensureDefaultGroceryListAction` | If no grocery list for household, create name `Grocery`, type `grocery`, default color |
| `createListAction` / `updateListAction` / `deleteListAction` | Validate; household-scoped; delete removes items then list; revalidate `/` |
| `createListItemAction` / `updateListItemAction` / `deleteListItemAction` | Item must belong to household list |
| `setListItemCheckedAction` | Set `checked` boolean |
| `clearCheckedListItemsAction` | Delete all checked items for a list |

## DTOs

```ts
export type ListType = 'grocery' | 'todo' | 'custom'

export type ListDTO = {
  id: string
  name: string
  type: ListType
  color: string | null
}

export type ListItemDTO = {
  id: string
  listId: string
  text: string
  checked: boolean
}
```

## Components

| File | Role |
| --- | --- |
| `HomeShell.tsx` | Add Lists mode tab; host `ListsApp` |
| `ListsApp.tsx` | Orchestrator: selection, ensure grocery, wire actions |
| `lists/ListsRail.tsx` | List of lists + create |
| `lists/ListChecklist.tsx` | Items for selected list |
| `ListEditor.tsx` | Create/edit list slide-over (name, type, color) |
| `lib/lists/types.ts` | DTOs |
| `lib/lists/listWrite.ts` | Validate + CRUD + map DTO + ensure grocery |
| `lib/lists/listItemWrite.ts` | Item CRUD + clear checked |
| `lib/lists/actions.ts` | Server actions |
| `app/(frontend)/page.tsx` | Load lists + items |
| `styles.css` | `.lists-app*`, reuse `.task-editor*` patterns for `ListEditor` |

## UX details

- Unchecked items first; checked items below (muted)
- Inline add: “Add item…”; Enter creates; empty ignored
- Tap checkbox/row toggles checked via `setListItemCheckedAction`
- Edit item text inline (blur/Enter saves)
- List delete requires confirm dialog

## Error handling

- Actions return `{ error: string }` or success payload (mirror tasks)
- Client surfaces error string near editor / checklist
- Cross-household denied by access control + helper ownership checks

## Success criteria

1. Switch to Lists on home  
2. First visit creates Grocery if missing and selects it  
3. Create/edit/delete lists (all three types + color)  
4. Add/edit/toggle/delete items; clear checked removes them  
5. Data persists across refresh  

## Testing

- Unit: `validateListWrite` / type normalization if non-trivial  
- Int: list + item write helpers (create list, ensure grocery idempotent, items, clear checked, delete list removes items, cross-household denied)

## Follow-ons

- Phase 2: Meals + Recipe Box design  
- Phase 3: `sourceRecipe` / `sourceMeal` population from Meals
