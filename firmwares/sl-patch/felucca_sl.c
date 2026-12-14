/* SPDX-License-Identifier: GPL-3.0-only — Felucca + die Reglernamen fürs SL MkIII (musiktool) */
#include "felucca/web/emu/felucca_web.c"
#include "fel_next.h"
EXPORT unsigned char *sl_labels(void)
{
    char ti[24];
    const engine_t *e = ENGINES[TSEL->eng_req % NENGINES];
    if (ui.home) str_cpy(ti, "HOME", sizeof ti); else page_title(ti);
    slc_s(slc_title, e->name, 12);
    { int n = 0; while (slc_title[n]) n++; slc_title[n++] = '|'; slc_s(slc_title + n, ti, 32 - n); }
    slx_fill_next();
    return slc_pack();
}

EXPORT int sl_knob2(int slot, int steps) { return slx_knob2((uint32_t)slot, steps); }
EXPORT unsigned char *sl_snap_buf(void) { return (unsigned char *)&proj_scratch; }
EXPORT int sl_snap(void) { return slx_snap(); }
EXPORT int sl_restore(void) { return slx_restore(); }
/* die gewählte Spur (0..3): das SL schickt seine Noten auf deren Kanal */
EXPORT int sl_track(void) { return (int)song.sel; }
/* Mixer und Spurwahl: dieselbe Schnittstelle wie Melodee, X0X und LCD-4 */
#define EXPORT_SL(name) EXPORT
static uint32_t slx_ntrk(void) { return NTRK; }
#include "sl_mix_fel.h"
#include "sl_eng_fel.h"
