{{--
    A part of an opened record, for a record component of the kind "details": an icon and a title, its
    content below. Icon and title have the text's colour: blue is for what can be pressed. "tone" gives
    a soft background to what matters most (primary, success, warning, danger, info, secondary);
    leave it out for the rest. "flush": the content has its own padding (rows). "fold": closed until
    its bar is pressed, which says so on the right (Show / Hide and an arrow).
--}}
@props(['icon', 'title', 'tone' => null, 'note' => null, 'flush' => false, 'fold' => false])
@php $tag = $fold ? 'details' : 'section'; @endphp
<{{ $tag }} class="border rounded overflow-hidden {{ $fold ? 'ui-fold' : '' }} {{ $tone ? "border-{$tone}-subtle" : '' }}">
    <{{ $fold ? 'summary' : 'div' }} class="px-3 py-2 fw-semibold {{ $tone ? "bg-{$tone}-subtle" : 'bg-body-tertiary' }}">
        <i class="fas fa-fw fa-{{ $icon }} me-1" aria-hidden="true"></i>
        {{ $title }}
        @if ($note)
            <span class="fw-normal text-muted ms-1">{{ $note }}</span>
        @endif
        @if ($fold)
            <span class="float-end fw-normal text-primary text-nowrap">
                <span class="ui-fold-show">Show</span><span class="ui-fold-hide">Hide</span>
                <i class="fas fa-chevron-down ui-fold-arrow ms-1" aria-hidden="true"></i>
            </span>
        @endif
    </{{ $fold ? 'summary' : 'div' }}>
    <div class="{{ $flush ? '' : 'px-3 py-2' }}">{{ $slot }}</div>
</{{ $tag }}>
