/* SPDX-License-Identifier: GPL-3.0-only — LCD-4 + die Reglernamen fürs SL MkIII (musiktool) */
#include "lcd4/web/emu/lcd4_web.c"
__attribute__((used, visibility("default"))) unsigned char *sl_labels(void)
{
    int i, held = steps_held() != 0;
    static const char *const TN[4] = {"DRUMS", "TRACK 2", "TRACK 3", "TRACK 4"};
    slc_s(slc_title, TN[proj.track & 3], 12);
    { int n = 0; while (slc_title[n]) n++; slc_title[n++] = '|';
      slc_s(slc_title + n, held ? (is_drum() ? "Step lock" : "Step") : VIEW_NAME[ui.view], 32 - n); }
    for (i = 0; i < 4; i++) {
        int k = held && (ui.view == V_STEPS || ui.view == V_SOUND || (is_drum() && ui.view != V_MIX))
                    ? (is_drum() ? (i < 2 ? (int)(K_STEP | i) : K_NONE) : (int)(K_STEP | i))
                    : VIEW_KNOB[ui.view][i];
        int lo, hi, v;
        char tt[24];
        if (k == K_NONE) { slc_col((unsigned)i, "", "", "", -1); continue; }
        knob_range(k, &lo, &hi);
        v = knob_get(k);
        tt[0] = 0;
        knob_text(k, tt);
        slc_col((unsigned)i, knob_label(k), tt, "", hi > lo ? (v - lo) * 1000 / (hi - lo) : -1);
    }
    {
        static const uint8_t NX[NVIEWS] = {V_MIX, V_TRACK, V_TRACK, V_SOUND, V_PATTERN, V_FX, V_PATTERN, V_PATTERN};
        int nv = NX[ui.view % NVIEWS];
        for (i = 0; i < 4; i++) {
            int k = VIEW_KNOB[nv][i], lo, hi, v; char tt[24];
            if (k == K_NONE || (held && ui.view != V_MIX)) { slc_col(4u + (unsigned)i, "", "", "", -1); continue; }
            knob_range(k, &lo, &hi); v = knob_get(k); tt[0] = 0; knob_text(k, tt);
            slc_col(4u + (unsigned)i, knob_label(k), tt, "", hi > lo ? (v - lo) * 1000 / (hi - lo) : -1);
        }
    }
    return slc_pack();
}
__attribute__((used, visibility("default"))) int sl_knob2(int slot, int steps)
{
    static const uint8_t NX[NVIEWS] = {V_MIX, V_TRACK, V_TRACK, V_SOUND, V_PATTERN, V_FX, V_PATTERN, V_PATTERN};
    int k;
    if (slot < 0 || slot > 3) return 0;
    k = VIEW_KNOB[NX[ui.view % NVIEWS]][slot];
    if (k == K_NONE) return 0;
    turn(EN_K1 + slot, k, steps);
    ui.sig[3] = 0;
    return 1;
}
/* MIDI vom Keyboard: Noten auf die gewählte Spur (Spur 1 = Drums nach General MIDI) */
__attribute__((used, visibility("default"))) void web_midi_in(int s, int a, int b)
{
    uint32_t st = (uint32_t)s & 0xFFu;
    if ((st & 0xE0u) == 0x80u) st = (st & 0xF0u) | ((uint32_t)proj.track & 3u);
    min_q[mi_w++ % MQ] = (st >> 4) | st << 8 | ((uint32_t)a & 127u) << 16 | ((uint32_t)b & 127u) << 24;
}
/* Song-Speicher: das Projekt in den Objekt-Speicher schreiben bzw. von dort laden */
__attribute__((used, visibility("default"))) int sl_snap(void) { project_dirty(PD_ALL); return project_save(); }
__attribute__((used, visibility("default"))) int sl_restore(void) { return project_load(); }
