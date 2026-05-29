# Nomenclature & Coding Standards — GAD Cañar Project

## Language
Everything MUST be written in **English**: functions, classes, labels, folders, files, variables, comments in code, Git commits, etc.

## Naming Conventions

| Element | Style | Example |
|---|---|---|
| **Classes** | CamelCase | `UserService`, `PaymentOrder` |
| **Functions** | camelCase | `getUserById`, `validateSignature` |
| **Variables** | snake_case | `user_name`, `access_token`, `pdf_buffer` |
| **HTML classes/IDs** | kebab-case | `nav-bar`, `login-form`, `user-info` |
| **Folders** | kebab-case | `users-services`, `signature-verification` |
| **Files** | dot-separated | `user.service.ts`, `login.dto.ts`, `auth.module.ts` |

## Git Flow
- **Never** commit directly to `main`
- Integration branch: `develop`
- Feature branches: `feature/<name>` (created from `develop`)
- Merge back to `develop` via Pull Requests

## Key Business Rules
- SENESCYT title validation is **strictly manual** (handled by the secretary)
- The backend returns `isValid: false` by default until manual approval
