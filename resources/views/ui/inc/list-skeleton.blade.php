@php
    /*
     * List page loading placeholder, shaped like what will render:
     * - table view: the table, or (a record in the URL) the record full width;
     * - split view: the list on the left and the record (or the empty panel) on the right.
     * The view mode is the URL's ?mode, else the one this browser stored for the
     * table (the inline script below), else the table's default_view_mode.
     * Rows and records are made from the list's own components (Support\ComponentSkeleton): grey bars
     * only, no words. It stays
     * until the first rows are there; the <template>s give the scripts the same shapes for a page of
     * rows or a record that loads later (table-init.js).
     */
    // Null: the list is switched off; the scripts then ask for it and say that it isn't found.
    $forScripts = $table_schema->forScripts();
    $schema = $forScripts ?? [];
    $urlMode = request()->query('mode');
    $defaultMode = in_array($schema['default_view_mode'] ?? 'table', ['inbox', 'split'], true) ? 'split' : 'table';
    $skeletonMode = in_array($urlMode, ['table', 'split'], true) ? $urlMode : $defaultMode;
    $record = (string) request()->route('record');
    $skeletonRecord = $record !== '' && ! str_starts_with($record, 'create/');

    // Shaped like this list: its own row and record components, else its columns.
    $skeletonColumns = array_values(array_filter($schema['dt-options']['columns'] ?? [], fn ($c) => ($c['visible'] ?? true) !== false && ! empty($c['data'])));
    $designs = [];
    $shapeOf = function (?string $key) use (&$designs) {
        $template = $key ? app(\Iquesters\UserInterface\Support\RecordComponents::class)->template($key) : null;
        if ($template === null) {
            return null;
        }
        $designs[$key] = $template['html'];

        return \Iquesters\UserInterface\Support\ComponentSkeleton::fromHtml($template['html']);
    };
    $rowSkeleton = $shapeOf($schema['row_component'] ?? $schema['summary_component'] ?? null)
        ?? collect(array_slice($skeletonColumns, 0, 6))->map(fn ($c, $n) => '<div class="d-flex gap-1 mb-1"><span class="placeholder rounded col-3"></span><span class="placeholder rounded '.($n % 2 ? 'col-5' : 'col-7').'"></span></div>')->implode('');
    $detailSkeleton = $shapeOf(\Iquesters\UserInterface\Support\ComponentSkeleton::recordKey($schema));

    $recordSkeleton = '<div class="d-flex justify-content-between align-items-center pt-2 pb-1 px-3 border-bottom">'
        .'<div class="flex-grow-1"><span class="placeholder col-5 col-md-3 rounded d-block mb-1" style="height: 1rem;"></span>'
        .'<span class="placeholder col-3 col-md-2 rounded d-block" style="height: 0.6rem;"></span></div>'
        .'<span class="placeholder rounded" style="width: 1rem; height: 1rem;"></span></div>'
        .'<div class="px-3 pt-3">'.($detailSkeleton ?? \Iquesters\UserInterface\Support\ComponentSkeleton::lines()).'</div>';
@endphp

{{-- What the scripts need first, so that they ask only for the rows: the table and its components (table-init.js, table-providers.js). --}}
@if ($forScripts !== null)
    <script type="application/json" data-table-schema="{{ $table_schema->uid }}">@json($forScripts)</script>
@endif
<script type="application/json" data-component-templates>@json((object) $designs)</script>

<template data-row-skeleton>{!! $rowSkeleton !!}</template>
@if ($detailSkeleton !== null)
    <template data-record-skeleton>{!! $detailSkeleton !!}</template>
@endif

{{-- mt-2: the same gap below the actions bar as the DataTable's first row (Bootstrap 5 layout "row mt-2"). --}}
<div class="table-skeleton mt-2 d-flex flex-column flex-grow-1" style="min-height: 0;" aria-hidden="true"
     data-skeleton-table="{{ $table_schema->uid }}"
     data-skeleton-entity="{{ $schema['entity'] ?? '' }}">

    {{-- Table view --}}
    <div data-skeleton-mode="table" class="flex-grow-1 overflow-hidden {{ $skeletonMode === 'table' ? '' : 'd-none' }}" style="min-height: 0;">
        @if ($skeletonRecord)
            <div class="border rounded placeholder-glow">{!! $recordSkeleton !!}</div>
        @else
            <div class="placeholder-glow d-flex flex-column h-100">
                <div class="d-flex justify-content-between align-items-center mb-3 gap-3">
                    <span class="placeholder rounded col-1" style="height: 1.75rem;"></span>
                    <span class="placeholder rounded col-3" style="height: 1.75rem;"></span>
                </div>

                <div class="border rounded overflow-hidden bg-white flex-grow-1">
                    <table class="table mb-0">
                        <thead>
                            <tr>
                                @foreach (array_slice($skeletonColumns, 0, 7) as $column)
                                    <th><span class="placeholder rounded" style="width: {{ max(2, min(12, round(mb_strlen($column['title'] ?? $column['data']) * 0.55, 1))) }}rem; max-width: 100%;"></span></th>
                                @endforeach
                            </tr>
                        </thead>
                        <tbody>
                            @for ($i = 0; $i < 6; $i++)
                                <tr>
                                    @foreach (array_slice($skeletonColumns, 0, 7) as $n => $column)
                                        <td class="py-3"><span class="placeholder rounded {{ $n === 0 ? 'col-10' : 'col-7' }}"></span></td>
                                    @endforeach
                                </tr>
                            @endfor
                        </tbody>
                    </table>
                </div>
            </div>
        @endif
    </div>

    {{-- Split view: list (left) and record or empty panel (right); one panel at a time on small screens. --}}
    <div data-skeleton-mode="split" class="ui-split-skeleton {{ $skeletonRecord ? 'has-record' : '' }} {{ $skeletonMode === 'split' ? 'd-flex' : 'd-none' }} border rounded flex-grow-1 overflow-hidden" style="min-height: 0;">
        <div class="ui-split-skeleton-list placeholder-glow border-end p-2" style="width: 40%;">
            <div class="d-flex justify-content-between gap-2 mb-3">
                <span class="placeholder rounded col-3" style="height: 1.75rem;"></span>
                <span class="placeholder rounded col-5" style="height: 1.75rem;"></span>
            </div>
            @for ($i = 0; $i < 7; $i++)
                <div class="d-flex align-items-center gap-2 py-2 border-bottom">
                    <span class="placeholder rounded flex-shrink-0" style="width: 1rem; height: 1rem;"></span>
                    <div class="flex-grow-1 overflow-hidden">
                        {!! $rowSkeleton !!}
                    </div>
                </div>
            @endfor
        </div>
        <div class="ui-split-skeleton-record flex-grow-1 placeholder-glow">
            {{-- No record chosen: nothing to load there. --}}
            @if ($skeletonRecord)
                {!! $recordSkeleton !!}
            @endif
        </div>
    </div>
</div>

<script>
    // No ?mode in the URL: the view mode this browser stored for the table
    // (same key as ViewModeManager) decides which placeholder shows.
    (function () {
        var skeleton = document.currentScript.previousElementSibling;
        if (!skeleton || new URLSearchParams(window.location.search).get('mode')) return;
        var stored = null;
        try {
            stored = localStorage.getItem('view_mode_' + skeleton.dataset.skeletonEntity + '_' + skeleton.dataset.skeletonTable);
        } catch (e) {}
        if (!stored) return;
        var mode = stored === 'inbox' ? 'split' : 'table';
        skeleton.querySelectorAll('[data-skeleton-mode]').forEach(function (variant) {
            var show = variant.dataset.skeletonMode === mode;
            variant.classList.toggle('d-none', !show);
            if (variant.dataset.skeletonMode === 'split') variant.classList.toggle('d-flex', show);
        });
    })();
</script>
