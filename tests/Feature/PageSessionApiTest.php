<?php

namespace Iquesters\UserInterface\Tests\Feature;

use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Iquesters\UserInterface\Tests\TestCase;

/**
 * The pages' scripts call the API with the page's session: no token in the page. The older
 * unversioned routes take it too, and a site opened at an address nobody listed works.
 */
class PageSessionApiTest extends TestCase
{
    private string $cookie;

    private string $csrf;

    protected function setUp(): void
    {
        parent::setUp();
        config(['session.driver' => 'file']);
        Route::middleware('web')->get('/_test/login/{id}', fn (string $id) => Auth::guard('web')->loginUsingId($id) ? csrf_token() : '');
        $answer = $this->get('/_test/login/'.$this->makeUser('super-admin')->id)->assertOk();
        $this->cookie = $answer->getCookie(config('session.cookie'))->getValue();
        $this->csrf = $answer->getContent();
    }

    /** A new request with only the session cookie, with the CSRF check on (Laravel skips it in tests). */
    private function ask(string $method, string $url, string $page, array $headers = [])
    {
        app('session')->forgetDrivers();
        app()->forgetInstance('session.store');
        Auth::forgetGuards();
        Auth::shouldUse('web');
        $this->defaultCookies = [];
        $this->flushHeaders();
        $env = $this->app['env'];
        $this->app['env'] = 'production';
        try {
            return $this->withCredentials()->withCookie(config('session.cookie'), $this->cookie)
                ->withHeaders($headers + ['Referer' => $page])->json($method, $url);
        } finally {
            $this->app['env'] = $env;
        }
    }

    public function test_the_page_head_has_the_csrf_token_and_no_api_token(): void
    {
        $this->actingAs($this->makeUser('super-admin'));
        $html = view('userinterface::layouts.common.head')->render();

        $this->assertStringContainsString('name="csrf-token"', $html);
        $this->assertStringNotContainsString('sanctum-token', $html);
    }

    public function test_the_unversioned_routes_take_the_session_and_a_write_needs_the_csrf_token(): void
    {
        $page = 'http://localhost/entity';
        $this->assertLetIn($this->ask('GET', '/api/form/nothing-here', $page));
        $this->assertLetIn($this->ask('GET', '/api/auth/table/nothing-here', $page));
        $this->ask('GET', '/api/form/nothing-here', 'https://evil.example/')->assertUnauthorized();

        $this->ask('DELETE', '/api/entity/delete/nothing/1', $page)->assertStatus(419);
        $this->assertLetIn($this->ask('DELETE', '/api/entity/delete/nothing/1', $page, ['X-CSRF-TOKEN' => $this->csrf]));
    }

    /** Whatever the answer about the missing record or schema: they were signed in, with the CSRF check passed. */
    private function assertLetIn($response): void
    {
        $this->assertNotContains($response->status(), [401, 419, 500]);
    }

    public function test_a_site_opened_at_an_address_not_in_sanctums_list_works_for_its_own_pages(): void
    {
        $url = 'http://www.host.test:8010/api/user-interface/v1/form/nothing-here';
        $this->assertLetIn($this->ask('GET', $url, 'http://www.host.test:8010/entity'));
        $this->ask('GET', $url, 'http://other.test:8010/entity')->assertUnauthorized();
    }
}
