# SPDX-License-Identifier: AGPL-3.0-or-later
"""Prueba independiente de estructura e identidad de celdas. Puede usarse en CI."""
import argparse
import json
from pathlib import Path
from PIL import Image
import numpy as np
from animacion import BASE, DIRECCIONES, ESTADOS, LEER, PIVOTE
from generar import verificar_fila, exigir

def revisar(root, sueltos):
    datos = (root/'datos.js').read_text(encoding='utf8')
    actores = [json.loads(line[:-1]) for line in datos.splitlines() if line.startswith('{') and line.endswith(',')]
    exigir(actores,'datos.js vacío')
    for obj in actores:
        name = obj['actor']
        folder = root/name
        exigir(obj == LEER(folder/'atlas.json'),name+' metadatos incoherentes')
        exigir(obj['pivote'] == list(PIVOTE),name+' pivote')
        exigir(obj['orden'] == list(DIRECCIONES),name+' orden')
        exigir(len(obj['animaciones']) == 24,name+' cobertura')
        n = 2 if obj['familia']=='bipedo' else 4
        for st in ESTADOS:
            path = folder/(st+'.png')
            with Image.open(path) as sheet:
                exigir(sheet.size==(2048,2048) and sheet.mode=='RGBA',str(path))
                for j,d in enumerate(DIRECCIONES):
                    key = st+'/'+d
                    desc = obj['animaciones'][key]
                    exigir(desc['fila']==j and len(desc['fotogramas'])==8,key+' datos de fila')
                    frames = []
                    for i,ref in enumerate(desc['fotogramas']):
                        x,y = 256*i,256*j
                        exigir(ref['rect']==[x,y,256,256],key+' índice de celda')
                        frame = sheet.crop((x,y,x+256,y+256))
                        if sueltos:
                            individual = folder/'png'/st/d/f'{i:02}.png'
                            with Image.open(individual) as png:
                                exigir(np.array_equal(np.asarray(frame),np.asarray(png)),str(individual))
                        frames.append(frame)
                    verificar_fila(name,desc,frames,n)
        print(name,'· 24 ciclos comprobados · 192 celdas')
    print('Comprobación terminada.')

if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--destino',type=Path,default=BASE/'salida')
    cli.add_argument('--sueltos',action='store_true',help='Comparar píxel a píxel con cada PNG individual.')
    options=cli.parse_args()
    revisar(options.destino,options.sueltos)
