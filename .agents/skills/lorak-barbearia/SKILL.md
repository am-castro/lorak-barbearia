---
name: lorak-barbearia
description: >-
  Complete development and maintenance runbook for Lorak Barbearia
  (lorak-barbearia/, https://lorak-barbearia.vercel.app). Use when making any
  feature updates, bug fixes, or deployments to Karol's barbershop website or
  /admin PWA.
---

# Lorak Barbearia — Maintenance & Deployment Skill

## Production Info
- **Live URL**: `https://lorak-barbearia.vercel.app`
- **Admin PWA (iOS Safari / Android)**: `https://lorak-barbearia.vercel.app/admin`
- **GitHub**: `am-castro/lorak-barbearia` (branch `main` auto-deploys to Vercel)
- **Firebase Project**: `lorak-barbearia` (`southamerica-east1`, account `antoniomarcos.job@gmail.com`)

## Key Modules
- **Config**: `src/config/barbershop.ts` (`BARBERSHOP_INFO`, `DEVELOPER_INFO`, `DEFAULT_PAYMENT_METHODS`).
- **Stores (root Firestore collections)**:
  - `src/lib/appointments-store.ts` — Multi-service (`serviceIds`/`serviceNames`), custom start/end duration, payment tracking (`paid`, `paymentMethodName`, `feePercent`, `feeCents`, `netCents`).
  - `src/lib/customers-store.ts` — Customer directory keyed by normalized phone.
  - `src/lib/settings-store.ts` — Opening hours, blocked dates, `whatsappPhone`, `inactiveAlertMonths`, `messageTemplates`, `paymentMethods`, Google Drive backup metadata.
  - `src/lib/catalog-store.ts` — Dynamic services & barbers (sections auto-hide on booking page if empty).
  - `src/lib/gallery-store.ts` — Base64 images uploaded only from `/admin`.
  - `src/lib/backup-store.ts` — Full JSON export/import, Google Drive upload (`Lorak Barbearia Backups`), and daily cloud snapshots (`/api/cron/daily-backup`).
- **Admin Tabs (`src/components/admin/`)**:
  - `AdminDashboardTab.tsx` — Gross/Net/Fees KPIs, payment method breakdown, clickable weekly bar chart with dates (`sex - 18/12/26`), paid-only loyal client ranking.
  - `AdminAgendaTab.tsx` — WhatsApp booking parser, multi-service + custom duration booking, Free Slots viewer + Copy for WhatsApp, consecutive same-client merge button, payment modal (mark/edit/unmark).
  - `AdminCustomersTab.tsx` — Client list + inactive client alerts (`X` months) with macro WhatsApp messages.
  - `AdminCatalogTab.tsx`, `AdminGalleryTab.tsx`, `AdminHoursTab.tsx`, `AdminAccessTab.tsx`.

## Safe Update Workflow
1. Edit files inside `/home/marcos/projects/composers/postgresql/lorak-barbearia`.
2. Preserve `whatsappPhone` (`85997464664`) and root Firestore collections.
3. Build and deploy:
```bash
cd /home/marcos/projects/composers/postgresql/lorak-barbearia
npm run build
git add -A && git commit -m "feat: ..." && git push origin main
```
4. Note: If Google Sign-In popup is ever blocked on iOS/mobile in `lorak-barbearia`, ensure `signInWithPopup` is called synchronously using a pre-initialized `authRef` (same pattern as Navalho).
