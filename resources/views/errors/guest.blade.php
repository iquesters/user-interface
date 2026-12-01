{{--
    An error page for someone not signed in (and every server error): a page of
    its own, no database needed. Font and colours are settings (user-interface:
    error_page_font, error_page_color, error_page_background,
    error_page_text_color), checked in Support\ErrorPages::theme().
--}}
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="robots" content="noindex">
    <title>{{ $title }} · {{ $appName }}</title>
    <link rel="preconnect" href="https://fonts.googleapis.com">
    <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family={{ str_replace(' ', '+', $theme['font']) }}:wght@400;600;800&display=swap">
    <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.7.2/css/all.min.css" integrity="sha512-Evv84Mr4kqVGRNSgIGL/F/aIDqQb7xQ2vcrdIwxfjThSH8CSR7PBEakCr51Ck+w+/U6swU2Im1vVX0SVk9ABhg==" crossorigin="anonymous" referrerpolicy="no-referrer">
    <style>
        :root { --ep-color: {{ $theme['color'] }}; --ep-bg: {{ $theme['background'] }}; --ep-ink: {{ $theme['text_color'] }}; }
        * { box-sizing: border-box; }
        body { margin: 0; min-height: 100vh; display: flex; flex-direction: column; font-family: '{{ $theme['font'] }}', system-ui, -apple-system, 'Segoe UI', sans-serif; color: var(--ep-ink); background: var(--ep-bg); }
        main { flex: 1; display: flex; align-items: center; justify-content: center; padding: 2.5rem 1rem; }
        .ep-card { width: 100%; max-width: 32rem; text-align: center; background: #fff; border-radius: 1.5rem; padding: 2.5rem 1.5rem; box-shadow: 0 18px 48px rgba(20, 20, 40, .08); }
        .ep-icon { width: 4.5rem; height: 4.5rem; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center; font-size: 1.9rem; color: var(--ep-color); background: color-mix(in srgb, var(--ep-color) 12%, #fff); margin-bottom: 1rem; }
        .ep-code { font-size: .8rem; font-weight: 600; letter-spacing: .08em; text-transform: uppercase; opacity: .6; }
        h1 { font-size: clamp(1.5rem, 4vw, 1.9rem); font-weight: 800; margin: .35rem 0 .6rem; letter-spacing: -.02em; }
        p { margin: 0 0 1.75rem; line-height: 1.6; opacity: .75; }
        .ep-actions { display: flex; flex-wrap: wrap; gap: .6rem; justify-content: center; }
        .ep-btn { display: inline-flex; align-items: center; gap: .5rem; padding: .7rem 1.25rem; border-radius: .85rem; font: inherit; font-weight: 600; text-decoration: none; cursor: pointer; border: 1.5px solid var(--ep-color); }
        .ep-primary { background: var(--ep-color); color: #fff; }
        .ep-primary:hover { filter: brightness(1.08); }
        .ep-outline { background: #fff; color: var(--ep-color); }
        .ep-outline:hover { background: color-mix(in srgb, var(--ep-color) 8%, #fff); }
        footer { text-align: center; padding: 1.25rem 1rem; font-size: .85rem; opacity: .6; }
        @media (max-width: 420px) { .ep-btn { width: 100%; justify-content: center; } }
    </style>
</head>
<body>
<main>
    <div class="ep-card" data-error-page="{{ $status }}">
        <div class="ep-icon"><i class="fas {{ $icon }}"></i></div>
        <div class="ep-code">Error {{ $status }}</div>
        <h1>{{ $title }}</h1>
        <p>{{ $message }}</p>
        <div class="ep-actions">
            @if ($signInUrl)
                <a href="{{ $signInUrl }}" class="ep-btn ep-primary"><i class="fas fa-right-to-bracket"></i>Sign in</a>
                <a href="{{ $homeUrl }}" class="ep-btn ep-outline"><i class="fas fa-house"></i>Go to home</a>
            @else
                <a href="{{ $homeUrl }}" class="ep-btn ep-primary"><i class="fas fa-house"></i>Go to home</a>
                @if ($retry)
                    <button type="button" class="ep-btn ep-outline" onclick="location.reload()"><i class="fas fa-rotate-right"></i>Try again</button>
                @else
                    <button type="button" class="ep-btn ep-outline" onclick="history.length > 1 ? history.back() : (location.href = '{{ $homeUrl }}')"><i class="fas fa-arrow-left"></i>Go back</button>
                @endif
            @endif
        </div>
    </div>
</main>
<footer>{{ $appName }}</footer>
</body>
</html>
