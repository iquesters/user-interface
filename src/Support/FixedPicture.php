<?php

namespace Iquesters\UserInterface\Support;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Throwable;

/**
 * Pictures kept in one fixed shape (an event's cover 16:9, a logo 1:1), so that every page shows them
 * whole. The form's crop box ("crop": {"frame": true}) sends them so; this makes sure of it, also for
 * one sent without the box: the whole picture, and a blurred copy of it where it doesn't reach
 * ($blurred false: left empty, for a logo). A picture it can't read or that is too large for the
 * memory stays as it is.
 */
final class FixedPicture
{
    /** Made from a picture stored before: its name, then this. */
    private const REFITTED = '/-fitted\.(jpg|png)$/';

    /** Store an uploaded picture in the shape; returns its path. */
    public static function store(UploadedFile $file, string $directory, string $disk, float $ratio, int $maxWidth, bool $blurred = true): string
    {
        $fitted = self::fit((string) file_get_contents($file->getRealPath()), $ratio, $maxWidth, $blurred);
        if ($fitted === null) {
            return (string) $file->store($directory, $disk);
        }

        $path = $directory.'/'.pathinfo($file->hashName(), PATHINFO_FILENAME).($blurred ? '.jpg' : '.png');
        Storage::disk($disk)->put($path, $fitted);

        return $path;
    }

    /** One stored before, in the shape: the path of a new file beside it, the old one stays. Null: nothing to do. */
    public static function refit(string $path, string $disk, float $ratio, int $maxWidth, bool $blurred = true): ?string
    {
        if (preg_match(self::REFITTED, $path) || ! Storage::disk($disk)->exists($path)) {
            return null;
        }
        $fitted = self::fit((string) Storage::disk($disk)->get($path), $ratio, $maxWidth, $blurred);
        if ($fitted === null) {
            return null;
        }
        $new = $path.'-fitted'.($blurred ? '.jpg' : '.png');

        return Storage::disk($disk)->put($new, $fitted) ? $new : null;
    }

    /** The picture refit() made this one from, or null. */
    public static function original(string $path): ?string
    {
        return preg_match(self::REFITTED, $path) ? preg_replace(self::REFITTED, '', $path) : null;
    }

    /** Delete a stored picture, and the one it was made from. */
    public static function delete(?string $path, string $disk): void
    {
        if ($path) {
            Storage::disk($disk)->delete(array_filter([$path, self::original($path)]));
        }
    }

    /** The picture in the shape (JPEG, or PNG when not $blurred), or null: it has the shape, or can't be changed. */
    public static function fit(string $bytes, float $ratio, int $maxWidth, bool $blurred = true): ?string
    {
        $size = function_exists('imagecreatetruecolor') ? @getimagesizefromstring($bytes) : false;
        if (! $size || $size[0] < 1 || $size[1] < 1) {
            return null;
        }
        $turned = self::turned($bytes, $size[2]);
        if ($turned === 0 && $size[0] <= $maxWidth && abs($size[0] / $size[1] / $ratio - 1) < 0.01) {
            return null;
        }
        if (! self::hasMemoryFor($size[0] * $size[1] * ($turned ? 2 : 1) + $maxWidth * $maxWidth / $ratio)) {
            Log::warning('A picture is too large to be put in its shape.', ['width' => $size[0], 'height' => $size[1]]);

            return null;
        }

        try {
            $source = @imagecreatefromstring($bytes);
            if (! $source) {
                return null;
            }
            if ($turned) {
                $source = imagerotate($source, $turned, 0);
            }

            return self::draw($source, $ratio, $maxWidth, $blurred);
        } catch (Throwable $e) {
            report($e);

            return null;
        }
    }

    private static function draw(\GdImage $source, float $ratio, int $maxWidth, bool $blurred): string
    {
        [$width, $height] = [imagesx($source), imagesy($source)];
        $shape = $width / $height;
        // Whole; one that has nearly the shape fills it, without thin strips at its sides (as the crop box).
        $off = max($shape / $ratio, $ratio / $shape);
        $zoom = $off < 1.03 ? $off : 1;
        // Its own size, no larger than needed.
        $W = max(1, min($maxWidth, (int) round(($shape < $ratio ? $height * $ratio : $width) / $zoom)));
        $H = max(1, (int) round($W / $ratio));
        $scale = min($W / $width, $H / $height) * $zoom;
        [$w, $h] = [(int) round($width * $scale), (int) round($height * $scale)];

        $picture = imagecreatetruecolor($W, $H);
        if ($blurred) {
            imagefill($picture, 0, 0, imagecolorallocate($picture, 255, 255, 255));
            if ($w < $W || $h < $H) {
                imagecopy($picture, self::blurred($source, $W, $H), 0, 0, 0, 0, $W, $H);
            }
        } else {
            imagealphablending($picture, false);
            imagesavealpha($picture, true);
            imagefill($picture, 0, 0, imagecolorallocatealpha($picture, 255, 255, 255, 127));
        }
        imagecopyresampled($picture, $source, intdiv($W - $w, 2), intdiv($H - $h, 2), 0, 0, $w, $h, $width, $height);

        ob_start();
        $blurred ? imagejpeg($picture, null, 88) : imagepng($picture);

        return (string) ob_get_clean();
    }

    /** The picture over the whole of $W x $H, blurred: drawn very small, then larger step by step. */
    private static function blurred(\GdImage $source, int $W, int $H): \GdImage
    {
        [$width, $height] = [imagesx($source), imagesy($source)];
        $small = imagecreatetruecolor(24, max(1, (int) round(24 * $H / $W)));
        imagefill($small, 0, 0, imagecolorallocate($small, 255, 255, 255));
        $scale = max(imagesx($small) / $width, imagesy($small) / $height);
        [$w, $h] = [(int) ceil($width * $scale), (int) ceil($height * $scale)];
        imagecopyresampled($small, $source, intdiv(imagesx($small) - $w, 2), intdiv(imagesy($small) - $h, 2), 0, 0, $w, $h, $width, $height);
        foreach ([96, 384, $W] as $step) {
            $small = imagescale($small, $step, $step === $W ? $H : max(1, (int) round($step * $H / $W)), IMG_BILINEAR_FIXED);
            if ($step !== $W) {
                imagefilter($small, IMG_FILTER_GAUSSIAN_BLUR);
                imagefilter($small, IMG_FILTER_GAUSSIAN_BLUR);
            }
        }

        return $small;
    }

    /** How far a photo has to be turned (degrees, against the clock): phones save it lying, with a note. */
    private static function turned(string $bytes, int $type): int
    {
        if ($type !== IMAGETYPE_JPEG || ! function_exists('exif_read_data')) {
            return 0;
        }
        $stream = fopen('php://memory', 'r+b');
        fwrite($stream, $bytes);
        rewind($stream);
        $about = @exif_read_data($stream);
        fclose($stream);

        return [3 => 180, 6 => 270, 8 => 90][(int) ($about['Orientation'] ?? 1)] ?? 0;
    }

    private static function hasMemoryFor(float $pixels): bool
    {
        $limit = ini_parse_quantity((string) ini_get('memory_limit'));

        return $limit <= 0 || $pixels * 5 < $limit - memory_get_usage(true);
    }
}
