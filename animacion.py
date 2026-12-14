# SPDX-License-Identifier: AGPL-3.0-or-later
"""Composición 2D por capas. Coordenadas del arte en píxeles, giros horarios en grados."""
from pathlib import Path
from functools import lru_cache
import math,json
import numpy as np
from PIL import Image,ImageDraw,ImageOps

BASE=Path(__file__).resolve().parent
DIRECCIONES=('N','NE','E','SE','S','SW','W','NW')
ESTADOS=('quieto','caminar','correr')
ESPEJO={'SW':'SE','W':'E','NW':'NE'}
PIVOTE=(128,214)
LEER=lambda p: json.loads(Path(p).read_text(encoding='utf-8'))
def rot(deg):
    r=math.radians(deg)
    c,s=math.cos(r),math.sin(r)
    return np.array([[c,-s],[s,c]])
def v(p):
    return np.array(p,dtype=float)
def polar(i):
    return math.sin(i*math.pi/4)
def coord(p):
    return tuple(int(round(x)) for x in p)
@lru_cache(512)
def leer_png(archivo):
    with Image.open(archivo) as im:
        return im.convert('RGBA')
def blanco():
    return Image.new('RGBA',(512,512))
def componer(out,im,ancla,centro,ang=0,sx=1,sy=1,tono=1):
    """Transformación inversa en el rectángulo ocupado por una única pieza."""
    if isinstance(im,Path):
        im=leer_png(im)
    box=im.getbbox()
    if not box: return
    x,y,X,Y=box
    m=rot(ang)@np.diag([sx,sy])
    xy=(np.array([[x,y],[X,y],[x,Y],[X,Y]])-ancla)@m.T+centro
    izq=np.maximum(np.floor(xy.min(0)-2).astype(int),0)
    der=np.minimum(np.ceil(xy.max(0)+2).astype(int),out.size)
    if (izq>=der).any(): return
    inv=np.linalg.inv(m)
    tr=np.column_stack([inv,ancla+inv@(izq-centro)])
    a=im.transform(tuple(der-izq),Image.Transform.AFFINE,tuple(tr.ravel()),Image.Resampling.BICUBIC)
    if tono!=1:
        a=a.point([round(min(i*tono,255)) for i in range(256)]*3+list(range(256)))
    out.alpha_composite(a,tuple(izq))

class Figura:
    def __init__(self, carpeta, estado, direccion, i, ciclos=None):
        self.dir=Path(carpeta)
        self.rig=LEER(self.dir/'rig.json')
        self.tipo=self.rig['familia']
        # Con una vista occidental propia se conserva su dibujo sin inversión.
        self.flip=direccion in ESPEJO and direccion not in self.rig['vistas']
        self.d=ESPEJO[direccion] if self.flip else direccion
        self.dir_real=direccion
        self.a=self.rig['vistas'][self.d]
        self.g=(ciclos or LEER(BASE/'movimientos.json'))[estado][self.tipo]
        self.i=i
        self.estado=estado
        self.idle=estado=='quieto'
        self.run=estado=='correr'
        self.k=2*self.rig['escala']*self.a.get('escala',1)
        self.org=v(self.a['origen'])
        self.pivot=v(PIVOTE)*2
        self.out=blanco()
        theta=DIRECCIONES.index(self.d)*math.pi/4
        self.dx=round(math.sin(theta),6)
        self.dy=round(-math.cos(theta),6)
        self.avance=v([self.dx,self.dy*self.rig['proyeccion']])
        self.plantas={}
        self.controles=[]
    def xy(self,p):
        return self.pivot+(v(p)-self.org)*self.k
    def pieza(self,k,o,p,ang=0,sx=1,sy=1,tono=1):
        name=self.dir/(k+'.png') if isinstance(k,str) else k
        componer(self.out,name,v(o),self.xy(p),ang,self.k*sx,self.k*sy,tono)
    def textura(self,grupo,indice,predeterminada):
        opciones=self.a.get('piezas',{}).get(grupo)
        return (opciones[indice] if opciones else None) or predeterminada
    def dato(self,key,f,default=0):
        return default if self.idle else self.g[key][f%8]
    def pie(self,nombre,base,f):
        f%=8
        x=self.dato('x',f)*self.g['paso']*self.rig.get('zancada',1)
        z=self.dato('z',f)
        punto=v(base)+x*self.avance-[0,z]
        px=self.xy(punto)*.5
        if self.flip: px[0]=256-px[0]
        self.plantas[nombre]={'xy':np.round(px,3).tolist(),'apoyo':bool(self.idle or f<self.g['apoyos']),'altura':round(z*self.k/2,2)}
        return punto
    def trazas(self):
        result=[]
        for ps,color in self.controles:
            pts=[self.xy(p)*.5 for p in ps]
            if self.flip:
                for p in pts: p[0]=256-p[0]
            result.append(dict(color=color,puntos=np.round(pts,2).tolist()))
        return result

    def dibujar(self,controles=False):
        if self.tipo=='bipedo':
            self.humano()
        elif self.tipo=='cuadrupedo':
            self.bestia()
        else:
            raise ValueError('Familia desconocida '+str(self.tipo))
        if controles:
            dr=ImageDraw.Draw(self.out)
            for ps,color in self.controles:
                xy=[coord(self.xy(p)) for p in ps]
                dr.line(xy,'#101628',9,joint='curve')
                dr.line(xy,color,4,joint='curve')
                for x,y in xy: dr.ellipse((x-6,y-6,x+6,y+6),fill=color,outline='#101628',width=2)
        if self.flip: self.out=ImageOps.mirror(self.out)
        final=self.out.resize((256,256),Image.Resampling.LANCZOS)
        a=np.asarray(final).copy()
        a[a[:,:,3]<7]=0
        return Image.fromarray(a)
    def pantalon(self,pts,radio,lejano):
        p=[self.xy(x) for x in pts]
        dr=ImageDraw.Draw(self.out)
        for delta,c in [(3,'tinta'),(-1,'sombra' if lejano else 'pantalon')]:
            r=(radio+delta)*self.k
            dr.line([coord(x) for x in p],self.rig[c],round(2*r),joint='curve')
            for x,y in p: dr.ellipse((x-r,y-r,x+r,y+r),self.rig[c])
    def humano(self):
        a,i,r=self.a,self.i,self.rig
        side,depth=self.dx,self.dy
        # El cuerpo sube y baja alrededor de la cintura. El origen del atlas es fijo.
        bob=self.dato('cuerpo',i,2.5*polar(i))
        sway=1.6*polar(i+1) if self.idle else (4 if self.run else 5)*polar(i-1)
        delta=v([-depth*sway,bob])
        ang=self.g.get('inclinacion',0)*side+depth*polar(i-1)*(1 if self.idle else 2)
        mid=v(a['cintura'])
        def cuerpo(pt):return mid+delta+rot(ang)@(v(pt)-mid)
        legs=[]; arms=[]
        for j in (0,1):
            # J=0 es el lado derecho anatómico en las cinco vistas maestras.
            f=(i+4*(j+int(self.flip)))%8 if not self.idle else 0
            lateral=(-1)**j
            cerca=lateral*side>0
            opuesto=lateral*side<0
            pie=self.pie('derecha' if (j==0)!=self.flip else 'izquierda',a['plantas'][j],f)
            tobillo=v(a['suela'])
            sc=(.93 if opuesto else 1)
            flip=-1 if (side==0 and lateral*depth<0) else 1
            # En el plano frontal la bota del lado derecho de la imagen se refleja.
            ga=side*self.dato('giro',f)
            cania=pie+rot(ga)@((v(a['cania'])-tobillo)*[flip*sc,sc])
            pelvis=cuerpo(v([a['plantas'][j][0],r['cadera_y']])+[2*lateral*depth,0])
            rodilla=pelvis*.48+cania*.52
            rodilla+=self.avance*(self.dato('z',f)*.66+(6 if not self.idle else 0))
            self.controles.append(([pelvis,rodilla,cania,pie],['#ff9f47','#51f2e0'][j]))
            legs.append((pie[1]+self.dato('z',f),[pelvis,rodilla,cania],pie,ga,sc,flip,opuesto,j))
            raiz=cuerpo(a['hombros'][j])
            g=math.radians(self.dato('brazo',f,-2+1.8*polar(i+4*j+2)))
            h=g-math.radians(self.dato('flexion',f,4))
            # Proyección del húmero y antebrazo según el rumbo. Flexión al correr.
            def seg(t,L,out):
                s=math.sin(t); c=math.cos(t)
                return v([-side*s*L-depth*lateral*out,L*(c-depth*s*.37)])
            upper=seg(g,r['brazo'],12)
            lower=seg(h,r['antebrazo'],7 if self.idle else 2)
            if self.run and depth!=0:
                lower[0]+=lateral*depth*(12 if math.sin(h)<0 else -2)
            if abs(depth)>.2:
                upper[1]=max(21,upper[1])
                lower[1]=max(10 if depth<0 else 16,lower[1])
            if side==0:
                # De frente, el puño se aproxima al esternón. De espaldas se oculta.
                swing=math.sin(g)
                upper[0]=-depth*lateral*(13+5*swing)
                if self.run:
                    upper[1]=39-4*abs(swing)-5*swing*depth
                    lower[1]=20+depth*17*swing
                    lower[0]=depth*lateral*((17-24*swing) if depth>0 else (7-14*swing))
                else:
                    upper[1]=41-3*abs(swing)-13*swing*depth
                    lower[1]=39+17*swing*depth
                    lower[0]=depth*lateral*(2-22*swing)
                if self.idle:
                    lower=v([-lateral*depth*6,43])
            if side==0:
                upper*=r['brazo']/44
                lower*=r['antebrazo']/47
            codo=raiz+upper
            mano=codo+lower
            self.controles.append(([raiz,codo,mano],['#ff9f47','#51f2e0'][j]))
            frente=(cerca or (side==0 and depth>0))
            arms.append((frente,raiz,codo,mano,.92 if opuesto else 1,lateral,opuesto))
        def brazo(data):
            frente,raiz,codo,mano,sk,lat,lejos=data
            def orientar(o,t):
                u=t-o
                return -math.degrees(math.atan2(u[0],u[1])),np.linalg.norm(u)
            ag,l=orientar(raiz,codo); ah,h=orientar(codo,mano)
            # La mano entra bajo el puño para evitar grietas en el codo.
            flip=-1 if (side==0 and lat*depth>0) else 1
            tono=.86 if lejos else 1
            def puno():
                self.pieza(self.textura('manos',int(lat<0),'mano'),r['mano'],codo,ah,sk*flip,sk*min(1.05,max(.65,h/r['antebrazo'])),tono)
            sobre=side==0 and depth>0 and self.run and abs(ah)>38
            if not sobre: puno()
            off=v(r['codo'])-v(r['manga'])
            self.pieza(self.textura('mangas',int(lat<0),'manga'),r['manga'],raiz,ag+math.degrees(math.atan2(off[0],off[1]))*flip,sk*flip,max(.77,min(1.14,l/np.linalg.norm(off))),tono)
            if sobre: puno()
        for data in sorted(legs,key=lambda item:item[0]):
            _,ps,pie,ga,sc,flip,opuesto,j=data
            self.pantalon(ps,r['radio']*sc,opuesto)
            self.pieza(self.textura('botas',j,self.d+'-bota'),a['suela'],pie,ga,sc*flip,sc,.85 if opuesto else 1)
        for arm in arms:
            if not arm[0]: brazo(arm)
        self.pieza(self.d+'-cuerpo',a['cintura'],mid+delta,ang)
        for arm in arms:
            if arm[0]: brazo(arm)

    def pata(self,k,base,dest,angle,scale,tono):
        """Campo inverso por tramos entre hombro/cadera, articulación media, distal y pie.

        La planta es rígida. La influencia de la rotación entra gradualmente al
        acercarse a los dedos. El muestreo se hace con alfa premultiplicado.
        """
        src=v(base)
        dest=v(dest)
        x0,y0=np.floor(dest.min(axis=0)-[44,16])
        x1,y1=np.ceil(dest.max(axis=0)+[44,32])
        Y,X=np.mgrid[y0:y1,x0:x1]
        def inter(t,xx,yy):
            return np.interp(t,xx,yy)
        z=dest[:,1]
        # Canales auxiliares fuera del segmento para que no se estiren los bordes.
        knots=np.r_[z[0]-36*scale,z,z[-1]+32*scale]
        sy=np.r_[src[0,1]-36,src[:,1],src[-1,1]+32]
        y=inter(Y,knots,sy)
        offset=src[:,0]-dest[:,0]/scale
        x=X/scale+inter(Y,z,offset)
        dx=X-dest[-1,0];dy=Y-dest[-1,1]
        ca,sa=rot(angle)[0]
        px=(dx*ca-dy*sa)/scale
        py=(dx*sa+dy*ca)/scale
        u=np.clip((dy/scale+16)/16,0,1)
        u=u*u*(3-2*u)
        x=(1-u)*x+u*(px+src[-1,0])
        y=(1-u)*y+u*(py+src[-1,1])
        data=rgba_pre(self.dir/(k+'.png'))
        x=np.clip(x,0,data.shape[1]-1.001);y=np.clip(y,0,data.shape[0]-1.001)
        ix=x.astype(int);iy=y.astype(int)
        s=(x-ix)[...,None];t=(y-iy)[...,None]
        pix=((1-s)*data[iy,ix]+s*data[iy,ix+1])*(1-t)+((1-s)*data[iy+1,ix]+s*data[iy+1,ix+1])*t
        pix[:,:,:3]*=tono*255/np.maximum(1,pix[:,:,3:4])
        # La planta de apoyo no puede atravesar la línea de contacto.
        pix[Y>dest[-1,1]+self.rig['centro_pata']*scale+1]=0
        im=Image.fromarray(np.uint8(np.clip(pix+.5,0,255)))
        self.pieza(im,(0,0),[x0,y0])

    def bestia(self):
        r,i,a=self.rig,self.i,self.a
        front=abs(self.dx)<.001
        # Pulso del tronco y transferencia de peso. El trote tiene dos fases de vuelo.
        shoulder=self.dato('cuerpo',i,2.2*polar(i))
        hip=(self.dato('cuerpo',i+2,1.35*polar(i-1)) if not self.run else shoulder*.90)
        swing=self.dy*polar(i-1)*(1.1 if self.idle else 3)
        delta=v([swing,(hip+shoulder)/2])
        limbs=[]
        for j,(rx,ry,px,py,sc) in enumerate(a['patitas']):
            fore=j%2==0
            far=((j>=2)==(self.dx>0)) if not front else (fore!=bool(self.dy>0))
            f=(i+(0 if self.idle else self.g['fases'][j])+4*int(self.flip))%8
            k=('mano' if fore else 'pie')+('-frente' if front else '-perfil')
            k=self.textura('patas',j,k)
            src=r['articulaciones'][k]
            tipo=('delantera' if fore else 'trasera')+('_derecha' if (j<2)!=self.flip else '_izquierda')
            paw=self.pie(tipo,(px,py),f)-[0,r['centro_pata']*sc]
            dx=self.dato('x',f)*self.g['paso']*self.dx*self.rig.get('zancada',1)
            altura=self.dato('z',f)
            top=shoulder if fore else hip
            root=v([rx+swing+dx*.16,ry+top])
            if not fore and self.run:
                root[0]+=self.dx*min(7,altura*.21)
            # En escorzo se deja una franja de textura entre cada par de controles.
            root[1]=min(root[1],paw[1]-(45 if fore else 49)*sc)
            lift=altura*(.69 if self.run else .85)
            elbow=root*.63+paw*.37
            wrist=root*.31+paw*.69
            elbow[0]+=self.dx*((-5 if fore else 7)+lift*(.33 if fore else .4))
            wrist[0]+=self.dx*((-7 if fore else -12)+lift*(.48 if fore else -.09))
            if not fore and self.run:
                elbow[0]-=self.dx*lift*.28
                wrist[0]+=self.dx*lift*.22
            if front:
                lateral=1 if rx>self.org[0] else -1
                elbow[0]+=lateral*lift*.18
                wrist[0]+=lateral*lift*.16
            end=[root,elbow,wrist,paw]
            self.controles.append((end,['#fba347','#d4fd78','#48e1f5','#ff7aaf'][j]))
            s=sc*(.85 if front and not fore else 1)
            limbs.append((far,py,k,src,end,self.dx*self.dato('giro',f),s,.71 if far else 1))
        def patas(far):
            for l in sorted(limbs,key=lambda t:t[1]):
                if l[0]==far:self.pata(*l[2:])
        def cola():
            c=a.get('cola')
            if c is None:return
            amp=(6 if self.idle else 13 if self.run else 9) if front else (4 if self.idle else 9 if self.run else 5)
            giro=a['giro']+amp*polar(i-1)
            if front:giro+=5
            self.pieza(self.d+'-cola',c,v(c)+[swing,hip],giro,1,.84 if front else 1)
        if self.dy>0: cola()
        patas(True)
        self.pieza(self.d+'-tronco',self.org,self.org+delta)
        patas(False)
        if self.dy<=0: cola()
        tilt=self.dx*((1.8*polar(i*2-1)+2 if self.run else .85*polar(i+1)))
        self.pieza(self.d+'-cabeza',a['cuello'],v(a['cuello'])+[swing+(4*self.dx if self.run else 0),shoulder],tilt)

@lru_cache(128)
def rgba_pre(path):
    arr=np.array(leer_png(path),np.float32)
    arr[:,:,:3]*=arr[:,:,3,None]/255
    return arr
