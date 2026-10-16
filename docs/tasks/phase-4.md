# Phase 4: Admin Panel A (catalog, content, settings)

**Goal:** Owners can manage paintings, categories, home and About content, messages and settings from a phone.

Read first: specs/06-admin-module.md (Layout, Shared components, modules 4, 5, 6, 7, 8, 10, 11), specs/08-api.md (Admin), specs/12-backend-conventions.md, specs/13-kratavo-reuse.md

## Tasks
- [ ] AdminShell (sidebar, drawer, badges), PageHeader, DataTable (cards on mobile), usePagedList, ConfirmDialog, Toast, MoneyInput, SortableList, StatusBadge
- [ ] Cloudinary signed upload endpoint, server-side delete, ImageUploader with paste-URL fallback
- [ ] `tests/admin-endpoints.test.ts` (every admin route: 401 anonymous, 403 customer)
- [ ] Paintings: list with filters/search/toggles, create/edit form, soft delete, stock adjust and "Mark sold" with StockMovement
- [ ] Categories: CRUD, cover image, reorder, delete guard
- [ ] Banners: CRUD, reorder, max 3 active
- [ ] Media: CRUD, YouTube preview, reorder
- [ ] Testimonials: CRUD, reorder
- [ ] Messages inbox: read/unread, delete
- [ ] Settings: all tabs, per-key validation, "configured / not configured" status for integrations, sample certificate button (placeholder until Phase 5)
- [ ] Cache tag revalidation after every mutation ("Live on the website now" toast) and a test that each mutation revalidates its tags
- [ ] Browser-side resize to max 2400 px before upload
- [ ] Tests for painting and settings validation and services

## Done when
Acceptance criteria in 06-admin-module.md for these modules pass at 360px and desktop; owner has added a real painting with images; owner has tested.
