# Configuration

## Source

All runtime settings come from the database, read through:

```php
ConfProvider::from(Module::USER_INFE)->app_layout;
```

- Defaults are defined in `src/Config/UserInterfaceConf.php` (`prepareDefault()`) and seeded into
  `master_data` / `master_data_metas`.
- A key missing from the DB falls back to its default.

There is no `config/userinterface.php` and no `.env` keys; the DB is the only source.

## Keys

| Key | Default | Purpose |
|---|---|---|
| `auth_layout` | `userinterface::layouts.auth` | Layout for auth pages |
| `app_layout` | `userinterface::layouts.app` | App shell layout |
| `logo` | `img/logo.png` | Brand logo (URL, path or package asset) |
| `app_name` | `Iquesters` | Set by first-run setup |
| `page_logo` | empty | Logo on this app's own pages (header, sign-in). Empty: `logo`, which emails also show |
| `page_name` | empty | Name in the browser tab ("Events \| Name"). Empty: the application's name, which emails also use |
| `app_description` | `Iquesters Application` | Set by first-run setup |
| `large_screen_nav_style` | `minibar` | `minibar` (left sidebar) or `header` (module tabs) |
| `large_screen_module_tabs` | `7` | Modules shown before the rest go into a dropdown |
| `small_screen_bottom_tabs` | `4` | Mobile bottom tab count |
| `small_screen_featured_tab` | empty | Featured module on mobile (e.g. `dashboard`) |
| `small_screen_featured_position` | `center` | `center`, `left` or `right` |
| `snackbar_conf.*` | | Toast position, stacking and timing |
| `vendor_assets` | `local` | Third-party JS/CSS (jQuery, Bootstrap, Font Awesome, DataTables, JSON Editor): `local` = self-hosted copies shipped in `public/libs`, `cdn` = public CDNs. See [frontend-assets.md](frontend-assets.md) |
| `error_page_font` | `Inter` | Error pages (404, 500…) for people not signed in and every server error: a Google Fonts family name, e.g. `Poppins` |
| `error_page_color` | `#2563eb` | Those pages' buttons and icon |
| `error_page_background` | `#f5f6fa` | Those pages' background |
| `error_page_text_color` | `#1f2330` | Those pages' text |
| `local_time_script` | `true` | Add `public/js/local-time.js` before `</body>` on every web page (each person's own time zone and date format). Off: never |
| `local_time_exclude` | empty | Addresses it is not added to, comma separated, e.g. `admin/print/*, embed/*`. One page can also opt out with `<meta name="iq-local-time" content="off">` |
| `bulk_actions` | `false` | The bulk actions on selected list rows (Archive, Delete, Duplicate, Export, Edit, Status, Assign, More). Off until they work: the buttons and the *Select any row for bulk actions* hint are hidden; rows can still be ticked |

## Error pages

`Support\ErrorPages` shows 404, 403, 401, 419, 429, 500 and 503 pages (others get a general page). Signed in: inside the app layout (`userinterface::errors.app`). Not signed in, and every 5xx: a page of its own that needs no database (`userinterface::errors.guest`), styled by the four `error_page_*` settings. JSON requests, `APP_DEBUG` on, and codes with the app's own `resources/views/errors/{code}.blade.php` are left to Laravel. Override the views in `resources/views/vendor/userinterface/errors/`.

## Auth layout notes

- Card width: pages can set `@section('auth-card-class', '…')`; default is `col-md-8`.
- Flashed `status` / `success` / `error` session messages are shown as toasts (no inline alerts).
