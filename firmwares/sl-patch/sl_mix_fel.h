/* SPDX-License-Identifier: GPL-3.0-only — Felucca/Melodee: Mixer und Spurwahl fürs SL MkIII (musiktool).
 * Gleiche Schnittstelle in allen Firmwares: sl_ntracks, sl_track_set, sl_mix_get (Pegel 0..127 | Mute << 8 | Solo << 9),
 * sl_mix_level (0..127), sl_mix_mute, sl_mix_solo (umschalten). */
/* Solo ist in beiden Firmwares nur gedrückt gehalten (GLO-Layer): hier wie bei X0X und LCD-4 mit den Mutes nachgebildet */
static uint32_t slx_solo;
static uint32_t slx_ntrk(void);
EXPORT_SL(sl_ntracks) int sl_ntracks(void) { return (int)slx_ntrk(); }
EXPORT_SL(sl_track_set) void sl_track_set(int t) { if (t >= 0 && (uint32_t)t < slx_ntrk()) track_select((uint32_t)t); }
EXPORT_SL(sl_mix_get) int sl_mix_get(int t)
{
    if (t < 0 || (uint32_t)t >= slx_ntrk()) return -1;
    return (trk[t].p[P_LEVEL] & 127) | (trk[t].p[P_MUTE] ? 256 : 0) | ((slx_solo >> t) & 1u ? 512 : 0);
}
EXPORT_SL(sl_mix_level) void sl_mix_level(int t, int v)
{
    if (t < 0 || (uint32_t)t >= slx_ntrk()) return;
    trk[t].p[P_LEVEL] = (int16_t)(v < 0 ? 0 : v > 127 ? 127 : v);
    ui.force = 1;
}
EXPORT_SL(sl_mix_mute) void sl_mix_mute(int t)
{
    if (t < 0 || (uint32_t)t >= slx_ntrk()) return;
    slx_solo = 0;
    trk[t].p[P_MUTE] = (int16_t)!trk[t].p[P_MUTE];
    ui.force = 1;
}
EXPORT_SL(sl_mix_solo) void sl_mix_solo(int t)
{
    if (t < 0 || (uint32_t)t >= slx_ntrk()) return;
    uint32_t p;
    slx_solo ^= 1u << t;
    for (p = 0; p < slx_ntrk(); p++) trk[p].p[P_MUTE] = (int16_t)(slx_solo && !((slx_solo >> p) & 1u));
    ui.force = 1;
}
