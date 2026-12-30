<?php

namespace Iquesters\UserInterface\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Iquesters\UserInterface\Constants\EntityStatus;

class TableSchema extends Model
{
    use HasFactory;

    protected $fillable = [
        'uid',
        'slug',
        'name',
        'description',
        'schema',
        'extra_info',
        'status',
        'created_by',
        'updated_by',
    ];

    protected $casts = [
        'schema' => 'array',
        'extra_info' => 'array',
    ];

    /** The schema as the page's scripts read it, or null when the list is switched off. */
    public function forScripts(): ?array
    {
        if ($this->status !== EntityStatus::ACTIVE) {
            return null;
        }
        // Older rows hold it, or its "dt-options", as text.
        $schema = is_string($this->schema) ? json_decode($this->schema, true) : $this->schema;
        if (is_string($schema['dt-options'] ?? null)) {
            $schema['dt-options'] = json_decode($schema['dt-options'], true);
        }

        return $schema;
    }
}
