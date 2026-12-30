<?php

namespace Iquesters\UserInterface\Support;

use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Iquesters\Foundation\Support\Author;

/**
 * For a module's seeder: gives a list that is already in the database (a live site) its record
 * components. What an admin set stays: a row_component of their own, and record sections that
 * aren't the module's old ones.
 *
 *     TableComponents::give('order-table', 'order.summary', [
 *         [['html' => '/orders/{uid}/summary', 'title' => 'Order'], ['component' => 'order.details']],
 *     ]);
 */
final class TableComponents
{
    /**
     * @param  array<int, array{0: array, 1: array}>  $sections  [the section it had, the section it gets]
     * @return bool whether the list changed
     */
    public static function give(string $table, ?string $row = null, array $sections = []): bool
    {
        $found = Schema::hasTable('table_schemas') ? DB::table('table_schemas')->where('slug', $table)->first(['id', 'schema']) : null;
        $schema = $found ? json_decode((string) $found->schema, true) : null;
        if (! is_array($schema)) {
            return false;
        }

        $new = $schema;
        if ($row !== null && empty($new['row_component'])) {
            $new['row_component'] = $row;
        }
        foreach ((array) ($new['record'] ?? []) as $i => $section) {
            foreach ($sections as [$old, $next]) {
                if ($section == $old) {
                    $new['record'][$i] = $next;
                }
            }
        }
        if ($new === $schema) {
            return false;
        }

        return DB::table('table_schemas')->where('id', $found->id)->update([
            'schema' => json_encode($new, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
            'updated_by' => Author::SYSTEM,
            'updated_at' => now(),
        ]) > 0;
    }
}
