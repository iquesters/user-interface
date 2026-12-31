<?php

namespace Iquesters\UserInterface\Tests\Feature;

use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Iquesters\UserInterface\Support\FixedPicture;
use Iquesters\UserInterface\Tests\TestCase;

/** Pictures in one fixed shape: whole, with a blurred copy of them where they don't reach. */
class FixedPictureTest extends TestCase
{
    /** Red at the left, blue at the right, a green edge all around it. */
    private function picture(int $width, int $height, string $as = 'png'): string
    {
        $image = imagecreatetruecolor($width, $height);
        imagefill($image, 0, 0, imagecolorallocate($image, 255, 0, 0));
        imagefilledrectangle($image, intdiv($width, 2), 0, $width, $height, imagecolorallocate($image, 0, 0, 255));
        imagesetthickness($image, 8);
        imagerectangle($image, 4, 4, $width - 5, $height - 5, imagecolorallocate($image, 0, 255, 0));
        ob_start();
        $as === 'jpg' ? imagejpeg($image, null, 95) : imagepng($image);

        return (string) ob_get_clean();
    }

    /** The colour at a place, 0 to 1 across and down: [red, green, blue, alpha]. */
    private function at(string $bytes, float $x, float $y): array
    {
        $image = imagecreatefromstring($bytes);

        return array_values(imagecolorsforindex($image, imagecolorat($image, (int) (imagesx($image) * $x), (int) (imagesy($image) * $y))));
    }

    private function pixels(string $bytes): array
    {
        return array_slice(getimagesizefromstring($bytes), 0, 3);
    }

    public function test_a_picture_of_another_shape_is_whole_with_its_sides_filled(): void
    {
        // A square poster as an event's cover: 16:9, its height all used.
        $fitted = FixedPicture::fit($this->picture(900, 900), 16 / 9, 1920);
        $this->assertSame([1600, 900, IMAGETYPE_JPEG], $this->pixels($fitted));
        // Its green edge is there at all four sides: nothing is cut.
        $left = (1600 - 900) / 2 / 1600;
        foreach ([[$left + 0.0025, .5], [1 - $left - 0.0025, .5], [.4, .004], [.4, .996]] as [$x, $y]) {
            [$red, $green, $blue] = $this->at($fitted, $x, $y);
            $this->assertGreaterThan(150, $green, "the edge at $x, $y");
            $this->assertLessThan(110, max($red, $blue));
        }
        // Beside it, its own colours, blurred: not white, not black.
        [$red, , $blue] = $this->at($fitted, .1, .5);
        $this->assertGreaterThan($blue + 60, $red);

        // A wide one: whole too, filled above and below; no larger than asked.
        $this->assertSame([1920, 1080], array_slice($this->pixels(FixedPicture::fit($this->picture(3000, 1000), 16 / 9, 1920)), 0, 2));
        // Nearly the shape: it fills it, no thin strips at its sides.
        [$red, $green] = $this->at(FixedPicture::fit($this->picture(1000, 575), 16 / 9, 1920), .002, .5);
        $this->assertGreaterThan(150, $green);
    }

    public function test_a_logo_keeps_its_empty_parts_and_a_picture_in_shape_stays_as_it_is(): void
    {
        $fitted = FixedPicture::fit($this->picture(600, 200), 1, 800, blurred: false);
        $this->assertSame([600, 600, IMAGETYPE_PNG], $this->pixels($fitted));
        $this->assertSame(127, $this->at($fitted, .5, .1)[3]);
        $this->assertSame(0, $this->at($fitted, .25, .5)[3]);

        $this->assertNull(FixedPicture::fit($this->picture(1920, 1080), 16 / 9, 1920));
        $this->assertNull(FixedPicture::fit('not a picture', 16 / 9, 1920));
    }

    public function test_an_upload_is_stored_in_the_shape(): void
    {
        Storage::fake('public');
        $path = FixedPicture::store(UploadedFile::fake()->createWithContent('poster.png', $this->picture(800, 600)), 'events/one', 'public', 16 / 9, 1920);
        $this->assertMatchesRegularExpression('#^events/one/\w+\.jpg$#', $path);
        $this->assertSame([1067, 600], array_slice($this->pixels(Storage::disk('public')->get($path)), 0, 2));

        // In the shape already (the crop box sends it so): the file as it came.
        $ready = $this->picture(1600, 900);
        $path = FixedPicture::store(UploadedFile::fake()->createWithContent('poster.png', $ready), 'events/one', 'public', 16 / 9, 1920);
        $this->assertSame($ready, Storage::disk('public')->get($path));
    }

    public function test_one_stored_before_gets_a_new_file_and_the_old_one_stays(): void
    {
        Storage::fake('public');
        $disk = Storage::disk('public');
        $disk->put('events/one/old.png', $this->picture(800, 800));

        $new = FixedPicture::refit('events/one/old.png', 'public', 16 / 9, 1920);
        $this->assertSame('events/one/old.png-fitted.jpg', $new);
        $disk->assertExists(['events/one/old.png', $new]);
        $this->assertSame('events/one/old.png', FixedPicture::original($new));
        // Not twice, and nothing for one that is gone.
        $this->assertNull(FixedPicture::refit($new, 'public', 16 / 9, 1920));
        $this->assertNull(FixedPicture::refit('events/one/gone.png', 'public', 16 / 9, 1920));

        // Removed later: the one it was made from goes too.
        FixedPicture::delete($new, 'public');
        $disk->assertMissing(['events/one/old.png', $new]);
        FixedPicture::delete(null, 'public');
    }
}
