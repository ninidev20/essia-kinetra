#!/usr/bin/env python3
# SPDX-License-Identifier: AGPL-3.0-or-later
"""Genera y verifica las hojas de locomoción para Kinetra. Ejecutar con --help para más datos."""
import argparse, hashlib, json, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image
from animacion import BASE, DIRECCIONES, ESTADOS, PIVOTE, Figura, LEER, ESPEJO

def exigir(ok, mensaje):
    if not ok:raise ValueError(mensaje)

def validar(actor,ciclos):
    rig=LEER(actor/'rig.json')
    fam=rig['familia']
    exigir(fam in ('bipedo','cuadrupedo'),f'{actor.name} requiere una familia válida')
    exigir(rig['escala']>0 and 0<rig['proyeccion']<=1 and rig.get('zancada',1)>0,'Escala, proyección o zancada fuera de rango')
    vistas=rig['vistas']
    for d in DIRECCIONES:
        if d not in vistas:
            exigir(d in ESPEJO and ESPEJO[d] in vistas,f'{actor.name} requiere la vista {d}')
            continue
        v=vistas[d]
        if fam=='bipedo':
            capas=['manga','mano',d+'-bota',d+'-cuerpo']
            exigir(len(v['plantas'])==len(v['hombros'])==2, f'{d} requiere dos hombros y dos plantas')
        else:
            exigir(len(v['patitas'])==4, f'{d} requiere cuatro patas')
            capas=[d+'-cabeza',d+'-tronco']+([d+'-cola'] if v.get('cola') else [])
            capas+=['mano-perfil','pie-perfil','mano-frente','pie-frente']
            for nom,pts in rig['articulaciones'].items():
                exigir(len(pts)==4 and all(p[1]<q[1] for p,q in zip(pts,pts[1:])),nom+' debe tener cuatro centros en orden vertical')
        for grupo,especiales in v.get('piezas',{}).items():
            exigir(grupo in (['manos','mangas','botas'] if fam=='bipedo' else ['patas']),f'Grupo de piezas incorrecto en {d}')
            exigir(len(especiales)==(2 if fam=='bipedo' else 4),f'Número de variantes de {grupo} incorrecto en {d}')
            capas += [name for name in especiales if name]
        for capa in capas:
            p=actor/(capa+'.png')
            exigir(p.is_file(),f'Falta la pieza {p}')
            with Image.open(p) as im:
                exigir(im.mode=='RGBA' and im.getbbox() and im.getchannel('A').getextrema()[0]==0,f'{p} debe ser un PNG RGBA recortado con transparencia')
    for est in ESTADOS:
        g=ciclos[est][fam]
        exigir(ciclos[est]['ms']>0,f'Cadencia errónea en {est}')
        if est=='quieto': continue
        for clave in ['x','z','cuerpo','giro']+(['flexion','brazo'] if fam=='bipedo' else []):
            exigir(len(g[clave])==8,f'{fam}/{est}/{clave} requiere ocho valores')
        exigir(g['paso']>0,'Paso no positivo')
        if fam=='cuadrupedo':exigir(len(g['fases'])==4,'Se esperan cuatro fases')
    return rig

def verificar_fila(nombre,fila,frames,n):
    """Comprueba el desplazamiento de cada contacto incluso entre los índices 7 y 0."""
    d,st=fila['direccion'],fila['estado']
    clave=f'{nombre}/{st}/{d}'
    firmas=set()
    error=0.
    margen=256
    cuenta=[]
    dif=[]
    for i,im in enumerate(frames):
        a=np.asarray(im)
        exigir(im.size==(256,256) and im.mode=='RGBA',clave+' tamaño o formato')
        firmas.add(hashlib.sha256(a.tobytes()).digest())
        box=im.getchannel('A').point(lambda x:255 if x>48 else 0).getbbox()
        exigir(box is not None,clave+' vacío')
        x,y,X,Y=box
        margen=min(margen,x,y,256-X,256-Y)
        exigir(margen>=2,clave+' silueta cortada')
        exigir(not (a[[0,-1],:,3].any() or a[:,[0,-1],3].any()),clave+' hay píxeles en el borde')
        dif.append(np.abs(np.asarray(frames[i-1],dtype=float)[:,:,3]-a[:,:,3]).mean())
        plantas=fila['fotogramas'][i]['plantas']
        prev=fila['fotogramas'][i-1]['plantas']
        exigir(len(plantas)==n,clave+' número de extremidades')
        cuenta.append(sum(p['apoyo'] for p in plantas.values()))
        for p,l in plantas.items():
            exigir(l['altura']>=0 and (l['altura']==0)==l['apoyo'],clave+' altura de contacto')
            if l['apoyo']:
                u,v=np.rint(l['xy']).astype(int)
                exigir(0<=u<256 and 0<=v<256,clave+' apoyo fuera del atlas')
                exigir(a[max(0,v-4):v+2,max(0,u-4):u+4,3].max()>=96,clave+' apoyo sin silueta cercana')
            if l['apoyo'] and prev[p]['apoyo']:
                e=np.linalg.norm(np.subtract(l['xy'],prev[p]['xy'])+fila['avance_px'])
                error=max(error,float(e))
    exigir(len(firmas)==8,clave+' fotogramas repetidos')
    exigir(error<.01,clave+' deslizamiento en los controles de apoyo')
    if st=='quieto': exigir(min(cuenta)==n,clave+' pies en reposo')
    else:
        if st=='caminar':exigir(min(cuenta)>=n//2,clave+' pierde apoyos')
        if st=='correr':exigir(0 in cuenta and max(cuenta)>0,clave+' requiere apoyo y vuelo')
        for p in plantas:
            seq=[f['plantas'][p]['apoyo'] for f in fila['fotogramas']]
            exigir(sum(a and not b for a,b in zip(seq,seq[1:]+seq[:1]))==1,clave+' apoyo cíclico de '+p)
    return {'ciclo':clave,'margen_px':margen,'apoyos':cuenta,'distintos':len(firmas),
            'error_control_apoyo_px':round(error,5),'cambio_alfa_bucle_sobre_media':round(float(dif[0]/np.mean(dif)),2)}

def exportar(actor,ciclos,salida,sueltos):
    rig=validar(actor,ciclos)
    familia=rig['familia']
    n=2 if familia=='bipedo' else 4
    out=salida/actor.name
    out.mkdir(parents=True,exist_ok=True)
    datos={'actor':actor.name,'familia':familia,'celda':[256,256],'pivote':PIVOTE,
           'orden':DIRECCIONES,'proyeccion':rig['proyeccion'],'animaciones':{}}
    pruebas=[]
    for est in ESTADOS:
        sheet=Image.new('RGBA',(2048,2048))
        for row,d in enumerate(DIRECCIONES):
            frames=[]
            etiquetas=[]
            for i in range(8):
                fig=Figura(actor,est,d,i,ciclos)
                im=fig.dibujar()
                frames.append(im)
                sheet.paste(im,(i*256,row*256))
                etiquetas.append(dict(rect=[i*256,row*256,256,256],plantas=fig.plantas,cadenas=fig.trazas()))
            vel=fig.avance*fig.g['paso']*fig.k*.5*rig.get('zancada',1)
            if fig.flip:vel[0]*=-1
            fila=dict(estado=est,direccion=d,fila=row,ms=ciclos[est]['ms'],avance_px=np.round(vel,6).tolist(),
                      imagen=est+'.png',base=fig.d,reflejo=fig.flip,fotogramas=etiquetas)
            pruebas.append(verificar_fila(actor.name,fila,frames,n))
            datos['animaciones'][est+'/'+d]=fila
            if sueltos:
                folder=out/'png'/est/d
                folder.mkdir(exist_ok=True,parents=True)
                for i,im in enumerate(frames):im.save(folder/f'{i:02}.png')
        sheet.save(out/(est+'.png'))
        print(f'{actor.name} · {est} · 8 direcciones y 64 fotogramas',flush=True)
    (out/'atlas.json').write_text(json.dumps(datos,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf8')
    return datos,pruebas

def main():
    p=argparse.ArgumentParser(description='Kinetra · atlas 2D de locomoción')
    p.add_argument('--actor',action='append',help='Nombre de una carpeta. Repetible. Por defecto se preparan todos los rig.json.')
    p.add_argument('--recursos',type=Path,default=BASE/'recursos')
    p.add_argument('--movimientos',type=Path,default=BASE/'movimientos.json')
    p.add_argument('--destino',type=Path,default=BASE/'salida')
    p.add_argument('--sueltos',action='store_true',help='Exportar también cada celda como PNG.')
    p.add_argument('--portatil',action='store_true',help='Incrustar las hojas en un visor HTML autónomo adicional.')
    opt=p.parse_args()
    ciclos=LEER(opt.movimientos)
    lista=sorted(r.parent for r in opt.recursos.glob('*/rig.json') if not opt.actor or r.parent.name in opt.actor)
    if opt.actor:
        faltan=set(opt.actor)-set(t.name for t in lista)
        if faltan:p.error('No se encontraron '+', '.join(sorted(faltan)))
    if not lista:p.error('Se requiere al menos una carpeta con rig.json')
    target=opt.destino
    target.mkdir(parents=True,exist_ok=True)
    registros=[]
    with (target/'datos.js').open('w',encoding='utf8') as archivo:
        archivo.write('window.KINETRA = [\n')
        for actor in lista:
            datos,tests=exportar(actor,ciclos,target,opt.sueltos)
            registros+=tests
            archivo.write(json.dumps(datos,ensure_ascii=True,separators=(',',':'))+',\n')
        archivo.write('];\n')
    if (BASE/'visor.plantilla').exists():
        shutil.copyfile(BASE/'visor.plantilla',target/'visor.html')
    report=dict(actores=len(lista),ciclos=len(registros),fotogramas=len(registros)*8,
        margen_minimo_px=min(r['margen_px'] for r in registros),
        error_maximo_control_apoyo_px=max(r['error_control_apoyo_px'] for r in registros),detalle=registros)
    (target/'comprobaciones.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
    if opt.portatil:
        from portatil import empaquetar
        empaquetar(target,target/'Kinetra-visor.html')
    print(f"{len(registros)} ciclos verificados · {len(registros)*8} fotogramas · {target}")

if __name__=='__main__':
    try:main()
    except (ValueError,KeyError,OSError) as exc:
        sys.exit(f'Error al exportar · {exc}')
