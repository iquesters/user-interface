{{--
    A generic table (table schema) with its actions bar: the list page, or any page that
    shows a list (e.g. an event's attendees).
      @include('userinterface::components.table', ['table_schema' => $schema, 'dataUrl' => '/events/manage/{uid}/attendees/data'])
    "dataUrl" (optional) replaces the schema's data_url for this page (e.g. one event's rows).
--}}
@php
    $defaultView = $defaultView ?? ($table_schema->schema['default_view_mode'] ?? 'table');
    // Archive, Delete, Status, Assign… on selected rows: hidden until they work (setting bulk_actions).
    if (! isset($bulkActions)) {
        try {
            $bulkActions = (bool) \Iquesters\Foundation\Support\ConfProvider::from(\Iquesters\Foundation\Enums\Module::USER_INFE)->bulk_actions;
        } catch (\Throwable $e) {
            $bulkActions = false;
        }
    }
    if (! isset($create)) {
        $create = is_array($table_schema->schema['create'] ?? null) && ! empty($table_schema->schema['create']['form'])
            ? $table_schema->schema['create']
            : null;
        if ($create && ! empty($create['permission']) && ! (auth()->user()?->can($create['permission']) ?? false)) {
            $create = null;
        }
    }
    // "uid_from": the page's query parameter with the {uid} of the form's addresses (one event's list:
    // ?event=…). Without it, or with something that is no uid, there is nothing to add to: no button.
    $createUid = null;
    if ($create && ! empty($create['uid_from'])) {
        $createUid = request()->query($create['uid_from']);
        if (! is_string($createUid) || ! preg_match('/^[A-Za-z0-9_-]+$/D', $createUid)) {
            $create = null;
        }
    }
@endphp
    {{-- Actions Bar with Refresh, Bulk Actions, Select Hint, and View Toggle --}}
    <div class="d-flex justify-content-between align-items-center">
        {{-- Left side: Refresh and Select Hint/Bulk Actions --}}
        <div class="d-flex align-items-center gap-2">
            {{-- Refresh Button (Always visible) --}}
            <button type="button"
                    class="btn btn-sm btn-outline-secondary text-muted border-0"
                    id="refreshTableBtn"
                    title="Refresh">
                <i class="fas fa-sync-alt"></i>
            </button>

            @if ($bulkActions)
            {{-- Select Hint (Visible when nothing selected) --}}
            <span id="selectHint" class="text-muted small">
                <i class="fas fa-info-circle me-1"></i>
                Select any row for bulk actions
            </span>
            @endif

            {{-- Bulk Actions (Visible when items selected). Setting bulk_actions off: the
                 container stays, empty (bulk-actions.js runs Refresh and Clear from it). --}}
            <div id="bulkActionsContainer" class="d-none">
                @if ($bulkActions)
                <div class="btn-group shadow-none gap-1">
                    {{-- Archive --}}
                    <button type="button" 
                            id="bulkArchiveBtn"
                            class="btn btn-sm btn-outline-secondary text-muted border-0"
                            title="Archive">
                        <i class="fas fa-archive"></i>
                    </button>
                    
                    {{-- Delete --}}
                    <button type="button" 
                            id="bulkDeleteBtn"
                            class="btn btn-sm btn-outline-secondary text-muted border-0"
                            title="Delete">
                        <i class="fas fa-trash"></i>
                    </button>
                    
                    {{-- Duplicate --}}
                    <button type="button" 
                            id="bulkDuplicateBtn"
                            class="btn btn-sm btn-outline-secondary text-muted border-0"
                            title="Duplicate">
                        <i class="fas fa-copy"></i>
                    </button>
                    
                    {{-- Export --}}
                    <button type="button" 
                            id="bulkExportBtn"
                            class="btn btn-sm btn-outline-secondary text-muted border-0"
                            title="Export">
                        <i class="fas fa-download"></i>
                    </button>
                    
                    {{-- Edit --}}
                    <button type="button" 
                            id="bulkEditBtn"
                            class="btn btn-sm btn-outline-secondary text-muted border-0"
                            title="Edit">
                        <i class="fas fa-edit"></i>
                    </button>
                    
                    {{-- Status Dropdown --}}
                    <div class="btn-group">
                        <button type="button" 
                                class="btn btn-sm btn-outline-secondary text-muted border-0 dropdown-toggle"
                                data-bs-toggle="dropdown"
                                aria-expanded="false"
                                title="Change Status">
                            <i class="fas fa-tag"></i>
                        </button>
                        <ul class="dropdown-menu dropdown-menu-end shadow-sm border-0" style="border-radius: 8px; padding: 8px 0; min-width: 180px;">
                            <li>
                                <a class="dropdown-item d-flex align-items-center gap-2 py-2" href="#" onclick="event.preventDefault(); bulkActionsManager.handleStatusChange('active');">
                                    <span class="badge bg-success rounded-circle p-1" style="width: 10px; height: 10px;"></span>
                                    Active
                                </a>
                            </li>
                            <li>
                                <a class="dropdown-item d-flex align-items-center gap-2 py-2" href="#" onclick="event.preventDefault(); bulkActionsManager.handleStatusChange('pending');">
                                    <span class="badge bg-warning rounded-circle p-1" style="width: 10px; height: 10px;"></span>
                                    Pending
                                </a>
                            </li>
                            <li>
                                <a class="dropdown-item d-flex align-items-center gap-2 py-2" href="#" onclick="event.preventDefault(); bulkActionsManager.handleStatusChange('inactive');">
                                    <span class="badge bg-danger rounded-circle p-1" style="width: 10px; height: 10px;"></span>
                                    Inactive
                                </a>
                            </li>
                            <li><hr class="dropdown-divider my-2"></li>
                            <li>
                                <a class="dropdown-item d-flex align-items-center gap-2 py-2" href="#" onclick="event.preventDefault(); bulkActionsManager.handleStatusChange('completed');">
                                    <span class="badge bg-primary rounded-circle p-1" style="width: 10px; height: 10px;"></span>
                                    Completed
                                </a>
                            </li>
                        </ul>
                    </div>
                    
                    {{-- Assign Dropdown --}}
                    <div class="btn-group">
                        <button type="button" 
                                class="btn btn-sm btn-outline-secondary text-muted border-0 dropdown-toggle"
                                data-bs-toggle="dropdown"
                                aria-expanded="false"
                                title="Assign To">
                            <i class="fas fa-user-tag"></i>
                        </button>
                        <ul class="dropdown-menu dropdown-menu-end shadow-sm border-0" style="border-radius: 8px; padding: 8px 0; min-width: 200px;">
                            <li>
                                <a class="dropdown-item py-2" href="#" onclick="event.preventDefault(); bulkActionsManager.handleAssign('me');">
                                    <i class="fas fa-user me-2 text-primary"></i>
                                    Assign to me
                                </a>
                            </li>
                            <li>
                                <a class="dropdown-item py-2" href="#" onclick="event.preventDefault(); bulkActionsManager.showAssignModal();">
                                    <i class="fas fa-user-plus me-2 text-success"></i>
                                    Assign to someone...
                                </a>
                            </li>
                            <li><hr class="dropdown-divider my-2"></li>
                            <li>
                                <a class="dropdown-item py-2 text-muted" href="#" onclick="event.preventDefault(); bulkActionsManager.handleAssign('unassigned');">
                                    <i class="fas fa-user-slash me-2"></i>
                                    Mark as unassigned
                                </a>
                            </li>
                        </ul>
                    </div>
                    
                    {{-- More Actions Dropdown --}}
                    <div class="btn-group">
                        <button type="button" 
                                class="btn btn-sm btn-outline-secondary text-muted border-0 dropdown-toggle"
                                data-bs-toggle="dropdown"
                                aria-expanded="false"
                                title="More Actions">
                            <i class="fas fa-ellipsis-v"></i>
                        </button>
                        <ul class="dropdown-menu dropdown-menu-end shadow-sm border-0" style="border-radius: 8px; padding: 8px 0; min-width: 180px;">
                            <li>
                                <a class="dropdown-item py-2" href="#" onclick="event.preventDefault(); bulkActionsManager.handleMarkAsRead();">
                                    <i class="fas fa-envelope-open me-2"></i>
                                    Mark as read
                                </a>
                            </li>
                            <li>
                                <a class="dropdown-item py-2" href="#" onclick="event.preventDefault(); bulkActionsManager.handleMarkAsUnread();">
                                    <i class="fas fa-envelope me-2"></i>
                                    Mark as unread
                                </a>
                            </li>
                            <li>
                                <a class="dropdown-item py-2" href="#" onclick="event.preventDefault(); bulkActionsManager.handleStar();">
                                    <i class="fas fa-star me-2 text-warning"></i>
                                    Add star
                                </a>
                            </li>
                            <li>
                                <a class="dropdown-item py-2" href="#" onclick="event.preventDefault(); bulkActionsManager.handleRemoveStar();">
                                    <i class="far fa-star me-2"></i>
                                    Remove star
                                </a>
                            </li>
                            <li><hr class="dropdown-divider"></li>
                            <li>
                                <a class="dropdown-item py-2 text-danger" href="#" onclick="event.preventDefault(); bulkActionsManager.handleSpam();">
                                    <i class="fas fa-ban me-2"></i>
                                    Report spam
                                </a>
                            </li>
                        </ul>
                    </div>
                </div>
                @endif
            </div>
        </div>

        {{-- Right side: Selection Count, Clear Button, Create and View Toggle --}}
        <div class="d-flex align-items-center gap-2">
            {{-- Selection Count Badge (Visible when items selected) --}}
            <span id="selectionCount" class="d-none fw-semibold text-muted" style="min-width: 80px;">
                <span class="selected-count">0</span> Selected
            </span>

            {{-- Clear Selection Button (Visible when items selected) --}}
            <button type="button"
                    id="bulkClearSelectionBtn"
                    class="btn btn-sm btn-link text-decoration-none p-0 d-none"
                    style="min-width: 40px;">
                Clear
            </button>

            @if ($create)
                {{-- Create (table schema "create"): outlined, right before the view switch.
                     Behaviour in public/js/table/table-create.js. --}}
                <button type="button"
                        class="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1"
                        id="createRecordBtn"
                        data-form="{{ $create['form'] }}"
                        data-label="{{ $create['label'] ?? 'Create' }}"
                        @if ($createUid) data-uid="{{ $createUid }}" @endif
                        title="{{ $create['label'] ?? 'Create' }}">
                    <i class="fas fa-plus"></i>
                    <span class="d-none d-sm-inline">{{ $create['label'] ?? 'Create' }}</span>
                </button>
            @endif

            {{-- View Toggle Button (Always visible) --}}
            <button type="button"
                    class="btn btn-sm btn-outline-secondary text-muted border-0"
                    id="toggleViewBtn"
                    title="{{ $defaultView === 'table' ? 'Switch to Split View' : 'Switch to Table View' }}">
                <i class="fas {{ $defaultView === 'table' ? 'fa-table-columns' : 'fa-table' }}"></i>
            </button>
        </div>
    </div>

    {{-- DataTable --}}
    <div class="lab-table-shell position-relative d-flex flex-column flex-grow-1 overflow-hidden" style="min-height: 0; min-width: 0; max-width: 100%;">
        @include('userinterface::ui.inc.list-skeleton')
        <table id="{{ $table_schema->uid }}" class="lab-table d-none" @if (! empty($dataUrl)) data-data-url="{{ $dataUrl }}" @endif></table>
    </div>
