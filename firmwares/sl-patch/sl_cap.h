/* SPDX-License-Identifier: GPL-3.0-only — musiktool: die Reglernamen fürs SL MkIII mitschreiben */
static char slc_lab[8][16], slc_val[8][16], slc_unit[8][8], slc_title[32];
static int slc_ratio[8];
static unsigned char slc_buf[32 + 8 * 44];
static void slc_s(char *d, const char *s, int n) { int i = 0; if (s) for (; i < n - 1 && s[i]; i++) d[i] = s[i]; d[i] = 0; }
static void slc_col(unsigned c, const char *l, const char *v, const char *u, int r)
{ if (c > 7u) return; slc_s(slc_lab[c], l, 16); slc_s(slc_val[c], v, 16); slc_s(slc_unit[c], u, 8); slc_ratio[c] = r; }
static unsigned char *slc_pack(void)
{
    int c, j;
    for (j = 0; j < 32; j++) slc_buf[j] = (unsigned char)slc_title[j];
    for (c = 0; c < 8; c++) {
        unsigned char *p = slc_buf + 32 + c * 44;
        for (j = 0; j < 16; j++) { p[j] = (unsigned char)slc_lab[c][j]; p[16 + j] = (unsigned char)slc_val[c][j]; }
        for (j = 0; j < 8; j++) p[32 + j] = (unsigned char)slc_unit[c][j];
        p[40] = (unsigned char)slc_ratio[c]; p[41] = (unsigned char)(slc_ratio[c] >> 8);
        p[42] = (unsigned char)(slc_ratio[c] >> 16); p[43] = (unsigned char)(slc_ratio[c] >> 24);
    }
    return slc_buf;
}
