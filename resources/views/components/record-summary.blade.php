{{--
    One row of a list, for a record component of the kind "summary": the same structure in every
    list (as user.summary): the name with its status badge, the lines below, and before them a round
    picture for records that can have one (picture="__PICTURE__", RecordParts::picture()).
    The values are __TOKENS__ (docs/record-components.md).
        <x-userinterface::record-summary title="__NAME__"> <div>…</div> </x-userinterface::record-summary>
--}}
@props(['title' => '__TITLE__', 'picture' => null, 'badge' => '__STATUS__'])
<div class="d-flex align-items-start">
    {{ $picture }}
    <div class="text-start overflow-hidden flex-grow-1">
        <div class="d-flex justify-content-between align-items-start gap-2">
            <h6 class="mb-0 lh-base fw-semibold text-truncate">{{ $title }}</h6>
            {{ $badge }}
        </div>
        <div class="small text-muted">{{ $slot }}</div>
    </div>
</div>
