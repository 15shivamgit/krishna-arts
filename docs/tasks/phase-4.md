# Phase 4: Admin Panel A (catalog, content, settings)

**Goal:** Owners can manage paintings, categories, home and About content, messages and settings from a phone.

Read first: specs/06-admin-module.md (Layout, Shared components, modules 4, 5, 6, 7, 8, 10, 11), specs/08-api.md (Admin), specs/12-backend-conventions.md, specs/13-kratavo-reuse.md

## Tasks
- [x] AdminShell (sidebar, drawer, badges), PageHeader, DataTable (cards on mobile), usePagedList, ConfirmDialog, Toast, MoneyInput, SortableList, StatusBadge
- [x] Cloudinary signed upload endpoint, server-side delete, ImageUploader with paste-URL fallback
- [x] `tests/admin-endpoints.test.ts` (every admin route: 401 anonymous, 403 customer)
- [x] Paintings: list with filters/search/toggles, create/edit form, soft delete, stock adjust and "Mark sold" with StockMovement
- [x] Categories: CRUD, cover image, reorder, delete guard
- [x] Banners: CRUD, reorder, max 3 active
- [x] Media: CRUD, YouTube preview, reorder
- [x] Testimonials: CRUD, reorder
- [x] Messages inbox: read/unread, delete
- [x] Settings: all tabs, per-key validation, "configured / not configured" status for integrations, sample certificate button (placeholder until Phase 5)
- [x] Cache tag revalidation after every mutation ("Live on the website now" toast) and a test that each mutation revalidates its tags
- [x] Browser-side resize to max 2400 px before upload
- [x] Tests for painting and settings validation and services

## Checked
- 140 tests pass (new: every admin route 401/403 incl. a stale admin token, CSRF; every mutation revalidates its tags; painting/content/settings validation; slug clash; 4th active banner; category delete guard); lint, typecheck, build pass; home first-load JS still 136 KB.
- Browser (Edge, 360 px and 1280 px, light and dark): admin login -> dashboard; drawer with badges; paintings list as cards (no sideways scroll), search kept in the URL; new painting without photo -> clear message; 3 photos by link, cover chosen, saved; Mark sold; duplicate slug message; category added and reordered; 4th active banner refused; media item with YouTube preview; wrong WhatsApp number -> message, correct number saved and shown on the store's WhatsApp button at once.
- Not yet tried: real Cloudinary upload (keys not set; the paste-link fallback was used). Paintings export and the full dashboard move to Phase 5.

## Done when
Acceptance criteria in 06-admin-module.md for these modules pass at 360px and desktop; owner has added a real painting with images; owner has tested.
