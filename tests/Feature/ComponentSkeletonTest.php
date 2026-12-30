<?php

namespace Iquesters\UserInterface\Tests\Feature;

use Iquesters\Foundation\Support\Uid;
use Iquesters\UserInterface\Models\FormSchema;
use Iquesters\UserInterface\Models\TableSchema;
use Iquesters\UserInterface\Support\ComponentSkeleton;
use Iquesters\UserInterface\Support\RecordComponents;
use Iquesters\UserInterface\Support\TableComponents;
use Iquesters\UserInterface\Tests\TestCase;

/**
 * While a list or a record loads, its placeholder has the shape of its own component
 * (Support\ComponentSkeleton); a list already in the database gets its components
 * (Support\TableComponents).
 */
class ComponentSkeletonTest extends TestCase
{
    private function table(array $schema): TableSchema
    {
        return TableSchema::create([
            'uid' => Uid::make(), 'slug' => 'demo-table', 'name' => 'Demo', 'description' => 'Demo list', 'status' => 'active',
            'schema' => $schema + ['entity' => 'demo_items', 'default_view_mode' => 'inbox', 'dt-options' => ['columns' => [['data' => 'name', 'title' => 'Name'], ['data' => 'secret', 'title' => 'Secret', 'visible' => false]]]],
        ]);
    }

    /** A view of a component, registered as $key. */
    private function makeComponent(string $key, string $kind, string $html, array $bindings): void
    {
        $dir = storage_path('framework/testing/components');
        @mkdir($dir, 0777, true);
        $name = str_replace('.', '-', $key);
        file_put_contents("{$dir}/{$name}.blade.php", $html.'<script type="application/json" data-component-bindings>'.json_encode($bindings).'</script>');
        view()->addNamespace('demo', $dir);
        app(RecordComponents::class)->register($key, "demo::{$name}", $kind);
    }

    public function test_a_placeholder_is_the_component_with_a_bar_for_each_value(): void
    {
        $html = ComponentSkeleton::fromHtml('<div class="x-__TONE__"><b>Total</b> __NAME__ __STATUS__ __NOTE__ __GONE__</div><div class="rounded-circle">__PICTURE__</div>__LINES__ __INFO__'
            .'<script type="application/json" data-component-bindings>'.json_encode([
                '__NAME__' => ['type' => 'text', 'paths' => ['name'], 'skeleton' => '9rem'],
                '__STATUS__' => ['type' => 'template', 'fallback_template' => '', 'skeleton' => '4rem'],
                // Not always there: nothing.
                '__NOTE__' => ['type' => 'template', 'fallback_template' => ''],
                '__GONE__' => ['type' => 'text', 'skeleton' => false],
                '__PICTURE__' => ['type' => 'template', 'fallback_template' => '<i></i>'],
                '__LINES__' => ['type' => 'list', 'template' => '<ul>__ITEMS__</ul>', 'item' => ['html' => '<li>__ITEM__</li>', 'bindings' => ['__ITEM__' => ['type' => 'text', 'skeleton' => '3rem']]]],
                '__INFO__' => ['type' => 'key_value_rows', 'rows' => [['label' => 'A'], ['label' => 'B']], 'row_template' => '<p>__LABEL__ __VALUE__</p>'],
            ]).'</script>');

        $this->assertStringNotContainsString('__', $html);
        $this->assertStringNotContainsString('<script', $html);
        $this->assertStringContainsString('class="x-"', $html);
        // Its own words are bars too: nothing to read while it loads.
        $this->assertStringContainsString('<b><span class="placeholder rounded" style="width: 2.8rem;', $html);
        $this->assertSame('', trim(strip_tags($html)));
        $this->assertSame(1, substr_count($html, 'width: 9rem;') - substr_count($html, '<p>'));
        $this->assertSame(1, substr_count($html, 'width: 4rem;'));
        $this->assertStringContainsString('<div class="rounded-circle"><span class="placeholder w-100 h-100">', $html);
        $this->assertSame(2, substr_count($html, '<li>'));
        $this->assertSame(2, substr_count($html, '<p>'));
        $this->assertNull(ComponentSkeleton::of('demo.unknown'));
        $this->assertNull(ComponentSkeleton::of(null));
    }

    public function test_a_component_that_fails_does_not_take_the_list_page_with_it(): void
    {
        $this->actingAs($this->makeUser('super-admin'));
        $this->makeComponent('demo.broken', 'summary', "<div>@php throw new \\RuntimeException('broken'); @endphp</div>", []);
        app(RecordComponents::class)->register('demo.gone', 'demo::gone', 'details');
        $this->makeComponent('demo.summary', 'summary', '<div class="demo-row">__NAME__</div>', ['__NAME__' => ['type' => 'text']]);
        $this->assertNull(ComponentSkeleton::of('demo.broken'));

        $table = $this->table(['row_component' => 'demo.broken', 'details_component' => 'demo.gone']);
        $this->get("/list/{$table->uid}")->assertOk()
            // The whole page: what is before the list, and the table itself.
            ->assertSee('id="listViewportLayout"', false)
            ->assertSee('id="'.$table->uid.'" class="lab-table', false)
            ->assertSee('<template data-row-skeleton><div class="d-flex gap-1 mb-1">', false)
            ->assertDontSee('data-record-skeleton', false);

        // One of the two is right: it is used.
        $table->update(['schema' => ['row_component' => 'demo.summary'] + $table->schema]);
        $this->get("/list/{$table->uid}")->assertOk()->assertSee('<template data-row-skeleton><div class="demo-row">', false);
    }

    public function test_a_placeholder_has_no_scripts_or_styles_of_its_component(): void
    {
        $html = ComponentSkeleton::fromHtml('<style>.job { color: red; }</style><div class="job">__NAME__</div>'
            .'<script type="text/javascript">if (1 < 2) { console.log("__NAME__ is here"); }</script>'
            .'<script type="application/json" data-component-bindings>{"__NAME__": {"type": "text"}}</script>');

        $this->assertStringStartsWith('<div class="job"><span class="placeholder', $html);
        $this->assertStringEndsWith('</div>', $html);
        foreach (['<style', '<script', 'color', 'console'] as $gone) {
            $this->assertStringNotContainsString($gone, $html);
        }
    }

    public function test_the_list_page_loads_in_the_shape_of_its_own_components(): void
    {
        $this->actingAs($this->makeUser('super-admin'));
        $this->makeComponent('demo.summary', 'summary', '<div class="demo-row">__NAME__</div>', ['__NAME__' => ['type' => 'text']]);
        $this->makeComponent('demo.details', 'details', '<div class="demo-record">__NAME__</div>', ['__NAME__' => ['type' => 'text']]);

        // Without components: lines in a row, a bar for each column's title in the table, no round picture.
        $table = $this->table([]);
        $page = fn () => $this->get("/list/{$table->uid}")->assertOk()->assertSee('<th><span class="placeholder rounded" style="width: 2.2rem;', false)
            ->assertDontSee('Select an item to view details</div>', false);
        $page()->assertDontSee('rounded-circle flex-shrink-0', false)->assertDontSee('data-record-skeleton', false);

        $table->update(['schema' => ['row_component' => 'demo.summary', 'record' => [['component' => 'demo.details']]] + $table->schema]);
        $page()->assertSee('<template data-row-skeleton><div class="demo-row">', false)->assertSee('<template data-record-skeleton><div class="demo-record">', false);

        // The page brings the table and its components: the scripts ask only for the rows.
        $html = $page()->getContent();
        $json = fn (string $attribute) => json_decode((string) preg_replace('/.*?<script type="application\/json" '.$attribute.'[^>]*>(.*?)<\/script>.*/s', '$1', $html), true);
        $this->assertSame('demo_items', $json('data-table-schema')['entity']);
        $this->assertSame(['demo.summary', 'demo.details'], array_keys($json('data-component-templates')));

        // A section, or the table's form, whose view mode is a component.
        FormSchema::create(['uid' => Uid::make(), 'slug' => 'demo-form', 'name' => 'Demo', 'description' => 'Demo', 'status' => 'active', 'schema' => ['modes' => ['view' => ['component' => 'demo.details']]]]);
        $table->update(['schema' => ['record' => [['form' => 'demo-form', 'mode' => 'view']]] + $table->schema]);
        $page()->assertSee('<template data-record-skeleton><div class="demo-record">', false);
        $this->assertStringContainsString('demo-record', (string) ComponentSkeleton::ofRecord(['dt-options' => ['columns' => [['data' => 'name', 'form-schema-uid' => 'demo-form']]]]));
        $this->assertNull(ComponentSkeleton::ofRecord(['record' => [['form' => 'demo-form', 'mode' => 'edit']]]));
    }

    public function test_a_list_already_in_the_database_gets_its_components_and_keeps_what_an_admin_set(): void
    {
        $old = ['html' => '/demo/{uid}/summary', 'title' => 'Demo'];
        $new = ['component' => 'demo.details'];
        $table = $this->table(['record' => [$old, ['form' => 'demo-form']]]);
        $give = fn () => TableComponents::give('demo-table', 'demo.summary', [[$old, $new]]);

        $this->assertTrue($give());
        $this->assertSame('demo.summary', $table->refresh()->schema['row_component']);
        $this->assertSame([$new, ['form' => 'demo-form']], $table->schema['record']);
        $this->assertFalse($give());

        $own = ['row_component' => 'own.row', 'record' => [['title' => 'Mine'] + $old]] + $table->schema;
        $table->update(['schema' => $own]);
        $this->assertFalse($give());
        $this->assertSame('own.row', $table->refresh()->schema['row_component']);
        $this->assertSame('Mine', $table->schema['record'][0]['title']);
        $this->assertFalse(TableComponents::give('no-such-table', 'demo.summary'));
    }

    public function test_a_part_the_module_draws_keeps_its_section_while_loading(): void
    {
        $part = ['type' => 'html', 'url' => '/plan/{uid}'];
        $this->makeComponent('demo.parts', 'details', '<div>__BUTTONS__|__PLAN__|__SOME__</div>', [
            '__BUTTONS__' => $part,
            '__PLAN__' => $part + ['template' => '<section>Plan __HTML__</section>'],
            '__SOME__' => $part + ['template' => '<section>Only some __HTML__</section>', 'when' => ['has' => '1']],
        ]);

        $html = ComponentSkeleton::of('demo.parts');
        $this->assertSame(1, substr_count($html, '<section>'));
        $this->assertSame('', trim(strip_tags($html)));
    }

    public function test_nothing_to_read_no_icons_and_no_colours_while_loading(): void
    {
        $html = ComponentSkeleton::fromHtml(\Illuminate\Support\Facades\Blade::render(
            '<x-userinterface::record-section icon="ticket" title="Passes" tone="primary" fold>Text · <a href="/x" class="text-primary">Map</a></x-userinterface::record-section>'
            .'<x-userinterface::record-stat icon="users" title="People" value="12" tone="success" /><x-userinterface::record-more title="More about it">Note</x-userinterface::record-more>'));

        $this->assertSame('', trim(strip_tags($html)));
        $this->assertDoesNotMatchRegularExpression('/fa-|<i\b|primary|success|-subtle|href=/', $html);
        // Its shape stays: the section's border, the tile and its circle.
        $this->assertStringContainsString('border rounded overflow-hidden', $html);
        $this->assertStringContainsString('<span class="placeholder w-100 h-100 rounded-circle">', $html);
    }
}
