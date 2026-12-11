import json, os
from PIL import Image
SRC='/tmp/jrzip'; REPO='/home/user/worldle'
OUT=REPO+'/public/logo-quiz/one-piece/logos'; os.makedirs(OUT,exist_ok=True)
# id, file, name, difficulty, aliases
crews=[
("chapeau-de-paille","straw-hat-pirates-portrait","Chapeau de Paille","Très facile",["Mugiwara","Équipage du Chapeau de Paille"]),
("barbe-blanche","whitebeard-pirates-portrait","Barbe Blanche","Très facile",["Whitebeard"]),
("roger","roger-pirates-jolly-roger","Roger","Facile",[]),
("barbe-noire","blackbeard-pirates-jolly-roger","Barbe Noire","Facile",["Blackbeard"]),
("roux","red-hair-pirates-jolly-roger","Roux","Facile",["Le Roux"]),
("big-mom","big-mom-pirates-portrait","Big Mom","Facile",[]),
("cent-betes","beasts-pirates-portrait","Cent Bêtes","Facile",[]),
("heart","heart-pirates-jolly-roger","Heart","Facile",[]),
("baggy","buggy-pirates-jolly-roger","Baggy","Facile",["Buggy"]),
("kid","kid-pirates-portrait","Kid","Moyen",[]),
("don-quichotte","donquixote-pirates-jolly-roger","Don Quichotte","Moyen",["Donquixote"]),
("arlong","arlong-pirates-jolly-roger","Arlong","Moyen",[]),
("krieg","krieg-pirates-jolly-roger","Krieg","Moyen",[]),
("chat-noir","black-cat-pirates-jolly-roger","Chat Noir","Moyen",[]),
("spade","spade-pirates-jolly-roger","Spade","Moyen",[]),
("pirates-du-soleil","sun-pirates-jolly-roger","Pirates du Soleil","Moyen",[]),
("kuja","kuja-pirates-portrait","Kuja","Moyen",[]),
("alvida","alvida-pirates-jolly-roger","Alvida","Difficile",[]),
("rocks","rocks-pirates-jolly-roger","Rocks","Difficile",[]),
("hommes-poissons","new-fish-man-pirates-jolly-roger","Hommes-Poissons","Difficile",["Hommes Poissons"]),
("foxy","foxy-pirates-current-jolly-roger","Foxy","Difficile",[]),
("bellamy","bellamy-pirates-jolly-roger","Bellamy","Difficile",[]),
("usopp","usopp-pirates-jolly-roger","Usopp","Difficile",[]),
("moines-depraves","fallen-monk-pirates-jolly-roger","Moines Dépravés","Difficile",[]),
("fire-tank","fire-tank-pirates-portrait","Fire Tank","Difficile",[]),
("on-air","on-air-pirates-portrait","On Air","Difficile",[]),
("hawkins","hawkins-pirates-portrait","Hawkins","Difficile",[]),
("drake","drake-pirates-portrait","Drake","Difficile",[]),
("bonney","bonney-pirates-jolly-roger","Bonney","Difficile",[]),
("cavendish","beautiful-pirates-jolly-roger","Cavendish","Difficile",[]),
("barto-club","barto-club-jolly-roger","Barto Club","Difficile",[]),
("tontatta","tontatta-pirates-jolly-roger","Tontatta","Difficile",[]),
("yonta-maria","yonta-maria-grand-fleet-portrait","Yonta Maria","Difficile",[]),
("rumbar","rumbar-pirates-jolly-roger","Rumbar","Difficile",[]),
("cuisiniers","cook-pirates-jolly-roger","Cuisiniers","Impossible",[]),
("macro","macro-pirates-portrait","Macro","Impossible",[]),
("geants","giant-warrior-pirates-jolly-roger","Géants","Impossible",[]),
("nouveaux-geants","new-giant-warrior-pirates-portrait","Nouveaux Géants","Impossible",[]),
("barbe-brune","brownbeard-pirates-jolly-roger","Barbe Brune","Impossible",[]),
("squard","maelstrom-spider-pirates-jolly-roger","Squard","Impossible",[]),
("takotopus","takotopus-pirates-jolly-roger","Takotopus","Impossible",[]),
("masira","masira-pirates-jolly-roger","Masira","Impossible",[]),
("shoujou","shoujou-pirates-jolly-roger","Shoujou","Impossible",[]),
("saruyama","saruyama-alliances-jolly-roger","Saruyama","Impossible",[]),
("bliking","bliking-pirates-jolly-roger","Bliking","Impossible",[]),
]
orgs=[
("cross-guild","cross-guild-portrait","Cross Guild","Moyen",[]),
("baroque-works","baroque-works-infobox","Baroque Works","Moyen",[]),
("royaume-des-cerisiers","sakura-kingdom-infobox","Royaume des Cerisiers","Moyen",["Royaume de Sakura"]),
("germa","germa-jolly-roger","Germa","Difficile",["Germa 66"]),
("rosy-life-riders","rosy-life-riders-infobox","Rosy Life Riders","Impossible",[]),
]
CROP={"spade":(150,20,716,340),"yonta-maria":(0,0,284,200)}
def conv(e):
    id_,f=e[0],e[1]
    im=Image.open(f'{SRC}/{f}.webp').convert('RGB')
    if id_ in CROP: im=im.crop(CROP[id_])
    im.thumbnail((512,512),Image.LANCZOS)
    im.save(f'{OUT}/{id_}.webp','WEBP',quality=88,method=6)
def entry(e):
    d={"id":e[0],"name":e[2]}
    if e[4]: d["aliases"]=e[4]
    d["difficulty"]=e[3]; return d
for e in crews+orgs: conv(e)
pack={"id":"one-piece","name":"One Piece","description":"Jolly Roger des équipages pirates","kind":"universe",
 "relatedUniverseId":["one-piece-manga","one-piece-anime"],"decoyLetterCount":8,
 "tabs":[{"id":"equipages","name":"Équipages","sections":["equipages"]},
         {"id":"autres","name":"Autres drapeaux","sections":["organisations"]}],
 "sections":[{"id":"equipages","name":"Équipages pirates","logos":[entry(e) for e in crews]},
             {"id":"organisations","name":"Autres drapeaux","logos":[entry(e) for e in orgs]}]}
lines=json.dumps(pack,ensure_ascii=False,indent=2)
# compact logos one per line like other packs
import re
out=json.dumps({k:v for k,v in pack.items() if k!='sections'},ensure_ascii=False,indent=2)[:-2]
sec=[]
for s in pack['sections']:
    ls=',\n'.join('        '+json.dumps(l,ensure_ascii=False).replace('", "','", "') for l in s['logos'])
    sec.append(f'    {{\n      "id": "{s["id"]}",\n      "name": "{s["name"]}",\n      "logos": [\n{ls}\n      ]\n    }}')
txt=out+',\n  "sections": [\n'+',\n'.join(sec)+'\n  ]\n}\n'
json.loads(txt)
open(REPO+'/data/logo-quiz/one-piece.json','w').write(txt)
print(len(crews)+len(orgs))
