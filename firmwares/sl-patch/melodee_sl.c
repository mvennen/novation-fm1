/* SPDX-License-Identifier: GPL-3.0-only — Melodee + die Reglernamen fürs SL MkIII (musiktool) */
#include "melodee/web/emu/melodee_web.c"
#include "fel_next.h"
EXPORT(sl_labels) unsigned char *sl_labels(void)
{
    char ti[24];
    uint32_t e = TSEL->eng_req % NENGINES;
    head_chip_text(ti);
    slc_s(slc_title, ENGINES[eng_idx(e)]->name, 12);
    { int n = 0; while (slc_title[n]) n++; slc_title[n++] = '|'; slc_s(slc_title + n, ti, 32 - n); }
    slx_fill_next();
    return slc_pack();
}

EXPORT(sl_knob2) int sl_knob2(int slot, int steps) { return slx_knob2((uint32_t)slot, steps); }
EXPORT(sl_snap_buf) unsigned char *sl_snap_buf(void) { return (unsigned char *)&proj_scratch; }
EXPORT(sl_snap) int sl_snap(void) { return slx_snap(); }
EXPORT(sl_restore) int sl_restore(void) { return slx_restore(); }
/* die gewählte Spur (0..3): das SL schickt seine Noten auf deren Kanal */
EXPORT(sl_track) int sl_track(void) { return (int)song.sel; }
/* Mixer und Spurwahl: dieselbe Schnittstelle wie Felucca, X0X und LCD-4 */
#define EXPORT_SL(name) EXPORT(name)
static uint32_t slx_ntrk(void) { return trk_n(); }
#include "sl_mix_fel.h"
#include "sl_eng_fel.h"
