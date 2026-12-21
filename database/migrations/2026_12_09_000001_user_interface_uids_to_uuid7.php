<?php

use Illuminate\Database\Migrations\Migration;
use Iquesters\Foundation\Database\UidUpgrade;

/**
 * Form and table schema uids become UUIDv7 (foundation Support\Uid): each old ULID becomes
 * its UUID by the fixed rule, and is kept in `legacy_uid`. Nothing is deleted; it can run again.
 *
 * With them, every place that saved one of these uids, so links between them keep working:
 * a navigation item's table (`navigation_items.table_schema_uid`), a module menu's default
 * table (`"default-table-schema-uid"` in module_metas), and an entity's generated schemas
 * (entity_metas `form_schema_uid` / `table_schema_uid`).
 */
return new class extends Migration
{
    private const TABLES = ['form_schemas', 'table_schemas'];

    public function up(): void
    {
        UidUpgrade::tables(self::TABLES);

        UidUpgrade::references('navigation_items', 'table_schema_uid');
        UidUpgrade::jsonKeys('module_metas', 'meta_value', ['default-table-schema-uid']);
        UidUpgrade::references('entity_metas', 'meta_value', ['meta_key' => ['form_schema_uid', 'table_schema_uid']]);
    }

    public function down(): void
    {
        // The links first, while the schemas still hold both values (foundation's helpers).
        UidUpgrade::restoreReferences('navigation_items', 'table_schema_uid', ['table_schemas']);
        UidUpgrade::restoreJsonKeys('module_metas', 'meta_value', ['default-table-schema-uid'], ['table_schemas']);
        UidUpgrade::restoreReferences('entity_metas', 'meta_value', self::TABLES, ['meta_key' => ['form_schema_uid', 'table_schema_uid']]);
        UidUpgrade::restore(self::TABLES);
    }
};
