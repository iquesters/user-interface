<?php

namespace Iquesters\UserInterface\Support;

/**
 * Forms a module builds when they are opened, instead of a saved copy for every event or
 * community: always up to date, and nothing to rebuild. The module says how its slugs start,
 * in its service provider's boot():
 *
 *     LiveForms::register('event-paid-registration-', fn (string $uid): ?array => …the schema, or null);
 *
 * A page names the form by its slug, as before ("event-paid-registration-{uid}"). A form
 * nobody registered is looked for in form_schemas.
 */
final class LiveForms
{
    /** @var array<string, callable(string): ?array<string, mixed>> how the slug starts => builds it from the rest */
    private static array $builders = [];

    /** @param callable(string): ?array<string, mixed> $build gets the slug after $prefix; null: no such form */
    public static function register(string $prefix, callable $build): void
    {
        self::$builders[$prefix] = $build;
    }

    /** The form as an object (as a saved one is read), or null when no module builds it. */
    public static function find(string $slug): ?object
    {
        $prefixes = array_filter(array_keys(self::$builders), fn (string $prefix) => str_starts_with($slug, $prefix) && strlen($slug) > strlen($prefix));
        // The longest start wins: "event-feedback-" before "event-".
        usort($prefixes, fn (string $a, string $b) => strlen($b) <=> strlen($a));
        foreach ($prefixes as $prefix) {
            $schema = (self::$builders[$prefix])(substr($slug, strlen($prefix)));
            if ($schema !== null) {
                // As it comes from the table: empty {} stay objects in the answer.
                return json_decode((string) json_encode($schema, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
            }
        }

        return null;
    }

    /** Is this slug one a module builds? */
    public static function builds(string $slug): bool
    {
        foreach (array_keys(self::$builders) as $prefix) {
            if (str_starts_with($slug, $prefix) && strlen($slug) > strlen($prefix)) {
                return true;
            }
        }

        return false;
    }
}
