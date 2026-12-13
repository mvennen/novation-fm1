/* SPDX-License-Identifier: GPL-3.0-only — Felucca/Melodee: die nächste Seite der Familie auf Knob 5-8 (musiktool) */
static int slx_next_page(void)
{
    const page_t *pg = cur_page();
    uint32_t i, n = NPAGES;
    if (ui.home) return -1;
    for (i = 1; i < n; i++) {
        uint32_t j = (ui.page + i) % n;
        if (PAGES[j].fam == pg->fam && page_visible(j)) return j == ui.page ? -1 : (int)j;
    }
    return -1;
}
static void slx_fill_next(void)
{
    int np = slx_next_page();
    uint32_t c;
    for (c = 0; c < 4u; c++) {
        int16_t *vp = 0;
        const param_desc_t *d = np >= 0 ? page_desc(&PAGES[np], c, &vp) : 0;
        char val[16]; const char *unit = "";
        if (!d || !vp || !d->label || d->label[0] == '-' || d->max == d->min) { slc_col(4u + c, "", "", "", -1); continue; }
        val[0] = 0;
        param_format(d, *vp, val, &unit);
        slc_col(4u + c, d->label, val, unit ? unit : "", RATIO(d, *vp));
    }
}
static int slx_knob2(uint32_t slot, int32_t steps)
{
    int np = slx_next_page();
    int16_t *vp = 0;
    const param_desc_t *d;
    uint32_t keep;
    if (np < 0 || slot > 3u) return 0;
    d = page_desc(&PAGES[np], slot, &vp);
    if (!d || !vp || d->max == d->min || !d->label || d->label[0] == '-') return 0;
    keep = ui.page;                      /* die Firmware dreht selbst: kurz auf der nächsten Seite */
    ui.page = (__typeof__(ui.page))np;
    edit_param(slot, steps);
    ui.page = (__typeof__(ui.page))keep;
    ui.force = 1;
    return 1;
}
/* Snapshot des ganzen Projekts für den Song-Speicher des SL (musiktool) */
static int slx_snap(void) { project_capture(&proj_scratch); return (int)sizeof proj_scratch; }
static int slx_restore(void)
{
    if (proj_scratch.magic != PROJ_MAGIC || proj_scratch.size != sizeof proj_scratch) return 1;
    return project_restore_runtime(&proj_scratch);
}
