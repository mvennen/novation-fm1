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
/* Mixer und Spurwahl fürs SL MkIII, dieselbe Schnittstelle wie Felucca, Melodee und LCD-4:
 * Spuren = die fünf Parts (909, 808, 303 A, 303 B, BREAK); X0X kennt kein Solo, es wird mit den Mutes nachgebildet */
#define SL_EXPORT __attribute__((used, visibility("default")))
SL_EXPORT int sl_track(void) { return (int)ui.part; }
SL_EXPORT int sl_ntracks(void) { return NPARTS; }
SL_EXPORT void sl_track_set(int t)
{
    if (t < 0 || t >= NPARTS || t == ui.part || ui.overlay == O_LIST) return;
    ui.part = (uint8_t)t;                         /* wie ALGORITHM im Firmware-Code */
    if (ui.view == V_GEN && !is_303()) set_view(V_PART);
    ui.outline_ok = 0;
    build_pages();
    if (ui.view == V_MIX) {
        int k;
        ui.mixsel = ui.part;
        build_pages();
        for (k = 0; k < pg.n; k++)
            if (is_drum() ? pg.title[k][0] == PART_N[ui.part][0] && pg.title[k][4] == 'M' : !k) *page_of(V_MIX) = (uint8_t)k;
    }
}
static uint32_t slx_solo;                         /* die Parts, die per SL solo sind */
SL_EXPORT int sl_mix_get(int t)
{
    const x0x_param_t *d = engine_param(T_MIX, t, MX_LEVEL);
    if (t < 0 || t >= NPARTS || !d) return -1;
    return (d->max ? proj.sound.v[T_MIX][t][MX_LEVEL] * 127 / d->max : 0) | (part_muted(t) ? 256 : 0) | ((slx_solo >> t) & 1u ? 512 : 0);
}
SL_EXPORT void sl_mix_level(int t, int v)
{
    const x0x_param_t *d = engine_param(T_MIX, t, MX_LEVEL);
    if (t < 0 || t >= NPARTS || !d) return;
    pref_set(PR(R_ENG, T_MIX, t, MX_LEVEL), (v * d->max + 63) / 127);
}
static void slx_set_mute(int p, int on) { if (part_muted(p) != !!on) seq.mute = on ? seq.mute | MUTE_MASK[p] : seq.mute & ~MUTE_MASK[p]; }
SL_EXPORT void sl_mix_mute(int t) { if (t >= 0 && t < NPARTS) { slx_solo = 0; mute_part(t); } }
SL_EXPORT void sl_mix_solo(int t)
{
    int p;
    if (t < 0 || t >= NPARTS) return;
    slx_solo ^= 1u << t;
    for (p = 0; p < NPARTS; p++) slx_set_mute(p, slx_solo && !((slx_solo >> p) & 1u));
}
