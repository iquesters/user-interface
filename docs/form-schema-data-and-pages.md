# Form schema data sources and info pages

## Field options from data

List options in the schema with `options: [{value, label}]`, or let the field load them.

**From master data** (filled in on the server when the schema is served):

```json
{
  "id": "theme",
  "type": "select",
  "optionsFrom": {
    "master_data": "theme",
    "exclude": ["current_theme"],
    "empty": "Application default"
  }
}
```

Options are the active children of the master data key: `value` is the child key, `label` the child value. `exclude` leaves keys out. `empty` adds a first option with value `""`.

**From an endpoint** (fetched by the browser with the user's session, so the endpoint's own auth applies):

```json
{ "id": "permissions", "type": "checkbox", "optionsFrom": { "url": "/admin/permission-options" } }
```

The endpoint returns `{"success": true, "data": [{"value": "...", "label": "..."}]}`. `"empty": "— None —"` adds a first option with value `""` here too. Use this for anything that should not be public: the schema endpoint (`/api/.../noauth/form/{slug}`) is public, so never put private data in the schema itself.

In view mode, a select or radio field shows the option label, not the stored value; a checkbox group shows the labels of the picked options.

**Picked when it's the only choice:** `"optionsFrom": {"url": "…", "pickOnly": true}` starts the field at its only option when the endpoint returns just one (e.g. the one organisation you run). With several, or a `default`, nothing changes.

**Left out when there is nothing to choose:** `"optionsFrom": {"url": "…", "hideWhenEmpty": true}`: someone the endpoint answers with an empty list doesn't get the field at all, and nothing is sent for it (e.g. a choice only super admins have). The server checks who may change it as well. If the request fails, the field stays without its options. For `showWhen`, a field left out counts as the record's value, and as empty on a new record: use `"equals": ["own", ""]`.

**An option that fills other fields in:** an option with `"fill": {"<field id>": value, …}` sets those fields when it is picked; a repeater gets the rows given. When they already hold something typed, the person is asked first. For example, a venue's *Start from*:

```json
{ "id": "start", "type": "select", "showIn": ["create"], "options": [
  { "value": "", "label": "Nothing: I will add the zones myself" },
  { "value": "hall", "label": "A hall", "fill": { "zones": [{ "name": "Hall", "kind": "numbered", "rows": "A-L: 16" }] } }
]}
```

**A long list of checkboxes** (e.g. the people of an event): `"searchable": true` puts a search box over the options and lets them scroll in a box of their own, with how many are ticked. It searches the label and the `hint`; what is ticked stays ticked while the search hides it.

```json
{ "id": "people", "type": "checkbox", "label": "People", "searchable": true, "optionsFrom": { "url": "/events/manage/{uid}/message/people" } }
```

## Repeatable group

`"type": "repeater"` edits a list of rows that all have the same fields. Business entity forms use it for a has-many part.

```json
{
  "id": "notes", "type": "repeater", "label": "Notes", "addLabel": "Add note",
  "fields": [
    {"id": "body", "type": "text", "label": "Body", "required": true},
    {"id": "phone", "type": "text", "label": "Phone", "meta": true}
  ]
}
```

- **Value:** the whole list, `[{"uid": "…", "body": "…", "meta": {"phone": "…"}}]`. Rows loaded from the record keep their `uid` (or `id`). Rows removed in the form are left out, so the server removes them.
- **Row fields:** a meta field goes under the row's `meta`. Supported types: text, number, email, date, datetime-local, time, textarea, select (with `options`) and checkbox.
- **Edit mode:** a card per row with a remove button, and an add button.
- **View mode:** a small table.
- **Server errors:** shown under the field, keyed by its `id`.

## Live preview: `"type": "preview"`

A picture of what the form will make, drawn by the server while the form is filled in (e.g. a venue's seat plan as people will see it):

```json
{ "id": "seat_preview", "type": "preview", "label": "Seat plan", "url": "/events/manage/venues/preview", "size": 12, "showIn": ["create", "edit"] }
```

- A moment (0.6 s) after each change, the form's values (as they would be submitted) are POSTed as JSON to `url` (`{uid}`: the form's record). The endpoint returns `{"success": true, "data": {"html": "…"}}`, and that HTML is shown. It must save nothing.
- Not shown in view mode, and not submitted.
- If the call fails, the preview keeps what it showed and says so quietly; saving still works.

## Record from the schema's own endpoint

Entity forms load their record from the generic entity API (`entity/show/{entity}/{uid}`). When that is not enough (for example a role with its permissions), set a data endpoint:

```json
{ "entity": "roles", "dataEndpoint": "/admin/roles/{uid}/details" }
```

It returns `{"success": true, "data": {...}}`; field values are read from `data`. Point the edit mode `endpoint` at a matching route that saves the record.

## Fields per mode and view-mode display

| Key | Effect |
|---|---|
| `"showIn": ["edit"]` | The field exists only in those modes (rendered and submitted). Without it, every mode. |
| `"omitIfEmpty": true` | A blank value is left out of the submission ("new password: leave blank to keep"). |
| `"display": "status"` | View mode shows the same badge as `<x-userinterface::status>`: `badge text-bg-{value}` (colours in `public/css/bootstrap-override.css`), labelled with the option label. |
| `"display": "badge"` | View mode shows the value (or each item of a list) as a neutral badge, e.g. roles. |
| `"type": "image"` | View mode shows the value (a URL) as a square picture (`maxWidth`, `aspectRatio`). |
| `"type": "file", "crop": {"aspectRatio": 1, "maxSize": 1024}` | After choosing an image, a crop box (drag to move, corner to resize, mouse and touch) picks the area; the cropped image (PNG, at most `maxSize` px wide) is submitted instead of the original. Still validate and resize on the server. |
| `"type": "file", "crop": {"frame": true, "aspectRatio": 1.7778, "maxSize": 1920, "safe": 1.3333, "previews": [{"label": "Cards", "ratio": 1.3333, "width": 140}]}` | A box of a fixed shape, for pictures that every page shows in the same shape: the picture always fills it, drag and zoom choose what is seen. `safe`: the middle part that is seen everywhere is marked; `"round": true`: the circle is. `previews`: how it will look, each with its shape and width in px (`"round": true`: as a circle). Submitted as JPEG of at most `maxSize` px wide; `"transparent": true`: PNG, for a logo. Show it with `object-fit: cover`, so a picture of another shape fills its place too. `public/js/form/image-frame-field.js`. |
| `"maxLength": 5000, "showCount": true` | A text box or textarea: no more than `maxLength` characters can be typed or pasted, and *120 / 5000* under it counts them (red at the limit). Without `showCount` a textarea isn't stopped at `maxLength` (the server checks it). |
| `"type": "tel", "codeField": "phone_code"` | The country code select (the field with that id) is drawn inside the mobile's box: *+91 ▾ 98000 00000*; its own box is hidden. Not with floating labels. `public/js/form/contact-field.js`. The Shoz app and website read the same key. |
| `"verify": "self"` (an email or a mobile) | The box holds the signed-in person's own email or mobile. Theirs and verified: a green round tick. Anything else: *Verify*; a code goes to it (email, or WhatsApp for a mobile), typed under the box; right, the tick, and the account has it, verified. Another account's: says so, with a link to Sign-in details (combine). It doesn't stop the form being sent. A mobile gets no *Verify* while `phone_codes` is off. Needs `window.UI_CONTACT_VERIFY` (status, code, verify and merge URLs), which the layout sets for a signed-in person when the user-management module's `settings.contact.*` routes exist. Never on other people's numbers (guests, an admin adding someone). |
| `"type": "file", "currentImage": "logo_url"` | Edit mode: under the upload box, the picture saved now (the URL in that key of the form's data) with *Current*; a chosen picture shows instead (*New, saved with the form*). Nothing saved and nothing chosen: nothing shown. `"currentImageShape": "wide"` for a banner (16:5). |
| `"actions": [{"label", "icon", "form", "title", "submitLabel", "danger"}]` | View mode buttons that open another form schema in a modal (on an image: a camera menu over the picture). |

View mode renders a details grid: small muted label above the value, no divider lines.

### Layout: `"defaultFieldSize": "auto"`

Set on the schema to size fields by type: one column on phones; from `md` up, short inputs (text, email, tel, select, password…) take half a row and wide content (textarea, file, image, radio and checkbox groups) the full row. A field's own `size` still wins. To end a row early, add a spacer: `{"id": "x_spacer", "type": "spacer", "size": {"xs": 12, "md": 6}}` (spacers are never submitted). Narrow single-column forms (auth pages) keep `"defaultFieldSize": 12`.

For forms that are not entity records, `modes.view.editUrl` shows the Edit icon and links it there (My Profile uses `/settings`).

### Layout: `"layout": "steps"` (a form in steps)

Set on the schema to show one step at a time, with a numbered row of steps at the top (on phones: "Step 2 of 4 · Tickets"), and Back / Next beside Save (`public/js/form/form-steps.js`).

```json
{"layout": "steps", "submitButtonLabel": "Save", "fields": [
  {"id": "basics", "type": "section", "label": "Event", "step": "basics", "stepLabel": "Basics"},
  {"id": "title", "label": "Title", "type": "text", "required": true},
  {"id": "when", "type": "section", "label": "When and where", "step": "basics"},
  {"id": "features_section", "type": "section", "label": "Choose features", "step": "features", "stepLabel": "Features"},
  {"id": "publish", "type": "section", "label": "Review and publish", "review": true},
  {"id": "status", "label": "Status", "type": "select", "options": []}
]}
```

- **Steps are sections.** Each `"type": "section"` is a step; sections with the same `"step"` key share one (its name: `"stepLabel"`, else the first section's `label`). Put every field inside a section.
- **Next checks only the step shown** (required, min/max, patterns). Save is on the last step; if anything is still wrong there (or the server answers with errors), the form opens the step that holds it.
- **A step whose sections are all hidden** (a section's `showWhen`) is skipped.
- **Review**: a section with `"review": true` shows, above its own fields, what the steps before it hold, each with an **Edit** link back to that step.
- **Creating**: steps open one after another, and what was typed is kept on this browser until it is saved ("Continued where you left off", with **Start over**), each signed-in person's apart; files and repeater rows are not kept. **Editing** a record: every step is open, click any. **View** mode is not in steps.
- The step shown is in the address (`?step=tickets`), so a reload stays there.
- Checkbox and radio options may take `"hint"` (a line under the option) and `"disabled": true` (shown, can't be chosen; e.g. a feature not built yet).
- A checkbox group (`"type": "checkbox"` with `options`) may take `"inline": true` (its options on one row, as radios already can), `"switches": true` (each option drawn as an on/off switch, `role="switch"`) and `"layout": "row"` (the label and its help on the left, the options on the right in columns that line up from row to row, a line between rows). An option may take `"badge"`: a small pill after its label (e.g. *Recommended*). All are off unless the schema asks, e.g. the notifications module's channels per message (Email, WhatsApp, Mobile).
- **Click a step to go to it.** One further on opens when nothing is missing in the steps on the way; otherwise the first of them opens and is marked in red, *Something is missing*.
- In a window (e.g. a list's Create button) the form is in steps too; Back and Next sit beside the window's Save.

#### Steps down the side: `"stepsNav": "side"`

A long form whose parts people jump between (an event: basics, seating, tickets…) can show its steps down the left instead of the row at the top: a line joining one node per step, a tick on the steps done, staying in view while the form scrolls. Forms without the key keep the row; where the form is narrower than 600 px (a phone, a small panel) the row comes back.

```json
{"layout": "steps", "stepsNav": "side", "fields": [
  {"id": "basics", "type": "section", "label": "Event", "step": "basics", "stepLabel": "Basics"},
  {"id": "look", "type": "section", "label": "Page look", "step": "look", "optional": true},
  {"id": "seating", "type": "section", "label": "Seating", "optional": true, "showWhen": {"field": "features", "equals": "venue"}},
  {"id": "publish", "type": "section", "label": "Review and publish", "stepLabel": "Review", "review": true}
]}
```

- `"optional": true` on a section says *Optional* under its step's name, so people see what they can pass by.
- **Editing** a record, Save is on every step: open the part to change, change it, save.
- A step shown by a condition (here Seating, while the *Venue and seating* box is ticked) appears and goes as the choice changes. `showWhen` on a group of checkboxes matches when any box ticked is one of `equals`.
- **Several conditions:** `"showWhen": [{"field": "location_type", "equals": "in_person"}, {"field": "booking_mode", "equals": ["own", ""]}]` shows the field while all of them hold. A field inside a repeater takes one condition only.

## Tables: split view and Create button

- In table view, clicking a row opens split view with that record's details; the details' close button goes back to table view.
- Add a Create button to a list page with the table schema key `"create": {"form": "user-details", "label": "Create user"}`. The form schema needs a `create` mode (`method` + `endpoint`; for entity forms `POST /api/user-interface/v1/entity/store/{table}`). Use `"requiredIn": ["create"]` for fields required only when creating (e.g. a password).
- A list of what belongs to one record (an event's crew at `/list/{table}?event={uid}`): `"create": {"form": "event-crew-add", "label": "Add crew", "uid_from": "event"}` puts that query parameter in the `{uid}` of the form's `endpoint` and `optionsFrom`. Without the parameter, or with a value that is no uid, the button isn't shown.
- Quick buttons in each row, for a change people make to many records one after the other: `"row_actions": [{"label": "Show", "icon": "fas fa-eye", "class": "btn-outline-success", "method": "PUT", "url": "/events/manage/screen/posts/{uid}", "data": {"wall_status": "shown"}, "when": {"wall_status": ["waiting", "hidden"]}}]`. The endpoint checks who may do it and answers with the row's new values in `data`. The table then dispatches `lab-table:row-action` (`detail`: `action`, `before`, `after`).

## Read-only fields

`"readonly": true` shows the value as a disabled-looking input in edit mode (it is still sent; validate on the server). In view mode every field is read-only anyway.

## Help, Privacy and Terms pages

`/help`, `/privacy-policy` and `/terms-conditions` (route names `ui.help`, `ui.privacy`, `ui.terms`) are public. On install the templates are published to `resources/views/vendor/userinterface/pages`; Laravel uses the app's copy, and later installs never overwrite it.

1. Fill in the details at the top of each page (company name, email, address, governing law).
2. Review the text (with your legal adviser for privacy and terms).
3. Set `$isTemplate = false` to hide the "template page" note (shown only with APP_DEBUG on or to super-admins).

To publish them again: `php artisan vendor:publish --tag=userinterface-pages`.

To link pages hosted elsewhere, set `help_url`, `privacy_url` or `terms_url` in the user-interface settings. The user menu and page footers then open that URL in a new tab.
