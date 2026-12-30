<?php

namespace Iquesters\UserInterface\Support;

use Illuminate\Support\Facades\Blade;

/**
 * Bindings that every record component has the same way (docs/record-components.md), for a
 * component's bindings, an array in PHP: ['__STATUS__' => RecordParts::status(), …], written with
 * @json($bindings). (Not @json(RecordParts::…(a, b)): Blade cuts @json at its commas.)
 */
final class RecordParts
{
    /** The status badge (x-userinterface::status): its words, and its colour as a badge variant. */
    public static function status(array $label = ['status_label'], array $tone = ['status_tone']): array
    {
        return [
            'type' => 'template',
            'fields' => ['label' => ['paths' => $label], 'tone' => ['paths' => $tone, 'fallback' => 'unknown']],
            'condition' => 'label',
            'template' => self::line(Blade::render('<x-userinterface::status status="__TONE__">__LABEL__</x-userinterface::status>')),
            'fallback_template' => '',
            'skeleton' => '4rem',
        ];
    }

    /** A value with an icon before it (a Font Awesome name: "calendar"); nothing without the value. */
    public static function text(string $icon, array $paths, string|false $skeleton = '7rem'): array
    {
        return [
            'type' => 'template',
            'fields' => ['value' => ['paths' => $paths]],
            'condition' => 'value',
            'template' => '<i class="fas fa-fw fa-'.e($icon).' me-1 opacity-75" aria-hidden="true"></i>__VALUE__',
            'fallback_template' => '',
            'skeleton' => $skeleton,
        ];
    }

    /**
     * A tile with a number (x-userinterface::record-stat); none without the value.
     *
     * @param  string|array  $title  its title, or the paths of one
     * @param  string|array  $tone  its colour, or the paths of one
     */
    public static function stat(string $icon, string|array $title, array $value, string|array $tone = 'primary', bool $big = true): array
    {
        $tile = fn (string $title, string $value, string $tone) => self::line(Blade::render(
            '<x-userinterface::record-stat :icon="$icon" :title="$title" :value="$value" :tone="$tone" :big="$big" />', ['icon' => $icon, 'title' => $title, 'value' => $value, 'tone' => $tone, 'big' => $big]));

        return [
            'type' => 'template',
            'fields' => ['value' => ['paths' => $value]]
                + (is_array($title) ? ['title' => ['paths' => $title]] : [])
                + (is_array($tone) ? ['tone' => ['paths' => $tone, 'fallback' => 'secondary']] : []),
            'condition' => 'value',
            'template' => $tile(is_array($title) ? '__TITLE__' : $title, '__VALUE__', is_array($tone) ? '__TONE__' : $tone),
            'fallback_template' => '',
            'skeleton' => '9rem',
        ];
    }

    /** A section (x-userinterface::record-section) around $html, for a binding's "template": it shows only when there is something in it. */
    public static function section(string $icon, string $title, string $html, array $options = []): string
    {
        return self::line(Blade::render(
            '<x-userinterface::record-section :icon="$icon" :title="$title" :tone="$tone" :note="$note" :flush="$flush" :fold="$fold">{!! $html !!}</x-userinterface::record-section>',
            $options + compact('icon', 'title', 'html') + ['tone' => null, 'note' => null, 'flush' => false, 'fold' => false]));
    }

    /** A little more about one thing, behind a small button (x-userinterface::record-more), for a binding's "template". */
    public static function more(string $title, string $html): string
    {
        return self::line(Blade::render('<x-userinterface::record-more :title="$title">{!! $html !!}</x-userinterface::record-more>', compact('title', 'html')));
    }

    /**
     * The record's other values, a line each with its icon: for a section with "flush".
     *
     * @param  list<array{0: string, 1: string, 2: array}>  $rows  icon, label, paths
     */
    public static function rows(array $rows): array
    {
        return [
            'type' => 'key_value_rows',
            'rows' => array_map(fn (array $row) => ['icon' => $row[0], 'label' => $row[1], 'paths' => $row[2]], $rows),
            'row_template' => '<div class="d-flex flex-column flex-sm-row column-gap-3 px-3 py-2 border-top"><div class="text-muted" style="min-width: 12rem;"><i class="fas fa-fw fa-__ICON__ me-1 opacity-75" aria-hidden="true"></i>__LABEL__</div><div class="text-break">__VALUE__</div></div>',
            'fallback_template' => '',
        ];
    }

    /** A plain badge (x-userinterface::badge) with a value of the record; none without it. */
    public static function badge(array $label, ?string $icon = null): array
    {
        return [
            'type' => 'template',
            'fields' => ['label' => ['paths' => $label]],
            'condition' => 'label',
            'template' => self::line(Blade::render('<x-userinterface::badge text="__LABEL__" :icon="$icon" variant="light" />', ['icon' => $icon ? 'fas fa-'.$icon : null])),
            'fallback_template' => '',
        ];
    }

    /**
     * The record's round picture: the image, else (also when it can't load) its initials, so every
     * row of a list looks the same. Only for records that can have an image.
     *
     * @param  array  $image  paths of the image's address
     * @param  array  $initials  paths of the name
     * @param  array  $colour  paths of a colour (#rrggbb) behind white initials
     */
    public static function picture(array $image, array $initials, array $colour = [], int $size = 40): array
    {
        $circle = fn (string $image) => '<div class="position-relative d-flex align-items-center justify-content-center flex-shrink-0 overflow-hidden rounded-circle fw-semibold '
            .($size < 60 ? 'me-3 small ' : 'fs-5 ').($colour ? 'text-white' : 'bg-light border text-secondary').'" style="width: '.$size.'px; height: '.$size.'px;'.($colour ? ' background: __COLOUR__;' : '').'">__INITIALS__'.$image.'</div>';

        return [
            'type' => 'template',
            'fields' => [
                'src' => ['paths' => $image],
                'initials' => ['paths' => $initials, 'transform' => 'initials', 'fallback' => '?'],
            ] + ($colour ? ['colour' => ['paths' => $colour, 'fallback' => '#6c757d']] : []),
            'condition' => 'src',
            'template' => $circle('<img src="__SRC__" alt="" class="position-absolute top-0 start-0 w-100 h-100" style="object-fit: cover;" referrerpolicy="no-referrer" onload="this.classList.add(\'bg-body\')" onerror="this.remove()">'),
            'fallback_template' => $circle(''),
            'skeleton' => ['circle' => $size],
        ];
    }

    private static function line(string $html): string
    {
        return trim((string) preg_replace('/\s+/', ' ', $html));
    }
}
