# SPDX-License-Identifier: AGPL-3.0-or-later
"""Empaqueta el visor de salida con sus hojas PNG para compartirlo como un solo HTML."""
from pathlib import Path
import base64,json,argparse
from animacion import BASE

def empaquetar(origen,destino):
    modelo=(origen/'visor.html').read_text(encoding='utf8')
    js=(origen/'datos.js').read_text(encoding='utf8')
    imagenes={}
    for p in origen.glob('*/*.png'):
        imagenes[p.relative_to(origen).as_posix()]='data:image/png;base64,'+base64.b64encode(p.read_bytes()).decode('ascii')
    js+='\nwindow.IMAGENES='+json.dumps(imagenes,separators=(',',':'))+';'
    js=js.replace('<',r'\u003c')
    destino.write_text(modelo.replace('<script src="datos.js"></script>','<script>'+js+'</script>'),encoding='utf8')
    print(destino)
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--origen',type=Path,default=BASE/'salida')
    p.add_argument('--destino',type=Path,default=BASE/'Kinetra-visor.html')
    opt=p.parse_args()
    empaquetar(opt.origen,opt.destino)
