# OFN-001 — Spec SDD: Bootstrap de `CarlosSoto92/omarchy-field-notes`

- **ID:** `OFN-001`
- **Repositorio:** `CarlosSoto92/omarchy-field-notes`
- **Propósito:** Establecer el hub público bilingüe (EN/ES) de notas de campo, empaquetado AUR/PKGBUILD, compatibilidad de hardware y propuestas RFC para la comunidad Omarchy.

## Requisitos Funcionales
1. Contrato SDD completo: `spec.manifest.json`, `AGENTS.md`, `PREFLIGHT.md`, `manage.sh` (`verify`, `status`, `diff`, `rollback`), `LICENSE` (MIT) y `docs/BACKLOG.md`.
2. Compuerta de higiene pública en TypeScript sobre Node 26 sin compilación (`scripts/check-hygiene.ts` + pruebas `scripts/check-hygiene.test.ts`), capaz de detectar rutas locales concretas, IPs privadas/CGNAT, secretos y enlaces no publicables, aceptando términos extra vía `HYGIENE_DENY_TERMS` o `--deny-terms-file`.
3. Plantillas GitHub comunitarias (`.github/ISSUE_TEMPLATE/experiment.yml`, `config.yml`, `.github/pull_request_template.md`).
4. Estructura inicial bilingüe (`README.md`, `README.es.md`, `hardware/huawei-matebook-d16-hvy-wxx9/`, `packages/libfprint-goodixtls-5120/`) con aviso explícito de alcance probado y reversión.

## Criterios de Aceptación
- `./manage.sh verify` sale en `0`.
- `node scripts/check-hygiene.ts` sale en `0` (`0` violaciones).
- `node --test scripts/check-hygiene.test.ts` pasa al 100%.
- `git status --porcelain` limpio antes de etiquetar `v1.0.0-baseline`.
