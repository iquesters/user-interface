@php
    use Iquesters\Foundation\Support\ConfProvider;
    use Iquesters\Foundation\Enums\Module;
@endphp

<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">

    <!-- CSRF Token -->
    <meta name="csrf-token" content="{{ csrf_token() }}">
    {{-- Who is signed in: forms built in the browser (e.g. in a window) keep drafts per person. --}}
    @auth<meta name="iq-viewer" content="{{ auth()->id() }}">@endauth
    {{-- Only for people who may read the activity log: records show a History tab (js/table/table-record-history.js). --}}
    @if (auth()->check() && Route::has('activities.of') && app(\Iquesters\Foundation\Activity\ActivityReport::class)->visibleTo(auth()->user()))<meta name="iq-history" content="{{ url('/activities/of') }}">@endif

    {{-- <title>
        @hasSection('title')
            @yield('title') -
        @endif
        {{ config('app.name', 'iquesters') }}
    </title> --}}
    <meta name="description" content="@yield('meta-description', \Iquesters\Foundation\Helpers\MetaHelper::description())">

    <!-- Title -->
    {{-- A section's text is escaped already: decoded, so that it is escaped once. --}}
    <title>{{ \Iquesters\UserInterface\Support\Assets::pageTitle(html_entity_decode($__env->yieldContent('page-title'), ENT_QUOTES)) }}</title>

    <link rel="icon" href="{{ \Iquesters\UserInterface\Support\Assets::faviconUrl() }}">

    {{-- ✅ Only load reCAPTCHA when on auth layout --}}
    @if (!empty($isAuth) && class_exists(\Iquesters\UserManagement\UserManagementServiceProvider::class))
        @php
            $recaptcha = ConfProvider::from(Module::USER_MGMT)->recaptcha ?? null;
        @endphp

        @if ($recaptcha?->enabled)
            <script>
                window.recaptchaSiteKey = '{{ $recaptcha->site_key }}';
            </script>
            <script src="https://www.google.com/recaptcha/api.js?render={{ $recaptcha->site_key }}"></script>
        @endif
    @endif

    @include('userinterface::layouts.common.css')
</head>