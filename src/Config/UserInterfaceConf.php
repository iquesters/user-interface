<?php

namespace Iquesters\UserInterface\Config;

use Iquesters\Foundation\Enums\Module;
use Iquesters\Foundation\Support\BaseConf;

class UserInterfaceConf extends BaseConf
{
    protected ?string $identifier = Module::USER_INFE;

    protected string $auth_layout;

    protected string $app_layout;

    protected string $logo;

    protected string $app_name;

    /**
     * The logo and the name in the browser tab on this app's own pages, when they differ from
     * the application's (logo, app_name), which emails show. Empty: those.
     */
    protected string $page_logo;

    protected string $page_name;

    /** Browser tab icon (path in the app's public/ or a URL). Empty: the logo, else the default icon. */
    protected string $favicon;

    protected string $app_description;

    protected string $large_screen_nav_style;

    protected int $large_screen_module_tabs;

    protected int $small_screen_bottom_tabs;

    protected string $small_screen_featured_tab;

    protected string $small_screen_featured_position;

    protected SnackbarConf $snackbar_conf;

    /** Third-party JS/CSS (jQuery, Bootstrap, Font Awesome, DataTables, JSON Editor): local | cdn */
    protected string $vendor_assets;

    /**
     * Help / Privacy / Terms links in the user menu and page footers. Empty: the
     * module's own pages (/help, /privacy-policy, /terms-conditions), whose
     * templates are published to resources/views/vendor/userinterface/pages.
     * Set a URL to link an external page instead.
     */
    protected string $help_url;

    protected string $privacy_url;

    protected string $terms_url;

    /**
     * The line "Form Rendered by Form Schema: slug" under forms:
     * debug (only with APP_DEBUG) | always | never.
     */
    protected string $form_schema_label;

    /** Roles that see that line, comma separated; empty: everyone signed in. */
    protected string $form_schema_label_roles;

    /**
     * Error pages (404, 500…) for people not signed in, and every server error
     * (signed in, they use the app layout): a Google Fonts family name, e.g.
     * "Inter", "Poppins"; the button and icon colour; the page background; the
     * text colour (#rrggbb). See Support\ErrorPages.
     */
    protected string $error_page_font;

    protected string $error_page_color;

    protected string $error_page_background;

    protected string $error_page_text_color;

    /**
     * Dates and times in each person's own time zone and format: the script
     * (public/js/local-time.js) added to every web page before </body>
     * (Http\Middleware\InjectLocalTimeScript). Off: never added. Exclude:
     * addresses left alone, comma separated (e.g. "admin/print/*, embed/*");
     * one page can also opt out with <meta name="iq-local-time" content="off">.
     */
    protected bool $local_time_script;

    protected string $local_time_exclude;

    /**
     * The bulk actions on selected list rows (Archive, Delete, Duplicate, Export,
     * Edit, Status, Assign, More). Off until they work: the buttons and the
     * "Select any row for bulk actions" hint are not shown; rows can still be ticked.
     */
    protected bool $bulk_actions;

    protected function prepareDefault(BaseConf $default_values)
    {
        $default_values->auth_layout = 'userinterface::layouts.auth';
        $default_values->app_layout = 'userinterface::layouts.app';
        $default_values->logo = 'img/logo.png';
        $default_values->app_name = 'Iquesters';
        $default_values->page_logo = '';
        $default_values->page_name = '';
        $default_values->favicon = '';
        $default_values->app_description = 'Iquesters Application';
        $default_values->large_screen_nav_style = 'minibar';
        $default_values->large_screen_module_tabs = 7;
        $default_values->small_screen_bottom_tabs = 4;
        $default_values->small_screen_featured_tab = '';
        $default_values->small_screen_featured_position = 'center';
        $default_values->snackbar_conf = new SnackbarConf;
        $default_values->vendor_assets = 'local';
        $default_values->help_url = '';
        $default_values->privacy_url = '';
        $default_values->terms_url = '';
        $default_values->form_schema_label = 'debug';
        $default_values->form_schema_label_roles = 'super-admin';
        $default_values->error_page_font = 'Inter';
        $default_values->error_page_color = '#2563eb';
        $default_values->error_page_background = '#f5f6fa';
        $default_values->error_page_text_color = '#1f2330';
        $default_values->local_time_script = true;
        $default_values->local_time_exclude = '';
        $default_values->bulk_actions = false;
    }

    protected function rules(): array
    {
        return [
            'auth_layout' => 'required|string',
            'app_layout' => 'required|string',
            'large_screen_nav_style' => 'in:minibar,header',
            'large_screen_module_tabs' => 'integer|between:1,20',
            'small_screen_bottom_tabs' => 'integer|between:1,6',
            'small_screen_featured_position' => 'in:center,left,right',
            'vendor_assets' => 'in:local,cdn',
            'page_logo' => 'nullable|string|max:2048',
            'page_name' => 'nullable|string|max:100',
            'favicon' => 'nullable|string|max:2048',
            'help_url' => 'nullable|url:http,https|max:2048',
            'privacy_url' => 'nullable|url:http,https|max:2048',
            'terms_url' => 'nullable|url:http,https|max:2048',
            'form_schema_label' => 'in:debug,always,never',
            'form_schema_label_roles' => 'nullable|string|max:500',
            'error_page_font' => ['nullable', 'string', 'regex:/^[A-Za-z0-9 ]{2,60}$/'],
            'error_page_color' => ['nullable', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'error_page_background' => ['nullable', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'error_page_text_color' => ['nullable', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'local_time_script' => 'boolean',
            'local_time_exclude' => 'nullable|string|max:1000',
            'bulk_actions' => 'boolean',
        ];
    }
}
