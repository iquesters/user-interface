<?php

namespace Iquesters\UserInterface\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Iquesters\Foundation\Enums\Module;
use Iquesters\Foundation\Support\ConfProvider;
use Iquesters\UserInterface\UserInterfaceServiceProvider;
use Symfony\Component\HttpFoundation\Response as SymfonyResponse;
use Throwable;

/**
 * Adds public/js/local-time.js to every web page, whatever its layout (the
 * app's, an app's own website, a module's standalone page), just before
 * </body>: so everyone sees dates and times in their own time zone and format
 * (foundation LocalTime). Display only.
 *
 * Left alone:
 *  - anything that isn't an HTML page (JSON, a download, a CSV, a redirect);
 *  - a page that already loads it (local-time.js, or the bundle userinterface.js);
 *  - every page, when the setting local_time_script is off;
 *  - addresses matching the setting local_time_exclude (e.g. "admin/print/*, embed/*");
 *  - one page, when it has <meta name="iq-local-time" content="off">.
 */
class InjectLocalTimeScript
{
    public const OPT_OUT_META = 'iq-local-time';

    public function handle(Request $request, Closure $next): SymfonyResponse
    {
        $response = $next($request);

        try {
            if ($this->shouldInject($request, $response)) {
                $content = (string) $response->getContent();
                $at = strripos($content, '</body>');
                $tag = '<script src="'.e(UserInterfaceServiceProvider::getJsUrl('js/local-time.js')).'" defer></script>';
                // setContent() replaces the response's original (the view) with the string;
                // kept, so the view is still known (an app's assertViewIs / assertViewHas).
                $original = $response->original;
                $response->setContent(substr($content, 0, $at).$tag."\n".substr($content, $at));
                $response->original = $original;
            }
        } catch (Throwable $e) {
            report($e); // never in the way of the page
        }

        return $response;
    }

    private function shouldInject(Request $request, SymfonyResponse $response): bool
    {
        // An ordinary HTML page (not JSON, a stream, a file or a redirect).
        if (! $response instanceof Response || $response->isRedirection()) {
            return false;
        }
        $type = (string) $response->headers->get('Content-Type', 'text/html');
        if (! str_contains(strtolower($type), 'text/html')) {
            return false;
        }

        $conf = ConfProvider::from(Module::USER_INFE);
        if (! $conf->local_time_script) {
            return false;
        }
        $exclude = array_values(array_filter(array_map('trim', explode(',', (string) $conf->local_time_exclude))));
        if ($exclude !== [] && $request->is(...$exclude)) {
            return false;
        }

        $content = (string) $response->getContent();

        return stripos($content, '</body>') !== false
            && ! str_contains($content, 'local-time.js')
            && ! str_contains($content, 'userinterface.js') // the bundle, which includes it
            && ! preg_match('/<meta[^>]+name=["\']'.self::OPT_OUT_META.'["\'][^>]+content=["\']off["\']/i', $content);
    }
}
