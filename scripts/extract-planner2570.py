# ใช้: python -I -X utf8 scripts/extract-planner2570.py <โฟลเดอร์ 3_โค้ด> src/lib/bazi/planner2570/content/planner-2570.json "Ver2"
# ได้ข้อความชุดใหม่แล้วรัน tests/planner2570.test.ts (ถ้าซินแสแก้ข้อความ ค่าอ้างอิงในเทสต์ต้องอัปเดตจากไฟล์ตัวอย่างผลของชุดนั้น)
# อ่านตารางข้อความจากไฟล์ .py ด้วย ast.literal_eval เท่านั้น (ไม่รันโค้ดของแพ็กเกจ)
import ast,json,sys,os
src,out,version=sys.argv[1:4]
def lits(f,names):
    t=ast.parse(open(os.path.join(src,f),encoding='utf8').read()); r={}
    for n in t.body:
        if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id in names:
            r[n.targets[0].id]=ast.literal_eval(n.value)
    assert set(r)==set(names),(f,set(names)-set(r)); return r
y=lits('lib6.py',['GRP','TP','A','X','EV','ORD','WHO','SELF','OPEN','END'])
m=lits('lib12.py',['A','X','EV','WHO','SELF','LEAK','RICH','STOP','FLOOD'])
t4=lits('text4.py',['MEAN','ROLE']); st=json.load(open(os.path.join(src,'stage12.json'),encoding='utf8'))
pair=lambda p:{'do':p[0],'dont':p[1]}
CS='เชี่ยงแซ หมกยก กวงตั่ว ลิ่มกัว ตี้อ๋วง ซวย แป่ ซี่ หมอ เจ๊าะ ทอ เอี้ยง'.split()
o={'version':version,'year':{'group':y['GRP'],'topics':{k:{g:pair(v) for g,v in d.items()} for k,d in y['A'].items()},'hit':y['X'],'hitEvent':y['EV'],'who':y['WHO'],'self':y['SELF'],'open':y['OPEN'],'end':y['END'],
 'role':{k:{'title':v[0],'effect':list(v[1:])} for k,v in t4['ROLE'].items()},'stageDo':[st['DO'][c] for c in CS],'stageDont':[st['DONT'][c] for c in CS]},
 'month':{'topics':{k:[pair(p) for p in v] for k,v in m['A'].items()},'hit':m['X'],'hitEvent':m['EV'],'who':m['WHO'],'self':m['SELF'],
 'leak':{str(k):{'heavy':v[0],'dont':v[1]} for k,v in m['LEAK'].items()},'rich':m['RICH'][0],'stop':m['STOP'],'flood':m['FLOOD']}}
assert [len(v) for v in m['A'].values()]==[12]*9
print(y['TP'],y['ORD']); json.dump(o,open(out,'w',encoding='utf8',newline='\n'),ensure_ascii=False,indent=1); print(os.path.getsize(out))
