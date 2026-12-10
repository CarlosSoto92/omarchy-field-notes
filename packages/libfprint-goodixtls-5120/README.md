# libfprint-goodixtls-5120

[English](#english) · [Español](#español)

# English

This Arch package recipe ships `libfprint-goodixtls-5120` version `2:1.94.9.r.goodixtls5120-10`. It applies ten patches in order to [libfprint at Buxel commit `8c36740`](https://github.com/buxel/libfprint/tree/8c3674092ed29bfc6bf0fcf73b24fd821393508c).

> **Warning about persistent changes to the reader.** If the stored hash does not match the expected PSK hash, patch `0007` overwrites the reader's persistent PSK with a white-box key of type `0xbb010003`. This write survives rollback with `pacman`. The impact on Windows drivers and dual-boot setups has not been tested. Switching between Windows and Linux may require reprovisioning the reader.

## Prerequisites and installation

Use Arch Linux or Omarchy on x86_64, with `base-devel`, the package directory and network access. Install `fprintd` and `usbutils` to run the device checks. Confirm `27c6:5120` with `lsusb -d 27c6:5120` and keep a working password for local sign-in. The package conflicts with the distribution's `libfprint` and Omarchy's `libfprint-git`. Review the replacement prompt before proceeding.

The recipe sets `options=(!debug)` to prevent a debug-symbol file collision with `libfprint-git-debug`.

Run both commands from this directory as your regular user (usable directly from GitHub while AUR new-account registrations are paused):

```bash
git clone --depth 1 https://github.com/CarlosSoto92/omarchy-field-notes.git
cd omarchy-field-notes/packages/libfprint-goodixtls-5120
makepkg --verifysource
makepkg -si
```

On Omarchy versions with the package-owner check, `omarchy-security-fingerprint` preserves the provider of `libfprint-2.so.2` when its name differs from `libfprint` and `libfprint-git`. This recipe uses a distinct package name so the setup helper leaves it installed.

## Verification and rollback

```bash
pacman -Q libfprint-goodixtls-5120
pacman -Qo /usr/lib/libfprint-2.so.2
fprintd-list "$USER"
fprintd-verify "$USER"
```

If you have no enrolled finger, run `fprintd-enroll "$USER"` before verification. A successful match reports `verify-match`.

Historical testing covered one Huawei MateBook D 16 (`HVY-WXX9`) using release `-6` and patches `0001`–`0007`. Release `-10` (`libfprint-goodixtls-5120 2:1.94.9.r.goodixtls5120-10`, patches `0001`–`0010`) has also been built and verified on that same single `HVY-WXX9` unit (`fprintd-verify` returned `verify-match`, `sudo` PAM retry/match succeeded, and `options=(!debug)` avoided `-debug` symbol collision). Hardware verification of the experimental IHat3 port and physical rollback of `-10` remain pending. [Device evidence and test scope](../../hardware/huawei-matebook-d16-hvy-wxx9/goodix-27c6-5120.md)

On Omarchy, restore `libfprint-git` with the Omarchy repository enabled.

```bash
sudo pacman -S --ask 4 libfprint-git
```

On standard Arch Linux without the Omarchy repository, restore `libfprint`.

```bash
sudo pacman -S libfprint
```

Verify which package owns the library.

```bash
pacman -Qo /usr/lib/libfprint-2.so.2
```

The owner should be the package you restored. If `fprintd` is active, restart it with `sudo systemctl restart fprintd.service` before testing. Physical rollback of this release is pending.

# Español

Esta receta para Arch entrega `libfprint-goodixtls-5120` en la versión `2:1.94.9.r.goodixtls5120-10`. Aplica diez parches en orden a [libfprint en el commit `8c36740` de Buxel](https://github.com/buxel/libfprint/tree/8c3674092ed29bfc6bf0fcf73b24fd821393508c).

> **Advertencia sobre cambios persistentes en el lector.** Si el hash almacenado difiere del hash de PSK esperado, el parche `0007` sobrescribe la PSK persistente del lector con una clave white-box de tipo `0xbb010003`. Esta escritura persiste tras revertir con `pacman`. El impacto en los controladores de Windows y en el arranque dual sigue pendiente de prueba. Al alternar entre Windows y Linux, puede ser necesario volver a aprovisionar el lector.

## Requisitos e instalación

Usa Arch Linux u Omarchy en x86_64 con `base-devel`, el directorio del paquete y acceso a la red. Instala `fprintd` y `usbutils` para comprobar el dispositivo. Confirma `27c6:5120` con `lsusb -d 27c6:5120` y conserva una contraseña funcional para iniciar sesión. El paquete entra en conflicto con `libfprint` de la distribución y `libfprint-git` de Omarchy. Revisa el aviso de sustitución antes de continuar.

La receta usa `options=(!debug)` para evitar una colisión de archivos de símbolos de depuración con `libfprint-git-debug`.

Ejecuta estos comandos con tu usuario habitual (disponible directo desde GitHub mientras el registro de cuentas nuevas en AUR siga cerrado temporalmente):

```bash
git clone --depth 1 https://github.com/CarlosSoto92/omarchy-field-notes.git
cd omarchy-field-notes/packages/libfprint-goodixtls-5120
makepkg --verifysource
makepkg -si
```

En las versiones de Omarchy que comprueban el propietario del archivo, `omarchy-security-fingerprint` conserva el proveedor de `libfprint-2.so.2` cuando su nombre difiere de `libfprint` y `libfprint-git`. La receta usa un nombre propio para que el asistente de configuración lo conserve instalado.

## Verificación y reversión

```bash
pacman -Q libfprint-goodixtls-5120
pacman -Qo /usr/lib/libfprint-2.so.2
fprintd-list "$USER"
fprintd-verify "$USER"
```

Si no tienes una huella registrada, ejecuta `fprintd-enroll "$USER"` antes de verificar. Una coincidencia correcta reporta `verify-match`.

La prueba histórica se hizo en un solo Huawei MateBook D 16 (`HVY-WXX9`) con la versión `-6` y los parches `0001`–`0007`. La versión `-10` (`libfprint-goodixtls-5120 2:1.94.9.r.goodixtls5120-10`, parches `0001`–`0010`) también quedó compilada y validada físicamente en esa misma única unidad `HVY-WXX9` (`fprintd-verify` devolvió `verify-match`, `sudo` PAM pasó con reintento/coincidencia y `options=(!debug)` evitó colisión de símbolos `-debug`). La verificación física del port experimental a IHat3 y la reversión física de `-10` siguen pendientes. [Evidencia del dispositivo y alcance de las pruebas](../../hardware/huawei-matebook-d16-hvy-wxx9/goodix-27c6-5120.es.md)

En Omarchy, restaura `libfprint-git` con el repositorio de Omarchy habilitado.

```bash
sudo pacman -S --ask 4 libfprint-git
```

En Arch Linux estándar sin el repositorio de Omarchy, restaura `libfprint`.

```bash
sudo pacman -S libfprint
```

Comprueba qué paquete es propietario de la biblioteca.

```bash
pacman -Qo /usr/lib/libfprint-2.so.2
```

El propietario debe ser el paquete que restauraste. Si `fprintd` está activo, reinícialo con `sudo systemctl restart fprintd.service` antes de comprobar el lector. La reversión física de esta versión sigue pendiente.
