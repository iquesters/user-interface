<?php

namespace Iquesters\UserInterface\Support;

use Illuminate\Contracts\Debug\ExceptionHandler;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use Iquesters\Foundation\Enums\Module;
use Iquesters\Foundation\Support\ConfProvider;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

/**
 * The app's error pages (404, 403, 419, 429, 500, 503…), for every app.
 *
 * Signed in: the page inside the normal app layout (menu and all). Not signed
 * in: a page of its own whose font and colours are settings
 * (error_page_font, error_page_color, error_page_background,
 * error_page_text_color). A server error (5xx) always uses that simple page,
 * since the app layout needs the database, which may be what failed.
 *
 * Left to Laravel: JSON requests, errors with APP_DEBUG on (its error screen),
 * and any code the app has its own resources/views/errors/{code}.blade.php for.
 * The views can be overridden in resources/views/vendor/userinterface/errors.
 */
class ErrorPages
{
    /** code => [title, message, icon] */
    public const PAGES = [
        401 => ['Please sign in', 'You need to sign in to see this page.', 'fa-right-to-bracket'],
        403 => ["You can't open this page", "Your account doesn't have access to this page. If you think it should, ask an administrator.", 'fa-lock'],
        404 => ['Page not found', "The page you're looking for doesn't exist or has moved. Check the address, or go back to the home page.", 'fa-map-signs'],
        419 => ['This page has expired', 'The page was open for a while, so it expired. Go back, refresh the page and try again.', 'fa-clock-rotate-left'],
        429 => ['Too many requests', "You've done that too many times in a short while. Please wait a minute and try again.", 'fa-hourglass-half'],
        500 => ['Something went wrong', "We hit a problem on our side. It's not something you did. Please try again in a moment.", 'fa-triangle-exclamation'],
        503 => ["We'll be back soon", "We're making some improvements. Please try again in a few minutes.", 'fa-screwdriver-wrench'],
    ];

    public const DEFAULT_THEME = [
        'font' => 'Inter',
        'color' => '#2563eb',
        'background' => '#f5f6fa',
        'text_color' => '#1f2330',
    ];

    public static function register(): void
    {
        $hook = function ($handler) {
            if (method_exists($handler, 'renderable')) {
                $handler->renderable(fn (Throwable $e, $request) => $request instanceof Request ? self::render($request, $e) : null);
            }
        };

        app()->afterResolving(ExceptionHandler::class, $hook);
        if (app()->resolved(ExceptionHandler::class)) {
            $hook(app(ExceptionHandler::class));
        }
    }

    /** The error page for this request, or null to leave it to Laravel. */
    public static function render(Request $request, Throwable $e)
    {
        try {
            if ($request->expectsJson()) {
                return null;
            }
            // Not errors to show a page for: Laravel answers them itself (back to the form
            // with its errors, to sign in, a response the code chose). We are asked first.
            if ($e instanceof \Illuminate\Validation\ValidationException
                || $e instanceof \Illuminate\Auth\AuthenticationException
                || $e instanceof \Illuminate\Http\Exceptions\HttpResponseException
                || $e instanceof \Illuminate\Contracts\Support\Responsable) {
                return null;
            }
            $http = $e instanceof HttpExceptionInterface;
            if (! $http && config('app.debug')) {
                return null; // the developer's error screen
            }
            $status = $http ? $e->getStatusCode() : 500;
            if ($status < 400 || view()->exists("errors.{$status}")) {
                return null; // not an error page, or the app has its own
            }

            $data = self::data($status, $request);
            $headers = $http ? $e->getHeaders() : [];

            if ($status < 500 && $data['signedIn']) {
                try {
                    return response()->view('userinterface::errors.app', $data, $status, $headers);
                } catch (Throwable $t) {
                    report($t); // the layout failed: the simple page instead
                }
            }

            return response()->view('userinterface::errors.guest', $data + ['theme' => self::theme()], $status, $headers);
        } catch (Throwable $t) {
            report($t);

            return null; // Laravel's own page
        }
    }

    /** What the page says and where its buttons go. */
    public static function data(int $status, ?Request $request = null): array
    {
        [$title, $message, $icon] = self::PAGES[$status]
            ?? ($status >= 500 ? self::PAGES[500] : ["This request couldn't be completed", 'Please go back and try again.', 'fa-circle-exclamation']);

        $signedIn = false;
        try {
            $signedIn = auth()->check();
        } catch (Throwable $e) {
            // No session or no database: treat as signed out.
        }

        $home = $signedIn && Route::has('dashboard') ? route('dashboard') : url('/');
        $signIn = ! $signedIn && in_array($status, [401, 403, 419], true) && Route::has('login') ? route('login') : null;

        return [
            'status' => $status,
            'title' => $title,
            'message' => $message,
            'icon' => $icon,
            'signedIn' => $signedIn,
            'homeUrl' => $home,
            'signInUrl' => $signIn,
            'appName' => self::appName(),
            'retry' => in_array($status, [419, 429, 500, 503], true),
        ];
    }

    /** The signed-out page's font and colours (settings), safe when the database is down. */
    public static function theme(): array
    {
        $theme = self::DEFAULT_THEME;
        try {
            $conf = ConfProvider::from(Module::USER_INFE);
            foreach (['font' => 'error_page_font', 'color' => 'error_page_color', 'background' => 'error_page_background', 'text_color' => 'error_page_text_color'] as $key => $setting) {
                $value = trim((string) $conf->{$setting});
                if ($value !== '') {
                    $theme[$key] = $value;
                }
            }
        } catch (Throwable $e) {
            // The defaults.
        }

        // Only safe values reach the page's CSS.
        $theme['font'] = preg_match('/^[A-Za-z0-9 ]{2,60}$/', $theme['font']) ? $theme['font'] : self::DEFAULT_THEME['font'];
        foreach (['color', 'background', 'text_color'] as $key) {
            if (! preg_match('/^#[0-9a-fA-F]{6}$/', $theme[$key])) {
                $theme[$key] = self::DEFAULT_THEME[$key];
            }
        }

        return $theme;
    }

    private static function appName(): string
    {
        try {
            $name = trim((string) ConfProvider::from(Module::USER_INFE)->app_name);
            if ($name !== '' && $name !== 'Iquesters') {
                return $name;
            }
        } catch (Throwable $e) {
        }

        return (string) config('app.name', 'Home');
    }
}
