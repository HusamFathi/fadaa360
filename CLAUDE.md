# fadaa360

## Deploy & Push Rule
- NEVER deploy or push until the user explicitly asks for it. This covers `git push`, `firebase deploy`, deploying Supabase edge functions, and applying migrations or running data-changing SQL against the remote Supabase project.
- Build and test locally (dev server, build, lint) only. Commit only when asked. Write migrations and function code to files in the repo, and wait for the user to say when to apply or deploy them.

## UI & Component Rules
- ALWAYS use existing shadcn/ui components from `@/components/ui` before writing custom HTML/Tailwind elements.
- Never build custom modals, dropdowns, buttons, inputs, tables, or cards from scratch when a shadcn/ui equivalent exists.
- Import components strictly from `@/components/ui/[component-name]`.
- If a required shadcn/ui component is not yet installed in the project, stop and provide the exact `npx shadcn@latest add [component]` CLI command before writing the code that uses it.

## shadcn/ui Auto-Search & Install Workflow
Before building any UI feature, follow this strict order:
1. **Check Local First:** Search `src/components/ui` (or `components/ui`) to see what shadcn components are already installed.
2. **Search Registry:** If you need a UI element (e.g., modal, select, calendar, toast, table) that is not in the local `ui` folder, search the shadcn MCP server / official registry for the right component.
3. **Auto-Install:** Run `npx shadcn@latest add <component-name> --yes` in the terminal to install any missing components automatically.
4. **Implement:** Import the newly installed components from `@/components/ui/...` and build the feature. Never write raw HTML/Tailwind fallbacks for standard UI elements.

## Theme Colors
Use the values below whenever setting or changing the app's global theme colors (the "tanmia" theme). They are written as a DaisyUI theme block, so treat the values as the source of truth and map them onto whatever the project's theme system uses (e.g. the shadcn/ui CSS variables).

```css
@plugin "daisyui/theme" {
  name: "tanmia";
  default: true;
  prefersdark: false;
  color-scheme: light;
  --color-base-100: oklch(100% 0 0);
  --color-base-200: oklch(97.17% 0.002 17.2);
  --color-base-300: oklch(92.53% 0.005 0);
  --color-base-content: oklch(23.88% 0.005 355.18);
  --color-primary: oklch(56.14% 0.228 25.31);
  --color-primary-content: oklch(100% 0 0);
  --color-secondary: oklch(23.88% 0.005 355.18);
  --color-secondary-content: oklch(100% 0 0);
  --color-accent: oklch(94.97% 0.022 21.01);
  --color-accent-content: oklch(43.91% 0.18 29.23);
  --color-neutral: oklch(32.06% 0.005 355);
  --color-neutral-content: oklch(96.07% 0.003 354.69);
  --color-info: oklch(47.95% 0.21 262.89);
  --color-info-content: oklch(100% 0 0);
  --color-success: oklch(48.89% 0.153 145.24);
  --color-success-content: oklch(100% 0 0);
  --color-warning: oklch(76.86% 0.165 70.08);
  --color-warning-content: oklch(24.39% 0.095 30.87);
  --color-error: oklch(43.91% 0.18 29.23);
  --color-error-content: oklch(100% 0 0);
  --radius-selector: 0.25rem;
  --radius-field: 0.25rem;
  --radius-box: 0.5rem;
  --size-selector: 0.25rem;
  --size-field: 0.25rem;
  --border: 1px;
  --depth: 0;
  --noise: 0;
}
```
