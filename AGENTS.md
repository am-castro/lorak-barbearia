---
description: Dedicated agent rules and architecture constraints for Lorak Barbearia (single-tenant production site).
---

# Lorak Barbearia — Project Agent Rules

You are working on **Lorak Barbearia** (`lorak-barbearia/`), the dedicated production website and PWA admin panel for **Karol's barbershop in Fortaleza/CE**, deployed at **`https://lorak-barbearia.vercel.app`** (GitHub: `am-castro/lorak-barbearia`).

## Core Identity & Constraints
- **Name**: Lorak Barbearia (gorilla-themed branding, logo at `public/logo-lorak.jpg`).
- **Address**: Avenida Heráclito Graça, 718, Centro, Fortaleza - CE, 60140-060, Brasil.
- **WhatsApp**: `85 99746-4664` (`85997464664`) — NEVER wipe or overwrite `whatsappPhone` during partial settings updates (`saveScheduleSettings` strips `undefined` keys before merging).
- **Firestore Scope**: Uses **root collections ONLY** (`appointments`, `customers`, `gallery`, `settings/catalog`, `settings/schedule`, `settings/admins`, `backups`). NEVER touch `tenants/*` (reserved for Navalho SaaS).
- **Admin Auth**: `/admin` is protected by Firebase Google Sign-In (`antoniomarcos.mc36@gmail.com`, `amkingplayer@gmail.com`, plus emails added in `Config -> Acessos`).
- **Public Site**: `/` (gorilla-themed landing page, read-only Base64 gallery, dynamic services, live open/closed status), `/agendar` (WhatsApp booking + "Meus Agendamentos" lookup by phone + calendar export).

## Next.js 16 Guardrails
- No `export const dynamic = "force-dynamic"` in API routes.
- Read `new URL(request.url)` before `try` in GET routes.
- Keep `new Date()` calls inside `useEffect` in Client Components.
- Never import `fs/promises` or server stores as runtime values in Client Components.
- Run `npm run build` inside `lorak-barbearia/` before pushing to `origin main`.
