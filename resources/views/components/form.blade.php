@props([
    'id' => null,
    'method' => 'POST',
    'enctype' => 'multipart/form-data',
    'meta' => '',
    'formData' => '',
    'entity_uid' => null,
    'form_mode' => null,
    // When set, form.js fetches a v3 token for this action before the AJAX
    // submit and adds it to the payload as recaptcha_token — the AJAX
    // equivalent of recaptcha.js's native-form flow (which never sees these
    // async-rendered forms, since it only wires up [data-recaptcha-action]
    // elements present at DOMContentLoaded).
    'recaptchaAction' => null,
])

@php
    // formData / meta may arrive as arrays (e.g. inherited from the including
    // view through @include): the attributes need JSON text.
    if (! is_string($formData ?? '')) {
        $formData = json_encode($formData, JSON_UNESCAPED_UNICODE) ?: '';
    }
    if (! is_string($meta ?? '')) {
        $meta = json_encode($meta, JSON_UNESCAPED_UNICODE) ?: '';
    }
@endphp

@php
    // The real field count/widths are only known once the schema is fetched
    // client-side (async), and by then the real fields are ready to render
    // anyway — so there's no point building an intermediate skeleton in JS.
    // Instead, look the schema up by slug here (System A / FormSchema, keyed
    // by $id, same as the client fetches by formElement.id) so the very
    // first paint already matches the real form shape. Falls back to the
    // generic skeleton below for anything this can't resolve (System B /
    // TableSchema-backed forms, or a schema that hasn't been seeded yet).
    $skeletonFieldWidths = [];
    $skeletonHasHeader = true; // unknown shape (System B / unseeded) — keep existing placeholder
    $skeletonButtonCount = 2; // unknown shape — keep existing 2-button placeholder
    $skeletonActionRows = []; // populated only when the schema uses row-grouped actions

    if ($id && \Illuminate\Support\Facades\Schema::hasTable('form_schemas')) {
        $rawSchema = \Illuminate\Support\Facades\DB::table('form_schemas')
            ->where('slug', $id)
            ->where('status', 'active')
            ->value('schema');

        if ($rawSchema) {
            $decodedSchema = json_decode($rawSchema, true) ?: [];
            $defaultFieldSize = $decodedSchema['defaultFieldSize'] ?? $decodedSchema['default_field_size'] ?? null;

            // Only forms that actually render a title/description (setupFormHeader /
            // setupInfoBlock in form.js) should show a placeholder for one.
            $skeletonHasHeader = ! empty($decodedSchema['header']['text'])
                || ! empty($decodedSchema['heading'])
                || ! empty($decodedSchema['info']['innerHTML']);

            $skeletonMode = $form_mode ?: 'edit';
            // The starting values (the page's formData, else each field's default), so a field
            // shown only on a choice ("showWhen", e.g. an amount after "Other amount") isn't drawn
            // until that choice is made: the same test as matches() in form.js.
            $skeletonValues = collect($decodedSchema['fields'] ?? [])->filter(fn ($f) => isset($f['id']) && array_key_exists('default', $f))
                ->mapWithKeys(fn ($f) => [$f['id'] => $f['default']])->all();
            $skeletonValues = array_merge($skeletonValues, is_array($decodedData = json_decode((string) ($formData ?? ''), true)) ? $decodedData : []);
            $skeletonShown = function (array $field) use ($skeletonValues): bool {
                $when = $field['showWhen'] ?? null;
                // One condition, or a list: all of them.
                foreach (is_array($when) ? (isset($when['field']) ? [$when] : $when) : [] as $condition) {
                    if (! is_array($condition) || ! isset($condition['field']) || ! array_key_exists('equals', $condition)) {
                        continue;
                    }
                    $value = $skeletonValues[$condition['field']] ?? null;
                    $holds = false;
                    foreach ((array) $condition['equals'] as $want) {
                        $holds = $holds || (is_bool($want)
                            ? in_array($value, [true, 1, '1', 'true'], true) === $want
                            // A group of checkboxes: any of its values.
                            : collect(is_array($value) ? $value : [$value ?? ''])->contains(fn ($one) => is_scalar($one) && (string) $one === (string) $want));
                    }
                    if (! $holds) {
                        return false;
                    }
                }

                return true;
            };
            $skeletonFieldWidths = collect($decodedSchema['fields'] ?? [])
                ->filter(fn ($field) => ! in_array($field['type'] ?? null, ['hidden', 'section'], true))
                ->filter(fn ($field) => $skeletonShown($field))
                // "showIn": the field only exists in those modes (see isFieldShownInMode in form.js).
                ->filter(fn ($field) => ! is_array($field['showIn'] ?? null) || in_array($skeletonMode, $field['showIn'], true))
                ->map(function ($field) use ($defaultFieldSize) {
                    $size = $field['size'] ?? $field['gridSize'] ?? $defaultFieldSize;

                    // "auto": same rule as autoFieldSize() in form-block-builder.js.
                    if ($size === 'auto') {
                        $type = $field['type'] ?? null;
                        $wide = in_array($type, ['textarea', 'file', 'image', 'radio', 'json', 'editor', 'richtext', 'repeater'], true)
                            || ($type === 'checkbox' && (! empty($field['options']) || ! empty($field['optionsFrom']['url'])));
                        $size = $wide ? ['xs' => 12] : ['xs' => 12, 'md' => 6];
                    }

                    // Responsive column classes, same as addFieldSize() in form-block-builder.js.
                    $cols = 'col-6';
                    if (is_numeric($size)) {
                        $cols = 'col-'.max(1, min(12, (int) $size));
                    } elseif (is_array($size) && $size) {
                        $cols = collect($size)
                            ->filter(fn ($value) => is_numeric($value) && $value >= 1 && $value <= 12)
                            ->map(fn ($value, $breakpoint) => $breakpoint === 'xs' ? "col-{$value}" : "col-{$breakpoint}-{$value}")
                            ->implode(' ') ?: 'col-12';
                    } elseif ($size === null) {
                        // Engine default (CONSTANT.DEFAULT_FORM_FIELD_SIZE).
                        $cols = 'col-12 col-lg-6 col-xxl-4';
                    }

                    // Real control height: a textarea grows with its rows
                    // (browser default 2), everything else is one .form-control line.
                    $height = ($field['type'] ?? null) === 'textarea'
                        ? 'calc(' . max(1, (int) ($field['rows'] ?? 2)) . ' * 1.5rem + 0.75rem + 2px)'
                        : 'calc(1.5rem + 0.75rem + 2px)';

                    return [
                        'cols' => $cols,
                        'height' => $height,
                        // View-mode picture: a square placeholder, like renderReadOnlyImage().
                        'image' => ($field['type'] ?? null) === 'image' ? ($field['maxWidth'] ?? '240px') : null,
                        // A radio drawn as buttons ("display": "buttons"): that many button-shaped bars ("clear" ones aren't shown at first).
                        'buttons' => ($field['type'] ?? null) === 'radio' && ($field['display'] ?? null) === 'buttons'
                            ? count(array_filter((array) ($field['options'] ?? []), fn ($o) => empty($o['clear'])))
                            : 0,
                    ];
                })
                ->values()
                ->all();

            // Mirror applyModeOverrides() in form.js: each mode has hardcoded
            // allowSubmit/allowCancel defaults, which a schema's modes.<mode>
            // entry (e.g. modes.edit.allowCancel) can then override — that
            // override is exactly what makes our auth forms submit-only.
            $resolvedMode = $form_mode ?: 'edit';
            $modeDefaults = [
                'create' => ['allowSubmit' => true, 'allowCancel' => true],
                'view' => ['allowSubmit' => false, 'allowCancel' => false],
                'edit' => ['allowSubmit' => true, 'allowCancel' => true],
                'delete' => ['allowSubmit' => true, 'allowCancel' => true],
            ][$resolvedMode] ?? ['allowSubmit' => true, 'allowCancel' => true];

            foreach (['allowSubmit', 'allowCancel'] as $key) {
                if (isset($decodedSchema['modes'][$resolvedMode][$key])) {
                    $modeDefaults[$key] = (bool) $decodedSchema['modes'][$resolvedMode][$key];
                }
            }

            $schemaActions = $decodedSchema['actions'] ?? [];
            $skeletonActionRows = [];

            if (! empty($schemaActions)) {
                $hasExplicitCancel = collect($schemaActions)->contains(
                    fn ($action) => ($action['type'] ?? null) === 'cancel' || strtolower($action['text'] ?? '') === 'cancel'
                );
                $skeletonButtonCount = count($schemaActions)
                    + ($hasExplicitCancel || ! $modeDefaults['allowCancel'] ? 0 : 1);

                // Mirrors setupFormFooter()'s row grouping in form.js — an
                // action's 'row' key splits the footer into multiple lines
                // instead of one, so the skeleton should show the same
                // number of rows/items per row, not just a flat count. Each
                // item also carries its shape: a link-style action renders
                // as plain text (addAction() gives it no button chrome), so
                // a boxy button-shaped placeholder for it looked wrong next
                // to the real thing.
                $alignClasses = ['start' => 'justify-content-start', 'center' => 'justify-content-center', 'end' => 'justify-content-end'];

                $skeletonActionRows = collect($schemaActions)
                    ->groupBy(fn ($action) => $action['row'] ?? 0)
                    ->sortKeys()
                    ->map(function ($rowActions) use ($alignClasses) {
                        $rowActions = collect($rowActions);
                        // Same rule as setupFormFooter(): an explicit align wins,
                        // else a lone action is centred and a group is spread out.
                        $align = $rowActions->pluck('align')->first(fn ($a) => isset($alignClasses[$a]));

                        return [
                            'justify' => $align
                                ? $alignClasses[$align]
                                : ($rowActions->count() === 1 ? 'justify-content-center' : 'justify-content-between'),
                            'items' => $rowActions
                                ->map(function ($action) {
                                    $isLink = ($action['element']['type'] ?? null) === 'a'
                                        || ($action['element']['variant'] ?? null) === 'link';

                                    if ($isLink) {
                                        return ['shape' => 'link'];
                                    }

                                    $size = $action['element']['size'] ?? 'sm';

                                    return ['shape' => 'button', 'height' => match ($size) {
                                        'lg' => '48px',
                                        'sm' => '31px',
                                        default => '38px',
                                    }];
                                })
                                ->values()
                                ->all(),
                        ];
                    })
                    ->values()
                    ->all();
            } else {
                $skeletonButtonCount = ($modeDefaults['allowCancel'] ? 1 : 0) + ($modeDefaults['allowSubmit'] ? 1 : 0);
            }
        }
    }
@endphp

{{-- The class should be named as the final named decide --}}
<form id="{{ $id }}"
      class="lab-form"
      method="{{ strtoupper($method) }}"
      enctype="{{ $enctype }}"
      data-form-meta="{{ $meta }}"
      data-form-data='{{ $formData }}'
      data-entity-uid="{{ $entity_uid }}"
      data-form-mode="{{ $form_mode }}"
      @auth data-viewer="{{ auth()->id() }}" @endauth
      @if($recaptchaAction) data-recaptcha-action="{{ $recaptchaAction }}" @endif>
    @csrf

  {{-- data-shaped: 1 when built from the real schema; form.js replaces a generic one when it has the schema cached --}}
  <div class="form-skeleton" data-shaped="{{ $rawSchema ?? null ? '1' : '0' }}">
    @if ($skeletonHasHeader)
    <!-- Header Section -->
    <div class="mb-4">
      <div class="placeholder-wave">
        <div class="bg-secondary bg-opacity-25 rounded col-12 p-4 mb-2"></div>
      </div>
    </div>
    @endif
    <!-- Body Section -->
    {{-- A form with no fields (just a button, e.g. "Continue to payment"): no body placeholder at all. --}}
    @if (count($skeletonFieldWidths) > 0 || ! ($rawSchema ?? null))
    <div class="{{ count($skeletonFieldWidths) > 0 ? '' : 'mb-4' }} placeholder-wave">
      @if (count($skeletonFieldWidths) > 0)
        <div class="row g-2 {{ ($form_mode ?: 'edit') === 'view' ? 'gy-3' : '' }}">
          @foreach ($skeletonFieldWidths as $skeletonField)
            @if (($form_mode ?: 'edit') === 'view')
            {{-- View mode is a details list (renderReadOnlyField): label line, value line, divider. --}}
            <div class="{{ $skeletonField['cols'] }}">
                <div class="py-1">
                    <div class="bg-secondary bg-opacity-25 rounded col-3" style="height: 0.75rem;"></div>
                    @if ($skeletonField['image'] ?? null)
                        <div class="bg-secondary bg-opacity-25 rounded mt-2" style="max-width: {{ $skeletonField['image'] }}; aspect-ratio: 1 / 1;"></div>
                    @else
                        <div class="bg-secondary bg-opacity-25 rounded col-7 mt-2" style="height: 1.1rem;"></div>
                    @endif
                </div>
            </div>
            @continue
            @endif
            <div class="{{ $skeletonField['cols'] }}">
                {{-- Label slot is a .form-label line (1.5rem + mb-2); the bar
                     inside is thinner, like text. Control height mirrors the
                     real input/textarea (see height above). --}}
                <div class="d-flex align-items-center mb-2" style="height: 1.5rem;">
                    <div class="bg-secondary bg-opacity-25 rounded col-5" style="height: 1rem;"></div>
                </div>
                @if ($skeletonField['buttons'] ?? 0)
                    <div class="d-flex flex-wrap gap-2">
                        @for ($b = 0; $b < $skeletonField['buttons']; $b++)
                            <div class="bg-secondary bg-opacity-25" style="width: 5.5rem; height: 2.6rem; border-radius: 0.7rem;"></div>
                        @endfor
                    </div>
                @else
                    <div class="bg-secondary bg-opacity-25 rounded col-12" style="height: {{ $skeletonField['height'] }};"></div>
                @endif
            </div>
          @endforeach
        </div>
      @else
        {{-- Schema not resolvable server-side (System B / not yet seeded) — generic fallback --}}
        <div class="row mb-3">
            <div class="col-6">
                <div class="bg-secondary bg-opacity-25 rounded col-6 p-2 mb-2"></div>
                <div class="bg-secondary bg-opacity-25 rounded col-12 p-4"></div>
            </div>
            <div class="col-6">
                <div class="bg-secondary bg-opacity-25 rounded col-5 p-2 mb-2"></div>
                <div class="bg-secondary bg-opacity-25 rounded col-12 p-4"></div>
            </div>
        </div>
        <div class="bg-secondary bg-opacity-25 rounded col-2 p-2 mb-2"></div>
        <div class="bg-secondary bg-opacity-25 rounded col-9 p-4 mb-3"></div>
        <div class="row mb-3">
            <div class="col-5">
                <div class="bg-secondary bg-opacity-25 rounded col-6 p-2 mb-2"></div>
                <div class="bg-secondary bg-opacity-25 rounded col-12 p-4"></div>
            </div>
            <div class="col-7">
                <div class="bg-secondary bg-opacity-25 rounded col-5 p-2 mb-2"></div>
                <div class="bg-secondary bg-opacity-25 rounded col-12 p-4"></div>
            </div>
        </div>
      @endif
    </div>
    @endif
    @if (count($skeletonActionRows) > 0)
    <!-- Footer Section (row-grouped, matches setupFormFooter()'s multi-row layout) -->
    @foreach ($skeletonActionRows as $rowIndex => $actionRow)
      {{-- The first row as the real one: the action bar's gap and line above it (lab-form-actions). --}}
      <div class="d-flex align-items-center {{ $actionRow['justify'] }} gap-2 placeholder-wave {{ $rowIndex === 0 ? 'lab-form-actions' : 'mb-3' }}">
        @foreach ($actionRow['items'] as $item)
          @if ($item['shape'] === 'link')
            {{-- Plain-text link (addAction() gives it no button chrome) — a short, thin bar, not a box --}}
            <div class="bg-secondary bg-opacity-25 rounded" style="width: 130px; height: 0.9rem;"></div>
          @else
            {{-- Button placeholder at the real .btn height for its size --}}
            <div class="bg-secondary bg-opacity-25 rounded" style="width: 90px; height: {{ $item['height'] }};"></div>
          @endif
        @endforeach
      </div>
    @endforeach
    @elseif ($skeletonButtonCount > 0 && ($rawSchema ?? null) && count($skeletonFieldWidths) === 0)
    {{-- Just a button (a form with no fields, e.g. "Continue to payment"): a button-sized placeholder, nothing else. --}}
    <div class="d-flex gap-2 placeholder-wave">
      @for ($i = 0; $i < $skeletonButtonCount; $i++)
        <div class="bg-secondary bg-opacity-25 rounded" style="width: 160px; height: 2.5rem;"></div>
      @endfor
    </div>
    @elseif ($skeletonButtonCount > 0)
    <!-- Footer Section -->
    {{-- As the real buttons: the action bar's gap and line above them (lab-form-actions), button-sized placeholders. --}}
    <div class="d-flex justify-content-end gap-2 placeholder-wave lab-form-actions">
      @for ($i = 0; $i < $skeletonButtonCount; $i++)
        <div class="bg-secondary bg-opacity-25 rounded" style="width: 96px; height: 2.5rem;"></div>
      @endfor
    </div>
    @endif
  </div>
</form>
{{-- <p class="alert alert-info">Form Rendered by Form Schema</p> --}}

{{-- While debugging, the form engine adds "Form Rendered by Form Schema: slug" under the form
     (appendFormSchemaLabel in form.js), so modal and record-section forms get it too. --}}
