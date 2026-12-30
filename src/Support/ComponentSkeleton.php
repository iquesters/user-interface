<?php

namespace Iquesters\UserInterface\Support;

use Iquesters\UserInterface\Models\FormSchema;

/**
 * What shows while a list or a record loads, made from the record component itself: its own HTML
 * with a grey bar for each value and for each of its own words, no icons and no colours: nothing to
 * read until the record is there. So every list has a placeholder of its own shape, without a second
 * file. A binding may say its bar: "skeleton": "6rem" (its width), "fill" (as big as
 * what it is in), {"circle": 40} (a round picture of that size) or false (nothing).
 * A value that isn't always there (a template without a fallback_template) has none.
 */
final class ComponentSkeleton
{
    private const TOKEN = '__[A-Z0-9_]+?__';

    /** The placeholder of a registered component; null without one. */
    public static function of(?string $key): ?string
    {
        $template = self::template($key);

        return $template === null ? null : self::fromHtml($template['html']);
    }

    /** RecordComponents::template(); null also for one that can't be drawn: it is reported, and the page loads without it. */
    public static function template(?string $key): ?array
    {
        try {
            return $key ? app(RecordComponents::class)->template($key) : null;
        } catch (\Throwable $e) {
            report($e);

            return null;
        }
    }

    /** The placeholder of a table's opened record (recordKey()); null when it shows as a form. */
    public static function ofRecord(array $schema): ?string
    {
        return self::of(self::recordKey($schema));
    }

    /**
     * The component a table's opened record starts with: of its first record section that has one,
     * else of its form's view mode; null when the record shows as a form.
     */
    public static function recordKey(array $schema): ?string
    {
        $sections = is_array($schema['record'] ?? null) ? $schema['record'] : [];
        foreach ($sections as $section) {
            $key = $section['component'] ?? (($section['mode'] ?? 'view') === 'view' ? self::formComponent($section['form'] ?? null) : null);
            if ($key) {
                return $key;
            }
        }
        if ($sections) {
            return null;
        }
        $form = $schema['form_schema_uid'] ?? collect($schema['dt-options']['columns'] ?? [])->pluck('form-schema-uid')->filter()->first();

        return self::formComponent($form) ?? $schema['details_component'] ?? null;
    }

    public static function fromHtml(string $html): string
    {
        $bindings = [];
        $html = (string) preg_replace_callback('/<script[^>]*data-component-bindings[^>]*>(.*?)<\/script>/s', function (array $m) use (&$bindings) {
            $bindings = json_decode($m[1], true) ?: [];

            return '';
        }, $html);

        return trim(self::wordless(self::fill($html, $bindings)));
    }

    /** Its titles and buttons as grey bars about as long as their words, its icons and colours gone. */
    private static function wordless(string $html): string
    {
        // Its own scripts and styles too: the record brings them.
        $html = (string) preg_replace(['/<!--.*?-->/s', '/<(script|style)\b[^>]*>.*?<\/\1\s*>/is'], '', $html);
        // An icon in its own circle fills it; any other goes.
        $html = (string) preg_replace('/(<[^>]*rounded-circle[^>]*>)\s*<i\b[^>]*>\s*<\/i>/', '$1<span class="placeholder w-100 h-100 rounded-circle"></span>', $html);
        $html = (string) preg_replace('/<i\b[^>]*\bfa[srb]?\b[^>]*>\s*<\/i>/', '', $html);
        // Nothing in it is coloured, or can be pressed.
        $html = (string) preg_replace_callback('/<[a-z][^>]*>/i', fn (array $m) => preg_replace(
            ['/\bbg-[a-z]*-subtle\b/', '/\bborder-[a-z]*-subtle\b/', '/\btext-(primary|success|warning|danger|info)(-emphasis)?\b/', '/\bbtn-(outline-)?[a-z]+\b(?<!btn-sm)/', '/\shref="[^"]*"/'],
            ['bg-body-tertiary', '', '', 'border', ''], $m[0]), $html);

        return (string) preg_replace_callback('/(?<=>|^)[^<>]+(?=<|$)/', function (array $m) {
            $words = trim(html_entity_decode($m[0], ENT_QUOTES));

            // Only a sign between two values ("·", "−"): nothing.
            return preg_match('/[\p{L}\p{N}]/u', $words) ? self::bar(max(2, min(12, round(mb_strlen($words) * 0.55, 1))).'rem') : ' ';
        }, $html);
    }

    /** A form or a part without a component: a few lines, a label and its value. */
    public static function lines(int $count = 5): string
    {
        return str_repeat('<div class="d-flex flex-column flex-sm-row gap-1 gap-sm-3 py-1">'
            .'<span class="placeholder col-4 col-sm-3 rounded"></span><span class="placeholder col-7 col-sm-6 rounded"></span></div>', $count);
    }

    private static function formComponent(?string $form): ?string
    {
        $schema = $form ? FormSchema::query()->where(fn ($q) => $q->where('uid', $form)->orWhere('slug', $form))->first(['schema'])?->schema : null;

        return $schema['modes']['view']['component'] ?? null;
    }

    private static function fill(string $html, array $bindings): string
    {
        // A token inside a tag (a class, an address) has nothing to show.
        $html = (string) preg_replace_callback('/<[^>]+>/', fn (array $m) => preg_replace('/'.self::TOKEN.'/', '', $m[0]), $html);
        // A picture fills its circle.
        $html = (string) preg_replace('/(<[^>]*rounded-circle[^>]*>)\s*'.self::TOKEN.'/', '$1<span class="placeholder w-100 h-100"></span>', $html);

        return (string) preg_replace_callback('/'.self::TOKEN.'/', fn (array $m) => self::shape((array) ($bindings[$m[0]] ?? [])), $html);
    }

    private static function shape(array $binding): string
    {
        $hint = $binding['skeleton'] ?? null;
        if ($hint === false) {
            return '';
        }
        if (is_array($hint)) {
            $size = (int) ($hint['circle'] ?? 40);

            return '<span class="placeholder rounded-circle flex-shrink-0'.($size < 60 ? ' me-3' : '').'" style="width: '.$size.'px; height: '.$size.'px;"></span>';
        }

        switch ($binding['type'] ?? 'text') {
            case 'list':
                $item = self::fill((string) ($binding['item']['html'] ?? ''), (array) ($binding['item']['bindings'] ?? []));

                return str_replace('__ITEMS__', str_repeat($item, 2), (string) ($binding['template'] ?? '__ITEMS__'));
            case 'key_value_rows':
                return implode('', array_map(fn (array $row) => strtr((string) ($binding['row_template'] ?? '<div>__LABEL__ __VALUE__</div>'),
                    ['__ICON__' => e($row['icon'] ?? ''), '__LABEL__' => self::bar('5rem'), '__VALUE__' => self::bar('9rem')]), array_slice((array) ($binding['rows'] ?? []), 0, 5)));
            case 'badges':
                return $hint === null && ($binding['fallback_template'] ?? '') === '' ? ''
                    : str_replace('__BADGES__', self::bar('4rem').' '.self::bar('4rem'), (string) ($binding['template'] ?? '__BADGES__'));
            case 'html':
                // Not every record has it ("when"): nothing. In a section: its title and a few lines; else a row of buttons.
                return match (true) {
                    ! empty($binding['when']) => '',
                    ! empty($binding['template']) => str_replace('__HTML__', self::lines(2), $binding['template']),
                    default => '<div class="d-flex flex-wrap gap-2">'.str_repeat(self::bar('6rem', '1.9rem'), 3).'</div>',
                };
            case 'template':
                if ($hint === null && ($binding['fallback_template'] ?? '') === '') {
                    return '';
                }
        }

        // "fill": as big as what it is in (a cover, a picture).
        return $hint === 'fill' ? '<span class="placeholder w-100 h-100 d-block"></span>' : self::bar(is_string($hint) ? $hint : '7rem');
    }

    private static function bar(string $width, ?string $height = null): string
    {
        return '<span class="placeholder rounded" style="width: '.e($width).'; max-width: 100%;'.($height ? ' height: '.$height.';' : '').'"></span>';
    }
}
