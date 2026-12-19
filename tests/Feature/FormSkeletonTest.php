<?php

namespace Iquesters\UserInterface\Tests\Feature;

use Illuminate\Support\Facades\DB;
use Iquesters\UserInterface\Tests\TestCase;
use Iquesters\Foundation\Support\Uid;

/** While a form loads: a placeholder of its real shape. */
class FormSkeletonTest extends TestCase
{
    private function schema(string $slug, array $fields): void
    {
        DB::table('form_schemas')->insert([
            'uid' => Uid::make(),
            'slug' => $slug,
            'name' => $slug,
            'description' => '',
            'schema' => json_encode(['endpoint' => '/x', 'submitButtonLabel' => 'Go', 'modes' => ['edit' => ['allowCancel' => false]], 'fields' => $fields]),
            'extra_info' => json_encode([]),
            'status' => 'active',
            'created_at' => now(), 'updated_at' => now(),
        ]);
    }

    public function test_a_button_only_form_shows_a_button_placeholder(): void
    {
        $this->schema('just-a-button', []);
        $html = view('userinterface::components.form', ['id' => 'just-a-button', 'formData' => ''])->render();

        // One button-sized placeholder; no field boxes, no action-bar line.
        $this->assertStringContainsString('width: 160px; height: 2.5rem;', $html);
        $this->assertStringNotContainsString('lab-form-actions', $html);
        $this->assertStringNotContainsString('col-6', $html);
    }

    public function test_a_form_with_fields_shows_its_fields(): void
    {
        $this->schema('with-fields', [['id' => 'name', 'type' => 'text', 'label' => 'Name']]);
        $html = view('userinterface::components.form', ['id' => 'with-fields', 'formData' => ''])->render();

        $this->assertStringContainsString('lab-form-actions', $html);
        $this->assertStringNotContainsString('width: 160px', $html);
    }

    public function test_an_unknown_form_keeps_the_generic_placeholder(): void
    {
        $html = view('userinterface::components.form', ['id' => 'not-seeded', 'formData' => ''])->render();

        $this->assertStringContainsString('col-6', $html);
        $this->assertStringContainsString('data-shaped="0"', $html);
    }
}
