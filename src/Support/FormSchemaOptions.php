<?php

namespace Iquesters\UserInterface\Support;

use Iquesters\Foundation\Support\MasterList;

/**
 * Fills in the options a form takes from master data instead of listing them, when the form
 * is served: a choice an admin adds, renames or hides is in every form the next time it is
 * opened. Every field, also inside guest cards (repeaters), sections and steps.
 *
 *   "optionsFrom": {
 *       "master_data": "theme",          // the choices of this master data list, in its order
 *       "exclude": ["current_theme"],    // optional: choices to leave out
 *       "empty": "Application default"   // optional: first option with value ""
 *   }
 *
 * In PHP: ['id' => 'gender', 'type' => 'select'] + MasterList::from('gender'). A form an API
 * sends itself (the app, shoz.in) goes through expand() too. Fields that already list
 * "options" are left alone, and so is an "optionsFrom" with a "url" (the browser asks it).
 */
final class FormSchemaOptions
{
    /**
     * @param  mixed  $schema  decoded schema (object from json_decode, or array)
     */
    public static function expand(mixed $schema): mixed
    {
        if (is_object($schema)) {
            $source = isset($schema->optionsFrom) ? (array) $schema->optionsFrom : [];
            if (! empty($source['master_data']) && empty($schema->options)) {
                $schema->options = self::resolve($source);
            }
            foreach (get_object_vars($schema) as $key => $value) {
                if ($key !== 'options' && (is_object($value) || is_array($value))) {
                    $schema->{$key} = self::expand($value);
                }
            }
        } elseif (is_array($schema)) {
            $source = is_array($schema['optionsFrom'] ?? null) ? $schema['optionsFrom'] : [];
            if (! empty($source['master_data']) && empty($schema['options'])) {
                $schema['options'] = self::resolve($source);
            }
            foreach ($schema as $key => $value) {
                if ($key !== 'options' && (is_object($value) || is_array($value))) {
                    $schema[$key] = self::expand($value);
                }
            }
        }

        return $schema;
    }

    /** @return list<array{value: string, label: string}> */
    public static function resolve(array $source): array
    {
        $options = isset($source['empty']) ? [['value' => '', 'label' => (string) $source['empty']]] : [];

        return empty($source['master_data'])
            ? $options
            : [...$options, ...MasterList::options((string) $source['master_data'], (array) ($source['exclude'] ?? []))];
    }
}
