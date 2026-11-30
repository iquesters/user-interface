<?php

namespace Iquesters\UserInterface\Tests\Feature;

use Iquesters\UserInterface\Support\VendorLibraries;
use Iquesters\UserInterface\Tests\TestCase;

/** Third-party libraries: served by the app itself; on-demand ones only where a page asks. */
class VendorLibrariesTest extends TestCase
{
    public function test_the_qr_library_is_served_locally_and_only_on_demand(): void
    {
        $tag = (string) VendorLibraries::script('qrcodejs');
        $this->assertStringContainsString('libs/qrcodejs/1.0.0/qrcode.min.js', $tag);
        $this->assertStringNotContainsString('cdnjs.cloudflare.com', $tag);
        $this->assertStringContainsString('integrity="sha384-', $tag);
        $this->assertFileExists(dirname(__DIR__, 2).'/public/libs/qrcodejs/1.0.0/qrcode.min.js');

        // Not on every page.
        $this->assertStringNotContainsString('qrcode', (string) VendorLibraries::scripts());
        $this->assertSame('', (string) VendorLibraries::script('unknown'));
    }
}
