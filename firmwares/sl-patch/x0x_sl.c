/* SPDX-License-Identifier: GPL-3.0-only — X0X + die Reglernamen fürs SL MkIII (musiktool) */
#include "x0x/web/emu/x0x_web.c"
__attribute__((used, visibility("default"))) unsigned char *sl_labels(void)
{
    char t[32];
    int i, pgi = cur_page();
    knob_tag(t);
    slc_s(slc_title, PART_N[ui.part], 12);
    { int n = 0; while (slc_title[n]) n++; slc_title[n++] = '|'; slc_s(slc_title + n, t, 32 - n); }
    for (i = 0; i < 4; i++) {
        pref_t r = pg.r[pgi][i];
        const x0x_param_t *d = pref_desc(r);
        char num[16], unit[8];
        int v;
        if (!d) { slc_col((unsigned)i, "", "", "", -1); continue; }
        v = pref_get(r);
        pref_value_of(r, v, num, unit);
        slc_col((unsigned)i, pref_name(r), num, unit, d->max ? v * 1000 / d->max : -1);
    }
    {
        int np = pg.n > 1 ? (pgi + 1) % pg.n : -1;
        for (i = 0; i < 4; i++) {
            pref_t r; const x0x_param_t *d; char num[16], unit[8]; int v;
            if (np < 0) { slc_col(4u + (unsigned)i, "", "", "", -1); continue; }
            r = pg.r[np][i]; d = pref_desc(r);
            if (!d || r.kind == R_ACT) { slc_col(4u + (unsigned)i, "", "", "", -1); continue; }
            v = pref_get(r); pref_value_of(r, v, num, unit);
            slc_col(4u + (unsigned)i, pref_name(r), num, unit, d->max ? v * 1000 / d->max : -1);
        }
    }
    return slc_pack();
}
__attribute__((used, visibility("default"))) int sl_knob2(int slot, int steps)
{
    int pgi = cur_page(), np = pg.n > 1 ? (pgi + 1) % pg.n : -1;
    pref_t r;
    if (np < 0 || slot < 0 || slot > 3) return 0;
    r = pg.r[np][slot];
    if (!pref_desc(r) || r.kind == R_ACT) return 0;
    turn_ref(r, steps, EN_K1 + slot);
    return 1;
}
/* MIDI vom Keyboard: Noten auf den Kanal der gewählten Spur (909, 808, 303 A/B, Break) */
__attribute__((used, visibility("default"))) void web_midi_in(int s, int a, int b)
{
    uint32_t st = (uint32_t)s & 0xFFu;
    if ((st & 0xE0u) == 0x80u) st = (st & 0xF0u) | (seq.ch[ui.part % NPARTS] & 15u);
    min_q[mi_w++ % MQ] = (st >> 4) | st << 8 | ((uint32_t)a & 127u) << 16 | ((uint32_t)b & 127u) << 24;
}
/* Song-Speicher: das Projekt in den Objekt-Speicher schreiben bzw. von dort laden */
__attribute__((used, visibility("default"))) int sl_snap(void) { return project_save(); }
__attribute__((used, visibility("default"))) int sl_restore(void) { return project_load(); }
