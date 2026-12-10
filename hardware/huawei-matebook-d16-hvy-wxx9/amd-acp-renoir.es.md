# AMD ACP Renoir y el micrófono interno

[English](amd-acp-renoir.md) · [Huawei MateBook D 16](README.es.md)

El caso de estudio examinó un Huawei MateBook D 16 (`HVY-WXX9`) con Omarchy y el kernel `7.2.5-4-omarchy`. El coprocesador de audio AMD (ACP) apareció como `1022:15e2`, revisión `01`, en el subsistema Huaqin `1e83:3e30`. Quedó desvinculado porque la placa enruta el micrófono interno por HDA al pin `0x12` del Realtek ALC256.

El firmware evaluado carecía de un dispositivo ACPI `AMD0110` para un micrófono digital en el ACP. El controlador Renoir terminó el sondeo y dejó el ACP desvinculado. El controlador HDA `snd_hda_intel` usó el controlador de audio independiente `1022:15e3` y el códec reportó `Mic=0x12`.

## Verificación y reversión

Usa Linux con `pciutils` instalado. Estas comprobaciones de solo lectura identifican los controladores ACP y HDA y el pin del códec.

```bash
lspci -nnk -d 1022:15e2
lspci -nnk -d 1022:15e3
grep -H -E 'Codec: Realtek ALC256|Node 0x12' /proc/asound/card*/codec#*
```

En la unidad probada, el ACP aparece sin controlador activo y HDA muestra `snd_hda_intel`. Comprueba que el códec y el pin figuran en el mismo informe. Si tienes `arecord` de `alsa-utils`, usa `arecord -l` para listar dispositivos de captura. La verificación de otras variantes de placa y versiones del kernel sigue pendiente.

Estas comprobaciones no requieren reversión. Si antes añadiste un ajuste local `dmic_acpi_check` para forzar el ACP, retira ese ajuste, reinicia y repite las comprobaciones para restaurar el sondeo predeterminado.
