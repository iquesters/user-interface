<?php

namespace Iquesters\UserInterface\Tests\Feature;

use Illuminate\Support\Facades\Route;
use Iquesters\Foundation\Enums\Module;
use Iquesters\Foundation\Support\ConfProvider;
use Iquesters\UserInterface\Tests\TestCase;

/** Error pages: signed in inside the app layout; signed out (and server errors) a page whose font and colours are settings. */
class ErrorPagesTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['app.debug' => false]);
        Route::middleware('web')->group(function () {
            Route::get('/__boom', fn () => throw new \RuntimeException('database down'));
            Route::get('/__forbidden', fn () => abort(403));
            Route::get('/__busy', fn () => abort(429));
            Route::post('/__form', fn (\Illuminate\Http\Request $r) => $r->validate(['name' => 'required']));        });
    }

    public function test_a_visitor_gets_the_simple_page_with_the_default_look(): void
    {
        $this->get('/no-such-page')->assertNotFound()
            ->assertSee('data-error-page="404"', false)
            ->assertSee('Page not found')->assertSee('Go to home')
            ->assertSee('family=Inter', false)->assertSee('--ep-color: #2563eb', false)
            ->assertDontSee('mainContent', false); // not the app layout

        $this->get('/__forbidden')->assertForbidden()->assertSee("You can't open this page"); // escaped, like the page (can&#039;t)
        $this->get('/__busy')->assertStatus(429)->assertSee('Too many requests')->assertSee('Try again');
    }

    public function test_the_font_and_colours_are_settings(): void
    {
        ConfProvider::from(Module::USER_INFE)->update([
            'error_page_font' => 'Poppins', 'error_page_color' => '#b91c1c',
            'error_page_background' => '#fff7ed', 'error_page_text_color' => '#111111',
        ]);

        $this->get('/no-such-page')->assertNotFound()
            ->assertSee('family=Poppins', false)->assertSee("font-family: 'Poppins'", false)
            ->assertSee('--ep-color: #b91c1c', false)->assertSee('--ep-bg: #fff7ed', false)->assertSee('--ep-ink: #111111', false);
    }

    public function test_someone_signed_in_gets_the_app_layout_but_a_server_error_stays_simple(): void
    {
        $this->actingAs($this->makeUser());

        $response = $this->get('/no-such-page')->assertNotFound()
            ->assertSee('data-error-page="404"', false)->assertSee('Page not found');
        $this->assertSame('userinterface::errors.app', $this->errorView($response)); // the app layout, not the visitor page

        $response = $this->get('/__boom')->assertStatus(500)->assertSee('Something went wrong')->assertDontSee('database down');
        $this->assertSame('userinterface::errors.guest', $this->errorView($response));
    }

    public function test_any_method_to_an_unknown_address_is_not_found(): void
    {
        // Not 405 "Method not allowed" (the GET-only fallback), nor 419 "Page expired" (a CSRF check first).
        foreach (['post', 'put', 'patch', 'delete'] as $method) {
            $this->{$method}('/no-such-page')->assertNotFound();
            $this->{$method.'Json'}('/api/no-such-thing')->assertNotFound();
        }
    }

    public function test_a_form_error_and_signing_in_are_not_error_pages(): void
    {
        // A form with an error goes back to the form with its errors, not a 500 page.
        $this->from('/somewhere')->post('/__form', [])->assertRedirect('/somewhere')->assertSessionHasErrors('name');
    }

    public function test_json_requests_and_debug_mode_are_left_to_laravel(): void
    {
        $this->getJson('/no-such-page')->assertNotFound()->assertJsonStructure(['message']);

        // Debug: Laravel's own error screen. (It shows this file's source, so check which view answered, not the text.)
        config(['app.debug' => true]);
        $response = $this->get('/__boom')->assertStatus(500);
        $this->assertNull($this->errorView($response));
    }

    /** The error page view that answered (userinterface::errors.app / .guest), or null. */
    private function errorView($response): ?string
    {
        $view = $response->baseResponse->original ?? null;

        return $view instanceof \Illuminate\View\View && str_starts_with($view->name(), 'userinterface::errors.') ? $view->name() : null;
    }
}
