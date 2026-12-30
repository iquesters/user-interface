<?php

namespace Iquesters\UserInterface\Tests\Feature;

use Iquesters\UserInterface\Models\FormSchema;
use Iquesters\UserInterface\Models\TableSchema;
use Iquesters\UserInterface\Tests\TestCase;
use Iquesters\Foundation\Support\Uid;

/**
 * The list page answers its record URLs too
 * (/list/{table}/{view|edit}/form/{form}/data/{uid}, /list/{table}/create/form/{form}, ?mode=table|split):
 * the page's JS opens what they name, so a reload or a shared link shows the same state.
 */
class ListPageUrlTest extends TestCase
{
    private function table(): TableSchema
    {
        return TableSchema::create([
            'uid' => Uid::make(),
            'slug' => 'demo-table',
            'name' => 'Demo',
            'description' => 'Demo list',
            'schema' => ['entity' => 'demo_items', 'dt-options' => ['columns' => [['data' => 'name']]]],
            'status' => 'active',
        ]);
    }

    public function test_create_on_a_list_of_one_record_takes_the_record_from_the_address(): void
    {
        $table = $this->table();
        $this->actingAs($this->makeUser('super-admin'));
        $create = fn (array $keys) => $table->update(['schema' => ['create' => ['form' => 'demo-add', 'label' => 'Add one'] + $keys] + $table->schema]);

        $create(['uid_from' => 'event']);
        $this->get("/list/{$table->uid}?event=01ABC")->assertOk()->assertSee('data-form="demo-add"', false)->assertSee('data-uid="01ABC"', false);
        // Nor with something that is no uid: it goes into the address the form is sent to.
        foreach (['', '?event=', '?event[]=01ABC', '?other=01ABC', '?event=../admin/x%3F', '?event=..', '?event=01%0AABC', '?event=a%23b'] as $query) {
            $this->get("/list/{$table->uid}{$query}")->assertOk()->assertDontSee('id="createRecordBtn"', false);
        }

        // Without the key: as before, whatever the address says.
        $create([]);
        $this->get("/list/{$table->uid}?event=01ABC")->assertOk()->assertSee('data-form="demo-add"', false)->assertDontSee('data-uid=', false);
    }

    public function test_the_page_brings_its_table_as_the_api_gives_it_and_not_one_that_is_switched_off(): void
    {
        $table = $this->table();
        $this->actingAs($this->makeUser('super-admin'));
        $table->update(['schema' => ['dt-options' => json_encode(['columns' => [['data' => 'name']]])] + $table->schema]);

        $html = $this->get("/list/{$table->uid}")->assertOk()->getContent();
        $this->assertSame(1, preg_match('#data-table-schema="'.$table->uid.'">(.*?)</script>#s', $html, $found));
        $schema = json_decode($found[1], true);
        $this->assertSame([['data' => 'name']], $schema['dt-options']['columns']);
        $this->assertSame($schema, $this->getJson("/api/user-interface/v1/auth/table/{$table->uid}")->assertOk()->json('response_schema.data'));

        // Switched off: the scripts ask, and are told that there is none.
        $table->update(['status' => 'inactive']);
        $this->get("/list/{$table->uid}")->assertOk()->assertDontSee('data-table-schema=', false);
        $this->getJson("/api/user-interface/v1/auth/table/{$table->uid}")->assertOk()->assertJsonPath('response_schema.data.message', 'Table schema not found');
    }

    public function test_the_list_page_serves_its_mode_and_record_urls(): void
    {
        $table = $this->table();
        $this->actingAs($this->makeUser('super-admin'));

        foreach ([
            "/list/{$table->uid}",
            "/list/{$table->uid}?mode=split",
            "/list/{$table->uid}/view/form/demo-form/data/01ABC",
            "/list/{$table->uid}/view/form/demo-form/data/01ABC?mode=split",
            "/list/{$table->uid}/edit/form/demo-form/data/01ABC?mode=table",
            "/list/{$table->uid}/create/form/demo-form?mode=split&q=ann&page=2",
        ] as $url) {
            $this->get($url)->assertOk()->assertSee('id="'.$table->uid.'"', false);
        }
    }

    public function test_other_paths_are_not_list_urls(): void
    {
        $table = $this->table();
        $this->actingAs($this->makeUser('super-admin'));

        foreach ([
            "/list/{$table->uid}/split",
            "/list/{$table->uid}/delete/form/demo-form/data/01ABC",
            "/list/{$table->uid}/view/form/demo-form",
            "/list/{$table->uid}/view/demo-form/01ABC",
        ] as $url) {
            $this->get($url)->assertNotFound();
        }
    }

    public function test_the_loading_placeholder_matches_the_view_mode_and_record(): void
    {
        $table = $this->table();
        $this->actingAs($this->makeUser('super-admin'));
        $split = 'data-skeleton-mode="split" class="ui-split-skeleton';

        $tablePlaceholder = '<th><span class="placeholder rounded"';

        // Default (table view): the table placeholder shows, the split one is hidden.
        $this->get("/list/{$table->uid}")->assertOk()->assertSee($tablePlaceholder, false)
            ->assertSee('data-skeleton-mode="table" class="flex-grow-1 overflow-hidden "', false)
            ->assertSee($split.'  d-none', false);

        // ?mode=split with a record: the split placeholder with the record on the right.
        $this->get("/list/{$table->uid}/view/form/demo-form/data/01ABC?mode=split")->assertOk()
            ->assertSee($split.' has-record d-flex', false);

        // Table view with a record: the record full width, no table placeholder.
        $this->get("/list/{$table->uid}/view/form/demo-form/data/01ABC")->assertOk()
            ->assertDontSee($tablePlaceholder, false);
    }

    public function test_the_form_api_names_the_form_and_finds_it_by_uid_too(): void
    {
        // List page URLs name the form by uid; pages and schemas by slug.
        $form = FormSchema::create([
            'uid' => Uid::make(),
            'slug' => 'demo-form',
            'name' => 'Demo form',
            'description' => 'Demo',
            'schema' => ['fields' => []],
            'status' => 'active',
        ]);

        foreach (['demo-form', $form->uid] as $id) {
            $this->getJson("/api/user-interface/v1/noauth/form/{$id}")
                ->assertOk()
                ->assertJsonPath('success', true)
                ->assertJsonPath('response_schema.data.schemaUid', $form->uid)
                ->assertJsonPath('response_schema.data.schemaSlug', 'demo-form');
        }
    }

    public function test_guests_cannot_open_a_record_url(): void
    {
        $table = $this->table();

        // (The login page comes from user-management: here a guest gets 401.)
        $this->getJson("/list/{$table->uid}/view/form/demo-form/data/01ABC")->assertUnauthorized();
    }
}
