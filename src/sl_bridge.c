/* SPDX-License-Identifier: GPL-3.0-only WITH GPL-3.0-linking-exception */
/* Zusatz-Exporte für die SL-MkIII-Steuerung (Musik Tool):
 * absolute Fader-Lautstärke je Spur, Mute/Solo, FX-Sends und Spur-Ansicht. */
#include "internal.h"

#define EXPORT(name) __attribute__((export_name(name)))

EXPORT("sl_track_view") unsigned sl_track_view(unsigned track)
{
    if (track >= GROOVE_TRACKS) return 0;
    struct groove_view v; groove_get_view(track, 0, &v);
    return v.volume | (v.type << 8) | (v.muted << 12) | (v.solo << 13) | (v.playing << 14) |
           ((unsigned)v.level << 16) | ((unsigned)v.program << 24);
}

/* Fader 0..127 auf die Spurlautstärke (0..127) setzen. */
EXPORT("sl_track_volume") void sl_track_volume(unsigned track, unsigned value)
{
    if (track >= GROOVE_TRACKS || value > 127) return;
    struct groove_view v; groove_get_view(track, 0, &v);
    int delta = (int)value - (int)v.volume;
    if (delta) groove_control_edit(track, 0, delta, 0);
    fm1_web_control();
}

EXPORT("sl_mix_toggle") void sl_mix_toggle(unsigned track, unsigned solo)
{
    if (track >= GROOVE_TRACKS) return;
    groove_mix_toggle(track, solo ? 1 : 0);
    fm1_web_control();
}

/* parameter 0 = Reverb-Send, 1 = Delay-Send; value 0..15 */
EXPORT("sl_send") void sl_send(unsigned track, unsigned parameter, unsigned value)
{
    if (track >= GROOVE_TRACKS || parameter > 1 || value > 15) return;
    uint8_t now[2]; groove_sends_get(track, now);
    int delta = (int)value - (int)now[parameter];
    if (delta) groove_sends_edit(track, parameter, delta);
    fm1_web_control();
}
EXPORT("sl_sends") unsigned sl_sends(unsigned track)
{
    if (track >= GROOVE_TRACKS) return 0;
    uint8_t now[2]; groove_sends_get(track, now);
    return now[0] | (now[1] << 8);
}
