/* SPDX-License-Identifier: GPL-3.0-only — Felucca/Melodee: Engine der gewählten Spur fürs Klang-Menü des SL MkIII (musiktool).
 * Gleiche Schnittstelle wie LCD-4: sl_eng_n (wählbare Engines), sl_eng_name(i), sl_eng_cur (Platz der Engine der
 * gewählten Spur), sl_eng_set(i) (wie das ENG-Rädchen im PRESETS-Browser der Firmware). Reihenfolge: ENGINE_ORDER. */
EXPORT_SL(sl_eng_n) int sl_eng_n(void) { return (int)NENG_SHOWN; }
EXPORT_SL(sl_eng_name) const char *sl_eng_name(int i) { return i >= 0 && i < (int)NENG_SHOWN ? ENGINES[eng_vis((uint32_t)i)]->name : ""; }
EXPORT_SL(sl_eng_cur) int sl_eng_cur(void) { return (int)eng_rank(TSEL->eng_req); }
EXPORT_SL(sl_eng_set) void sl_eng_set(int i)
{
    if (i < 0 || i >= (int)NENG_SHOWN || (uint32_t)i == eng_rank(TSEL->eng_req)) return;
    select_engine(eng_vis((uint32_t)i));
}
