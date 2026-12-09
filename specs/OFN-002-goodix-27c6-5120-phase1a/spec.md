# OFN-002 · Goodix 27c6:5120 Phase 1A

[English](#english) · [Español](#español)

## English

### Requirements

- Compare patches `0001`–`0007` with the original Goodix feature branch and port `0001`–`0010` to the IHat3 fork in an isolated experiment. Record the patch checks, conflict resolutions and Meson results.
- Ship `libfprint-goodixtls-5120` at `2:1.94.9.r.goodixtls5120-10`. Keep the recipe pinned to the Buxel base. Copy its PKGBUILD, generated metadata and ten patches byte for byte.
- Index the bilingual Goodix and AMD ACP guides. Document the evidence from one Huawei MateBook D 16 (`HVY-WXX9`), prerequisites, verification, rollback and pending hardware tests.
- Point readers of the October 2026 export to the current package.

### Immutable paths

The baseline protects `AGENTS.md`, `PREFLIGHT.md`, `LICENSE` and `specs/OFN-001-bootstrap-funnel/spec.md`. Phase 1A extends `spec.manifest.json` with one verification component and preserves the baseline settings and checks.

The append-only extension of `spec.manifest.json` enforced by `manage.sh` requires explicit L4 ratification and retagging to `v1.1.0-baseline` after the merge.

### Acceptance criteria

- Meson builds and runs the suite for the experimental driver. The audit records the exact base, patch outcomes and any test limitations.
- `makepkg --printsrcinfo` reproduces `.SRCINFO`. `makepkg --verifysource` verifies the ten patch SHA-256 values. The source pin and the patch sequence are present in both copies.
- `./manage.sh verify` validates the bilingual documents, local Markdown links and package inputs. The public hygiene check reports zero findings and all its tests pass.
- The guide labels physical testing of release `-10` and the experimental rebase as pending. The legacy repository passes its verification.

## Español

### Requisitos

- Comparar los parches `0001`–`0007` con la rama original de Goodix y portar `0001`–`0010` a la bifurcación de IHat3 en un experimento aislado. Registrar las comprobaciones de parches, la resolución de conflictos y los resultados de Meson.
- Entregar `libfprint-goodixtls-5120` en la versión `2:1.94.9.r.goodixtls5120-10`. Mantener la receta fijada a la base de Buxel. Copiar el PKGBUILD, los metadatos generados y los diez parches byte a byte.
- Indexar las guías bilingües de Goodix y AMD ACP. Documentar la evidencia de un Huawei MateBook D 16 (`HVY-WXX9`), los requisitos, la verificación, la reversión y las pruebas físicas pendientes.
- Dirigir a quienes consulten el export de octubre de 2026 al paquete vigente.

### Rutas inmutables

La línea base protege `AGENTS.md`, `PREFLIGHT.md`, `LICENSE` y `specs/OFN-001-bootstrap-funnel/spec.md`. La fase 1A amplía `spec.manifest.json` con un componente de verificación y conserva la configuración y las comprobaciones de la línea base.

La ampliación de `spec.manifest.json`, que `manage.sh` limita a añadir entradas al final, requiere ratificación explícita L4 y reetiquetado a `v1.1.0-baseline` tras el merge.

### Criterios de aceptación

- Meson compila el controlador experimental y ejecuta la suite. La auditoría registra la base exacta, los resultados de los parches y las limitaciones de las pruebas.
- `makepkg --printsrcinfo` reproduce `.SRCINFO`. `makepkg --verifysource` verifica los diez valores SHA-256. Ambas copias contienen la revisión de origen y la secuencia de parches.
- `./manage.sh verify` valida los documentos bilingües, los enlaces Markdown locales y los archivos del paquete. La revisión de higiene pública reporta cero hallazgos y pasan todas sus pruebas.
- La guía marca como pendientes las pruebas físicas de la versión `-10` y del rebase experimental. El repositorio legado pasa su verificación.
