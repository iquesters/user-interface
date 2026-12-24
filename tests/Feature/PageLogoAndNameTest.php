<?php

namespace Iquesters\UserInterface\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Iquesters\Foundation\Enums\Module;
use Iquesters\Foundation\Support\ConfProvider;
use Iquesters\UserInterface\Support\Assets;
use Iquesters\UserInterface\Tests\TestCase;

/** page_logo and page_name: the pages' own logo and tab name; the application's stay for emails. */
class PageLogoAndNameTest extends TestCase
{
    private function title(string $sections = ''): string
    {
        preg_match('#<title>(.*?)</title>#s', Blade::render($sections."@include('userinterface::layouts.common.head')"), $found);

        return $found[1];
    }

    public function test_without_them_the_pages_show_the_applications(): void
    {
        config(['app.name' => 'Shoz']);

        $this->assertSame(Assets::logoUrl(), Assets::pageLogoUrl());
        $this->assertSame(Assets::appName(), Assets::pageTitle());
        $this->assertSame('Events | Shoz', Assets::pageTitle('Events | Shoz'));
    }

    public function test_set_they_are_on_the_pages_only(): void
    {
        config(['app.name' => 'Shoz']);
        ConfProvider::from(Module::USER_INFE)->update(['page_logo' => 'https://cdn.test/host.png', 'page_name' => 'Shoz Host']);
        ConfProvider::forget();

        $this->assertSame('https://cdn.test/host.png', Assets::pageLogoUrl());
        $this->assertNotSame(Assets::pageLogoUrl(), Assets::logoUrl());
        $this->assertSame('Shoz', Assets::appName());
        $this->assertSame('Shoz Host', $this->title());
        $this->assertSame('Tom &amp; Ann&#039;s | Shoz Host', $this->title("@section('page-title', \"Tom & Ann's | Shoz\")"));
        $this->assertSame('A title of its own', Assets::pageTitle('A title of its own'));
    }
}
