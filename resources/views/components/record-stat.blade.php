{{-- A number (or a short state) that counts most in an opened record: a coloured tile with its icon. Put several in a "d-flex flex-wrap gap-2". --}}
@props(['icon', 'title', 'value', 'tone' => 'primary', 'big' => true])
<div class="d-flex align-items-center gap-2 flex-fill border border-{{ $tone }}-subtle rounded bg-{{ $tone }}-subtle p-2" style="min-width: 8.5rem;">
    <span class="d-flex align-items-center justify-content-center flex-shrink-0 rounded-circle bg-body" style="width: 2.25rem; height: 2.25rem;"><i class="fas fa-{{ $icon }}" aria-hidden="true"></i></span>
    <span>
        <span class="d-block">{{ $title }}</span>
        <span class="d-block fw-semibold lh-sm {{ $big ? 'fs-5' : '' }}">{{ $value }}</span>
    </span>
</div>
