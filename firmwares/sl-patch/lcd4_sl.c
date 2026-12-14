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
/* Mixer und Spurwahl fürs SL MkIII, dieselbe Schnittstelle wie Felucca, Melodee und X0X:
 * Spur 1 = Drums, 2-4 die Synth-Spuren; LCD-4 kennt kein Solo, es wird mit den Mutes nachgebildet */
#define SL_EXPORT __attribute__((used, visibility("default")))
SL_EXPORT int sl_track(void) { return (int)proj.track; }
SL_EXPORT int sl_ntracks(void) { return EN_NTRACK; }
SL_EXPORT void sl_track_set(int t) { if (t >= 0 && t < EN_NTRACK && t != proj.track) set_track(t); }
static uint32_t slx_solo;
SL_EXPORT int sl_mix_get(int t)
{
    int lo, hi;
    if (t < 0 || t >= EN_NTRACK) return -1;
    knob_range(K_LVL | t, &lo, &hi);
    return (hi > lo ? (knob_get(K_LVL | t) - lo) * 127 / (hi - lo) : 0) | ((en_cfg.mute >> t) & 1u ? 256 : 0) | ((slx_solo >> t) & 1u ? 512 : 0);
}
SL_EXPORT void sl_mix_level(int t, int v)
{
    int lo, hi;
    if (t < 0 || t >= EN_NTRACK) return;
    knob_range(K_LVL | t, &lo, &hi);
    knob_set(K_LVL | t, lo + (v * (hi - lo) + 63) / 127);
    mark_cfg();
}
SL_EXPORT void sl_mix_mute(int t) { if (t >= 0 && t < EN_NTRACK) { slx_solo = 0; en_cfg.mute ^= (uint8_t)(1u << t); mark_cfg(); } }
SL_EXPORT void sl_mix_solo(int t)
{
    int p;
    if (t < 0 || t >= EN_NTRACK) return;
    slx_solo ^= 1u << t;
    for (p = 0; p < EN_NTRACK; p++) {
        uint32_t m = slx_solo && !((slx_solo >> p) & 1u);
        en_cfg.mute = (uint8_t)(m ? en_cfg.mute | 1u << p : en_cfg.mute & ~(1u << p));
    }
    mark_cfg();
}
/* Klang-Menü des SL MkIII: der Sound der gewählten Spur (Spur 1: das Drum-Kit), wie PRESETS in der Firmware.
 * Dieselbe Schnittstelle wie Felucca und Melodee: sl_eng_n, sl_eng_name, sl_eng_cur, sl_eng_set */
SL_EXPORT int sl_eng_n(void) { return proj.track == 0 ? EN_NKIT : EN_NSOUND; }
SL_EXPORT const char *sl_eng_name(int i)
{
    if (i < 0 || i >= sl_eng_n()) return "";
    return proj.track == 0 ? EN_KIT_NAME[i] : en_sound(i)->name;
}
SL_EXPORT int sl_eng_cur(void) { return proj.track == 0 ? sk_kit() : (int)snd_of(trk()); }
SL_EXPORT void sl_eng_set(int i) { if (i >= 0 && i < sl_eng_n() && i != sl_eng_cur()) set_sound(i - sl_eng_cur()); }
