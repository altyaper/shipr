# Check Groups (Folders) Feature Specification

## Context
Currently, checks are displayed in a flat list with tag-based filtering on the checks page. Users need hierarchical organization via **groups** (displayed as folders) to better manage large numbers of checks.

## Requirements

### Core
1. Users can create named groups to organize checks
2. Groups appear as collapsible folder rows in the checks table
3. Checks can be moved into groups via the existing row dropdown menu
4. Checks inside a group can be removed from the group or moved to another group
5. Deleting a group ungroups its checks (does not delete them)

### Dropdown Menu Changes
The existing three-dot menu on each check row currently has: Schedule now, Edit check, Duplicate, Delete check.

**For all checks**, add between "Duplicate" and "Delete check":
- **"Move to Group"** — opens a dialog to select or create a group

**For checks that are already in a group**, add two additional items:
- **"Remove from Group"** — immediately removes the check from its group
- **"Move to Group"** — (same as above, allows moving to a different group)

### Move to Group Dialog
- Lists all existing groups as selectable rows
- Includes a "Create new group" option with an inline text input
- Selecting a group moves the check and closes the dialog
- If the check is already in a group, that group is shown but disabled/indicated

### Checks Table Display
- Ungrouped checks display as they do today (flat rows)
- Groups appear as folder rows with: folder icon, group name, check count, expand/collapse toggle
- Expanded groups show their checks as indented rows beneath the folder row
- Group folder rows have a delete button/action to remove the group
- Groups and ungrouped checks coexist in the same table

---

## Technical Approach

### Database

**New table: `check_groups`**
```sql
CREATE TABLE check_groups (
  id SERIAL PRIMARY KEY,
  hash_id VARCHAR(64) UNIQUE NOT NULL,
  name VARCHAR(255) NOT NULL,
  user_id INTEGER REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);
```

**Alter `checks` table:**
```sql
ALTER TABLE checks ADD COLUMN group_id INTEGER REFERENCES check_groups(id) ON DELETE SET NULL;
```

### Backend

**New Sequelize model: `CheckGroup`**
- File: `backend/src/models/CheckGroup.ts`
- Fields: `id`, `hashId`, `name`, `userId`, `createdAt`, `updatedAt`

**Model associations** (in `backend/src/models/index.ts`):
- `User.hasMany(CheckGroup, { foreignKey: "user_id" })`
- `CheckGroup.belongsTo(User, { foreignKey: "user_id" })`
- `CheckGroup.hasMany(Check, { foreignKey: "group_id" })`
- `Check.belongsTo(CheckGroup, { foreignKey: "group_id" })`

**Check model update** (`backend/src/models/Check.ts`):
- Add `groupId` field: `DataTypes.INTEGER`, nullable, `field: "group_id"`

**Types update** (`backend/src/types/check.ts`):
- Add `groupId: number | null` to the `Check` interface

**Repository functions** (`backend/src/services/checkRepository.ts`):
- `createCheckGroup(name, userId)` — creates a group with a UUID hashId
- `getAllCheckGroups(userId)` — returns all groups for a user
- `deleteCheckGroup(hashId, userId)` — deletes a group (ON DELETE SET NULL handles checks)
- `moveCheckToGroup(checkHashId, groupHashId | null, userId)` — sets or clears group_id
- Update `modelToCheck` to include `groupId`

**API routes** (`backend/src/routes/checks.ts`):
- `GET /api/check-groups` — list groups
- `POST /api/check-groups` — create group `{ name: string }`
- `DELETE /api/check-groups/:hashId` — delete group
- `PATCH /api/checks/:hashId/group` — move check `{ groupHashId: string | null }`

### Frontend

**API client** (`frontend/src/services/api.ts`):
- `CheckGroup` interface: `{ hashId: string; name: string; createdAt: string }`
- `listCheckGroups(): Promise<CheckGroup[]>`
- `createCheckGroup(name: string): Promise<CheckGroup>`
- `deleteCheckGroup(hashId: string): Promise<void>`
- `moveCheckToGroup(checkHashId: string, groupHashId: string | null): Promise<void>`
- Add `groupId: number | null` to `CheckSummary` interface

**ChecksList.tsx** (`frontend/src/pages/ChecksList.tsx`):

*New state:*
- `groupDialogCheckId: string | null` — which check the Move to Group dialog is open for
- `expandedGroups: Set<string>` — which group folders are expanded
- `newGroupName: string` — text input in the dialog for creating a new group

*New queries/mutations:*
- `useQuery(["checkGroups"], listCheckGroups)`
- `useMutation` for `moveCheckToGroup`, `createCheckGroup`, `deleteCheckGroup`
  - All invalidate `["checks"]` and `["checkGroups"]` on success

*Table rendering changes:*
- Compute grouped and ungrouped checks from `filteredChecks`
- Render group folder rows (with FolderIcon, expand/collapse IconButton, group name, check count, delete IconButton)
- Render expanded group's checks as indented rows
- Render ungrouped checks as regular rows

*Dropdown menu changes:*
- Add "Move to Group" MenuItem (with DriveFileMoveIcon or similar, between Duplicate and Delete)
- Conditionally add "Remove from Group" MenuItem when `menuCheck.groupId != null`

*Move to Group Dialog:*
- MUI Dialog with list of groups
- Each group as a clickable ListItem
- "Create new group" section with TextField and Button at the bottom
- On group selection: call `moveCheckToGroup(checkHashId, groupHashId)`, close dialog

---

## Files to Create
| File | Description |
|------|-------------|
| `backend/scripts/migrations/027_create_check_groups.sql` | DB migration |
| `backend/src/models/CheckGroup.ts` | Sequelize model |

## Files to Modify
| File | Description |
|------|-------------|
| `backend/src/models/index.ts` | Register model + associations |
| `backend/src/models/Check.ts` | Add groupId field |
| `backend/src/types/check.ts` | Add groupId to Check interface |
| `backend/src/routes/checks.ts` | Add group API endpoints |
| `backend/src/services/checkRepository.ts` | Add group repository functions, update modelToCheck |
| `frontend/src/services/api.ts` | Add group API client functions + types |
| `frontend/src/pages/ChecksList.tsx` | Group UI: folder rows, dialog, menu items |

---

## Test Plan
1. Run migration `027_create_check_groups.sql` against the database
2. Create a group via `POST /api/check-groups` with `{ name: "Production" }`
3. Move a check into the group via `PATCH /api/checks/:hashId/group` with `{ groupHashId: "..." }`
4. Verify `GET /api/checks` returns the check with `groupId` set
5. Open the checks page and verify the group appears as a folder row
6. Click the folder to expand and verify the check appears inside
7. Use the dropdown on a grouped check to verify "Remove from Group" and "Move to Group" appear
8. Remove a check from the group and verify it returns to the ungrouped list
9. Move a check to a different group and verify it moves
10. Delete a group and verify its checks become ungrouped
11. Create a new group from the Move to Group dialog and verify it works

## Definition of Done
- [ ] Database migration creates `check_groups` table and adds `group_id` to `checks`
- [ ] Backend CRUD endpoints for groups work correctly
- [ ] Checks can be moved to/from groups via API
- [ ] Checks page displays groups as expandable folders
- [ ] Dropdown menu shows "Move to Group" for all checks
- [ ] Dropdown menu shows "Remove from Group" for grouped checks
- [ ] Move to Group dialog lists groups and allows creating new ones
- [ ] Deleting a group ungroups its checks
