<?php

namespace Iquesters\UserInterface\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Iquesters\Foundation\Enums\Module;
use Iquesters\Foundation\Support\ConfProvider;
use Iquesters\UserInterface\Support\Assets;
use Iquesters\UserInterface\Tests\TestCase;

/** The pages' own logo (page_logo), tab name (APP_NAME) and description; emails keep logo and app_name. */
class PageLogoAndTitleTest extends TestCase
{
    private function headHtml(string $sections = ''): string
    {
        return Blade::render($sections."@include('userinterface::layouts.common.head')");
    }

    private function conf(array $values): void
    {
        ConfProvider::from(Module::USER_INFE)->update($values);
        ConfProvider::forget();
    }

    public function test_the_pages_logo_differs_only_when_set(): void
    {
        $this->assertSame(Assets::logoUrl(), Assets::pageLogoUrl());

        $this->conf(['page_logo' => 'https://cdn.test/host.png']);
        $this->assertSame('https://cdn.test/host.png', Assets::pageLogoUrl());
        $this->assertNotSame(Assets::pageLogoUrl(), Assets::logoUrl());
    }

    public function test_the_tab_has_the_env_name_and_emails_the_setting(): void
    {
        config(['app.name' => 'Shoz Host']);
        $this->conf(['app_name' => 'Shoz']);

        $this->assertStringContainsString('<title>Shoz Host</title>', $this->headHtml());
        $this->assertSame('Shoz', Assets::appName());
    }

    public function test_a_page_without_a_description_has_the_applications(): void
    {
        $this->assertStringContainsString('<meta name="description" content="">', $this->headHtml());

        $this->conf(['app_description' => 'Events & memberships']);
        $this->assertStringContainsString('content="Events &amp; memberships"', $this->headHtml());
        $this->assertStringContainsString('content="Its own"', $this->headHtml("@section('meta-description', 'Its own')"));
    }
}
