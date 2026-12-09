# AMD ACP Renoir and the internal microphone

[Español](amd-acp-renoir.es.md) · [Huawei MateBook D 16](README.md)

The case study examined one Huawei MateBook D 16 (`HVY-WXX9`) on Omarchy with kernel `7.2.5-4-omarchy`. The AMD Audio Coprocessor (ACP) enumerated as `1022:15e2`, revision `01`, on the Huaqin subsystem `1e83:3e30`. It remained unbound because the board routes the internal microphone through HDA to Realtek ALC256 pin `0x12`.

The evaluated firmware had no `AMD0110` ACPI device for an ACP digital microphone. The Renoir driver stopped probing and left ACP unbound. The HDA driver `snd_hda_intel` used the separate audio controller at `1022:15e3` and the codec reported `Mic=0x12`.

## Verify and roll back

Use Linux with `pciutils` installed. These read-only checks identify the ACP and HDA controllers and the codec pin.

```bash
lspci -nnk -d 1022:15e2
lspci -nnk -d 1022:15e3
grep -H -E 'Codec: Realtek ALC256|Node 0x12' /proc/asound/card*/codec#*
```

On the tested unit, expect ACP to have no active kernel driver and HDA to show `snd_hda_intel`. Confirm that the codec and pin appear in the same report. If `arecord` is available from `alsa-utils`, use `arecord -l` to list capture devices. Other board variants and kernel versions are pending.

These checks require no rollback. If you previously added a local `dmic_acpi_check` override to force ACP, remove that override, reboot and repeat the checks to restore the default probe behavior.
