import sys,re
p,lab,val,unit=sys.argv[1:5]
s=open(p).read()
def ins(sig, line):
    global s
    i=s.index(sig); j=s.index("{\n",i)+2
    s=s[:j]+"    "+line+"\n"+s[j:]
ins("static void draw_column(uint32_t c,", f"if (c < 4u) slc_col(c, {lab}, {val}, {unit}, ratio);")
ins("static void draw_act_column(uint32_t c,", "if (c < 4u) slc_col(c, label, \"\", \"\", -1);")
open(p,'w').write(s)
