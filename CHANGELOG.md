# Changelog

All notable changes to this package are documented here.
Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/); versions follow [SemVer](https://semver.org/).

## [Unreleased]

### Added (2 Jan): a search box over a long list of choices
- **A group of checkboxes with `"searchable": true`** has a search box (label and hint) over its options, which scroll in a box of their own, and says how many are ticked. Ticks stay while a search hides them. Groups without the key are as before.

### Fixed (2 Jan)
- **A field shown by a group of checkboxes that starts ticked** (`showWhen` on a group with a `default`) stopped the page with an error while the form's placeholder was drawn.

### Fixed (31 Dec): after the review
- **A quick button's answer that comes late changes only its own row**: after a new page or search it could show the old record in place of another one, or give no message when the list had become shorter.

### Added (31 Dec): pictures in a fixed shape
- **A file field can take a picture in one fixed shape** (`"crop": {"frame": true, …}`): the picture always fills a box of that shape; drag it to choose what is seen, zoom in, and see how it will look in each place (`"previews"`). The part seen everywhere (`"safe"`) or the circle (`"round"`) is marked. The field's help, with the suggested size, is right under the field. Other fields with `crop` are as before.

### Fixed (30 Dec): after the review
- **The uid in a form's address is encoded**, and *Create* on a list of one record (`uid_from`) takes only a value that looks like a uid: with anything else in the page's address there is no button. A made-up link could send the form to another address of the site.
- **A list that is switched off isn't shown** at its address, as before the page brought its own table (`TableSchema::forScripts()`, the same for the page and the API).
- **A form in a record section reads its own `dataEndpoint` again** for its view component, unless the list has given the record from there; it could show old values after another section was saved.
- `TableComponents::give()` notes the system as who changed the list.
- **Edit, then Cancel in a record section shows the record again**; its view component was empty.
- **A row or record component that can't be drawn doesn't take the list page with it**: it is reported, and the list loads with the general placeholder.
- A component's own scripts and styles aren't in its placeholder.
- A section asks for its record itself when the list's `data_url` gave none.
- A *Create* form with `uid_from` doesn't look for a record of its own, and its steps begin as for something new.
- **A part of an opened record that can't be loaded says so** instead of showing its placeholder for ever.

### Added (30 Dec): more in a record component, and placeholders of its own shape
- **A record component can hold a list** (`"type": "list"`): an order's items, a ticket list, a history; each item is a small component of its own.
- **And a part its module draws itself** (`"type": "html"`): an event's menus, a venue's seat plan. Only an address of this site, only in an opened record. It can sit in a section of its own (`"template"`) and show only for some records (`"when"`).
- **One structure for every list row and opened record**: the components `record-summary` and `record-header` (the name, the status badge, the lines below, as for users; a round picture for records that can have an image), `record-section` (an icon and a title, coloured when it matters most) `record-more` (a little more behind a small button) and `record-stat` (a number as a coloured tile), with `Support\RecordParts` for their bindings.
- **A list shows one placeholder until its first rows are there** (it went blank, then showed a second one with round pictures no list had). Rows that load later (next page, search) and an opened record have the list's own shape too.
- **While a list or a record loads, the placeholder has the shape of that list**: its row and details component, or its columns, as grey bars only: no words, icons or colours. Before, every list showed the round picture of the Users list. A binding can say its bar's width (`"skeleton"`).
- **A list page brings its table and its components with it**: the browser asks only for the rows (it made three requests, one after the other), and for the record when one is opened.
- **An opened record shown as a component has a bin only when its form allows it** (`"allowDelete": false` in the view mode: none).
- **A list keeps its height with any number of rows**: the frame around the rows goes down to the page numbers, in both views and while loading. It ended below the last row.
- **A form's placeholder is grey like the others**, and the title of a record section comes together with its content. The forms of an opened record are read at the same time as the record.
- **A form in a record section shows its view component** with the record already loaded, and keeps its Edit button.
- `Support\TableComponents::give()` for a module's seeder: a list already in the database gets its components; what an admin set stays.

### Fixed (30 Dec): badges in a chosen row
- **A badge keeps its colour in the chosen row** of the split view; a grey one could hardly be read.
- **The badge component has a yellow variant, `waiting`** (`text-bg-waiting`), beside `draft`, `published`/`active`/`approved`, `deleted` and `cancel`.

### Added (30 Dec): Create on a list of one record
- **`"uid_from"` in a table schema's `"create"`**: the name of the page's query parameter with the record the new one belongs to (`/list/{table}?event={uid}`). The form in the popup gets it as `{uid}` in its addresses. Without the parameter there is no button. Lists without the key work as before.

### Added (30 Dec): quick buttons in a list's rows
- **`"row_actions"` in a table schema**: buttons that save at once, without opening the record, in the table view and in the split view's list. `when` says for which rows. The row changes where it is and the answer's message shows in the snackbar. Lists without the key work as before.

### Fixed (28 Dec): Delete in a form
- **A refused delete says why**, in the snackbar; before, nothing happened on the page.
- **The list the record is in is read again**, on a page with several lists too, and the answer's message is shown in the snackbar. The panel closes on phones.
- **No strip of the form under the button bar** in the record panel.
- **A form with an endpoint and no entity can delete**, at that endpoint, where its schema has `"allowDelete": true` in a mode; before, its bin did nothing (e.g. a question on a community's membership form). Other forms without an entity show no bin any more.

### Added (27 Dec): two keys for form fields
- **`showWhen` may be a list of conditions**: the field shows while all of them hold. One condition works as before.
- **`"hideWhenEmpty": true` in `optionsFrom`**: someone the endpoint gives no choice doesn't get the field, and nothing is sent for it.

### Security (25 Dec): list values are shown as text
- **HTML in a value (a name, a title) is shown as text in every list**, in the table view and in rows without a `row_component`. Before, it became part of the page.

### Added (24 Dec): a logo for the pages only
- **Setting `page_logo`**: the logo in the header and on the sign-in pages, where it differs from the application's. Emails keep `logo`. Empty: nothing changes.

### Changed (24 Dec): the browser tab and the meta description
- **A page without a title of its own has `APP_NAME` in the browser tab**, as the others already do ("Events | Name"), not the setting `app_name` (emails and footers).
- **A page without a meta description has the application's** (`app_description`), not a placeholder text.

### Changed (22 Dec): help and privacy pages
- They name Settings > **Your data & account** (download my data, delete account).

### Added (22 Dec): History tab
- **`"history": true` in a table schema adds a History tab to its records**, for people who may read the activity log (`js/table/table-record-history.js`). `"history": "orders"` when the entity has another name than the table.

### Changed (22 Dec): 0 = the system (team rule)
- **`created_by` / `updated_by` are a user's id, `0` for the system (a seeder, a job, a visitor not signed in), and empty only when our code forgot to say who**, so a mistake can be found (foundation `Support\Author`). Migration `2026_12_22_000009_user_interface_authors_zero_is_system`: the columns are nullable with no default and no foreign key to users, and the rows that were empty, which meant the system, become 0.

### Security (22 Dec)
- **No API token in the pages** (`layouts/common/head.blade.php`, `api-client.js`, `form.js`): every admin page printed a full-rights token (`<meta name="sanctum-token">`) that a bad script could read and use. The scripts call the API with the session cookie and the CSRF token (`uiCsrfHeaders()`), sent to this site only. Bundle rebuilt.
- **A session that is over is said in words**: a page open for too long, or signed out in another tab, says to reload (and sign in again).
- **The older unversioned `/api/...` routes accept the page's session** (`EnsureFrontendRequestsAreStateful`, with CSRF), as foundation's `ModuleApi` does for the versioned ones.
- **The pages' API calls also work at an address missing from `sanctum.stateful`** (another port, `www.`): a page of the very host that is asked counts as this site (Sanctum's current request host).

### Fixed (review, 21 Dec)
- **Verify in a form names where the code went, and asks for the second one** (`contact-field.js`): adding an email or mobile to an account that has another sends a code to that one first, then to the new one. The box stays open for the second code; it said *another account* before. Bundle rebuilt.
- **A repeater select that depends on another field keeps the last choice's options** (`optionsFrom.with`): changing that field and back quickly could leave the other choice's options there, when their answer came late, and drop the saved value. Bundle rebuilt.

### Fixed (21 Dec)
- **A long error under a form field is shown in full**, on more lines (it was cut to one line with "…", e.g. "This mobile number is linked to another account. If it's yours to…"). Short errors look the same. Bundle updated.

### Fixed (review of #74, 19 Dec)
- **A colour on the Review step of a steps form** read "[object HTMLSpanElement]": now a dot of that colour and its code (only a `#rrggbb` value is used as a colour).
- **The chosen picture under a file field (`currentImage`) is drawn on a canvas**, not loaded from a `blob:` address made from the file (CodeQL js/xss-through-dom). It looks the same: a logo fits its box, a banner fills it. Bundle rebuilt.
- **Old links (ULIDs) are converted only while this module's uid migration has run**: not before `migrate`, and not after a rollback, when a redirect to the new uid found nothing (foundation `Uid::acceptLegacyFor()` with the migration's name).

### Added (19 Dec): the phone box (opt-in schema keys)
- **`"codeField": "phone_code"`** on a mobile: the country code select is drawn inside the mobile's box (*+91 ▾ 98000 00000*), its own box hidden (`public/js/form/contact-field.js`, styles in `7-form-modern.css`). Not with floating labels.
- **`"verify": "self"`** on the person's own email or mobile: a green round tick when it is theirs and verified; otherwise *Verify*: a code (email, or WhatsApp for a mobile) typed under the box, *Check*, *Send again*; then the tick, and the account has it, verified. Another account's: says so, with a link to Sign-in details (combine). It doesn't stop the form being sent. A mobile gets no *Verify* while the site can't send codes to mobiles (`phone_codes`). Needs `window.UI_CONTACT_VERIFY`, which the layout sets for a signed-in person when the user-management module's contact routes exist.

### Added (18 Dec)
- **Checkbox groups: `inline`, `switches` and `layout: "row"`, and an option's `badge`** (opt-in schema keys, 18 Dec): the options on one row; drawn as on/off switches (`role="switch"`, keeping their pill shape); the label and help on the left with the options in columns on the right; a small pill after an option's label (e.g. *Recommended*). Other forms are unchanged.

### Added (16-17 Dec, opt-in schema keys)
- `"showCount": true` with `maxLength` on a text box or textarea: typing stops at the limit and *120 / 5000* under it counts the characters.
- `"currentImage": "logo_url"` on a file field: the picture saved now shows under the upload box (*Current*), and a chosen one instead (*New, saved with the form*); `"currentImageShape": "wide"` for a banner. Rebuilt `public/dist/userinterface.js`.
- `modes.view.editUrl` on a record's form (the generic table's record): **Edit** opens that page ("{uid}": the record) instead of turning the form to edit in place.
- `"swatches": ["#9955BB", …]` on a colour field: ready colours to click under the picker.
- `"optionsFrom": {"url", "with": {"venue": "venue_id"}}` on a repeater's select: the address carries those form fields' values, and the options load again when they change (e.g. a pass's seats from the event's chosen venue).
- A repeater's select names its empty choice by the field's `placeholder` (e.g. "Any seat").
- **Help, Privacy policy and Terms redirect to the app's public website** when it has one (foundation's `public_site_url`), so the admin site never shows the template text.

### Fixed (16-17 Dec)
- **No console errors on pages without the shared modal or the sidebar** (sign-in, legal pages): `modal.js` no longer makes a modal that isn't there ("Cannot read properties of undefined (reading 'backdrop')"), and `app.js` no longer logs "Sidebar not found". Rebuild the bundle.


### Fixed (review of #74, 16 Dec)
- **A form in steps' review lists a repeater's rows as text lines** (each set as text, never as HTML), instead of a ready-made element, which CodeQL read as page text turned into HTML. Looks the same. Rebuild the bundle.

### Added (15 Dec)
- **Live preview field**: `"type": "preview"` with a `url` shows what the form will make, drawn by the server as it is filled in (the form's values POSTed as JSON a moment after each change; the answer's `data.html` shown). Not in view mode, never submitted. Used by the event module's venue form for its seat plan.
- **An option that fills other fields in**: a select option's `"fill": {"<field id>": value}` sets those fields when picked (a repeater gets those rows), asking first when something is already typed there. Used for a venue's *Start from* layouts.
- **`"optionsFrom": {"pickOnly": true}`**: a field whose endpoint returns one choice only starts at it (e.g. the one organisation you run).

### Fixed (15 Dec)
- **Steps are numbered among the steps shown**: a step hidden by a choice (e.g. Seating without the seating feature) no longer leaves a gap (1, 2, 3, 4, 6…).
- **Dates read as dates in view mode**: a `date` or `datetime-local` value shows as "23 Jan 2027, 6:30 pm", not "2027-01-23T18:30".
- **A steps form in a window keeps its step to itself** (review of #73): `?step=` is no longer written into the page behind a modal (or read from it), so a table there no longer sends `step` to its `data_url` as a filter after the window closes.

### Fixed
- **A record's form fills in only itself.** On a page with another form of the same id (e.g. an *Add a venue* form above the list of venues), opening a record took that other form over: the record showed an empty form in create mode and the add form was gone. `setupForm()` keeps its element on the form's settings (`formMeta.formElement`, not saved with them) and the form block uses it, not `document.getElementById()`.

### Added
- **`ui:record-changed`**: a section of a table's record that changes the record itself (e.g. an html part with its own buttons, such as a venue's seat plan) dispatches this bubbling event; the record is fetched again, its form sections not being edited are drawn again from it, and the list refreshes. Several in a row fetch once.

### Fixed (review of #69 and #70, issues #71 and #72)
- **Lists: ticking rows shows the count and Clear again** with bulk actions off (the default). `bulk-actions.js` no longer needs the "Select any row" hint, which is only there with bulk actions on.
- **Rolling back the uid move puts the schema links back too**: menu items' tables, module menus' default table and entities' generated schemas (foundation's `UidUpgrade::restoreReferences()` / `restoreJsonKeys()`).
- **Forms in steps follow a step that appears or disappears** (a section's `showWhen`) on every change and keystroke: Next, Save and the steps are right at once, and a step shown that was hidden moves to the next one.
- **The Review step never shows a password** (by its schema type, also while shown as text).
- **Drafts**: a pending write can't bring a draft back after saving; a draft is the page's own (its address) as well as the person's; nothing is kept for someone signed out (a form built in a window knows who is signed in from the page's new `<meta name="iq-viewer">`); what the page filled in itself is never replaced by a draft; passwords are never kept.
- Button-style radios (`"display": "buttons"`) honour an option's `disabled` and `hint`, like the others.

### Changed
- The help page's "How do I delete my account?" answer: a 30-day countdown, stopped by signing in and choosing Keep my account (user-management's account deletion).
- **Form and table schema uids are UUIDv7.** New rows get a UUIDv7 (`Uid::make()`, needs foundation with `Support\Uid`). The migration `2026_12_09_000001_…_uids_to_uuid7` converts the rows there are: each old ULID becomes its UUIDv7 by a fixed rule (the same 128 bits with the version and variant set, so the time order is kept) and is kept in a new `legacy_uid` column; `uid` becomes 36 characters wide. Nothing is deleted and it can run again. Old links and API calls with ULIDs keep working: the routes take both (`Uid::PATTERN`) and foundation's `ConvertLegacyUids` sends a page to its new address (301) or converts the call in place. The places that saved one are converted with them: `navigation_items.table_schema_uid`, a module menu's `default-table-schema-uid`, an entity's generated `form_schema_uid` / `table_schema_uid`.

### Added
- **Forms in steps**: `"layout": "steps"` on a form schema shows one step at a time (each section is a step; sections with the same `"step"` share one), a numbered row of steps (on phones "Step 2 of 4 · Tickets"), Back / Next beside Save. Next checks only the step shown; an error on Save or from the server opens its step; hidden steps are skipped; a `"review": true` section summarises the steps before it with Edit links; the step is kept in the address (`?step=`); while creating, what was typed is kept on this browser until saved (Start over), each signed-in person's apart; the review lists a repeater's rows (e.g. each ticket with its price). Editing opens every step; view mode is not in steps. See docs/form-schema-data-and-pages.md.
- **Steps down the side**: `"stepsNav": "side"` (with `"layout": "steps"`) shows the steps down the left of the form instead of the row at the top: a line joining one node per step, a tick on the steps done, which stays in view while the form scrolls; where the form is narrower than 600 px (a phone, a small panel) the row comes back. A section with `"optional": true` says *Optional* under its step's name (a dashed ring until reached). Editing a record with the steps down the side, Save is on every step, so one part can be changed and saved.
- **Click any step to go to it**, in both layouts: one further on opens when nothing is missing in the steps on the way, otherwise the first of them opens and shows what is missing; a step holding something missing (Next, Save, or the server's answer) is marked in red, *Something is missing*, until it is filled in.
- Checkbox and radio options take `"hint"` (a line under the option) and `"disabled": true`.
- **A form section can stand out**: `"highlight": true` on a `section` field draws it as a tinted panel in the theme's colour, with a heart before its title (e.g. an optional donation). `.lab-form-section-highlight` in `7-form-modern.css`.

### Fixed
- **A repeatable group's card rows honour a field's `"size"`** (12: the whole row, 6: half; otherwise a third on wide screens, as before) and **show its `"helperText"`** under it; before, only yes/no questions showed a hint and every field took a third, so a long choice was cut ("Lakeside Comm…").
- **A form in steps opened in a window is in steps too** (e.g. *New event* from a list's Create button): the window's form showed every step at once. Back and Next sit beside the window's own Save, which shows on the last step.
- **`showWhen` on a group of checkboxes** matches when any box ticked is one of `equals` (it compared only the first box ticked), e.g. a section shown while the *Venue and seating* feature is ticked among others.
- **The app starts on a server whose files are read-only.** The one-time edit of the home page (setup link, then favicon) wrote to `resources/views` on start-up and failed with "Permission denied" when the app runs as a user that can't write there (a Docker image run as www-data), so even `artisan migrate` stopped. The edit is now skipped with a warning in the log.
- **Signing in by code goes on to the next page again**: a form whose server answers in the API envelope (`{"data": {"redirect_url": …}}`, e.g. user-management's sign-in API) is now followed to that address; the form only looked for `redirect_url` at the top level or under `response_schema.data`, so the page said "Signed in." and stayed.
- **No "ReverbClient is not defined" error on every page**: the layout started the Reverb client although `reverb.js` has it switched off; it now starts it only when the client is there.
- **A POST, PUT, PATCH or DELETE to an address that doesn't exist answers 404**, not 405 "Method not allowed": the catch-all for unknown addresses (2.7.0) answered GET only. The other methods get their own, outside the web group, so no "Page expired" (CSRF) comes first.
- **`local-time.js` is added to pages again in apps where it went missing**: the script was added to the `web` group through the router, and a module booting after this one (foundation, adding its own middleware through the HTTP kernel) copied the kernel's groups back over the router's, dropping it. Visitors then saw event times in UTC. It is now added through the kernel too, so the order the modules boot in no longer matters.
- **Pages keep knowing which view drew them after `local-time.js` is added** (2.8.0 replaced it with the page's text), so an app's tests with `assertViewIs` / `assertViewHas` work again, and the error pages report their view.
- **The bulk-action buttons on lists are hidden** (Archive, Delete, Duplicate, Export, Edit, Status, Assign, More): they did nothing yet. The *Select any row for bulk actions* hint goes too; Refresh and the row checkboxes stay. New setting `bulk_actions` (default off) brings them back once they work.
- **The record side panel's close (×) button is visible on every theme.** Some themes (Flatly) draw it white, so it vanished on the white panel header; it now takes the page's text colour (dark on light themes, light on dark ones). Modal and offcanvas headers too. Alerts and toasts keep the theme's own ×.

## [2.9.0] - 2026-12-02

### Fixed
- **A list's search, sort and page size stay in the address bar on any page**, not only on `/list/…`: a list placed on a module page (an event's attendees) keeps `?q`, `?sort`, `?page`, `?per_page` across a reload (only when the page has one list, so two lists don't overwrite each other).
- **Sorting by several columns** (Shift-click) is kept in the URL: `?sort=status,-created_at` (one column stays `?sort=name&dir=desc`).
- **The chosen page size is remembered** for each list on this browser, so opening the list again from the menu keeps it (the URL's `per_page` first, then the last choice, then the list's default).
- A list no longer makes its page wider than the screen (the side panel's close button, the search box and page buttons were pushed out of view).

## [2.8.0] - 2026-12-01

### Changed (dates and times the way each viewer wants)
- **The device's time zone and date format, on every page**: the new `public/js/local-time.js` (loaded on every app page; app.js no longer has its own copy) sets the cookies `iq_tz` (e.g. `Asia/Kolkata`) and `iq_fmt` (the device's date order and clock, e.g. `dmy-12`, `mdy-24`) on each page, so the server shows dates and times that way (foundation `LocalTime`); a new session or another country is picked up straight away. It replaces the one-time `POST /timezone` that stopped after the first session. Display only.
- **Last login** in the user menu: the viewer's time zone and format (was fixed to India time). Needs foundation 2.3.
- **On every web page, whatever its layout**: middleware (`InjectLocalTimeScript`, in the `web` group) adds `local-time.js` just before `</body>` of any HTML page that doesn't load it yet (an app's own website, a module's standalone page, a custom layout), so visitors see times in their browser's zone and format from the first page: the times the server marked (foundation `LocalTime::html`) are rewritten in the browser. JSON, downloads, CSV and redirects are left alone. To opt out: the setting **`local_time_script`** (off: never), the setting **`local_time_exclude`** (addresses, e.g. `admin/print/*, embed/*`), or one page with `<meta name="iq-local-time" content="off">`.

## [2.7.0] - 2026-12-01

### Added (error pages)
- **Error pages for every app** (404, 403, 401, 419 page expired, 429, 500, 503; any other 4xx/5xx gets a general page): a clear title, a plain message, *Go to home* and *Go back* / *Try again* (*Sign in* for a visitor on 401/403/419).
  - **Signed in:** inside the normal app layout (menu and all); *Go to home* opens the dashboard.
  - **Not signed in, and every server error (5xx):** a page of its own that needs no database. New settings **`error_page_font`** (a Google Fonts family, default *Inter*), **`error_page_color`** (buttons and icon, `#2563eb`), **`error_page_background`** (`#f5f6fa`), **`error_page_text_color`** (`#1f2330`).
  - Left to Laravel: JSON requests, errors with `APP_DEBUG` on, and any code the app has its own `resources/views/errors/{code}.blade.php` for. The views can be overridden in `resources/views/vendor/userinterface/errors/` (`app`, `guest`).
  - A `Route::fallback` (with the `web` middleware) makes unknown addresses 404 with the session loaded, so signed-in people see their layout; an app's own fallback replaces it.

## [2.6.0] - 2026-11-30

### Changed (form skeleton, section text)
- **The loading skeleton follows the form better**: amount buttons (`"display": "buttons"`) show as button-shaped bars, and a field shown only after a choice (`showWhen`, e.g. *Your amount* after *Other amount*) isn't drawn until that choice is made (the page's values or the fields' defaults decide).
- **A section's description keeps its line breaks** (e.g. a pass, what it includes, a note on separate lines).

## [2.5.0] - 2026-11-30

### Added (radio buttons)
- **`"display": "buttons"` on a radio field** draws its choices as a row of buttons (e.g. amounts *₹500 · ₹1,000 · Other amount*); still real radios, so values, `showWhen` and `required` work as before. An option's `"badge"` (e.g. *Suggested*) shows on it and `"highlight": true` gives it a stronger outline. An option with `"clear": true` (e.g. *No thanks*) is a plain text button, shown only once something is picked, that un-picks it.

### Added
- **The QR code library (qrcodejs 1.0.0) is served by the app** (`public/libs`, SRI-checked, on demand: `VendorLibraries::script('qrcodejs')`), so a QR code no longer depends on a CDN that a network, firewall or blocker may stop (the pay page's QR stayed empty).

### Fixed (forms that are just a button)
- **A button-only form loads as a button**: a form with no fields (e.g. *Continue to payment*, *Unlock for changes*, *Send again*) showed the generic form skeleton (big field boxes) while loading; it now shows one button-sized placeholder.
- Once loaded, such a form's button has no action-bar line or gap above it, so it sits in line with the buttons next to it.

### Added (repeater)
- **A row's field may follow a field of the form around it**: a sub-field's `showWhen` naming a field the row doesn't have looks it up in the form (e.g. each guest's meal shows only while the form's *How will you attend?* is *In person*). Rows added later follow it too; a hidden field isn't required or sent.
- **`requiredWhen`** on a repeater sub-field: `{"field": "member", "equals": true}` keeps the field shown but required (with its star) only while that sibling has the value, e.g. a guest's email and mobile, needed only for a guest joining as a member. Works with `showWhen` (a hidden field is never required).

## [2.3.0] - 2026-11-27

### Fixed (form skeleton)
- **The loading skeleton keeps the gap above the buttons**: its button row has the real action bar's spacing and line (`lab-form-actions`) and button-sized placeholders, so it no longer sits on the last field.

### Added (forms)
- **`lab-form:submitted` can be cancelled**: a page that shows a form's result itself calls `event.preventDefault()`, and the form then doesn't reload the page (a server's `redirect_url` is still followed).
- **Field options `"digitsOnly": true`** (only digits can be typed or pasted, at most `maxLength`), **`"inputmode"`** and **`"autocomplete"`** (e.g. a verification code: numeric keyboard, filled from the SMS or email).

### Added (repeaters)
- **`"fixedRows": true`**: the rows given, with no *Add* or *Remove* (e.g. correcting a registration's guests).
- **A sub-field's `"readonly": true`**: shown, not changeable, still sent (a select or checkbox ignores changes; Yes / No buttons are disabled).

## [2.2.0] – 2026-11-27

_Also covers 2.0.1, 2.1.0 and 2.1.1, which were tagged without their own heading._

### Fixed (number fields)
### Added (tables on any page)
- **`userinterface::components.table`**: the list page's actions bar and table as a partial, so a module page can show a generic table (e.g. an event's attendees under its totals). `dataUrl` gives that table its own rows: `<table class="lab-table" data-data-url="…">` replaces the schema's `data_url` for the page.

- **`"min": 0` was ignored** (0 was treated as "not set"), so amounts could go negative. `min`, `max` and `step` of 0 now apply, also in repeater rows (which had no number limits at all).
- **A number field that can't go below 0 blocks the minus sign** (and `e`); a pasted negative becomes positive.

### Fixed (saving in a table's side panel)
- **Row clicks only open rows of the list itself**: a click inside an open record or form (an edit form's field, a table inside a record or cell) no longer reaches the list's row handler, which opened the record again in view mode (table mode: an edit switched to the split view).
- **The side panel's title** uses a record's `reference` (or `label`) before its uid: a payment or an order shows *ORD-0001*, not its id.
- **Editing a record in a list's side panel** (e.g. a product): after *Save*, the panel stayed in edit mode. It now shows the saved record (read-only) and updates its row in the list.

### Added (modern forms)
- **Repeater rows as cards** (`"rowLabel": "Guest"`): each row is a card titled *Guest 1*, *Guest 2*… (renumbered on remove) with a *Remove* link, its fields in a wrapping grid, and a checkbox as a question with **Yes / No** buttons on its own line (with its `helperText`). Adding or removing a row fires `change` on the form. Without `rowLabel`, rows are compact lines as before.
- **Repeater sub-field `default`**: a new row starts with it (e.g. *Adult*, *+91*).
- **Repeater select options with `showWhen`**: an option is offered only while another field in the row has a value (e.g. *Child* only while *Joining as a member?* is No); if the chosen option goes away, the first one still offered is chosen.
- **Short radio groups on one row** (up to 3 options with short labels, e.g. *Veg / Non-veg*); `"inline": true|false` decides it.
- **Sections carry `data-section-id`** (their schema id), so a page can fill a section (e.g. a live total).
- Styles: `.lab-repeater-card`, `.lab-order-summary`.

### Added (repeater rows)
- **`showWhen` inside a repeater row** (e.g. a guest's school fields only when *Alumnus?* is ticked): hidden fields aren't required or sent, and a field also hides when the one it depends on is hidden.

### Fixed (forms)
- **Sections in modal forms**: a form opened in a modal (e.g. New event) drew each section heading ("Event", "When and where"…) as a text box. Modals now show sections as on a page: a heading panel with the fields after it inside.
- **Forms of only a button** (e.g. Cancel my registration, Pay membership): setting them up read `APP_ENV`, which only the form builder page defines, so they broke and their button didn't work. Fixed.

### Added (forms)
- **`showWhen` follows chains and hidden fields aren't required**: a field also hides when the field it depends on is hidden (e.g. *Valid from* needs *Valid*, hidden for a physical item); a hidden field's `required` waits until it shows, so hidden fields never block saving.
- **Required radio groups** are checked by the browser (one option must be chosen).
- **A field's `default`** fills it in create and edit when there's no value yet (e.g. *Where: In person*). Before, only hidden fields used it.
- **Repeaters**: a `hidden` sub-field is kept in its row and sent, without a column (e.g. a ticket's product id); in view mode a select whose options come from an address shows the option's label, not its value.
- **Fields that show only when another field has a value**: `"showWhen": {"field": "is_paid", "equals": true}` (a checkbox compares ticked / not ticked; `equals` may be a list). In create and edit they appear (with a short fade) and hide as the user ticks or changes the other field; in view mode they follow the record's value. Used by the event form's paid fields.

### Changed (the form schema line)
- **"Form Rendered by Form Schema: slug" is a setting**: `form_schema_label` = `debug` (default: only while APP_DEBUG is on), `always` or `never`; `form_schema_label_roles` = the roles that see it, comma separated (default `super-admin`; empty: everyone signed in). Members and org-admins no longer see it. Test: `FormSchemaLabelTest`.

### Changed (submitting a form)
- **The button shows what is happening at once**, before image crops and reCAPTCHA: *Verifying…* (log in, OTP), *Saving…*, *Recording…*, *Deleting…*, *Cancelling…*, *Uploading…*, *Sending…*, *Registering…*, *Processing…* (pay), else *Submitting…*. The word comes from the button's text, or from the method (PUT: Saving, DELETE: Deleting); a schema (or one of its modes) may set its own with `"submittingLabel"`. It keeps that word, disabled, until the next page opens. Pressing Enter again doesn't send twice.
- **After a successful submit the form always goes somewhere**: to the server's `redirect_url`, else for a form on its own page (not in a modal, a table record or an inbox detail, which refresh themselves) the page reloads, showing the saved state. A schema may set `"successRedirect"`: `"reload"`, `"none"` (stay), or a URL (`{uid}` is the record's uid).
- **Edit on a form standing on its own page now keeps the values** (e.g. Payment settings, school records): Edit switches the same form to edit mode in place with the values the page gave it (`formData`); Cancel shows them read-only again. Before, Edit opened the generic `/…/edit/{uid}` page, which loads the record from the entity API and opened empty for forms without an entity.
- **The success message survives the redirect**: it shows as a snackbar on the next page (unless the schema has `disableSnackbar`).

### Added (repeaters)
- **A repeater's select can load its options from a module endpoint** (`"optionsFrom": {"url"}`, loaded once per address and shared by every row), e.g. the products of a bundle. Required selects in a repeater are now required in the browser too.

### Fixed
- **Submit buttons in modals showed no "Submitting…"** and could be pressed twice (the form engine didn't find the modal's button), so forms looked like they did nothing. The button now shows **Submitting…** and stays disabled until the answer (and the redirect) comes. Rebuild the bundle.
- **A single checkbox lost its value in edit mode**: it was drawn unticked although the record had it on (it is named `{id}[]` with the id `{id}-1`, so filling the form never found it), and saving switched the setting off (e.g. an event's "Registration open"). It is now ticked from its value (true / 1 / "1" / "true"); checkbox and radio groups compare values as text. Rebuild the bundle.
- **Lists of rows sent with a file were split one field per row** (e.g. the membership application with a proof file: "Choose what you completed…" for every row). Multipart arrays are now indexed (`rows[0][level]`), not `rows[][level]`. Rebuild the bundle.
- **The form component accepts `formData` / `meta` as arrays** (JSON-encodes them) instead of crashing with "htmlspecialchars(): Argument #1 must be of type string, array given" when an including view passes or leaks an array.

### Fixed (test round 2)
- **Create in a modal did nothing when the same form was open in the record panel** (e.g. New organisation while an organisation was open): the footer button found its form by id and got the read-only one. It now submits its own form.
- **Two Cancel rows** under some forms: an empty `actions` list also built a second footer.
- **Edit on a record:** a read-only form without a heading had no header row, so no Edit / Delete. The row is drawn whenever the record can be edited or deleted.
- **One failing record section no longer replaces the whole panel** with the raw "Record Information" list; the console names the section.
- **"Form Rendered by Form Schema: slug"** (debug) is added by the form engine, so forms in modals and record sections show it too.
- **List pages show the table's name and description** ("People and roles") instead of "List view of {entity}". Bulk actions read the entity from `data-entity`.

### Added
- **Per-record Edit / Delete:** a row's `_can: {edit, delete}` hides the buttons for records the user may not change (the endpoints still check).

### Fixed (test round 1)
- **The browser tab shows the app's name** (entered at setup, conf `app_name`) instead of `APP_NAME` from `.env` ("Laravel"). `Assets::appName()`; footers too.
- **Browser tab icon:** new conf `favicon` (path in the app's `public/` or a URL). Empty: the app's logo (once setup set one), else the default icon. `Assets::faviconUrl()`.
- **Minibar labels stay on one line** and end with "…"; the full name is the tab's tooltip (was: wrapped onto two lines).

### Added
- **Required fields show a red `*`** after their label in schema forms (text, select, radio and checkbox groups, floating labels, and a single required checkbox such as "I agree…", which is now also required in the browser).
- **A single checkbox can carry links** (`"links": [{"label", "url"}]`), shown after its label and opened in a new tab (e.g. the Terms someone agrees to).
- **Table "create" can name a `permission`:** the Create button shows only to users who have it (the endpoint still checks).
- While debugging, the line under every schema form names its form schema: "Form Rendered by Form Schema: `slug`" (a form without it is hand-written).
- Rebuild the bundle (`npm run build`) for installs that run with `APP_DEBUG` off.

### Fixed
- **Sidebar and minibar looked different (and broken) for some users:** sidebar items showed as white boxes on the tinted sidebar. Items now sit on the sidebar background as rounded rows (tinted on hover, filled for the current page), and the minibar tabs are rounded tiles with only the current module filled. The minibar's unclosed `<div>` and its white border line are gone. One set of styles for every user and role.

### Added
- **Modern forms** (edit and create mode, `public/css/7-form-modern.css`): labels above larger rounded inputs with a soft focus ring, wrapping helper text, and a **sticky action bar** (Save / Cancel stay visible at the bottom of long forms). Phones: 16px inputs (no iOS zoom), taller touch targets, buttons sharing the full width, room for the home indicator.
- **`"type": "section"` fields:** a titled group with an optional description (`{"id", "type": "section", "label", "description"}`). The fields after it, up to the next section, sit inside a soft rounded panel with the title on top (edit and view mode). Never submitted or validated (`isLayoutField`).
- **Table schema `data_url`:** rows come from the module's own endpoint instead of foundation's entity API: same parameters (`offset`, `length`, `search`, `sort`) and response (`response_schema.data` + `meta.pagination.total`), plus the page's own query parameters (e.g. `?status=` from a navigation tab). A record opens from `{data_url}/{uid}`. Lets a module decide which rows a user sees (e.g. an organisation admin's own organisations). Table mode, split mode, search, sort, paging and list URLs work as before.
- **Record sections** (table schema `record`): a record shows as several parts, one under another, in the split panel and the full-width record: `{"form": slug, "mode": "view"|"edit"}`, `{"component": key}`, `{"html": url}` (HTML the module renders for the record, `{uid}` replaced; for lists such as files or history), each optionally `"when": {field: [values]}` and `"title"`. A form's `{uid}` is the record's. After a section's form saves, the record reloads in place and the list refreshes.
- **`{uid}` in a field's `optionsFrom.url`** is replaced with the form's record uid (`data-entity-uid`), like the form's endpoint, so options can depend on the record (e.g. community's matching records for an application).
- **Header widgets from other modules:** the header shows every service tagged `header-widgets` (`render(?Authenticatable $user): ?string`), e.g. organisation's switcher. user-interface doesn't depend on those modules.
- **Breadcrumbs on every page**, built from navigation: `Module › Item › Tab › page`. A page adds its last crumb with `@section('breadcrumb', …)`. On phones they show as a "‹ back" link. Diglactic definitions still win where they exist.
  - The module crumb links to the module's dashboard; on the dashboard it is the only crumb.
- **Tabs from navigation:** a page shows the tabs (child items) of its sidebar item, so no `$tabs` array is needed. The sidebar reads `navigation_items` when foundation has them, and falls back to the old menu JSON.
  - A sidebar item's own page is shown where its "own page" tab sits in the order, not always first.
  - Clicking a module opens its dashboard, wherever the dashboard is in the sidebar order (it opened the first item).

- **List page URLs** (`docs/record-components.md`): the address bar follows the list without reloading the page.
  - `/list/{table}/view|edit/form/{form}/data/{uid}` opens a record, and `/list/{table}/create/form/{form}` the create form.
  - `{form}` is the form schema's uid. The form API now finds a form by slug or uid, and returns its `schemaUid` and `schemaSlug` with the schema.
  - `?mode=table|split` sets the view mode, and `?q`, `sort`/`dir`, `page`, `per_page` set the search, sort and paging.
  - Back and Forward work, and a reload or shared link opens the same state (`public/js/table/table-url-state.js`).
- **Table view:** a row click opens the record **full width in place of the table**; it used to switch to split view. Its close button brings the table back, and split view still opens records in the right panel.
- **List page loading placeholders for each view mode:**
  - the page-load skeleton matches what will show: the table in table view, or the list and the record panel in split view, with the record full width or on the right when the URL names one (one panel at a time on small screens);
  - the mode comes from `?mode`, the browser's saved mode or the default;
  - rows that load show placeholder rows (columns, or a picture and two lines in split view) instead of a "Loading…" spinner;
  - a record opened from the URL shows its placeholder instead of "Select an item".
- **Form schema `modes.view.component`:** the component a form shows in view mode, in the table's right panel, the full width record and the standalone `/view/{form}/{uid}` page. Edit shows the fields.

### Changed
- **Tabs:**
  - one scrollable line on phones, with icon and label side by side and the active tab in view;
  - labels are printed as text (they were raw HTML);
  - the placeholder "history" tab is removed;
  - a view's own `$tabs` array is deprecated;
  - the list page no longer repeats its title as a tab.
- **Business entities in tables and forms:** a schema `"entity": "business-entity/{slug}"` lists, loads, saves and deletes its records through foundation's business entity API.
- JS: `entityApiUrl(path)` and `entityRecordUrl(action, entity, uid)` in `api-client.js` build entity and business entity API URLs (base `window.ENTITY_API_BASE`, default `/api/foundation/v1`).
- **Record components by key** (`Support\RecordComponents`, `docs/record-components.md`):
  - table schemas name their list and right-panel components by key, e.g. `"details_component": "user.details"`;
  - modules keep them in `resources/views/records/{type}/` and register them in their provider;
  - `Contracts\RecordComponentSource` (tag `record-component-sources`) lets stored components override files later.
- **Right panel components read the full record:** the row merged with the record from `details_source` or, by default, the table's form's `dataEndpoint`.
- New binding type `badges`, e.g. a user's roles from `labels.roles`.
- Bindings: `"prefix"` puts a path before a bare stored file name, e.g. a profile picture's `/profile-picture/`. Full URLs are left as they are.
- **The right panel shows a record-shaped skeleton** (picture, title, rows) while a component loads. It used to show the form's skeleton.
- **Form fields: `"type": "repeater"`**, a repeatable group of rows with the same `fields` (`public/js/form/repeater-field.js`):
  - the value is the whole list `[{uid?, field, meta: {}}]`;
  - edit mode shows a card per row with remove and add buttons; view mode shows a small table.
  - Business entity forms use it for has-many parts.
- Form fields: `"optionsFrom": {"url": …, "empty": "…"}` adds a first "nothing" option. In view mode, a checkbox group shows the labels of the picked options, not their values.
- **Tables:** in table view, clicking a row switches to split view with that record's details on the right and the row selected; the details' close button returns to table view (Ctrl/Cmd/Shift-click on the name link still opens it in a new tab).
- **Tables:** table schema `"create": {"form": "<form schema>", "label": "Create user"}` adds a Create button to the list page's action row; it opens that form in create mode in a modal and reloads the table after saving. `showModal({formId, formMode: 'create'})` renders a schema's create mode.
- Form fields: `"requiredIn": ["create"]` (required only in those modes). Modal forms use the same responsive field widths as page forms.
- **Help, Privacy policy and Terms pages** (`/help`, `/privacy-policy`, `/terms-conditions`, public). Editable templates are published to the app (`resources/views/vendor/userinterface/pages`) on install and never overwritten. A "template page" note shows to developers (APP_DEBUG) and super-admins until `$isTemplate = false`. Settings `help_url`, `privacy_url`, `terms_url` link external pages instead. The user menu links point here (they were `#`).
- Form schema: a field can load its options with `"optionsFrom": {"master_data": "theme", "exclude": [...], "empty": "..."}` (filled in when the schema is served) or `"optionsFrom": {"url": "/..."}` (fetched by the browser with the user's session).
- Form schema: `"dataEndpoint"` (with `{uid}`) loads the record from the schema's own endpoint instead of the generic entity API.
- Form fields: `"readonly": true` shows a value in edit mode without letting it change.
- Form fields: `"showIn": ["edit"]` (only shown and submitted in those modes), `"omitIfEmpty": true` (a blank value is not sent, e.g. "new password"), `"display": "status"` (view mode: the same `badge text-bg-{status}` as the status component) and `"display": "badge"` (neutral badges), `"type": "image"` (view mode picture) and field `"actions"` that open another form schema in a modal.
- Form fields: `"type": "file"` with `"crop": {"aspectRatio": 1, "maxSize": 1024}` lets the user choose the area of an image before upload (drag / resize, mouse and touch; `public/js/form/image-crop-field.js`); the cropped image is what is submitted. Modal forms show a skeleton shaped like the form while loading.
- Form schema: `modes.view.editUrl` shows the Edit icon for forms that are not entity records (e.g. My Profile -> Settings).

### Changed (form layout)
- View mode is a details grid (small muted label above a medium-weight value, spacing instead of divider lines) instead of disabled-looking input boxes; the loading skeletons match.
- `"defaultFieldSize": "auto"`: one column on phones; from tablet width, short inputs sit two per row and wide content (textarea, file, image, option groups) keeps the full width. Used by the profile, settings and admin forms. The server-rendered skeleton now uses the same responsive column classes as the form (it used one fixed width).

### Changed
- **The entity data API moved to iquesters/foundation**: the controller, `Services\Entity\*`, `DynamicEntityListQuery`, `EntityListParams` and `EntityScopeResolver`. This module now keeps presentation only. Requires iquesters/foundation `^2.1`.
  - The JS uses `/api/foundation/v1/entity/...` (see foundation `docs/developer/entity-api.md`).
  - **Deprecated, removed in 3.0:**
    - table schema `summary_component` (now `row_component`), `details_component` (now the form's `modes.view.component`) and `details_source` (the form's `dataEndpoint`); still read;
    - component names given as view paths (`userinterface::components.lab-user-*`): use registered keys. The `lab-user-*` views moved to user-management (`user.summary`, `user.details`);
    - `/api/user-interface/v1/entity/...` and `/api/entity/...` (now served by foundation's controller);
    - the old `Iquesters\UserInterface\Services\Entity\*`, `Http\Controllers\DynamicEntityController`, `Http\Query\DynamicEntityListQuery`, `Constants\EntityListParams` and `Contracts\EntityScopeResolver` class names, which resolve to foundation's classes (`src/deprecated-aliases.php`).
- Flash messages in the app layout show as toasts (same as the auth pages), once.
- View mode shows a select's option label instead of its stored value; empty values show "—".
- Picture changer: script moved to `public/js/image-changer.js`; "Remove image" only when there is an uploaded picture; Save without pressing Crop crops the current selection (it uploaded a blank image); the default crop is the largest centred square.
- Phones: page content and toasts stay above the bottom module bar; upload buttons show their labels; the auth card uses less padding.

### Fixed
- **Minibar labels were cut off** ("oundation"): a vertical tab was 80px wide in the 70px minibar. Tabs now fill the bar and labels wrap to two lines. Module names read as words ("User Interface"; a module can set the `module_label` meta).
- **The Organisations page opened user-interface's sidebar** (Dashboard, Forms, Tables, Navigation): user-interface's seeder still declared an "All Organisations" item, which belongs to the organisation module. Removed; `user-interface:seed` hides it. User-interface's own "Navigation" item (the module order table) is now "Module order", apart from foundation's Navigation editor.
- **Tabs that differ only by query string** (e.g. `?status=approved`): such a tab is active when the page has its values (other parameters such as `?mode=table` may be there too). Before, every tab of the page matched its path and the last one was highlighted.
- Merged Track B (user-interface#55): its updated entity API test expectations apply to the copies in foundation (`tests/Feature/EntityApiTest.php`, `EntityPermissionTest.php`), which moved there with the entity API.
- **Form errors in a modal showed up to three times** (e.g. "The given data was invalid." twice plus the field message). The modal repeated the form's messages, once for `lab-form:*` and again for the old `shoz-form:*` alias. Now the form alone shows them: under each field, or one toast for errors not tied to a field. The modal only closes on success.
- **Errors for meta fields** (sent by the entity API as `meta.batch`) now show under the field instead of in a toast.
- **Form buttons above the fields** (e.g. "Continue" above "Email address" on `/auth/unified`): the fields wait for the record and remote options, but the form added its default buttons without waiting for them. The buttons now come after the fields.
- **Table split view with a form that has its own `dataEndpoint`** (e.g. Users with roles): the panel showed "—" for most fields.
  - **Cause:** the table passed its list row to the form, and the form used that row as its record, but its fields have other keys (`user__name`).
  - **Fix:** such a form now loads its record from `dataEndpoint`; switching between view and edit reuses that record.
  - Forms without `dataEndpoint`, and the right panel's order (component → form in view mode → default row component), are unchanged.
- **Phones:** a table's page-size select and search box share one row, with the search on the right.
- **List page actions:** the **Create** button is outlined and sits on the right, before the table/split view switch.
- **List page skeleton:** keeps the same gap below the actions bar as the loaded table, so nothing moves when the table appears.
- **Right panel, no jump:** the Edit/Delete row of a component-backed record is added before loading, so the skeleton sits where the component will render.
- **Phones and tablets, split view:** one panel at a time.
  - The list fills the width; an opened record covers it, and its close button returns to the list. Deleting the record does the same.
  - The resizer is hidden; desktop is unchanged.
- **Phones and tablets:** after scrolling, page content (breadcrumb, headings) showed through a gap at the top of the open sidebar.
  - The sidebar now starts at the header's bottom edge, kept in place on scroll and resize (`--ui-sidebar-top`, `public/js/app.js`).
  - It fills the rest of the screen and scrolls its own menu; its last items stay above the bottom module bar.
- The user menu avatar used a relative path that broke on nested URLs.

## [2.0.0] – 2026-11-17

### Settings engine
- Validation rules for the UI and snackbar settings (`nav style`, tabs, `vendor_assets`, toast position…).

### Front-end assets
- **One bundled script:** `public/js` is built into `public/dist/userinterface.js` (`npm run build`, no npm
  dependencies). The layout loads the bundle when `APP_DEBUG` is off (1 request instead of ~37) and the individual
  files while debugging. CI checks the bundle is up to date.
- **Self-hosted libraries:** jQuery, Bootstrap JS, Font Awesome (+ webfonts), DataTables and JSON Editor ship in
  `public/libs` (downloaded and SRI-verified by `npm run libs`). New setting `vendor_assets` (`local` default, `cdn`).
  Removed the unused Google Font request. See `docs/frontend-assets.md`.

### Housekeeping
- `console.log` calls go through `window.uiDebug` (only with `APP_DEBUG`); removed the `/pkg-test` debug route and commented-out code; added Pint/Larastan, test CI, `.gitattributes`, `SECURITY.md`, `CONTRIBUTING.md`, `UPGRADE.md` and composer metadata.

### Breaking
- Requires PHP 8.3, Laravel 12/13 and spatie/laravel-permission 8.
- `config/userinterface.php` removed; all settings come from the DB conf (`UserInterfaceConf`). See [docs/configuration.md](docs/configuration.md).
- `form_values` table removed.
- user-management is optional; no hard dependency on the host app.

### Added
- Schema forms: file uploads (multipart), action `align` (start|center|end), reCAPTCHA v3 token via `recaptchaAction`.
- Generic entity API: payload validation from field definitions, per-entity permissions.
- Onboarding-aware home banner and module favicon.
- Auth layout: `@section('auth-card-class')` to size the card.
- Testbench test suite.

### Changed
- Auth layout shows flashed `status` / `success` / `error` messages as toasts instead of inline alerts.
- Form loading skeleton matches the real form (textarea rows, label height, spacing, button alignment and size).
- Assets served statically when published; DataTables/JSON editor skipped on auth pages.
- `DynamicEntityController` split into entity services.
- Logging uses foundation's `Loggable`.

### Performance
- App pages: about 1,200 → 45 queries per page (dashboard ~1 s → ~0.25 s locally). Module navigation is built
  once per request by the scoped `Support\NavigationMenu` instead of per view composed and per tab include.

### Changed (API)
- API served at `/api/user-interface/v1/...` (`routes/api.v1.php`, declared in `composer.json`), rate-limited
  to 300 requests/min. The module's JS uses it via `uiApiUrl()` (base in `window.UI_API_BASE`).
- The unversioned `/api/entity/...`, `/api/noauth/form/...`, `/api/form/...`, `/api/auth/table/...` and
  `/api/components/templates/...` URLs are **deprecated aliases**, removed in a later release.

### Fixed
- Duplicate `master-data.update` route (also defined by foundation) broke `php artisan route:cache`.

### Changed
- `Support\Assets` extends foundation's `ModuleAssets` (shared asset route/URL logic).
- `UserInterfaceServiceProvider` (407 → ~110 lines) extends foundation's `BaseServiceProvider`, configured by
  `Package\UserInterfacePackageInfo`. Asset route/URLs, theme and CSS/JS discovery moved to `Support\Assets`, the
  Sanctum install step to `Install\InstallSteps`. The static helpers views use stay on the provider.
- Form-level errors (not tied to a field) show as an error toast instead of a red box in the form; error toasts stay ~8 s.

### Removed
- Unused `getAssetVersion()` and the unused `$defaultcache` parameter of `getCssUrl()` / `getJsUrl()`.

### Security
- Toast messages are inserted as text, not HTML (server messages could inject markup).

### Added
- Entity list API: free-text `?search=` across text columns and meta values (LIKE wildcards matched literally, 100-char cap).

### Fixed
- Table search and column sorting did nothing: the table now sends the search term (debounced 400 ms) and the
  sorted column to the API, and resets its row cache when either changes. Only columns the server can sort are sortable.
- Table split view: the detail panel shows a form-shaped skeleton instead of a spinner followed by a generic
  skeleton. It uses the form schema (prefetched on click) so header, field grid, value boxes and buttons match the
  real form; the edit/view switch uses the same skeleton.
- Sidebar is rendered on the server: no "Loading menu…" flash after page load, and the current page's module
  tab and menu item are highlighted. Pages not in any menu still reopen the last-used module.
- Entity API hides soft-deleted records.
- Sanctum auto-publish created duplicate migrations.
- Blade echoes inside HTML comments broke `/form/list`.
- Database: timestamped migrations, audit FKs on schema tables.

### Security
- Generic entity API allowlist, page-size cap, admin-only routes.
- Path traversal in `/vendor/userinterface/{path}`.
