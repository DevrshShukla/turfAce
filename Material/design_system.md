# Design System Strategy: High-Performance Editorial Dark Mode

## 1. Overview & Creative North Star
### The Creative North Star: "The Neon Stadium"
This design system moves away from the sterile, boxy nature of traditional SaaS and instead draws inspiration from the high-energy, high-contrast atmosphere of a night game under stadium lights. It is "Digital Athleticism"—combining the raw energy of sports with the precision of a luxury tech platform.

To break the "template" look, we utilize **Intentional Asymmetry**. We do not align everything to a rigid center; instead, we use the `display-lg` typography to anchor layouts on the left, allowing white space (or "dark space") to pull the eye toward high-contrast action items. Overlapping glass containers and floating neon accents create a sense of three-dimensional depth, making the interface feel like a premium heads-up display rather than a flat webpage.

---

## 2. Colors & Surface Philosophy
The palette is built on a "Void and Glow" concept. The background is not just black; it is a deep, layered charcoal that provides a canvas for vibrant, light-emitting accents.

### The "No-Line" Rule
**Explicit Instruction:** Do not use 1px solid borders to define sections. We define boundaries through tonal shifts.
- **Sectioning:** Separate a main content area from a sidebar by moving from `surface` (#0e0e0e) to `surface-container-low` (#131313).
- **Interactive Zones:** Use `surface-container-high` (#20201f) to indicate areas where users can engage, rather than drawing a box around them.

### Surface Hierarchy & Nesting
Treat the UI as a physical stack of frosted materials:
1.  **Base Layer:** `surface` (#0e0e0e) — The stadium floor.
2.  **Section Layer:** `surface-container-low` (#131313) — For large layout blocks.
3.  **Component Layer:** `surface-container-highest` (#262626) — For individual cards or interactive modules.

### The "Glass & Gradient" Rule
For floating elements (modals, dropdowns, booking summaries), use Glassmorphism. 
- **Recipe:** Apply `surface-variant` (#262626) at 60% opacity with a `24px` backdrop-blur. 
- **Signature Textures:** For primary CTAs, do not use flat green. Use a linear gradient from `primary` (#8eff71) to `primary-container` (#2ff801) at a 135° angle to create a "liquid light" effect.

---

## 3. Typography
We use a dual-sans-serif approach to balance high-impact "Editorial" energy with technical "Utility."

*   **Display & Headlines (Plus Jakarta Sans):** Chosen for its wider apertures and modern geometric feel. Use `display-lg` for hero booking titles to command authority.
*   **Body & Labels (Inter):** The workhorse. Inter provides maximum legibility for dense scheduling data and pricing tables.

**Hierarchy as Identity:**
- **Commanding Presence:** Use `headline-lg` in `primary` (#8eff71) for key value propositions.
- **The "Technical Detail":** Use `label-md` in `on-surface-variant` (#adaaaa) with `1.5px` letter spacing for metadata (e.g., "PITCH TYPE: HYBRID").

---

## 4. Elevation & Depth
In this system, light comes from the components themselves, not from an imaginary sun.

### The Layering Principle
Achieve lift by stacking tiers:
- A `surface-container-lowest` card placed on a `surface-container-low` section creates a "sunken" utility look.
- A `surface-container-highest` card on a `surface` background creates a "raised" premium look.

### Ambient Shadows
Avoid black shadows. Use a "Tinted Glow."
- **Floating Shadow:** `0px 20px 40px rgba(0, 0, 0, 0.4)` combined with a subtle `1px` inner-stroke of `outline-variant` (#484847) at 20% opacity.

### The "Ghost Border" Fallback
If a container sits on an identical color and requires definition, use a **Ghost Border**:
- `outline-variant` (#484847) at **15% opacity**. It should be felt, not seen.

---

## 5. Components

### Buttons: The "Energy" Drivers
- **Primary:** Gradient from `primary` to `primary-container`. `rounded-full`. High-contrast `on-primary` text.
- **Secondary:** `surface-container-highest` background with a `primary` "Ghost Border."
- **Tertiary:** No background. `secondary` (#a98bff) text with an underline that appears on hover.

### Cards & Lists: The "Fluid" Container
- **Constraint:** **Zero dividers.** Separate list items using the spacing scale (e.g., `spacing-3`) or by alternating between `surface-container-low` and `surface-container-high`.
- **Corner Radius:** All cards must use `rounded-lg` (2rem) or `rounded-xl` (3rem) to maintain the "Modern Tech" aesthetic.

### Input Fields: The "Interactive Void"
- **State:** Background `surface-container-lowest` (#000000). 
- **Focus State:** `1px` border of `secondary` (#a98bff) with a soft outer glow (4px blur) of the same color.

### Contextual Components for TURFACE
- **The "Turf Status" Chip:** Use `secondary-container` (#6817f4) with `on-secondary-container` text for "Available" slots.
- **The Glass Booking Sidebar:** A fixed `surface-variant` (60% opacity) panel with backdrop-blur that "floats" over the pitch map.

---

## 6. Do’s and Don’ts

### Do:
- **Use Large Radii:** Embrace `rounded-lg` and `rounded-xl`. Small radii feel "legacy."
- **Embrace the Dark:** Keep 90% of the UI in the `surface` and `surface-container` range.
- **Use "Vibrant Secondary":** Use the purple (`secondary`) for "Admin" or "System" tasks, and the green (`primary`) for "Action" and "Growth" tasks.

### Don't:
- **No 100% White Text:** Use `on-surface` (#ffffff) for headlines, but always drop to `on-surface-variant` (#adaaaa) for body text to reduce eye strain.
- **No Sharp Corners:** Avoid `none` or `sm` roundedness unless it's a 1px divider replacement.
- **No Grey Shadows:** If a component needs a shadow, ensure it's deep charcoal/black, never a mid-tone grey which looks "muddy" on dark themes.