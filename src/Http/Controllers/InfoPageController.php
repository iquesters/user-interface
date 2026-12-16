<?php

namespace Iquesters\UserInterface\Http\Controllers;

use Illuminate\Http\RedirectResponse;
use Illuminate\Routing\Controller;
use Illuminate\View\View;
use Iquesters\Foundation\Enums\Module;
use Iquesters\Foundation\Support\ConfProvider;
use Iquesters\Foundation\Support\PublicSite;

/**
 * Help, Privacy policy and Terms pages. Public, so they can be linked from the
 * login and sign-up pages. Views are templates the app overrides (see InfoPages).
 * An app with its own public website (foundation's public_site_url, e.g. Shoz's admin site
 * host.shoz.in and its website shoz.in) keeps these pages there: they redirect to it, so
 * there is one copy of each and never the template's text.
 */
class InfoPageController extends Controller
{
    public function help(): View|RedirectResponse
    {
        return $this->page('help');
    }

    public function privacy(): View|RedirectResponse
    {
        return $this->page('privacy');
    }

    public function terms(): View|RedirectResponse
    {
        return $this->page('terms');
    }

    private function page(string $name): View|RedirectResponse
    {
        if (class_exists(PublicSite::class) && PublicSite::isElsewhere()) {
            return redirect()->away(PublicSite::url(request()->getPathInfo()));
        }
        $conf = ConfProvider::from(Module::USER_INFE);

        return view("userinterface::pages.{$name}", [
            'appName' => $conf->app_name,
            // Signed-in users keep the app chrome; guests get the auth layout.
            'pageLayout' => auth()->check() ? $conf->app_layout : $conf->auth_layout,
        ]);
    }
}
