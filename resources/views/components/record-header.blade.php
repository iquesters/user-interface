{{--
    The top of an opened record, for a record component of the kind "details": the same structure for
    every record (as user.details): the name, the lines below, the badges, and before them a round
    picture for records that can have one (picture="__PICTURE__", RecordParts::picture()). The slot
    "aside" is for what counts most, on the right (an order's total).
--}}
@props(['title' => '__TITLE__', 'picture' => null, 'badge' => '__STATUS__', 'aside' => null])
<div class="d-flex flex-column flex-sm-row align-items-sm-center gap-3">
    {{ $picture }}
    <div class="flex-grow-1" style="min-width: 0;">
        <h4 class="mb-1 fw-semibold text-break">{{ $title }}</h4>
        <div class="small text-muted text-break">{{ $slot }}</div>
        <div class="d-flex flex-wrap gap-1 mt-2">{{ $badge }}</div>
    </div>
    @if ($aside !== null)
        <div class="text-sm-end text-nowrap">{{ $aside }}</div>
    @endif
</div>
