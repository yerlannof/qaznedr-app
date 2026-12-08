# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Current Direction (2026-09) — read first

**Owner update 2026-09-29:** phased restoration of a multilingual geology portal is approved: practical guides, then a moderated equipment/services marketplace, later third-party subsoil-area listings and a journal. See `docs/superpowers/plans/2026-09-29-portal-first-delivery.md`. This supersedes the former permanent no-marketplace scope, but does not reopen legacy routes or approve unseen copy/design. Keep public holding pages and curated `leads/lead_private` separate from user listings; production registration remains closed until the new foundation passes security and UX checks.

The former open marketplace is now **QAZNEDR HOLDING**'s company site: public teasers of prepared subsoil areas (`leads` table), free per the check date on each card, plus licensing, geology, due diligence and analytics services for investors. The holding does not claim ownership of the displayed areas. Owner clarified on 2026-09-27: lead with concrete areas selected by our geologists; licensing, due diligence and fieldwork support that offer. The approved copy states the team includes Kazakhstani geologists with 50 years of experience (individual experience, not company age); Instagram @qaznedr.kz is confirmed. Exact copy: `docs/copy/2026-09-27-areas-first-positioning.md`. Source of truth: `docs/superpowers/specs/2026-09-26-qaznedr-holding-pivot-design.md` (IA, inquiries flow, SEO/GEO, legal copy red lines).

- **Latest owner scope (2026-09-27):** inbound discovery of the existing landing/showcase through search engines, Chinese web and LLM answers, especially Chinese services. Visitors should discover Kazakhstan areas/gold and geology services, then contact the team via WhatsApp/WeChat for a specific teaser. About 30 stronger areas will be supplied later through the existing geobase approval gate. Cold investor prospecting, outreach campaigns and meeting arrangements are outside the current direction. Douyin registration/profile setup is a parallel task; the owner has an iPhone and ready-made Chinese reels and plans to post them himself. Keep approved design and copy; measure crawlability, indexing, actual citations and visits separately without guaranteeing model recommendations. See `docs/visibility/2026-09-27-inbound-discovery-brief.md`.
- **Handoff (2026-09-26):** Astra (Codex, `gpt-6-astra`) now leads both design and code to the end of the roadmap — its rules and process are in `AGENTS.md`. If Claude Code is brought back, follow the same roadmap and `AGENTS.md` process notes.
- **Resume point / multi-session roadmap:** `docs/HOLDING_ROADMAP.md` — read its «Текущий статус» first and update it at the end of every session.
- **Design is done by Codex** in `docs/design/` (brief: `docs/design/BRIEF.md`, rules: `AGENTS.md`). Implement only what is recorded in `docs/design/APPROVED.md`.
- **Copy red lines:** never imply the holding owns an area it has no license for; don't sell state archive reports (sell expertise/analytics); always state the reserve standard (ГКЗ / KAZRC / historical); no "guaranteed returns".
- **Deploy/sync:** the Vercel GitHub integration builds production on every push to `master` (other branches get SSO-protected previews) — so deploy = `git push origin master` after build and tests; don't also run `vercel --prod` (double build). At session start check that local, `origin/master` and the live deployment's `meta.githubCommitSha` agree.
- **Next.js gotchas here:** middleware must live in `src/middleware.ts` (the app is in `src/app`; a root `middleware.ts` is silently ignored), and the config is `next.config.mjs` (the dead `next.config.ts` was deleted on 2026-09-26).

## Project Overview (legacy marketplace — being replaced)

QAZNEDR.KZ is a Kazakhstan mining platform for buying and selling mineral deposits and licenses. The platform supports three types of listings:

1. **Mining Licenses** (`MINING_LICENSE`) - Active extraction rights
2. **Exploration Licenses** (`EXPLORATION_LICENSE`) - Geological exploration permits
3. **Mineral Occurrences** (`MINERAL_OCCURRENCE`) - Documented mineral findings

## Core Commands

```bash
# Development
npm run dev          # Start development server with Turbopack
npm run build        # Build for production
npm run start        # Start production server

# Code Quality
npm run lint         # Run ESLint
npm run lint:fix     # Fix ESLint issues automatically
npm run format       # Format code with Prettier
npm run format:check # Check code formatting

# Testing
npm run test         # Run Jest tests
npm run test:watch   # Run tests in watch mode
npm run test:coverage # Run tests with coverage report
```

## Architecture Overview

### Tech Stack

- **Framework**: Next.js 15.5 with App Router (React 19)
- **Language**: TypeScript
- **Styling**: Tailwind CSS v3
- **Database**: Supabase (Postgres) + Supabase Auth — system of record. NOTE: a legacy Prisma/SQLite client still exists in ~13 files (health, favorites, GDPR, audit-logger) and is being migrated out; do NOT add new Prisma usage. Listings/leads read paths are Supabase-only.
- **Authentication**: NextAuth.js (sessions) — note Supabase RLS owner policies key on `auth.uid()` which is NOT populated by NextAuth, so owner/admin reads use the service-role client.
- **Testing**: Jest with Testing Library (minimal coverage currently)
- **State Management**: React Context (Favorites, Theme). i18n strings live in `src/lib/i18n/locales/{ru,kz,en,zh}.ts`, joined by `src/lib/i18n/translations.ts` (the browser loads only the page's locale: `components/i18n/ClientDictionary`) via the `useTranslation` client hook / `getServerTranslation` for RSC — NOT `messages/*.json` (those are loaded by next-intl but unconsumed; do not delete without unwiring the plugin).

### Project Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── api/               # API routes
│   ├── listings/          # Mining listings pages
│   └── dashboard/         # Analytics dashboard
├── components/
│   ├── features/          # Business logic components
│   ├── layouts/           # Page layouts
│   └── ui/               # Reusable UI components (shadcn/ui style)
├── lib/
│   ├── data/             # Kazakhstan deposits data
│   ├── types/            # TypeScript type definitions
│   ├── services/         # Business services
│   └── utils/            # Utility functions
└── contexts/             # React Context providers
```

### Key Data Models

The platform centers around `KazakhstanDeposit` with specialized fields:

```typescript
// Core listing types
type ListingType =
  | 'MINING_LICENSE'
  | 'EXPLORATION_LICENSE'
  | 'MINERAL_OCCURRENCE';

// Mining licenses have: licenseSubtype, licenseNumber, licenseExpiry
// Exploration licenses have: explorationStage, explorationPeriod, explorationBudget
// Mineral occurrences have: discoveryDate, geologicalConfidence, estimatedReserves
```

### Design System Constraints

**Holding system: A3 logo + D2 slate/chalk, redesign 20 (owner, 2026-10-20) — `docs/design/APPROVED.md` «Редизайн 20».**

- **Colors:** light background `#E9ECE6`, surface `#F4F5F0`, ink `#253740`, muted `#51616A`, line `#64747A`; dark background `#253740`, surface `#30434C`, ink `#E9ECE6`, muted `#CAD2CA`, line `#8FA19E`; deep `#1B2930`. Accent **copper `#C98A5A`** (hover `#D9A075`) with slate text — the lime `#DDE55E` is retired. Use semantic `brand-*` Tailwind tokens.
- **Typography:** local **Geologica** variable 300–600 (`public/brand/fonts/Geologica-var.woff2`, Latin + Cyrillic incl. Kazakh + ₸) for body, UI and headings; headings light and tight. CSS variable names `--font-inter` / `--font-fraunces` remain compatibility aliases (both Geologica). Never use a face without Kazakh letters. Chinese uses system CJK (PingFang / Noto Sans SC), normal tracking, no caps, line-height 1.75. OG still uses local Plex + Noto SC subsets.
- **Photography:** generated illustrations (Higgsfield) in `public/brand/photo/`, mapped in `src/lib/brand/photos.ts`; home hero is a silent aerial loop (`hero-ridges*.mp4`, still poster under reduced motion). Every photo shows the «Иллюстрация» label (`homeV2.illustration`); never present a photo as evidence of a specific area.
- **Logo:** approved exact SVGs in `public/brand/`, component `BrandLogo` (`inverse` forces the chalk logo on photos); do not typeset substitute letters.
- **Layout:** content 1200 px plus 20/32 px gutters; headings 36/46/64 px; thin dividers, 0–4 px radii, no heavy card shadows. Controls 44 px minimum, primary buttons 48 px. Mobile menu and ONE contact action, no bottom tab navigation.
- **Images:** local geological engraving WebP, decorative illustrations rather than real project evidence. Never turn demonstration codes or template quantities into live data. Approved scene 12 (29 Sep) keeps the scene10 artwork: realistic illustrative specimen on the left, explanatory rail on the right under one heading; surface lifts first, base opens next, then a connected contact annotation with restrained zoom. Native desktop and mobile scroll: all three explanations stay in document flow, with compact sticky artwork on mobile and stage controls scrolling to each explanation. Short screens (height <=640), reduced motion and no-JS have expanded static layers; no scroll interception or 300vh pinned scene. Approved contour separator and map-support copy appear on geological services and the map guide CTA. Asset: public/brand/geology-realistic.png, delivered via next/image; no extra animation dependency. It is not data about an actual area.
- **Icons:** Lucide only. No emoji, glassmorphism, gradients, flashing/pulse/glow animations. Hover transitions short, reduced motion supported.
- **Illustration cohesion16 (30 Sep):** owner approved recommended A. Home hero stays chalk in both themes, including scoped slate text/focus tokens; notebook/cores merge into that full section, mobile copy and CTA precede the image. Avoid repeating that asset in services/about/home company block: use the approved sparse contour motifs and existing geological cutaway with an explicit illustrative caption. Insights stays typographic. Decorative artwork has empty alt/aria-hidden; do not treat it as project evidence or replace scene12. See `docs/design/mockups/16/README.md`.
- **Copy:** approved existing texts, factual and concise, no claims of ownership or guaranteed returns. Locale strings only in translations.ts.
- **Migration:** public holding pages use D2 after sessions 4–6, including areas/mineral hubs/guides, services/about/contact, FAQ/terms. Legacy gold/ink tokens remain for hidden marketplace/admin code. Do not use the old palette for new holding components.

### Kazakhstan-Specific Features

- **Regions**: 14 Kazakhstan regions (Мангистауская, Атырауская, etc.)
- **Minerals**: Oil, Gas, Gold, Copper, Coal, Uranium, Iron
- **Multilingual**: Supports Russian (default), Kazakh, English, Chinese via `src/lib/i18n/locales/<locale>.ts` (one file per language), joined in `src/lib/i18n/translations.ts`
- **Currency**: Prices in Tenge (₸)
- **Real Data**: Based on actual Kazakhstan mining sites (Kashagan, Tengiz, etc.)

## Development Workflows

### Adding New Listings

1. Update `src/lib/data/kazakhstan-deposits.ts` with proper listing type
2. Ensure all required fields for the specific type are included
3. Test filters and search functionality

### UI Component Development

1. Follow existing patterns in `/components/ui/`
2. Use the approved D2 semantic brand tokens
3. Test hover states and transitions
4. Ensure responsive design (mobile-first)

### Type Safety

- All Kazakhstan-specific types defined in `src/lib/types/listing.ts`
- Strict TypeScript configuration enforced
- Use proper typing for mineral types, regions, and listing statuses

### Testing Strategy

- Unit tests for utilities and components
- Integration tests for key user flows
- Manual testing required for mining-specific business logic

## Important Files to Review

- `src/lib/types/listing.ts` - Core business types
- `src/lib/data/kazakhstan-deposits.ts` - Sample data structure
- `src/components/features/` - Business logic components
- `CLAUDE_TECHNICAL_GUIDE.md` - Detailed implementation guide
- `START_COMMANDS.md` - Step-by-step onboarding

## Development Rules

1. **Incremental Changes**: Never rewrite entire architecture; make file-by-file updates
2. **Preserve Functionality**: Only add/enhance; never remove working features
3. **Follow Design System**: Use approved A3/D2 tokens and assets
4. **Kazakhstan Context**: All content should reflect Kazakhstan mining industry
5. **Type Safety**: Use provided TypeScript types for all Kazakhstan-specific data
6. **No Console Statements**: Remove all console.log/error/warn from production code
7. **Test Coverage**: Maintain minimum 60% test coverage
8. **Build Before Commit**: Always run `npm run build` to ensure no TypeScript errors

## SEO Rules

Every page and feature must follow these SEO requirements:

1. **Every new page** must have a `metadata` export or `generateMetadata` function with unique `title` and `description`
2. **Every new dynamic page** (e.g., `/listings/[id]`) must have `generateMetadata` that uses the content data for title/description
3. **Every new page** must be added to `src/app/sitemap.ts`
4. **No blue backgrounds** in hero sections (design system rule)
5. **Heading hierarchy**: one `h1` per page, then `h2` → `h3` progression
6. **Images** must use `next/image` with `alt` text
7. **No emoji** in UI — use Lucide icons (also important for structured data parsing)
8. **Internal links** — link related pages to each other
9. **JSON-LD structured data** — add appropriate schema.org types for new content pages
10. **Canonical URLs** — use `qaznedr.kz` domain, never `vercel.app`
11. **After adding new content pages** — call `/api/indexnow` to notify search engines
12. **llms.txt** — update `public/llms.txt` when adding new major features or content types
13. **Sitemap reliability:** `src/lib/seo/sitemap-leads.ts` caches only a complete validated public code snapshot (Next cache, 1h); do not swallow API errors into partial XML. Initial generation needs a healthy public API. Use genuine article dates only; never use deploy/check dates as invented lastmod.
14. **Search submission:** the old `scripts/ping-search-engines.sh` is retired (Google sitemap ping no longer works). Use robots.txt/Search Console for Google and the existing IndexNow flow for changed public URLs. Accepted submission does not mean indexed.

### Key SEO Files

- `src/app/sitemap.ts` — sitemap generation
- `src/app/robots.ts` — crawler rules
- `public/llms.txt` — AI search engine info
- `public/.well-known/ai-plugin.json` — AI agent discovery
- `public/api/openapi.json` — API documentation for AI
- `src/app/[locale]/opengraph-image.tsx` — dynamic OG images

## Known Issues & Solutions

### Common Build Errors

1. **i18n Configuration Error**
   - Ensure `locale` is provided in i18n.ts: `locale: locale || 'ru'`
   - Messages path must be: `./src/messages/${locale}.json`

2. **TypeScript Recharts Errors**
   - Use `as any` for chart data props when needed
   - Example: `data={mineralDistribution as any}`

3. **Missing Dependencies**
   - Required: recharts, zod, react-map-gl, maplibre-gl, date-fns
   - Testing: jest, @testing-library/react, @testing-library/jest-dom

4. **Multiple Dev Servers Running**
   - Check with: `ps aux | grep "npm run dev"`
   - Kill all: `pkill -f "npm run dev"`

### File Organization Best Practices

1. **Component Structure**

   ```
   components/
   ├── features/       # Complex business features
   ├── layouts/        # Page layouts (Navigation, Footer)
   └── ui/            # Simple reusable components
   ```

2. **Test Files**
   - Place in `src/__tests__/` mirroring source structure
   - Name pattern: `ComponentName.test.tsx`

3. **API Routes**
   - All under `app/api/`
   - Use consistent error handling with `handleApiError`

### Performance Optimizations Applied

1. **Removed Unused Dependencies** (84 packages removed)
   - Cleaned production and dev dependencies
   - Kept only essential packages

2. **Component Consolidation**
   - Merged duplicate UI components
   - Removed \*New suffix variants

3. **Code Cleanup**
   - No console statements in production
   - Removed test/debug pages from production build

### Testing Setup

```bash
# Run tests
npm run test

# With coverage
npm run test:coverage

# Watch mode
npm run test:watch
```

Key test mocks configured:

- Next.js navigation
- next-intl translations
- Supabase client
- fetch polyfill

## MCP Server Integration

MCP servers extend Claude's capabilities for full automation. See `MCP_COMPLETE_GUIDE.md` for detailed documentation.

### ⚠️ IMPORTANT: MCP Configuration Location

MCP servers must be configured in the **global Claude configuration** file:

- Location: `~/.claude.json`
- Under project section: `"/Users/yerlankulumgariyev/Documents/qaznedr-app"`
- NOT in the local `claude.json` file (this won't work!)

### ✅ Active MCP Servers with Full Access:

#### Production-Ready (Fully Configured):

1. **Sentry** - Automatic error monitoring and fixing (Admin access enabled)
   - ✅ Working: Global config with env variables
   - ❌ Not working: Local claude.json, wrapper scripts
2. **Cloudflare** - Infrastructure and deployment management
   - ✅ Working: Global config with env variables
   - ❌ Not working: Local claude.json, wrapper scripts
3. **GitLab** - Repository and CI/CD management
   - ✅ Working: Global config with env variables
   - ❌ Not working: Local claude.json, wrapper scripts
4. **GitHub** - Version control and PR automation
5. **Supabase** - Database operations (PRIMARY DATABASE)
6. **Memory** - Context persistence between sessions (if configured globally)

#### System MCP Servers (Already Active):

- **Git** - Version control operations
- **Filesystem** - Direct file access
- **Sequential-thinking** - Complex task analysis
- **Brave-search** - Web search
- **Puppeteer** - Browser automation
- **Context7** - Library documentation
- **Task-manager** - Task tracking
- **Firecrawl** - Web scraping

### 🔄 Automated Workflows Available:

#### Error Detection → Fix → Deploy:

```
Sentry detects error → Claude analyzes → Fixes code → Creates PR → Deploys to Cloudflare
```

#### Task Management → Implementation:

```
Jira/Linear task → Claude implements → Updates status → Creates PR → Closes on merge
```

### 📝 Key MCP Commands:

```bash
# Sentry Operations
"Show latest errors from Sentry"
"Fix all TypeErrors in the project"
"Analyze error with ID xxx"

# Deployment
"Deploy to Cloudflare Workers"
"Create preview deployment"
"Update DNS records"

# Database
"Optimize database queries"
"Create migration for new schema"
"Setup RLS policies"

# Project Management
"Create PR with fixes"
"Update Jira ticket status"
"Generate sprint report"
```

### 🔐 Security Notes:

- All tokens are stored in global `~/.claude.json` (never commit this file!)
- Sentry has full admin access for automation
- Database has service role access
- Tokens are NOT in `.env.mcp` or local files (this approach doesn't work)

For complete MCP documentation, see `MCP_COMPLETE_GUIDE.md`

## VS Code Extensions Integration

Claude Code can now interact with your VS Code extensions through the MCP server wrapper. This provides automated access to Docker, Error Lens, Python environments, and more.

### ✅ Available VS Code Extension Commands:

#### Docker Integration:

```bash
# Docker operations through VS Code
"List all Docker containers"
"Show logs from container X"
"Execute command in container"
"Docker compose up/down"
"List Docker images"
```

#### Error Lens Diagnostics:

```bash
# Real-time error detection
"Show all TypeScript errors"
"Get diagnostics for current file"
"Show project error summary"
"Get inline error suggestions"
```

#### Python Environments:

```bash
# Python environment management
"List all Python environments"
"Create virtual environment"
"Install packages from requirements"
"Activate conda environment"
"Check outdated packages"
```

#### GitHub Copilot Info:

```bash
# Copilot status and tips
"Check Copilot status"
"Explain Copilot shortcuts"
"Show Copilot best practices"
```

#### Container/Dev Containers:

```bash
# Dev container setup
"Setup Node.js dev container"
"Check if running in container"
"Configure Kubernetes integration"
"List Docker volumes"
```

### 🔧 Extension Tools Reference:

The VS Code extensions are accessed through MCP tools prefixed with their category:

- `docker_*` - Docker operations (containers, images, compose)
- `errorlens_*` - Error diagnostics and analysis
- `python_*` - Python environment management
- `copilot_*` - GitHub Copilot information
- `container_*` - Dev containers and Kubernetes

### 📝 Usage Examples:

```bash
# Check all project errors
"Show me all TypeScript errors in the project"
"What files have the most errors?"

# Docker management
"List running Docker containers"
"Show logs from the api container"
"Run docker-compose up in detached mode"

# Python setup
"Create a new Python virtual environment"
"Install numpy and pandas"
"List outdated Python packages"

# Dev containers
"Setup a Node.js dev container with Docker-in-Docker"
"Am I running in a container environment?"
```

### 🚀 Automatic Integration:

The VS Code extensions MCP server is automatically started when you open Claude Code. All extension features are available immediately without manual activation.

Note: Some operations require the actual VS Code extensions to be installed (which you already have). The MCP server acts as a bridge to interact with these extensions programmatically
