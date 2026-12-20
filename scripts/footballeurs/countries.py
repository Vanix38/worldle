import json,re
CN={'Q38':'Italie','Q172579':'Italie','Q29':'Espagne','Q183':'Allemagne','Q713750':'Allemagne','Q142':'France','Q235':'France','Q155':'Brésil','Q30':'États-Unis','Q45':'Portugal','Q55':'Pays-Bas','Q414':'Argentine','Q43':'Turquie','Q851':'Arabie saoudite','Q739':'Colombie','Q846':'Qatar','Q96':'Mexique','Q17':'Japon','Q31':'Belgique','Q148':'Chine','Q159':'Russie','Q224':'Croatie','Q40':'Autriche','Q34':'Suède','Q212':'Ukraine','Q878':'Émirats arabes unis','Q77':'Uruguay','Q213':'Tchéquie','Q33946':'Tchéquie','Q39':'Suisse','Q35':'Danemark','Q408':'Australie','Q794':'Iran','Q403':'Serbie','Q838261':'Serbie','Q16':'Canada','Q298':'Chili','Q219':'Bulgarie','Q20':'Norvège','Q218':'Roumanie','Q79':'Égypte','Q36':'Pologne','Q41':'Grèce','Q27':'Irlande','Q252':'Indonésie','Q1009':'Cameroun','Q1014':'Libéria','Q1028':'Maroc','Q230':'Géorgie','Q225':'Bosnie-Herzégovine','Q28':'Hongrie','Q229':'Chypre','Q1008':"Côte d'Ivoire",'Q262':'Algérie','Q117':'Ghana','Q884':'Corée du Sud','Q232':'Kazakhstan','Q265':'Ouzbékistan','Q916':'Angola','Q1029':'Mozambique','Q1049':'Soudan','Q258':'Afrique du Sud','Q8646':'Hong Kong','Q717':'Venezuela','Q736':'Équateur','Q833':'Malaisie','Q1033':'Nigeria','Q227':'Azerbaïdjan','Q962':'Bénin','Q733':'Paraguay','Q945':'Togo','Q215':'Slovénie','Q1006':'Guinée','Q214':'Slovaquie','Q800':'Costa Rica','Q21':'Angleterre','Q22':'Écosse','Q25':'Pays de Galles','Q842':'Oman','Q398':'Bahreïn','Q817':'Koweït','Q810':'Jordanie','Q801':'Israël'}
SCOT=re.compile(r'Celtic|Rangers|Aberdeen|Heart of|Hibernian|Dundee|Motherwell|Kilmarnock|Queen|St\.? Mirren|Livingston|Partick',re.I)
def isnat(c): return bool(re.match(r"^(é|e)quipe |.*national|.*olympi|^sélection|.*\bXI\b",c.get('n') or '',re.I)) or 'Q6256' in c.get('i',[])
def country(c):
  out=[]
  for x in c.get('c',[]):
    if x=='Q145': out.append('Écosse' if SCOT.search(c.get('n') or '') else 'Angleterre')
    elif x=='Q15180': out.append('Ukraine' if re.search('Ki(e|y)v',c.get('n') or '') else 'Russie')
    elif x in CN: out.append(CN[x])
    else: out.append('?'+x)
  return out[:1]
def stints(p,C):
  for s in p['teams']:
    c=C.get(s['t'])
    if not c or isnat(c): continue
    m=s.get('m'); m=None if m is None else int(float(m))
    yield s,c,country(c),m
