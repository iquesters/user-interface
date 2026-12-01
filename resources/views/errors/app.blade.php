{{-- An error page for someone signed in: inside the app's normal layout (menu and all). See Support\ErrorPages. --}}
@extends(app()->bound('app.layout') ? app('app.layout') : 'userinterface::layouts.app')

@section('page-title', \Iquesters\Foundation\Helpers\MetaHelper::make([$title]))

@section('content')
<div class="d-flex justify-content-center py-5 px-3" data-error-page="{{ $status }}">
    <div class="text-center" style="max-width: 34rem;">
        <div class="d-inline-flex align-items-center justify-content-center rounded-circle bg-primary bg-opacity-10 text-primary mb-3" style="width: 4.5rem; height: 4.5rem;">
            <i class="fas {{ $icon }} fa-2x"></i>
        </div>
        <div class="small text-muted fw-semibold mb-1">Error {{ $status }}</div>
        <h1 class="h3 fw-bold mb-2">{{ $title }}</h1>
        <p class="text-muted mb-4">{{ $message }}</p>
        <div class="d-flex flex-wrap gap-2 justify-content-center">
            <a href="{{ $homeUrl }}" class="btn btn-primary"><i class="fas fa-house me-1"></i>Go to home</a>
            @if ($retry)
                <button type="button" class="btn btn-outline-secondary" onclick="location.reload()"><i class="fas fa-rotate-right me-1"></i>Try again</button>
            @else
                <button type="button" class="btn btn-outline-secondary" onclick="history.length > 1 ? history.back() : (location.href = '{{ $homeUrl }}')"><i class="fas fa-arrow-left me-1"></i>Go back</button>
            @endif
        </div>
    </div>
</div>
@endsection
