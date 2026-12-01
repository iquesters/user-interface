<?php

namespace Iquesters\UserInterface\Tests\Feature;

use Illuminate\Support\Facades\Route;
use Iquesters\Foundation\Enums\Module;
use Iquesters\Foundation\Support\ConfProvider;
use Iquesters\UserInterface\Tests\TestCase;

/** local-time.js is added to every web page whatever its layout, once, with ways to opt out. */
class LocalTimeScriptTest extends TestCase
{
    private const PAGE = '<!DOCTYPE html><html><head><title>x</title>%s</head><body><p>Hi</p></body></html>';

    protected function setUp(): void
    {
        parent::setUp();
        Route::middleware('web')->group(function () {
            Route::get('/__own-layout', fn () => sprintf(self::PAGE, ''));
            Route::get('/__opted-out', fn () => sprintf(self::PAGE, '<meta name="iq-local-time" content="off">'));
            Route::get('/__has-it', fn () => sprintf(self::PAGE, '<script src="/vendor/userinterface/js/local-time.js"></script>'));
            Route::get('/__json', fn () => response()->json(['html' => '</body>']));
            Route::get('/__csv', fn () => response('a,b</body>', 200, ['Content-Type' => 'text/csv']));
            Route::get('/embed/__widget', fn () => sprintf(self::PAGE, ''));
        });
    }

    public function test_any_html_page_gets_the_script_once_before_the_end_of_body(): void
    {
        $html = $this->get('/__own-layout')->assertOk()->getContent();
        $this->assertSame(1, substr_count($html, 'local-time.js'));
        $this->assertMatchesRegularExpression('#local-time\.js[^>]*defer></script>\s*</body>#', $html);

        // Already there: not twice.
        $this->assertSame(1, substr_count($this->get('/__has-it')->getContent(), 'local-time.js'));
    }

    public function test_not_html_is_left_alone(): void
    {
        $this->assertStringNotContainsString('local-time.js', $this->get('/__json')->getContent());
        $this->assertStringNotContainsString('local-time.js', $this->get('/__csv')->getContent());
    }

    public function test_a_page_an_address_or_the_whole_app_can_opt_out(): void
    {
        // One page: its meta tag.
        $this->assertStringNotContainsString('local-time.js', $this->get('/__opted-out')->getContent());

        // Addresses: the setting local_time_exclude.
        ConfProvider::from(Module::USER_INFE)->update(['local_time_exclude' => 'admin/print/*, embed/*']);
        $this->assertStringNotContainsString('local-time.js', $this->get('/embed/__widget')->getContent());
        $this->assertStringContainsString('local-time.js', $this->get('/__own-layout')->getContent());

        // The whole app: the setting local_time_script.
        ConfProvider::from(Module::USER_INFE)->update(['local_time_script' => false]);
        $this->assertStringNotContainsString('local-time.js', $this->get('/__own-layout')->getContent());
    }
}
