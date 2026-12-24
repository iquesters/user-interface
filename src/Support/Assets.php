<?php

namespace Iquesters\UserInterface\Support;

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\File;
use Iquesters\Foundation\Constants\EntityStatus;
use Iquesters\Foundation\Enums\Module;
use Iquesters\Foundation\Models\MasterData;
use Iquesters\Foundation\Support\ConfProvider;
use Iquesters\Foundation\Support\ModuleAssets;
use Iquesters\Foundation\System\Traits\Loggable;

/**
 * This module's public/ files: route and URLs (see foundation ModuleAssets),
 * plus the theme and the CSS/JS file lists the layouts include.
 */
final class Assets extends ModuleAssets
{
    use Loggable;

    /** Defaults of the conf (UserInterfaceConf): "not set by setup yet". */
    public const DEFAULT_APP_NAME = 'Iquesters';

    public const DEFAULT_LOGO = 'img/logo.png';

    protected static function slug(): string
    {
        return 'userinterface';
    }

    /** Logo from the user-interface conf (set by first-run setup); may be a file in the app's public/. */
    public static function logoUrl(): string
    {
        return self::resolveUrl((string) ConfProvider::from(Module::USER_INFE)->logo);
    }

    /**
     * The application's name: the one entered at setup (user-interface conf
     * app_name), else APP_NAME. The browser tab and footers use it.
     */
    public static function appName(): string
    {
        try {
            $name = trim((string) ConfProvider::from(Module::USER_INFE)->app_name);
        } catch (\Throwable $e) {
            $name = '';
        }

        return $name !== '' && $name !== self::DEFAULT_APP_NAME ? $name : (string) config('app.name', self::DEFAULT_APP_NAME);
    }

    /** The logo on this app's own pages: the conf "page_logo" when set, else the application's. */
    public static function pageLogoUrl(): string
    {
        $logo = self::pageConf('page_logo');

        return $logo !== '' ? self::resolveUrl($logo) : self::logoUrl();
    }

    /**
     * A page's title in the browser tab: with the conf "page_name" when set, instead of the
     * application's name MetaHelper::make() puts last ("Events | Shoz").
     */
    public static function pageTitle(string $title = ''): string
    {
        $name = self::pageConf('page_name');
        $title = trim($title);
        if ($title === '') {
            return $name !== '' ? $name : self::appName();
        }
        $end = ' | '.config('app.name', self::DEFAULT_APP_NAME);

        return $name !== '' && str_ends_with($title, $end) ? substr($title, 0, -strlen($end)).' | '.$name : $title;
    }

    private static function pageConf(string $key): string
    {
        try {
            return trim((string) ConfProvider::from(Module::USER_INFE)->{$key});
        } catch (\Throwable $e) {
            return '';
        }
    }

    /**
     * The browser tab icon: the conf "favicon" when set (setup or settings),
     * else the app's own logo (once setup replaced the default), else the
     * module's default icon.
     */
    public static function faviconUrl(): string
    {
        try {
            $conf = ConfProvider::from(Module::USER_INFE);
            $favicon = trim((string) $conf->favicon);
            $logo = trim((string) $conf->logo);
        } catch (\Throwable $e) {
            $favicon = $logo = '';
        }

        if ($favicon !== '') {
            return self::resolveUrl($favicon);
        }

        if ($logo !== '' && $logo !== self::DEFAULT_LOGO) {
            return self::resolveUrl($logo);
        }

        return self::url('img/favicon.png');
    }

    /**
     * Theme: the user's own (user-management user meta "theme"), else the
     * global MasterData "current_theme", else null.
     */
    public static function currentTheme(): ?string
    {
        try {
            $user = Auth::user();
            $userMetaModel = 'Iquesters\\UserManagement\\Models\\UserMeta';

            if ($user && class_exists($userMetaModel)) {
                $theme = $userMetaModel::where('ref_parent', $user->id)
                    ->where('meta_key', 'theme')
                    ->where('status', 'active')
                    ->value('meta_value');

                if (! empty($theme)) {
                    return $theme;
                }
            }

            return MasterData::where('key', 'current_theme')
                ->where('status', EntityStatus::ACTIVE)
                ->value('value');
        } catch (\Throwable $e) {
            self::logError('Failed to get user theme', ['error' => $e->getMessage()]);

            return 'default';
        }
    }

    /** @return array<int, array{type: string, path: string, media: string|null}> */
    public static function cssAssets(): array
    {
        $theme = self::currentTheme() ?? 'default';

        return array_merge(
            [['type' => 'css', 'path' => "css/theme/{$theme}/bootstrap.min.css", 'media' => 'screen']],
            self::discover('css', 'theme')
        );
    }

    /** @return array<int, array{type: string, path: string, media: string|null}> */
    public static function jsAssets(): array
    {
        return self::discover('js');
    }

    /**
     * URL of the single bundled script (public/dist/userinterface.js, built by
     * `npm run build`), or null to load the scripts one by one. The bundle is
     * used when APP_DEBUG is off; while debugging, the individual files are
     * loaded so edits show up without rebuilding.
     */
    public static function jsBundleUrl(): ?string
    {
        if (config('app.debug') || ! file_exists(self::publicPath().'/dist/userinterface.js')) {
            return null;
        }

        return self::url('dist/userinterface.js');
    }

    /**
     * All public/{type} files of that type, optionally excluding a sub-folder.
     * Order: forward-slash relative path, plain byte comparison. The same rule
     * as scripts/build-js.mjs, so the bundle matches the one-by-one load order
     * on every OS.
     */
    private static function discover(string $type, ?string $excludePrefix = null): array
    {
        $basePath = self::publicPath().'/'.$type;

        if (! File::exists($basePath)) {
            return [];
        }

        $files = collect(File::allFiles($basePath))
            ->filter(fn ($file) => $file->getExtension() === $type)
            ->map(fn ($file) => [
                'relative' => str_replace(DIRECTORY_SEPARATOR, '/', $file->getRelativePathname()),
                'name' => $file->getFilename(),
            ])
            ->reject(fn ($file) => $excludePrefix && str_starts_with($file['relative'], $excludePrefix))
            ->all();

        usort($files, fn ($a, $b) => strcmp($a['relative'], $b['relative']));

        return array_map(fn ($file) => [
            'type' => $type,
            'path' => $type.'/'.$file['relative'],
            'media' => $type === 'css' ? self::cssMedia($file['name']) : null,
        ], $files);
    }

    /** Breakpoint-specific CSS (e.g. 4-userinterface-lg.css) only applies from that width. */
    private static function cssMedia(string $filename): string
    {
        return match (true) {
            str_contains($filename, '-sm.css') => 'screen and (min-width: 576px)',
            str_contains($filename, '-md.css') => 'screen and (min-width: 768px)',
            str_contains($filename, '-lg.css') => 'screen and (min-width: 992px)',
            str_contains($filename, '-xl.css') => 'screen and (min-width: 1200px)',
            str_contains($filename, '-xxl.css') => 'screen and (min-width: 1400px)',
            str_contains($filename, 'print.css') => 'print',
            default => 'screen',
        };
    }
}
