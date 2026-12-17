# Accessibility Audit and Remediation Guide

Audit date: 2026-12-17

## Purpose

This document records a local accessibility audit of the Next.js site and
provides implementation guidance for the confirmed failures and manual-review
items. It is a remediation guide, not a claim of WCAG certification.

No accessibility fixes were applied while producing this report.

## Test method and scope

The audit used:

- `pnpm dev` at `http://localhost:3000`
- Next.js 16.5.1 in webpack development mode
- Axe Core 4.10.3
- WCAG 2.0 A/AA and WCAG 2.1 A/AA rules
- Desktop and 375px-wide mobile browser views
- Keyboard-only checks with Tab, Shift+Tab, Enter, and Escape
- Representative pages for every public content route family

The following pages were scanned successfully:

| Route | Purpose |
| --- | --- |
| `/` | Homepage and interactive sections |
| `/blog` | Blog listing |
| `/blog/page/2` | Blog pagination |
| `/blog/category/data-science` | Category listing |
| `/blog/store-simulator` | MDX article |
| `/projects` | Project listing |
| `/projects/retail-simulator-ai` | Project detail |
| `/paintings` | Painting gallery and lightbox |

The sitemap contains 37 URLs. The test covered every route template above rather
than every content URL independently. A rule found in a repeated post, project,
or category template should be fixed at the shared component or route level and
then rechecked across all generated URLs.

### Limitations

- No production build was used.
- No TestMu AI/LambdaTest credentials were available, so no cloud Accessibility
  dashboard report was generated.
- Automated checks catch only part of WCAG. Screen-reader testing, manual
  contrast inspection over gradients and images, high-contrast mode, zoom, and
  motion testing remain necessary.
- The 375px check showed no horizontal overflow. WCAG 1.4.10 should still be
  checked at the equivalent of 320 CSS pixels.
- Axe reported a number of incomplete contrast checks where gradients,
  background images, or transparency prevented it from determining a reliable
  background. An incomplete result is not a pass.

## Executive summary

| Priority | Issue | Status |
| --- | --- | --- |
| High | Text and controls fail 1.4.3 color contrast | Confirmed axe failure |
| High | Inline footer links are distinguishable only by color | Confirmed axe failure |
| High | Closed mobile navigation remains in the Tab order | Confirmed by keyboard test |
| High | Painting cards cannot be operated by keyboard | Confirmed by keyboard test |
| High | Image lightbox lacks dialog semantics, initial focus, focus trapping, and focus restoration | Confirmed by keyboard/DOM test |
| High | Mobile menu button has no visible keyboard focus indicator | Confirmed by keyboard/CSS test |
| Medium | Page heading hierarchy contains multiple `h1` elements | Confirmed in rendered DOM |
| Medium | Paintings page lacks a consistent main landmark and the site lacks a skip link | Manual structural issue |
| Medium | Some `aria-label` attributes are applied to generic containers | Axe requires review |
| Medium | Many contrast results are incomplete because of complex backgrounds | Needs manual review |

## Automated results by route

The node counts below are individual failing nodes in each page scan, not unique
rules or unique source locations.

| Route | Confirmed axe rule failures | Confirmed failing nodes | Notable incomplete review |
| --- | --- | ---: | --- |
| `/` | `color-contrast`, `link-in-text-block` | 34 | `aria-prohibited-attr`, 38 desktop/24 mobile contrast nodes |
| `/blog` | `color-contrast`, `link-in-text-block` | 24 | 16 contrast nodes, 9 link-in-text-block nodes |
| `/blog/page/2` | `color-contrast`, `link-in-text-block` | 14 | 15 contrast nodes, 5 link-in-text-block nodes |
| `/blog/category/data-science` | `color-contrast`, `link-in-text-block` | 20 | 16 contrast nodes, 7 link-in-text-block nodes |
| `/blog/store-simulator` | `color-contrast`, `link-in-text-block` | 3 | 287 contrast nodes because of gradients |
| `/projects` | `color-contrast`, `link-in-text-block` | 56 | 9 contrast nodes |
| `/projects/retail-simulator-ai` | None confirmed | 0 | 23 contrast nodes, 2 link-in-text-block nodes |
| `/paintings` | `link-in-text-block` | 2 | 7 desktop/10 mobile contrast nodes |

## 1. Color contrast

**WCAG:** 1.4.3 Contrast (Minimum), Level AA  
**Severity:** High  
**Axe impact:** Serious

### Evidence

The global foreground and action color tokens are defined in
[src/styles/globals.scss:219](../src/styles/globals.scss#L219).

| Foreground/background | Measured ratio | Required |
| --- | ---: | ---: |
| `#2196f3` text on `#2a3247` card | 4.08:1 | 4.5:1 |
| `#ffffff` button text on `#2196f3` | 3.12:1 | 4.5:1 |
| `#ee5651` project label on `#2a3247` | 3.69:1 | 4.5:1 |

Examples affected:

- Primary filled buttons in
  [src/components/Button/index.module.scss:38](../src/components/Button/index.module.scss#L38)
- Blog category and “Read More” links, which inherit the global `--primary`
  token through
  [src/styles/globals.scss:292](../src/styles/globals.scss#L292)
- Project labels in
  [src/components/ProjectItem/index.module.scss:73](../src/components/ProjectItem/index.module.scss#L73)
- Homepage work-experience text using the global `.text-primary` utility in
  [src/styles/globals.scss:363](../src/styles/globals.scss#L363)
- Pagination backgrounds in
  [src/components/BlogPageComponents/Pagination/index.module.scss:10](../src/components/BlogPageComponents/Pagination/index.module.scss#L10)

On `/projects`, 54 nodes failed contrast. On the homepage, 32 nodes failed.

### Why the current token does not work

One blue color is being used for two different roles:

1. Text on a dark card.
2. A filled control behind white text.

Those roles require opposite changes. Text needs a lighter blue to contrast
against the dark card; a filled button needs a darker blue to contrast against
white text.

### Suggested implementation

Create separate semantic tokens for text and filled actions:

```scss
// src/styles/globals.scss
:root {
  --primary: #3aa4ff; // foreground on the dark palette: 4.82:1 on #2a3247
  --primary-action: #0b6fc6; // white foreground on this action: 5.12:1
  --accent: #ff7470; // foreground on the dark palette: 4.85:1 on #2a3247
}
```

Apply the action token only to filled controls with white foregrounds:

```scss
// src/components/Button/index.module.scss
&.primary {
  background-color: var(--primary-action);
  color: #fff;
}
```

```scss
// src/components/BlogPageComponents/Pagination/index.module.scss
.left,
.right {
  background-color: var(--primary-action);
}
```

The pause status in
[src/components/HomePageComponents/Timeline/WorkExperience/index.module.scss:201](../src/components/HomePageComponents/Timeline/WorkExperience/index.module.scss#L201)
also renders white content on `--primary`. If the white content is meaningful,
use `--primary-action` there as well. Decorative lines and dots can continue
using `--primary`.

### Verification

After the palette change:

1. Scan all route templates again.
2. Check hover, active, focus, disabled, and selected states.
3. Confirm that each normal text pair is at least 4.5:1.
4. Confirm that meaningful non-text icons and boundaries are at least 3:1.
5. Recheck text placed over banner images and gradients manually.

## 2. Inline links are distinguished only by color

**WCAG:** 1.4.1 Use of Color, Level A; 1.4.3 Contrast (Minimum), Level AA  
**Severity:** High  
**Axe impact:** Serious

### Evidence

The “NextJS” and “Vercel” links are inline in surrounding footer text at
[src/components/Footer/index.tsx:31](../src/components/Footer/index.tsx#L31).
The global anchor style removes underlines at
[src/styles/globals.scss:291](../src/styles/globals.scss#L291).

Axe measured only 1.73:1 contrast between the blue links and surrounding
`#b5c3d1` text, and the links had no underline or another non-color
differentiator.

### Why this matters

Users with low vision or certain color-vision deficiencies may not be able to
identify which words are links without an underline, icon, or another visual
cue.

### Suggested implementation

Keep navigation and standalone call-to-action links un-underlined if their
shape or placement clearly identifies them, but underline links embedded in
prose:

```scss
// src/components/Footer/index.module.scss
.Footer {
  small a {
    text-decoration-line: underline;
    text-decoration-thickness: 1px;
    text-underline-offset: 0.18em;
  }
}
```

Because both links open in a new tab, also expose that behavior in the
accessible name or nearby text:

```tsx
<Link
  href="https://www.nextjs.org/"
  target="_blank"
  rel="noopener noreferrer"
  aria-label="Next.js (opens in a new tab)"
>
  Next.js
</Link>
```

Use the same convention for other external links placed inside sentences.
Article prose already underlines links in
[src/app/blog/[slug]/index.module.scss:20](../src/app/blog/[slug]/index.module.scss#L20).

## 3. Closed mobile navigation is still keyboard-focusable

**WCAG:** 2.1.1 Keyboard, 2.4.3 Focus Order, 2.4.7 Focus Visible  
**Severity:** High

### Evidence

The closed sidebar is moved off-screen with `translateX(-110%)` in
[src/components/Sidebar/index.tsx:13](../src/components/Sidebar/index.tsx#L13).
Its links remain in the DOM and retain `tabIndex=0` in
[src/components/Sidebar/index.tsx:40](../src/components/Sidebar/index.tsx#L40).

During the 375px keyboard test, the first seven stops were:

1. Desktop navbar “Home” link
2. Off-screen sidebar logo link
3. Off-screen “Projects” link
4. Off-screen “Blog” link
5. Off-screen “Snips & Tips” link
6. Off-screen “Github” link
7. Menu button

The sidebar moved into view when the menu button was activated, but:

- `aria-expanded` was absent.
- `aria-controls` was absent.
- Escape did not close the open menu.
- Focus could reach content outside the open full-screen panel.

### Why this matters

Off-screen elements remain available to keyboard and assistive-technology
users even when they are not visible. This creates invisible focus stops and
makes the page difficult to understand and operate.

### Suggested implementation

At minimum:

1. Make the closed panel `inert`.
2. Hide it from assistive technology while closed.
3. Connect the button and panel with stable IDs.
4. Expose the expanded state.
5. Close with Escape.
6. Move focus into the panel when it opens, and restore it to the toggle when
   it closes.
7. Consider trapping focus while the full-screen panel is open.

An illustrative React pattern is:

```tsx
const panelId = "mobile-navigation";

<animated.aside
  id={panelId}
  ref={panelRef}
  aria-hidden={!menuOpen}
  inert={!menuOpen}
  className={styles.Sidebar}
  style={{ transform: sideBarProps.transform }}
>
  {/* menu content */}
</animated.aside>

<Hamburger
  menuOpen={menuOpen}
  controlsId={panelId}
  clickHandler={() => setMenuOpen((open) => !open)}
/>
```

```tsx
// When opening, move focus into the navigation.
useEffect(() => {
  if (!menuOpen) return;

  panelRef.current?.querySelector<HTMLAnchorElement>("a")?.focus();
}, [menuOpen]);

// Escape closes the panel and returns focus to the toggle.
useEffect(() => {
  if (!menuOpen) return;

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== "Escape") return;
    setMenuOpen(false);
    toggleRef.current?.focus();
  };

  document.addEventListener("keydown", handleKeyDown);
  return () => document.removeEventListener("keydown", handleKeyDown);
}, [menuOpen]);
```

Pass the state from the toggle:

```tsx
<button
  ref={toggleRef}
  type="button"
  aria-label={props.menuOpen ? "Close menu" : "Open menu"}
  aria-expanded={props.menuOpen}
  aria-controls={props.controlsId}
  onClick={props.clickHandler}
>
```

See the existing toggle at
[src/components/Sidebar/Hamburger.tsx:52](../src/components/Sidebar/Hamburger.tsx#L52).

Use a disclosure pattern for a non-modal menu, or a native dialog pattern if
the full-screen menu is intended to be modal. Do not expose an off-screen panel
using CSS alone.

## 4. Mobile menu focus is not visible

**WCAG:** 2.4.7 Focus Visible, Level AA  
**Severity:** High

### Evidence

The menu button has a `:focus-visible` keyboard state, but the computed style
had no outline or box shadow. The cause is the unconditional
`outline: none` rule in
[src/components/Sidebar/index.module.scss:49](../src/components/Sidebar/index.module.scss#L49).

The button itself is a real `<button>`, and Enter activation works, so this is
specifically a visible-focus problem.

### Suggested implementation

Replace `outline: none` with an explicit high-contrast indicator:

```scss
.Hamburger {
  // Keep existing positioning and sizing.

  &:focus-visible {
    outline: 3px solid var(--primary);
    outline-offset: 4px;
    border-radius: 4px;
  }
}
```

Do not remove the browser default focus treatment unless every supported
keyboard state gets an equivalent replacement.

## 5. Painting cards are mouse-only

**WCAG:** 2.1.1 Keyboard, Level A; 4.1.2 Name, Role, Value, Level A  
**Severity:** High

### Evidence

All four gallery cards in `/paintings` render as clickable `div` elements in
[src/components/PaintingItem/index.tsx:15](../src/components/PaintingItem/index.tsx#L15):

```tsx
<div className={styles.card} onClick={() => onClick(painting)}>
```

The cards all had:

- `tabIndex=-1`
- no role
- no keyboard handler
- no focus stop

The cards therefore could not be opened without a pointer.

### Suggested implementation

Prefer a native control. One option is a semantic button covering the card:

```tsx
<article className={styles.card}>
  <div className={styles.imageWrapper}>
    {/* Existing image and caption */}
  </div>

  <button
    type="button"
    className={styles.openButton}
    aria-label={`Open larger view of ${painting.title}`}
    onClick={() => onClick(painting)}
  />
</article>
```

```scss
.openButton {
  position: absolute;
  inset: 0;
  z-index: 1;
  border: 0;
  background: transparent;
  border-radius: inherit;

  &:focus-visible {
    outline: 3px solid var(--primary);
    outline-offset: -5px;
  }
}
```

The heading and description remain semantic content, while the overlaid native
button provides reliable Enter and Space activation.

## 6. Image lightbox is not an accessible dialog

**WCAG:** 2.1.1 Keyboard, 2.4.3 Focus Order, 4.1.2 Name, Role, Value  
**Severity:** High

### Evidence

The lightbox mounts at
[src/components/ImageModal/index.tsx:27](../src/components/ImageModal/index.tsx#L27)
as ordinary `div` elements with click handlers. After a pointer click:

- No `role="dialog"` or `aria-modal` was present.
- The dialog had no accessible name.
- Focus remained on `body`.
- Tab moved from the Close button to links outside the modal.
- Escape closed the modal, but focus was not restored to the painting card.

The same interaction problem exists for clickable article images in
[src/components/MDComponents/CustomImage/index.tsx:47](../src/components/MDComponents/CustomImage/index.tsx#L47).

### Why this matters

Screen-reader users are not told that a dialog opened. Keyboard users can
leave the overlay and interact with obscured content. Losing the opener after
close makes it difficult to continue from the previous location.

### Suggested implementation

Prefer a native modal `<dialog>` opened with `showModal()`. The native dialog
provides top-layer rendering, background inertness, and much of the expected
focus behavior.

```tsx
const dialogRef = useRef<HTMLDialogElement>(null);
const titleId = useId();

useEffect(() => {
  const previousFocus =
    document.activeElement instanceof HTMLElement
      ? document.activeElement
      : null;
  const dialog = dialogRef.current;

  if (dialog && !dialog.open) dialog.showModal();

  return () => {
    dialog?.close();
    previousFocus?.focus();
  };
}, []);

return (
  <dialog
    ref={dialogRef}
    className={styles.modal}
    aria-labelledby={titleId}
    onCancel={(event) => {
      event.preventDefault();
      onClose();
    }}
  >
    <button type="button" autoFocus onClick={onClose} aria-label="Close image">
      Close
    </button>

    <Image src={painting.image} alt={painting.title} />
    <div>
      <h2 id={titleId}>{painting.title}</h2>
      <p>{painting.toolUsed}</p>
    </div>
  </dialog>
);
```

Move the current dark backdrop and responsive sizing to `.modal::backdrop` and
the dialog element. If a custom div must be retained instead:

- Add `role="dialog"`, `aria-modal="true"`, and `aria-labelledby`.
- Move focus to the Close button when mounted.
- Trap Tab and Shift+Tab within the dialog.
- Restore focus to the opener on cleanup.
- Make the background inert.
- Keep Escape support.

For MDX images, make the trigger a real button:

```tsx
<button
  type="button"
  className={styles["image-trigger"]}
  aria-label={`Open larger view of ${alt}`}
  aria-haspopup="dialog"
  onClick={() => setIsOpen(true)}
>
  <Image {...src} alt="" /* the button supplies the accessible name */ />
</button>
```

Consider extracting one shared image-dialog component so gallery paintings and
article images do not implement different focus behavior.

## 7. Multiple `h1` elements make the page outline ambiguous

**WCAG:** 1.3.1 Info and Relationships, Level A; 2.4.6 Headings and Labels,
Level AA  
**Severity:** Medium

### Evidence

Every tested rendered page had four `h1` elements.

The shared logo emits an `h1` in
[src/components/Logo/index.tsx:25](../src/components/Logo/index.tsx#L25). It is
used in the navbar, sidebar, and footer:

- [src/components/Navbar/index.tsx:20](../src/components/Navbar/index.tsx#L20)
- [src/components/Sidebar/index.tsx:49](../src/components/Sidebar/index.tsx#L49)
- [src/components/Footer/index.tsx:15](../src/components/Footer/index.tsx#L15)

The actual page title is then another `h1`, for example
[src/components/HeroBanner/index.tsx:15](../src/components/HeroBanner/index.tsx#L15)
or
[src/components/HomePageComponents/Header/Name/index.tsx:7](../src/components/HomePageComponents/Header/Name/index.tsx#L7).

### Suggested implementation

The logo text is branding, not a page heading. Render it as a non-heading:

```tsx
{!hideName && <span className={styles.name}>Gautam Naik</span>}
```

```scss
.Logo {
  svg,
  .name,
  i {
    display: inline-block;
    vertical-align: middle;
    color: var(--bodyColor);
  }

  .name {
    font-weight: var(--fontWeightRegular);
    font-size: 24px;
    line-height: 1;
    margin: 6px 0 6px 13px;
  }
}
```

Afterward, target exactly one meaningful `h1` on each route. Section headings
should follow in logical order without skipping levels.

## 8. Main landmark and skip navigation

**WCAG:** 1.3.1 Info and Relationships, Level A; 2.4.1 Bypass Blocks, Level A  
**Severity:** Medium

### Evidence

Most route pages explicitly render `<main>`. The paintings route is a fragment
containing a hero and a `div` container in
[src/app/paintings/page.tsx:27](../src/app/paintings/page.tsx#L27), so it does
not follow the same landmark structure.

The layout also renders navigation, sidebar, and decorative content before page
content in
[src/app/layout.tsx:102](../src/app/layout.tsx#L102), but there is no visible
“Skip to main content” link.

### Suggested implementation

Add a global skip link before the navigation:

```tsx
<a className="skip-link" href="#main-content">
  Skip to main content
</a>
```

```scss
.skip-link {
  position: fixed;
  top: 0.5rem;
  left: 0.5rem;
  z-index: 9999;
  padding: 0.75rem 1rem;
  transform: translateY(-200%);
  background: var(--primary-action);
  color: #fff;
}

.skip-link:focus {
  transform: translateY(0);
}
```

Give each route's `<main>` a matching target:

```tsx
<main id="main-content" tabIndex={-1}>
  {/* route content */}
</main>
```

Wrap the paintings hero and container in a `<main>` so that route has one
consistent main landmark.

## 9. Generic containers with ARIA labels need review

**WCAG:** 4.1.2 Name, Role, Value, Level A  
**Severity:** Medium  
**Status:** Needs manual review

Axe marked one homepage node for `aria-prohibited-attr` as incomplete. Two
source patterns are worth checking:

- The game scoreboard is a generic `div` with `aria-label` in
  [src/components/HomePageComponents/RockPaperScissors/index.tsx:241](../src/components/HomePageComponents/RockPaperScissors/index.tsx#L241).
- The disc legend is a generic `div` with `aria-label` in
  [src/components/HomePageComponents/Connect4Section/Connect4Section.tsx:468](../src/components/HomePageComponents/Connect4Section/Connect4Section.tsx#L468).

An `aria-label` on a generic container may not be announced unless the element
has an appropriate role. If the label is intended to group the child content,
use an explicit group:

```tsx
<div className={styles.scoreboard} role="group" aria-label="Game score">
  {/* score items */}
</div>
```

```tsx
<div className={styles.legend} role="group" aria-label="Disc colors">
  {/* legend items */}
</div>
```

Alternatively, use native semantic markup such as a list or a visible heading
instead of ARIA.

## 10. Contrast over gradients and images requires manual review

**WCAG:** 1.4.3 Contrast (Minimum), 1.4.11 Non-text Contrast  
**Severity:** Medium  
**Status:** Needs manual review

The article scan returned 287 incomplete color-contrast nodes. Axe could not
determine the background because of gradients, compositing, transparency, or
images. The homepage and gallery also produced incomplete results.

Manual review should cover:

- White navbar and logo content over the blueprint/gradient backgrounds.
- Painting titles and tool labels over image overlays.
- Text in the homepage metaball/header section.
- Hover and focus states in all cards.
- Mermaids, code blocks, tables, alert components, and callout links in MDX.
- Disabled-looking controls that remain focusable or interactive.
- Browser dark mode, forced-colors mode, 200% text scaling, and 400% zoom.

To reduce ambiguity, place important text on a solid or sufficiently opaque
surface rather than relying on the lightest part of an unpredictable image.
For example:

```scss
.overlay {
  background: linear-gradient(
    to top,
    rgba(0, 0, 0, 0.9) 0%,
    rgba(0, 0, 0, 0.72) 45%,
    transparent 100%
  );
}
```

The accessible foreground/background pair still needs to be measured in the
final rendered state.

## 11. Motion and interaction review

**WCAG:** 2.2.2 Pause, Stop, Hide where applicable; 2.3.3 Animation from
Interactions at Level AAA  
**Status:** Manual review

The site uses animated navigation, spring transitions, the WebGL homepage
header, game animations, and interactive controls. Verify the following:

- Respect `prefers-reduced-motion`.
- Do not require motion to understand state.
- Do not move focus as a side effect of animation.
- Provide a stable, visible focus target during transitions.
- Ensure status changes remain available as text and do not rely on color or
  animation alone.

For a menu transition, for example:

```scss
@media (prefers-reduced-motion: reduce) {
  .Sidebar,
  .Sidebar * {
    transition-duration: 0.01ms !important;
    animation-duration: 0.01ms !important;
  }
}
```

React Spring animations should also be configured or gated for
`prefers-reduced-motion`, rather than relying only on CSS for the visual end
state.

## Additional findings from the audit run

These are not confirmed WCAG failures, but they should be corrected because
they affect reliable access or test quality.

### Project URLs in the sitemap use the wrong singular prefix

The real route is `/projects/[slug]`, but
[src/app/sitemap.ts:79](../src/app/sitemap.ts#L79) emits `/project/<slug>`.
The generated sitemap therefore contains project URLs that do not match the
tested route family.

Suggested correction:

```ts
url: `${baseUrl}/projects/${project.slug}`,
```

Afterward, request every sitemap URL against the local server and assert a 200
or documented redirect.

### Google Tag Manager requests return 400 locally

[src/app/layout.tsx:107](../src/app/layout.tsx#L107) renders Google Tag Manager
with an empty string when `NEXT_PUBLIC_GTM_ID` is unset. Browser diagnostics
reported repeated 400 responses from `googletagmanager.com`.

Render the integration only when it is configured:

```tsx
{process.env.NEXT_PUBLIC_GTM_ID && (
  <GoogleTagManager gtmId={process.env.NEXT_PUBLIC_GTM_ID} />
)}
```

### Painting images use legacy `next/image` props

The painting card and modal use `layout` and `objectFit` in:

- [src/components/PaintingItem/index.tsx:20](../src/components/PaintingItem/index.tsx#L20)
- [src/components/ImageModal/index.tsx:39](../src/components/ImageModal/index.tsx#L39)

Next.js emitted image upgrade warnings during the development run. Review the
installed Next.js image guide and migrate to `fill`, parent positioning,
`sizes`, and CSS `object-fit`. Supplying `sizes` for fill images can improve
both performance and loading predictability.

## Suggested remediation order

### Phase 1: Keyboard blockers and missing semantics

1. Make closed sidebar content inert and add menu state/focus handling.
2. Restore a visible focus indicator on the menu button.
3. Convert painting cards to keyboard-operable buttons.
4. Replace or rebuild both image lightboxes as accessible dialogs.
5. Add one main landmark and a skip link.

### Phase 2: Visual perception

1. Split primary text and filled-action color tokens.
2. Update button, pagination, and any other white-on-blue filled controls.
3. Increase accent contrast for project labels.
4. Underline inline text links.
5. Manually verify all gradient/image overlays and hover/focus states.

### Phase 3: Document structure and assistive-technology cleanup

1. Remove `h1` semantics from the repeated logo.
2. Verify exactly one `h1` per route.
3. Review generic ARIA-labelled containers.
4. Add accessible names to icon-only controls where titles are the only
   current name.

### Phase 4: Regression coverage

1. Add an axe-based browser test for the route matrix.
2. Add keyboard checks for the sidebar and image dialogs.
3. Run the checks at 320px, 375px, tablet, desktop, 200% text zoom, and 400%
   browser zoom.
4. Run a screen-reader smoke test on all interactive components.
5. Include every generated sitemap URL in a request smoke test after fixing
   the project prefix.

## Acceptance criteria

An accessibility remediation should not be considered complete until:

- Every route template has zero confirmed WCAG 2.0/2.1 A/AA axe violations.
- Every incomplete contrast result is either fixed or manually reviewed and
  documented.
- Hidden navigation and modal content is absent from the Tab order.
- Every interactive element is operable with keyboard alone.
- The menu and both image-viewing flows have predictable focus entry, order,
  Escape behavior, and focus restoration.
- The menu button and all custom controls have a clearly visible focus ring.
- Each page has one primary `h1` and one main landmark.
- A keyboard user can skip repeated navigation.
- Inline links are distinguishable without relying on color.
- Normal text contrast is at least 4.5:1, large text is at least 3:1, and
  meaningful interface graphics have at least 3:1 contrast.
- The site reflows without loss of information at 320 CSS pixels.
- Motion, high-contrast mode, and screen-reader smoke tests are completed.

## Recommended repeatable audit command

The repository currently has no test runner or accessibility dependency. The
development audit was run with a real browser against `pnpm dev`.

For ongoing regression coverage, use the same browser-level approach rather than
only running static markup checks:

1. Start `pnpm dev`.
2. Visit every static route and a representative of every dynamic route.
3. Inject or load Axe after the page is fully interactive.
4. Run WCAG 2.0/2.1 A/AA tags.
5. Fail CI on confirmed violations.
6. Save incomplete results as review tasks rather than treating them as
   successful assertions.
7. Run separate keyboard and focus tests for custom interactive behavior.

A representative automated assertion is:

```ts
const report = await page.evaluate(async () =>
  window.axe.run(document, {
    runOnly: {
      type: "tag",
      values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
    },
  }),
);

expect(report.violations).toEqual([]);
```

This assertion must be paired with explicit checks for focus order, focus
containment, Escape handling, focus restoration, reflow, and non-visual
semantics. Axe alone does not prove those interaction contracts.
