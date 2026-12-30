{{-- A little more about one thing in an opened record (an order's item), behind a small button. A whole part of the record that starts closed: record-section with "fold". --}}
@props(['title'])
<details class="ui-fold">
    <summary class="btn btn-sm btn-outline-primary py-0 mt-1">
        <span class="ui-fold-show">{{ $title }}</span><span class="ui-fold-hide">Hide</span>
        <i class="fas fa-chevron-down ui-fold-arrow ms-1" aria-hidden="true"></i>
    </summary>
    <div class="bg-body-tertiary border rounded px-2 py-1 mt-2">{{ $slot }}</div>
</details>
