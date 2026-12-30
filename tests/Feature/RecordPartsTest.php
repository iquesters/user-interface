<?php

namespace Iquesters\UserInterface\Tests\Feature;

use Illuminate\Support\Facades\Blade;
use Iquesters\UserInterface\Support\ComponentSkeleton;
use Iquesters\UserInterface\Support\RecordParts;
use Iquesters\UserInterface\Tests\TestCase;

/** The shared parts of list rows and opened records (docs/record-components.md). */
class RecordPartsTest extends TestCase
{
    public function test_a_round_picture_with_initials_for_a_record_without_an_image(): void
    {
        $picture = RecordParts::picture(['cover_url'], ['title'], ['theme'], 72);
        $this->assertSame(['src', 'initials', 'colour'], array_keys($picture['fields']));
        $this->assertStringContainsString('<img src="__SRC__"', $picture['template']);
        $this->assertStringNotContainsString('<img', $picture['fallback_template']);
        foreach ([$picture['template'], $picture['fallback_template']] as $html) {
            $this->assertStringContainsString('rounded-circle', $html);
            $this->assertStringContainsString('width: 72px', $html);
            $this->assertStringContainsString('__INITIALS__', $html);
        }
        $this->assertStringContainsString('bg-light', RecordParts::picture(['photo'], ['name'])['fallback_template']);
        $this->assertStringContainsString('rounded-circle flex-shrink-0" style="width: 72px', ComponentSkeleton::fromHtml('__PICTURE__<script type="application/json" data-component-bindings>'.json_encode(['__PICTURE__' => $picture]).'</script>'));

        // A list that never has images: no circle.
        foreach (['record-summary', 'record-header'] as $part) {
            $this->assertStringNotContainsString('rounded-circle', Blade::render("<x-userinterface::{$part} title=\"__NAME__\">x</x-userinterface::{$part}>"));
            $this->assertStringContainsString('__PICTURE__', Blade::render("<x-userinterface::{$part} title=\"__NAME__\" picture=\"__PICTURE__\">x</x-userinterface::{$part}>"));
        }
    }

    public function test_status_text_tiles_and_sections(): void
    {
        $this->assertStringContainsString('<span class="badge text-bg-__TONE__', RecordParts::status()['template']);
        $this->assertStringContainsString('fa-calendar', RecordParts::text('calendar', ['when'])['template']);
        $this->assertStringContainsString('fas fa-eye', RecordParts::badge(['seen'], 'eye')['template']);

        $tile = RecordParts::stat('users', ['title'], ['count'], ['tone']);
        $this->assertSame(['value', 'title', 'tone'], array_keys($tile['fields']));
        foreach (['fa-users', '__TITLE__', '__VALUE__', 'bg-__TONE__-subtle', 'fs-5'] as $part) {
            $this->assertStringContainsString($part, $tile['template']);
        }
        $plain = RecordParts::stat('users', 'People & guests', ['count'], big: false);
        $this->assertSame(['value'], array_keys($plain['fields']));
        $this->assertStringContainsString('People &amp; guests', $plain['template']);
        $this->assertStringNotContainsString('fs-5', $plain['template']);

        $section = RecordParts::section('ticket', 'Passes', '<b>__ITEMS__</b>', ['tone' => 'primary', 'fold' => true]);
        foreach (['<details', 'bg-primary-subtle', 'fa-ticket', 'Passes', '<b>__ITEMS__</b>', '</details>'] as $part) {
            $this->assertStringContainsString($part, $section);
        }
        // One that starts closed says how to open it; one that doesn't has no button.
        $this->assertMatchesRegularExpression('/ui-fold.*Show.*Hide.*fa-chevron-down/', $section);
        $this->assertStringNotContainsString('Show', RecordParts::section('ticket', 'Passes', 'x'));
        $this->assertMatchesRegularExpression('/<details class="ui-fold">.*btn.*More.*Hide.*fa-chevron-down.*<i>__ITEMS__<\/i>/', RecordParts::more('More', '<i>__ITEMS__</i>'));
        $this->assertStringContainsString('bg-body-tertiary', RecordParts::section('ticket', 'Passes', 'x'));

        $this->assertSame(['icon' => 'building', 'label' => 'Organisation', 'paths' => ['organisation']], RecordParts::rows([['building', 'Organisation', ['organisation']]])['rows'][0]);
    }
}
