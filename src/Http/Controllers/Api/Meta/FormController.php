<?php

namespace Iquesters\UserInterface\Http\Controllers\Api\Meta;

use Illuminate\Routing\Controller;
use Iquesters\Foundation\System\Http\ApiResponse;
use Iquesters\Foundation\System\Traits\Loggable;
use Iquesters\UserInterface\Constants\EntityStatus;
use Iquesters\UserInterface\Models\FormSchema;
use Iquesters\UserInterface\Support\FormSchemaOptions;
use Iquesters\UserInterface\Support\LiveForms;
use Symfony\Component\HttpFoundation\Response;

class FormController extends Controller
{
    use Loggable;

    private function buildSchemaErrorResponse(\Throwable $e)
    {
        static::logWarning('Form schema request failed: '.$e->getMessage());

        return ApiResponse::error(
            $e->getMessage(),
            Response::HTTP_OK,
            $e->getMessage()
        );
    }

    private function normalizeSchema(mixed $schema): mixed
    {
        // Decoded as objects so empty {} stay objects in the response.
        if (is_string($schema)) {
            $schema = json_decode($schema);
        }

        // Options a field loads from data ("optionsFrom") are filled in per request.
        return FormSchemaOptions::expand($schema);
    }

    /**
     * The form's own uid and slug, alongside its schema ("schemaUid",
     * "schemaSlug"): list page URLs name the form by uid
     * (/list/{table}/view/form/{form uid}/data/{uid}).
     */
    private function withIdentity(mixed $schema, FormSchema $form): mixed
    {
        if (is_object($schema)) {
            $schema->schemaUid = $form->uid;
            $schema->schemaSlug = $form->slug;
        } elseif (is_array($schema)) {
            $schema['schemaUid'] = $form->uid;
            $schema['schemaSlug'] = $form->slug;
        }

        return $schema;
    }

    /**
     * Get form schema without authentication
     */
    public function getNoAuthFormSchema($slug)
    {
        static::logDebug("Public form schema requested: {$slug}");
        // As application is not ready so we decided not to use uid
        // return $this->getFormSchema($slug);

        // Now we have decdided to use by slug
        return $this->getFormSchemaBySlug($slug);
    }

    /**
     * Get form schema with authentication
     */
    public function getAuthFormSchema($slug)
    {
        return $this->getFormSchemaBySlug($slug);
    }

    /**
     * Common method to fetch form schema by slug
     */
    public function getFormSchemaBySlug($slug)
    {
        try {
            static::logDebug("Fetching form schema by slug: {$slug}");

            if (! $slug) {
                throw new \Exception('Form schema slug not found');
            }

            // Built by its module now (an event's own form): nothing is saved for it.
            if ($live = LiveForms::find((string) $slug)) {
                $live->schemaUid = $live->schemaSlug = (string) $slug;

                return ApiResponse::success(FormSchemaOptions::expand($live), 'Form schema found');
            }

            // By slug (how schemas and pages name forms), or by uid (list page URLs).
            $form = FormSchema::where('status', EntityStatus::ACTIVE)
                ->where(fn ($query) => $query->where('slug', $slug)->orWhere('uid', $slug))
                ->orderByRaw('slug = ? desc', [$slug])
                ->first();
            static::logDebug($form ? "Form schema found: {$slug}" : "Form schema not found: {$slug}", $form ? ['uid' => $form->uid] : []);

            if (! $form) {
                throw new \Exception('Form schema not found');
            }

            return ApiResponse::success(
                $this->withIdentity($this->normalizeSchema($form->schema), $form),
                'Form schema found'
            );
        } catch (\Throwable $e) {
            return $this->buildSchemaErrorResponse($e);
        }
    }

    /**
     * Common method to fetch form schema by uid
     */
    public function getFormSchema($uid)
    {
        try {
            static::logDebug("Fetching form schema by uid: {$uid}");

            if (! $uid) {
                throw new \Exception('Form schema ID not found');
            }

            $form = FormSchema::where(['uid' => $uid, 'status' => EntityStatus::ACTIVE])->first();

            if (! $form) {
                throw new \Exception('Form schema not found');
            }

            return ApiResponse::success(
                $this->normalizeSchema($form->schema),
                'Form schema found'
            );
        } catch (\Throwable $e) {
            return $this->buildSchemaErrorResponse($e);
        }
    }
}
