# fadaa360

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
