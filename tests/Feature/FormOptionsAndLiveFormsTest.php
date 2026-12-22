<?php

namespace Iquesters\UserInterface\Tests\Feature;

use Iquesters\Foundation\Support\MasterList;
use Iquesters\UserInterface\Support\FormSchemaOptions;
use Iquesters\UserInterface\Support\LiveForms;
use Iquesters\UserInterface\Tests\TestCase;

/** Options from master data in every field (also guest cards and steps), and forms a module builds when opened. */
class FormOptionsAndLiveFormsTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        MasterList::define('meal_test', 'Meal', ['veg' => 'Veg', 'non_veg' => 'Non-veg', 'vegan' => 'Vegan']);
    }

    public function test_options_are_filled_in_everywhere_in_the_form(): void
    {
        $schema = [
            'fields' => [
                ['id' => 'meal', 'type' => 'radio'] + MasterList::from('meal_test', ['vegan']),
                ['id' => 'guests', 'type' => 'repeater', 'fields' => [
                    ['id' => 'meal', 'type' => 'select'] + MasterList::from('meal_test', [], 'Choose'),
                ]],
                ['id' => 'kept', 'type' => 'select', 'options' => [['value' => 'x', 'label' => 'X']]] + MasterList::from('meal_test'),
                ['id' => 'asked', 'type' => 'select', 'optionsFrom' => ['url' => '/somewhere']],
            ],
            'steps' => [['id' => 'one', 'fields' => [['id' => 'deep', 'type' => 'radio'] + MasterList::from('meal_test')]]],
        ];

        $out = FormSchemaOptions::expand($schema);

        $this->assertSame(['veg', 'non_veg'], array_column($out['fields'][0]['options'], 'value'));
        $this->assertSame(['', 'veg', 'non_veg', 'vegan'], array_column($out['fields'][1]['fields'][0]['options'], 'value'));
        $this->assertSame('Choose', $out['fields'][1]['fields'][0]['options'][0]['label']);
        // Listed options stay as they are, and so does a list the browser asks for.
        $this->assertSame([['value' => 'x', 'label' => 'X']], $out['fields'][2]['options']);
        $this->assertArrayNotHasKey('options', $out['fields'][3]);
        $this->assertSame(['veg', 'non_veg', 'vegan'], array_column($out['steps'][0]['fields'][0]['options'], 'value'));

        // A saved schema (decoded as objects) the same way.
        $saved = FormSchemaOptions::expand(json_decode((string) json_encode($schema)));
        $this->assertSame('non_veg', $saved->fields[1]->fields[0]->options[2]['value']);
    }

    public function test_a_form_built_by_its_module_is_served_by_its_slug(): void
    {
        LiveForms::register('demo-live-', fn (string $rest) => $rest === 'missing' ? null : [
            'title' => "Form for {$rest}",
            'modes' => (object) [],
            'fields' => [['id' => 'meal', 'type' => 'radio'] + MasterList::from('meal_test')],
        ]);
        LiveForms::register('demo-live-special-', fn (string $rest) => ['title' => "Special {$rest}", 'fields' => []]);

        $this->assertTrue(LiveForms::builds('demo-live-abc'));
        $this->assertFalse(LiveForms::builds('demo-live-'));
        $this->assertFalse(LiveForms::builds('other-abc'));
        // The longest start wins.
        $this->assertSame('Special one', LiveForms::find('demo-live-special-one')->title);
        $this->assertNull(LiveForms::find('demo-live-missing'));

        $this->actingAs($this->makeUser('super-admin'));
        $response = $this->getJson('/api/noauth/form/demo-live-abc')->assertOk();
        $this->assertSame('Form for abc', $response->json('response_schema.data.title'));
        $this->assertSame('demo-live-abc', $response->json('response_schema.data.schemaSlug'));
        $this->assertSame(['veg', 'non_veg', 'vegan'], array_column($response->json('response_schema.data.fields.0.options'), 'value'));
        // An empty {} stays an object.
        $this->assertStringContainsString('"modes":{}', $response->getContent());
    }
}
