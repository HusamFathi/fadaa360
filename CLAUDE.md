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
The app has exactly two themes: "tanmia-light" (default) and "tanmia-dark" (used when the visitor's system is dark, or when chosen with the theme toggle). Do not add other themes. The values below (written as DaisyUI theme blocks) are the source of truth: map them onto whatever the project's theme system uses. This project has no DaisyUI; they live in `web/src/index.css` as the shadcn/ui CSS variables (`:root` is light, `[data-theme='tanmia-dark']` is dark), switched by `next-themes` in `AppProviders.tsx`.

```css
@plugin "daisyui/theme" {
  name: "tanmia-light";
  default: true;
  prefersdark: false;
  color-scheme: "light";
  --color-base-100: #FFFFFF;
  --color-base-200: #FBF3F4;
  --color-base-300: #F1E2E4;
  --color-base-content: #231F20;
  --color-primary: #EE2130;
  --color-primary-content: #FFFFFF;
  --color-secondary: #A8132B;
  --color-secondary-content: #FFFFFF;
  --color-accent: #FFA38F;
  --color-accent-content: #4A1308;
  --color-neutral: #231F20;
  --color-neutral-content: #FFFFFF;
  --color-info: #0069D1;
  --color-info-content: #FFFFFF;
  --color-success: #0F7A45;
  --color-success-content: #FFFFFF;
  --color-warning: #FFB020;
  --color-warning-content: #4A2D00;
  --color-error: #E0264F;
  --color-error-content: #FFFFFF;
  --radius-selector: 0.5rem;
  --radius-field: 0.25rem;
  --radius-box: 0.5rem;
  --size-selector: 0.25rem;
  --size-field: 0.25rem;
  --border: 1px;
  --depth: 1;
  --noise: 0;
}

@plugin "daisyui/theme" {
  name: "tanmia-dark";
  default: false;
  prefersdark: true;
  color-scheme: "dark";
  --color-base-100: #1A1012;
  --color-base-200: #241619;
  --color-base-300: #2F1D21;
  --color-base-content: #FBF3F4;
  --color-primary: #EE2130;
  --color-primary-content: #FFFFFF;
  --color-secondary: #A8132B;
  --color-secondary-content: #FFFFFF;
  --color-accent: #FFA38F;
  --color-accent-content: #4A1308;
  --color-neutral: #231F20;
  --color-neutral-content: #FFFFFF;
  --color-info: #2F8CFF;
  --color-info-content: #00204D;
  --color-success: #1FB66B;
  --color-success-content: #00331A;
  --color-warning: #FFB020;
  --color-warning-content: #4A2D00;
  --color-error: #FF5C70;
  --color-error-content: #4A0010;
  --radius-selector: 0.5rem;
  --radius-field: 0.25rem;
  --radius-box: 0.5rem;
  --size-selector: 0.25rem;
  --size-field: 0.25rem;
  --border: 1px;
  --depth: 1;
  --noise: 0;
}
```
